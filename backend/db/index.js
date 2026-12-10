/**
 * 姓名：gaoxinhe | 学号：24001010223 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4-Flash |
 * 数据库访问入口
 * 功能简介：使用 Node 24 内置的 node:sqlite 打开本地 SQLite 数据库文件，
 *           首次运行时执行 db/schema.sql 建表并灌入测试数据（seed.js），
 *           对上层暴露 all / get / run 三个查询方法与 db 句柄。
 * 说明：选择 node:sqlite 而不是 MySQL，是为了让项目"零外部依赖"即可运行，
 *       同时仍然是真实的关系型数据库（真实建表、真实 SQL、真实主键外键），
 *       不是 mock 数据，可直接导出 .sqlite 文件作为数据库文档的附件。
 */
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const DB_DIR = path.join(__dirname, '..', 'data');
// 数据文件位置可用 .env 的 DB_FILE 覆盖，默认放在 backend/data 下
const DB_FILE = process.env.DB_FILE
  ? path.resolve(__dirname, '..', '..', process.env.DB_FILE)
  : path.join(DB_DIR, 'pdd_ai.sqlite');
const SCHEMA_FILE = path.join(__dirname, 'schema.sql');

const DB_PARENT = path.dirname(DB_FILE);
if (!fs.existsSync(DB_PARENT)) fs.mkdirSync(DB_PARENT, { recursive: true });

/** 数据库句柄（单例） */
const db = new DatabaseSync(DB_FILE);

// 建表：脚本内全部使用 CREATE TABLE IF NOT EXISTS，可重复执行
db.exec(fs.readFileSync(SCHEMA_FILE, 'utf8'));

/**
 * 执行查询并返回全部行
 * @param {string} sql - SQL 语句
 * @param {Array|Object} [params] - 占位参数
 * @returns {Array<Object>} 结果行数组
 */
function all(sql, params = []) {
  return db.prepare(sql).all(...(Array.isArray(params) ? params : [params]));
}

/**
 * 执行查询并返回第一行
 * @param {string} sql - SQL 语句
 * @param {Array|Object} [params] - 占位参数
 * @returns {Object|undefined} 单行结果
 */
function get(sql, params = []) {
  return db.prepare(sql).get(...(Array.isArray(params) ? params : [params]));
}

/**
 * 执行写入语句（INSERT / UPDATE / DELETE）
 * @param {string} sql - SQL 语句
 * @param {Array|Object} [params] - 占位参数
 * @returns {{changes:number, lastInsertRowid:number}} 影响行数与自增主键
 */
function run(sql, params = []) {
  return db.prepare(sql).run(...(Array.isArray(params) ? params : [params]));
}

// 首次运行（商品表为空）时灌入测试数据
const goodsCount = get('SELECT COUNT(*) AS n FROM gxh_goods').n;
if (goodsCount === 0) {
  require('./seed')({ db, all, get, run });
  console.log('[数据库] 首次运行，已根据 schema.sql 建表并写入测试数据：' + DB_FILE);
}

module.exports = { db, all, get, run, DB_FILE, DB_DIR };
