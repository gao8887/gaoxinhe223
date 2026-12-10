/**
 * 姓名：gaoxinhe | 学号：24001010223 |
 * 时间：2026-12-06 | 大模型：DeepSeek-V4-Flash |
 * 工具函数集合
 * 功能简介：时间格式化、请求体解析、日志落盘、统一响应体构造，供各模块复用。
 */
const fs = require('fs');
const path = require('path');

const LOG_DIR = path.join(__dirname, '..', 'logs');
const DATA_DIR = path.join(__dirname, '..', 'data');

/**
 * 确保目录存在（不存在则递归创建）
 * @param {string} dir - 目录绝对路径
 * @returns {void}
 */
function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

/**
 * 生成 "YYYY-MM-DD HH:mm:ss" 格式的本地时间
 * @param {Date} [date=new Date()] - 目标时间
 * @returns {string} 格式化后的时间字符串
 */
function formatTime(date = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())} ` +
    `${p(date.getHours())}:${p(date.getMinutes())}:${p(date.getSeconds())}`;
}

/**
 * 构造统一响应体：code 为 0 表示成功，非 0 表示失败
 * @param {number} code - 业务状态码
 * @param {string} msg - 提示信息
 * @param {*} data - 业务数据
 * @returns {{code:number,msg:string,data:*}} 统一响应对象
 */
function result(code, msg, data = null) {
  return { code, msg, data };
}

/**
 * 将一次模型调用记录追加到 logs/llm-evidence.log
 * 说明：实验要求把"发给 LLM 的提示词"与"LLM 返回内容"留证，本函数负责落盘，
 *       终端同时打印，截图取证可从终端或该日志文件获取。
 * @param {Object} record - 取证记录
 * @param {string} record.mode - real / mock
 * @param {string} record.model - 模型名称
 * @param {string} record.path - 接口路径
 * @param {string} record.prompt - 完整提示词（含 system）
 * @param {string} record.answer - 模型返回原文
 * @param {*} [record.usage] - Token 用量
 * @returns {void}
 */
function appendEvidence(record) {
  ensureDir(LOG_DIR);
  const line = {
    time: formatTime(),
    ...record
  };
  fs.appendFileSync(
    path.join(LOG_DIR, 'llm-evidence.log'),
    JSON.stringify(line, null, 2) + '\n' + '-'.repeat(80) + '\n',
    'utf8'
  );
  console.log('\n[取证] 发给 LLM 的提示词：\n' + record.prompt);
  console.log('[取证] LLM 返回内容：\n' + record.answer + '\n');
}

module.exports = { LOG_DIR, DATA_DIR, ensureDir, formatTime, result, appendEvidence };
