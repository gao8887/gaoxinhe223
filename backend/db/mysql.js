/**
 * 数据库连接与初始化（MySQL）
 * 功能简介：创建数据库（若不存在）、执行 backend/db/schema.mysql.sql 建表，
 *           首次运行且商品表为空时写入测试数据；对外暴露 all / get / run 三个查询方法与 ready。
 * 姓名：gaoxinhe | 学号：24001010223 | 时间：2026-12-07 | 大模型：DeepSeek-V4-Flash
 * 说明：凭据全部来自 backend/.env（DB_HOST / DB_PORT / DB_USER / DB_PASSWORD / DB_NAME），
 *       代码中不出现任何账号密码。
 */
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

const DB_NAME = process.env.DB_NAME || 'gxh_pdd';
const SCHEMA_FILE = path.join(__dirname, 'schema.mysql.sql');

/** 连接参数（凭据来自环境变量） */
const CONF = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  charset: 'utf8mb4',
  // 本地 MySQL 8 默认 caching_sha2_password，需要允许取公钥才能用密码认证
  allowPublicKeyRetrieval: true,
  // DECIMAL 以数字返回、DATETIME 以 'YYYY-MM-DD HH:mm:ss' 字符串返回，
  // 与 SQLite 实现保持完全一致的数据类型，避免上层做兼容判断
  decimalNumbers: true,
  dateStrings: true
};

/** 连接池（首次使用时创建） */
let pool = null;

/**
 * 创建数据库本身（若不存在），字符集统一 utf8mb4
 * @returns {Promise<void>}
 */
async function ensureDatabase() {
  const conn = await mysql.createConnection(CONF);
  try {
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci`);
  } finally {
    await conn.end();
  }
}

/**
 * 获取连接池
 * @returns {Promise<Object>} mysql2 连接池
 */
async function getPool() {
  if (pool) return pool;
  pool = mysql.createPool({ ...CONF, database: DB_NAME, connectionLimit: 10, waitForConnections: true });
  return pool;
}

/**
 * 执行查询并返回全部行
 * @param {string} sql - SQL
 * @param {Array} [params] - 占位参数
 * @returns {Promise<Array<Object>>} 结果行
 */
async function all(sql, params = []) {
  const p = await getPool();
  const [rows] = await p.query(sql, params);
  return rows;
}

/**
 * 执行查询并返回第一行
 * @param {string} sql - SQL
 * @param {Array} [params] - 占位参数
 * @returns {Promise<Object|undefined>} 单行
 */
async function get(sql, params = []) {
  const rows = await all(sql, params);
  return rows[0];
}

/**
 * 执行写入语句
 * @param {string} sql - SQL
 * @param {Array} [params] - 占位参数
 * @returns {Promise<{changes:number,lastInsertRowid:number}>} 影响行数与自增主键
 */
async function run(sql, params = []) {
  const p = await getPool();
  const [r] = await p.query(sql, params);
  return { changes: r.affectedRows, lastInsertRowid: r.insertId };
}

/**
 * 初始化：建库 → 建表 → 首次灌数据
 * @returns {Promise<void>}
 */
async function init() {
  await ensureDatabase();
  const conn = await getPool();
  let script = fs.readFileSync(SCHEMA_FILE, 'utf8');
  // 先去掉 -- 行注释，再按分号切分，避免注释块把整条语句一起过滤掉
  script = script.replace(/^\s*--.*$/gm, '');
  const statements = script.split(';').map(s => s.trim()).filter(Boolean);
  for (const stmt of statements) {
    await conn.query(stmt);
  }
  const [rows] = await conn.query('SELECT COUNT(*) AS n FROM gxh_goods');
  if (rows[0].n === 0) {
    // 传入原始查询方法（不带 ready 包装），避免初始化期间自等待死锁
    await require('./seed.mysql')({ all, get, run });
    console.log('[数据库] MySQL 首次运行，已建表并写入测试数据：' + DB_NAME);
  }
}

/** 初始化完成的 Promise，所有查询方法在使用前都会等待它 */
const ready = init().catch(e => {
  console.error('[数据库] MySQL 初始化失败：' + e.message);
  throw e;
});

module.exports = {
  all: (sql, params) => ready.then(() => all(sql, params)),
  get: (sql, params) => ready.then(() => get(sql, params)),
  run: (sql, params) => ready.then(() => run(sql, params)),
  ready,
  DB_NAME
};
