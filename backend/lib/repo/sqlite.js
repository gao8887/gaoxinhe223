/**
 * 数据仓库实现：SQLite（备选数据源，零安装）
 * 功能简介：复用通用 SQL 实现，注入 Node 24 内置 node:sqlite 的查询函数。
 * 姓名：gaoxinhe | 学号：24001010223 | 时间：2026-12-07 | 大模型：DeepSeek-V4-Flash
 * 说明：切换方式：backend/.env 中设置 DB_PROVIDER=sqlite。
 */
module.exports = require('./sql-repo')(require('../../db'), 'sqlite');
