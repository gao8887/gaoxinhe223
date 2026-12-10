/**
 * 姓名：gaoxinhe | 学号：24001010223 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4-Flash |
 * 商品数据仓库（业务适配层）
 * 功能简介：把仓库层返回的数据库行转换成前端与 AI 提示词共用的商品对象，
 *           并提供按 id / 按编号集合 / 分类的查询方法。数据来源由 repo 决定
 *           （SQLite 或 Supabase），本文件不关心底层实现。
 */
const repo = require('./repo');
const { toGoods } = require('./repo');

/**
 * 查询全部商品（AI 提示词构建、后台下拉选项用）
 * @returns {Promise<Array<Object>>} 商品对象数组
 */
async function getGoods() {
  return (await repo.listAllGoods()).map(toGoods);
}

/**
 * 按编号查询单个商品
 * @param {string} id - 商品编号
 * @returns {Promise<Object|null>} 商品对象
 */
async function findGoods(id) {
  return toGoods(await repo.findGoods(id));
}

/**
 * 按编号集合批量查询（保持入参顺序）
 * @param {Array<string>} ids - 商品编号数组
 * @returns {Promise<Array<Object>>} 商品对象数组
 */
async function goodsByIds(ids) {
  return (await repo.goodsByIds(ids)).map(toGoods);
}

/**
 * 分类列表
 * @param {boolean} [onlyOn=true] - 是否只返回启用分类
 * @returns {Promise<Array<Object>>} 分类数组（含每类商品数）
 */
async function getCategories(onlyOn = true) {
  const { list } = await repo.listCategories({ onlyOn });
  return list;
}

module.exports = { toGoods, getGoods, findGoods, goodsByIds, getCategories };
