/**
 * 姓名：gaoxinhe | 学号：24001010223 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4-Flash |
 * 会话与收藏数据访问层
 * 功能简介：对 AI 会话、消息、调用留证与用户收藏做一层薄封装，
 *           具体存储由仓库层决定（SQLite 或 Supabase），路由只调用这里的方法。
 */
const repo = require('./repo');

/**
 * 新建会话
 * @param {string} title - 会话标题
 * @param {number} [userId=0] - 所属用户，0 表示访客
 * @returns {Promise<Object>} 新会话
 */
async function createSession(title, userId = 0) {
  return repo.createSession(title, userId);
}

/**
 * 查询单个会话
 * @param {number} id - 会话主键
 * @returns {Promise<Object|undefined>} 会话行
 */
async function getSession(id) {
  return repo.getSession(id);
}

/**
 * 会话列表
 * @param {number} [limit=20] - 最多返回条数
 * @param {number} [userId] - 只查某个用户的会话
 * @returns {Promise<Array<Object>>} 会话数组
 */
async function listSessions(limit = 20, userId) {
  return repo.listSessions(limit, userId);
}

/**
 * 删除会话及其消息
 * @param {number} id - 会话主键
 * @returns {Promise<boolean>} 是否删除成功
 */
async function removeSession(id) {
  return repo.removeSession(id);
}

/**
 * 追加一条消息
 * @param {number} sessionId - 所属会话
 * @param {'user'|'assistant'} role - 角色
 * @param {string} content - 内容
 * @param {Object} [extra] - { goods_ids, tokens }
 * @returns {Promise<Object>} 新消息
 */
async function appendMessage(sessionId, role, content, extra = {}) {
  return repo.appendMessage(sessionId, role, content, extra);
}

/**
 * 查询会话历史消息
 * @param {number} sessionId - 会话主键
 * @param {number} [limit=20] - 最多返回条数
 * @returns {Promise<Array<Object>>} 消息数组（正序）
 */
async function listMessages(sessionId, limit = 20) {
  return repo.listMessages(sessionId, limit);
}

/**
 * 写入一次大模型调用留证
 * @param {Object} record - 留证内容
 * @returns {Promise<void>}
 */
async function logCall(record) {
  return repo.logCall(record);
}

/**
 * 全局统计（AI 会话维度）
 * @returns {Promise<Object>} 统计结果
 */
async function stats() {
  return repo.aiStats();
}

/**
 * 收藏商品
 * @param {number} userId - 用户主键
 * @param {string} goodsId - 商品编号
 * @returns {Promise<boolean>} 是否新增（已收藏返回 false）
 */
async function addFavorite(userId, goodsId) {
  return repo.addFavorite(userId, goodsId);
}

/**
 * 取消收藏
 * @param {number} userId - 用户主键
 * @param {string} goodsId - 商品编号
 * @returns {Promise<boolean>} 是否删除
 */
async function removeFavorite(userId, goodsId) {
  return repo.removeFavorite(userId, goodsId);
}

/**
 * 收藏列表
 * @param {number} userId - 用户主键
 * @returns {Promise<Array<Object>>} 收藏记录（含商品信息）
 */
async function listFavorites(userId) {
  return repo.listFavorites(userId);
}

module.exports = {
  createSession, getSession, listSessions, removeSession, appendMessage, listMessages,
  logCall, stats, addFavorite, removeFavorite, listFavorites
};
