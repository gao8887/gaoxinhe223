/**
 * 数据仓库实现：MySQL（默认数据源，课程要求）
 * 功能简介：复用通用 SQL 实现，注入 mysql2 连接池的查询函数；
 *           连接参数（DB_HOST / DB_PORT / DB_USER / DB_PASSWORD / DB_NAME）全部来自 .env。
 * 姓名：gaoxinhe | 学号：24001010223 | 时间：2026-12-07 | 大模型：DeepSeek-V4-Flash
 */
module.exports = require('./sql-repo')(require('../../db/mysql'), 'mysql');
