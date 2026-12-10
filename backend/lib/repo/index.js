/**
 * 姓名：gaoxinhe | 学号：24001010223 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4-Flash |
 * 数据仓库入口（Repository）
 * 功能简介：把"业务需要什么数据"与"数据存在哪里"解耦。上层路由只调用本模块的方法，
 *           不写任何 SQL，也不关心底层是 SQLite 还是 Supabase（BAAS）。
 *           通过环境变量 DB_PROVIDER 选择实现：
 *             DB_PROVIDER=sqlite    → backend/lib/repo/sqlite.js（路径 A：Node.js + SQLite）
 *             DB_PROVIDER=supabase  → backend/lib/repo/supabase.js（路径 B：Supabase BAAS）
 * 说明：两个实现返回完全相同的数据结构，因此前端页面与路由代码无需任何改动。
 */
const { soldText } = require('../format');

/** 当前使用的数据源（默认 mysql，即课程要求的主路径） */
const PROVIDER = String(process.env.DB_PROVIDER || 'mysql').toLowerCase();

/** 具体实现：只允许白名单内的三种，避免拼路径引入意外模块 */
const impl = PROVIDER === 'supabase'
  ? require('./supabase')
  : PROVIDER === 'sqlite'
    ? require('./sqlite')
    : require('./mysql');

/**
 * 数据库行 -> 前端与 AI 提示词共用的商品对象
 * 说明：SQLite 用 JOIN 得到 category_name，Supabase 用嵌套 select 得到 gxh_category.name，
 *       两个实现都会在内部把分类名统一成 category_name，这里只做一次映射。
 * @param {Object} row - 已规范化的行
 * @returns {Object|null} 商品对象
 */
function toGoods(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    price: row.price,
    origin: row.origin,
    category: row.category_name,
    category_id: row.category_id,
    icon: row.icon,
    tags: String(row.tags || '').split(',').filter(Boolean),
    sold: row.sold,
    soldText: soldText(row.sold),
    ship: row.ship,
    stock: row.stock,
    desc: row.intro,
    detail: row.detail,
    status: row.status,
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}

/**
 * 把列表结果包装成统一分页结构
 * @param {Array} list - 当前页数据
 * @param {number} total - 总条数
 * @param {{page:number,size:number}} p - 分页参数
 * @returns {{list:Array,total:number,page:number,size:number,pages:number}} 分页结果
 */
function pageData(list, total, p) {
  return {
    list,
    total,
    page: p.page,
    size: p.size,
    pages: Math.max(1, Math.ceil(total / p.size))
  };
}

module.exports = {
  PROVIDER,
  toGoods,
  pageData,
  ...impl
};
