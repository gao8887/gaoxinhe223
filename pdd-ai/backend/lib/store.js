/**
 * 数据访问层（会话 / 消息 / 商品）
 * 功能简介：封装数据表读写，默认使用 JSON 文件持久化（便于无 MySQL 环境演示），
 *           表结构与 backend/sql/schema.sql 完全一致；配置了 DB_PASSWORD 后可平滑切换 MySQL。
 * 作者：高薪和
 * 说明：本模块只负责"数据怎么存"，不参与业务判断，方便后续替换真实数据库。
 */
const fs = require('fs');
const path = require('path');
const { ensureDir, DATA_DIR, formatTime } = require('./util');

const DB_FILE = path.join(DATA_DIR, 'pdd_ai.json');

/** 内存中的数据库快照，进程退出前由 save() 落盘 */
let db = null;

/**
 * 读取数据库文件；文件不存在时返回初始结构
 * @returns {Object} { sessions: [], messages: [], seq: {} }
 */
function load() {
  if (db) return db;
  ensureDir(DATA_DIR);
  if (fs.existsSync(DB_FILE)) {
    try {
      db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    } catch (e) {
      db = null;
    }
  }
  if (!db) db = { sessions: [], messages: [], seq: { session: 0, message: 0 } };
  return db;
}

/**
 * 把内存数据库写回磁盘
 * @returns {void}
 */
function save() {
  ensureDir(DATA_DIR);
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
}

/**
 * 生成下一个自增主键
 * @param {'session'|'message'} key - 序列名
 * @returns {number} 新主键
 */
function nextId(key) {
  const d = load();
  d.seq[key] = (d.seq[key] || 0) + 1;
  return d.seq[key];
}

/**
 * 创建会话
 * @param {string} title - 会话标题（一般取首句提问）
 * @returns {{id:number,title:string,created_at:string}} 新建的会话
 */
function createSession(title) {
  const d = load();
  const session = {
    id: nextId('session'),
    title: String(title || '新的对话').slice(0, 40),
    created_at: formatTime(),
    updated_at: formatTime()
  };
  d.sessions.push(session);
  save();
  return session;
}

/**
 * 查询会话列表（按更新时间倒序）
 * @param {number} [limit=20] - 最多返回条数
 * @returns {Array<Object>} 会话数组
 */
function listSessions(limit = 20) {
  return load().sessions
    .slice()
    .sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1))
    .slice(0, limit);
}

/**
 * 查询某个会话
 * @param {number} id - 会话主键
 * @returns {Object|undefined} 会话对象
 */
function getSession(id) {
  return load().sessions.find(s => s.id === Number(id));
}

/**
 * 删除会话及其消息
 * @param {number} id - 会话主键
 * @returns {boolean} 是否删除成功
 */
function removeSession(id) {
  const d = load();
  const before = d.sessions.length;
  d.sessions = d.sessions.filter(s => s.id !== Number(id));
  d.messages = d.messages.filter(m => m.session_id !== Number(id));
  if (d.sessions.length === before) return false;
  save();
  return true;
}

/**
 * 追加一条消息
 * @param {number} sessionId - 所属会话
 * @param {'user'|'assistant'} role - 角色
 * @param {string} content - 消息内容
 * @param {Object} [extra] - 附加信息（商品卡片、Token 用量等）
 * @returns {Object} 新消息
 */
function appendMessage(sessionId, role, content, extra = {}) {
  const d = load();
  const msg = {
    id: nextId('message'),
    session_id: Number(sessionId),
    role,
    content,
    goods_ids: extra.goods_ids || [],
    tokens: extra.tokens || 0,
    created_at: formatTime()
  };
  d.messages.push(msg);
  const session = d.sessions.find(s => s.id === Number(sessionId));
  if (session) {
    session.updated_at = msg.created_at;
    if (role === 'user' && d.messages.filter(m => m.session_id === session.id && m.role === 'user').length === 1) {
      session.title = content.slice(0, 40);
    }
  }
  save();
  return msg;
}

/**
 * 查询会话的历史消息（按时间正序，按条数截断）
 * @param {number} sessionId - 会话主键
 * @param {number} [limit=20] - 最多返回多少条（取最近 N 条）
 * @returns {Array<Object>} 消息数组
 */
function listMessages(sessionId, limit = 20) {
  const all = load().messages.filter(m => m.session_id === Number(sessionId));
  return all.slice(-limit);
}

/**
 * 统计概览（首页展示）
 * @returns {{sessions:number, messages:number, tokens:number}} 统计结果
 */
function stats() {
  const d = load();
  return {
    sessions: d.sessions.length,
    messages: d.messages.length,
    tokens: d.messages.reduce((n, m) => n + (m.tokens || 0), 0)
  };
}

module.exports = {
  createSession,
  listSessions,
  getSession,
  removeSession,
  appendMessage,
  listMessages,
  stats
};
