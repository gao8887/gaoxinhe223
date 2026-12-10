/**
 * 姓名：gaoxinhe | 学号：24001010223 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4-Flash |
 * 密码与随机数工具（不依赖数据库，供 seed 与鉴权模块共用）
 * 功能简介：用 Node 内置 crypto 的 scrypt 对密码加盐哈希，校验时用 timingSafeEqual 防时序攻击，
 *           另提供随机 token 生成，满足"密码加密存储"的高阶要求。
 */
const crypto = require('crypto');

/** scrypt 输出长度（字节），64 字节即 128 位十六进制字符 */
const KEY_LEN = 64;

/**
 * 生成随机盐
 * @returns {string} 16 字节随机数的十六进制字符串
 */
function makeSalt() {
  return crypto.randomBytes(16).toString('hex');
}

/**
 * 对明文密码加盐哈希
 * 说明：scrypt 是内存硬算法，比 md5/sha1 更抗暴力破解，数据库中只保存 hash 与 salt。
 * @param {string} plain - 明文密码
 * @param {string} [salt] - 指定盐；不传则随机生成
 * @returns {{password_hash:string, salt:string}} 哈希结果
 */
function hashPassword(plain, salt = makeSalt()) {
  const hash = crypto.scryptSync(String(plain), salt, KEY_LEN).toString('hex');
  return { password_hash: hash, salt };
}

/**
 * 校验明文密码是否与数据库中的哈希匹配
 * @param {string} plain - 用户输入的明文
 * @param {string} hash - 数据库中的 password_hash
 * @param {string} salt - 数据库中的 salt
 * @returns {boolean} 是否匹配
 */
function verifyPassword(plain, hash, salt) {
  if (!hash || !salt) return false;
  const calc = crypto.scryptSync(String(plain), salt, KEY_LEN);
  const saved = Buffer.from(String(hash), 'hex');
  if (calc.length !== saved.length) return false;
  return crypto.timingSafeEqual(calc, saved);
}

/**
 * 生成登录 token
 * @returns {string} 48 位十六进制随机串
 */
function makeToken() {
  return crypto.randomBytes(24).toString('hex');
}

module.exports = { hashPassword, verifyPassword, makeSalt, makeToken, KEY_LEN };
