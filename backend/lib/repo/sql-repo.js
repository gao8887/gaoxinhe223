/**
 * 通用 SQL 数据仓库实现
 * 功能简介：把"业务需要什么数据"翻译成 SQL，供 SQLite 与 MySQL 两种数据源共用。
 *           两个数据库的 DDL 与查询语法在本项目用到的范围内完全兼容（LIMIT ? OFFSET ?、
 *           IFNULL、substr、INSERT/UPDATE/DELETE），因此只需注入不同的查询函数。
 * 姓名：gaoxinhe | 学号：24001010223 | 时间：2026-12-07 | 大模型：DeepSeek-V4-Flash
 * 说明：db 需提供 all / get / run 三个（异步）方法，返回 { changes, lastInsertRowid }。
 */
const { formatTime } = require('../util');

/** 商品查询公共 SELECT：统一带出分类名 */
const SEL_GOODS =
  'SELECT g.*, c.name AS category_name FROM gxh_goods g ' +
  'LEFT JOIN gxh_category c ON c.id = g.category_id ';

/**
 * 按排序标识返回 ORDER BY 片段（白名单，避免注入）
 * @param {string} sort - default / sales / price_asc / price_desc / new / updated
 * @returns {string} ORDER BY 片段
 */
function orderBy(sort) {
  switch (String(sort || '')) {
    case 'sales': return 'ORDER BY g.sold DESC, g.id';
    case 'price_asc': return 'ORDER BY g.price ASC, g.id';
    case 'price_desc': return 'ORDER BY g.price DESC, g.id';
    case 'new': return 'ORDER BY g.created_at DESC, g.id';
    case 'updated': return 'ORDER BY g.updated_at DESC, g.id DESC';
    default: return 'ORDER BY g.sold DESC, g.id';
  }
}

/**
 * 构造仓库实例
 * @param {{all:Function,get:Function,run:Function}} db - 查询函数
 * @returns {Object} 数据仓库方法集合
 */
module.exports = function createSqlRepo(db, label = 'sql') {
  const { all, get, run } = db;

  /**
   * 商品分页查询
   * @param {Object} opt - { kw, category, sort, page, size, offset, onlyOn }
   * @returns {Promise<{list:Array,total:number}>} 商品与总数
   */
  async function listGoods(opt) {
    const where = ['1 = 1'];
    const params = [];
    if (opt.onlyOn) where.push('g.status = 1');
    if (opt.kw) {
      where.push('(g.name LIKE ? OR g.intro LIKE ? OR g.tags LIKE ? OR c.name LIKE ? OR g.id LIKE ?)');
      const like = `%${opt.kw}%`;
      params.push(like, like, like, like, like);
    }
    if (opt.category && opt.category !== '推荐') {
      where.push('c.name = ?');
      params.push(opt.category);
    }
    const whereSql = 'WHERE ' + where.join(' AND ');
    const totalRow = await get(
      'SELECT COUNT(*) AS n FROM gxh_goods g LEFT JOIN gxh_category c ON c.id = g.category_id ' + whereSql,
      params);
    const offset = opt.offset !== undefined ? opt.offset : (opt.page - 1) * opt.size;
    const list = await all(
      SEL_GOODS + whereSql + ' ' + orderBy(opt.sort) + ' LIMIT ? OFFSET ?',
      [...params, Number(opt.size), Number(offset)]);
    return { list, total: totalRow.n };
  }

  /**
   * 查询全部商品（AI 提示词上下文）
   * @returns {Promise<Array<Object>>} 商品行
   */
  async function listAllGoods() {
    return all(SEL_GOODS + 'ORDER BY g.id');
  }

  /**
   * 按编号查询商品
   * @param {string} id - 商品编号
   * @returns {Promise<Object|undefined>} 商品行
   */
  async function findGoods(id) {
    return get(SEL_GOODS + 'WHERE g.id = ?', [String(id)]);
  }

  /**
   * 按编号集合查询（保持入参顺序）
   * @param {Array<string>} ids - 商品编号
   * @returns {Promise<Array<Object>>} 商品行
   */
  async function goodsByIds(ids) {
    const list = Array.isArray(ids) ? ids.filter(Boolean) : [];
    if (!list.length) return [];
    const rows = await all(SEL_GOODS + `WHERE g.id IN (${list.map(() => '?').join(',')})`, list);
    const map = new Map(rows.map(r => [r.id, r]));
    return list.map(id => map.get(id)).filter(Boolean);
  }

  /**
   * 同类推荐
   * @param {number} categoryId - 分类主键
   * @param {string} excludeId - 排除的商品
   * @param {number} [limit=4] - 条数
   * @returns {Promise<Array<Object>>} 商品行
   */
  async function relatedGoods(categoryId, excludeId, limit = 4) {
    return all(
      SEL_GOODS + 'WHERE g.category_id = ? AND g.id <> ? AND g.status = 1 ORDER BY g.sold DESC LIMIT ?',
      [Number(categoryId), excludeId, Number(limit)]);
  }

  /**
   * 新增商品
   * @param {Object} d - 商品字段
   * @returns {Promise<Object|undefined>} 新增后的行
   */
  async function createGoods(d) {
    const now = formatTime();
    await run(
      'INSERT INTO gxh_goods (id, name, price, origin, category_id, icon, tags, sold, ship, stock, ' +
      'intro, detail, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
      [d.id, d.name, d.price, d.origin, d.category_id, d.icon, d.tags, d.sold, d.ship, d.stock,
        d.intro, d.detail, d.status, now, now]);
    return findGoods(d.id);
  }

  /**
   * 更新商品
   * @param {string} id - 商品编号
   * @param {Object} d - 商品字段
   * @returns {Promise<Object|undefined>} 更新后的行
   */
  async function updateGoods(id, d) {
    await run(
      'UPDATE gxh_goods SET name=?, price=?, origin=?, category_id=?, icon=?, tags=?, sold=?, ' +
      'ship=?, stock=?, intro=?, detail=?, status=?, updated_at=? WHERE id=?',
      [d.name, d.price, d.origin, d.category_id, d.icon, d.tags, d.sold, d.ship, d.stock,
        d.intro, d.detail, d.status, formatTime(), String(id)]);
    return findGoods(id);
  }

  /**
   * 删除商品
   * @param {string} id - 商品编号
   * @returns {Promise<boolean>} 是否删除
   */
  async function deleteGoods(id) {
    const r = await run('DELETE FROM gxh_goods WHERE id = ?', [String(id)]);
    return r.changes > 0;
  }

  /**
   * 生成下一个商品编号
   * @returns {Promise<string>} 新编号
   */
  async function nextGoodsId() {
    const rows = await all("SELECT id FROM gxh_goods WHERE id LIKE 'G%'");
    const max = rows.reduce((m, r) => Math.max(m, Number(String(r.id).slice(1)) || 0), 1000);
    return 'G' + (max + 1);
  }

  /**
   * 热销 Top N
   * @param {number} [limit=5] - 条数
   * @returns {Promise<Array<Object>>} 商品行
   */
  async function topGoods(limit = 5) {
    return all('SELECT id, name, sold, price FROM gxh_goods ORDER BY sold DESC LIMIT ?', [Number(limit)]);
  }

  /**
   * 分类列表（带商品数）
   * @param {Object} opt - { onlyOn, kw, page, size }
   * @returns {Promise<{list:Array,total:number}>} 分类与总数
   */
  async function listCategories(opt = {}) {
    const where = [];
    const params = [];
    if (opt.onlyOn) where.push('c.status = 1');
    if (opt.kw) { where.push('c.name LIKE ?'); params.push(`%${opt.kw}%`); }
    const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
    const totalRow = await get('SELECT COUNT(*) AS n FROM gxh_category c ' + whereSql, params);
    const sql =
      'SELECT c.*, (SELECT COUNT(*) FROM gxh_goods g WHERE g.category_id = c.id) AS goods_count ' +
      'FROM gxh_category c ' + whereSql + ' ORDER BY c.sort, c.id';
    const list = opt.page
      ? await all(sql + ' LIMIT ? OFFSET ?', [...params, Number(opt.size), (opt.page - 1) * opt.size])
      : await all(sql, params);
    return { list, total: totalRow.n };
  }

  /**
   * 按主键查分类
   * @param {number} id - 分类主键
   * @returns {Promise<Object|undefined>} 分类行
   */
  async function findCategory(id) {
    return get('SELECT * FROM gxh_category WHERE id = ?', [Number(id)]);
  }

  /**
   * 按名称查分类
   * @param {string} name - 分类名
   * @returns {Promise<Object|undefined>} 分类行
   */
  async function findCategoryByName(name) {
    return get('SELECT * FROM gxh_category WHERE name = ?', [String(name)]);
  }

  /**
   * 新增分类
   * @param {Object} d - 分类字段
   * @returns {Promise<Object|undefined>} 新增后的行
   */
  async function createCategory(d) {
    const r = await run(
      'INSERT INTO gxh_category (name, icon, sort, status, created_at) VALUES (?,?,?,?,?)',
      [d.name, d.icon, d.sort, d.status, formatTime()]);
    return findCategory(r.lastInsertRowid);
  }

  /**
   * 更新分类
   * @param {number} id - 分类主键
   * @param {Object} d - 分类字段
   * @returns {Promise<Object|undefined>} 更新后的行
   */
  async function updateCategory(id, d) {
    await run('UPDATE gxh_category SET name=?, icon=?, sort=?, status=? WHERE id=?',
      [d.name, d.icon, d.sort, d.status, Number(id)]);
    return findCategory(id);
  }

  /**
   * 删除分类
   * @param {number} id - 分类主键
   * @returns {Promise<boolean>} 是否删除
   */
  async function deleteCategory(id) {
    const r = await run('DELETE FROM gxh_category WHERE id = ?', [Number(id)]);
    return r.changes > 0;
  }

  /**
   * 统计分类下的商品数
   * @param {number} id - 分类主键
   * @returns {Promise<number>} 数量
   */
  async function countGoodsInCategory(id) {
    const row = await get('SELECT COUNT(*) AS n FROM gxh_goods WHERE category_id = ?', [Number(id)]);
    return row.n;
  }

  /**
   * 按用户名查用户
   * @param {string} username - 登录名
   * @returns {Promise<Object|undefined>} 用户行
   */
  async function findUserByUsername(username) {
    return get('SELECT * FROM gxh_user WHERE username = ?', [String(username)]);
  }

  /**
   * 按主键查用户
   * @param {number} id - 用户主键
   * @returns {Promise<Object|undefined>} 用户行
   */
  async function findUserById(id) {
    return get('SELECT * FROM gxh_user WHERE id = ?', [Number(id)]);
  }

  /**
   * 新增用户
   * @param {Object} d - 用户字段
   * @returns {Promise<Object|undefined>} 新增后的行
   */
  async function createUser(d) {
    const now = formatTime();
    const r = await run(
      'INSERT INTO gxh_user (username, password_hash, salt, nickname, avatar, role, status, ' +
      'created_at, last_login_at) VALUES (?,?,?,?,?,?,1,?,?)',
      [d.username, d.password_hash, d.salt, d.nickname, d.avatar, d.role || 'user', now, now]);
    return findUserById(r.lastInsertRowid);
  }

  /**
   * 更新用户可编辑字段
   * @param {number} id - 用户主键
   * @param {Object} d - { nickname, avatar, role, status }
   * @returns {Promise<void>}
   */
  async function updateUser(id, d) {
    const row = await findUserById(id);
    if (!row) return;
    await run('UPDATE gxh_user SET nickname=?, avatar=?, role=?, status=? WHERE id=?', [
      d.nickname !== undefined ? d.nickname : row.nickname,
      d.avatar !== undefined ? d.avatar : row.avatar,
      d.role !== undefined ? d.role : row.role,
      d.status !== undefined ? Number(d.status) : row.status,
      Number(id)
    ]);
  }

  /**
   * 更新密码哈希
   * @param {number} id - 用户主键
   * @param {string} hash - 新哈希
   * @param {string} salt - 新盐
   * @returns {Promise<void>}
   */
  async function updatePassword(id, hash, salt) {
    await run('UPDATE gxh_user SET password_hash = ?, salt = ? WHERE id = ?', [hash, salt, Number(id)]);
  }

  /**
   * 记录登录时间
   * @param {number} id - 用户主键
   * @returns {Promise<void>}
   */
  async function markLogin(id) {
    await run('UPDATE gxh_user SET last_login_at = ? WHERE id = ?', [formatTime(), Number(id)]);
  }

  /**
   * 删除用户
   * @param {number} id - 用户主键
   * @returns {Promise<boolean>} 是否删除
   */
  async function deleteUser(id) {
    const r = await run('DELETE FROM gxh_user WHERE id = ?', [Number(id)]);
    return r.changes > 0;
  }

  /**
   * 用户分页列表（不含密码）
   * @param {Object} opt - { kw, page, size }
   * @returns {Promise<{list:Array,total:number}>} 用户与总数
   */
  async function listUsers(opt) {
    const where = opt.kw ? 'WHERE username LIKE ? OR nickname LIKE ?' : '';
    const params = opt.kw ? [`%${opt.kw}%`, `%${opt.kw}%`] : [];
    const totalRow = await get('SELECT COUNT(*) AS n FROM gxh_user ' + where, params);
    const list = await all(
      'SELECT id, username, nickname, avatar, role, status, created_at, last_login_at ' +
      'FROM gxh_user ' + where + ' ORDER BY id DESC LIMIT ? OFFSET ?',
      [...params, Number(opt.size), (opt.page - 1) * opt.size]);
    return { list, total: totalRow.n };
  }

  /**
   * 清空某用户的收藏
   * @param {number} userId - 用户主键
   * @returns {Promise<void>}
   */
  async function clearFavoritesByUser(userId) {
    await run('DELETE FROM gxh_favorite WHERE user_id = ?', [Number(userId)]);
  }

  /**
   * 清空某商品的收藏
   * @param {string} goodsId - 商品编号
   * @returns {Promise<void>}
   */
  async function clearFavoritesByGoods(goodsId) {
    await run('DELETE FROM gxh_favorite WHERE goods_id = ?', [String(goodsId)]);
  }

  /**
   * 签发 token
   * @param {Object} rec - { token, user_id, created_at, expires_at }
   * @returns {Promise<void>}
   */
  async function createToken(rec) {
    await run('INSERT INTO gxh_token (token, user_id, created_at, expires_at) VALUES (?,?,?,?)',
      [rec.token, rec.user_id, rec.created_at, rec.expires_at]);
  }

  /**
   * 查 token 对应用户
   * @param {string} token - 登录凭证
   * @returns {Promise<Object|undefined>} 关联用户行
   */
  async function findTokenUser(token) {
    return get(
      'SELECT t.token, t.expires_at, u.id, u.username, u.nickname, u.avatar, u.role, u.status ' +
      'FROM gxh_token t JOIN gxh_user u ON u.id = t.user_id WHERE t.token = ?', [String(token)]);
  }

  /**
   * 删除指定 token
   * @param {string} token - 登录凭证
   * @returns {Promise<void>}
   */
  async function deleteToken(token) {
    await run('DELETE FROM gxh_token WHERE token = ?', [String(token)]);
  }

  /**
   * 删除某用户全部 token（可保留当前）
   * @param {number} userId - 用户主键
   * @param {string} [exceptToken] - 保留的 token
   * @returns {Promise<void>}
   */
  async function deleteTokensByUser(userId, exceptToken) {
    if (exceptToken) {
      await run('DELETE FROM gxh_token WHERE user_id = ? AND token <> ?',
        [Number(userId), String(exceptToken)]);
    } else {
      await run('DELETE FROM gxh_token WHERE user_id = ?', [Number(userId)]);
    }
  }

  /**
   * 清理过期 token
   * @param {number} userId - 用户主键
   * @returns {Promise<void>}
   */
  async function purgeExpiredTokens(userId) {
    await run('DELETE FROM gxh_token WHERE user_id = ? AND expires_at < ?',
      [Number(userId), formatTime()]);
  }

  /**
   * 收藏商品
   * @param {number} userId - 用户主键
   * @param {string} goodsId - 商品编号
   * @returns {Promise<boolean>} 是否新增
   */
  async function addFavorite(userId, goodsId) {
    const exists = await get('SELECT 1 AS x FROM gxh_favorite WHERE user_id = ? AND goods_id = ?',
      [Number(userId), String(goodsId)]);
    if (exists) return false;
    await run('INSERT INTO gxh_favorite (user_id, goods_id, created_at) VALUES (?,?,?)',
      [Number(userId), String(goodsId), formatTime()]);
    return true;
  }

  /**
   * 取消收藏
   * @param {number} userId - 用户主键
   * @param {string} goodsId - 商品编号
   * @returns {Promise<boolean>} 是否删除
   */
  async function removeFavorite(userId, goodsId) {
    const r = await run('DELETE FROM gxh_favorite WHERE user_id = ? AND goods_id = ?',
      [Number(userId), String(goodsId)]);
    return r.changes > 0;
  }

  /**
   * 收藏列表（含商品信息）
   * @param {number} userId - 用户主键
   * @returns {Promise<Array<Object>>} 收藏记录
   */
  async function listFavorites(userId) {
    return all(
      'SELECT f.goods_id, f.created_at, g.name, g.price, g.origin, g.icon, g.tags, g.sold, g.ship, ' +
      'c.name AS category FROM gxh_favorite f ' +
      'JOIN gxh_goods g ON g.id = f.goods_id LEFT JOIN gxh_category c ON c.id = g.category_id ' +
      'WHERE f.user_id = ? ORDER BY f.created_at DESC', [Number(userId)]);
  }

  /**
   * 新建 AI 会话
   * @param {string} title - 标题
   * @param {number} [userId=0] - 用户主键
   * @returns {Promise<Object|undefined>} 会话行
   */
  async function createSession(title, userId = 0) {
    const now = formatTime();
    const r = await run(
      'INSERT INTO gxh_ai_session (user_id, title, created_at, updated_at) VALUES (?,?,?,?)',
      [Number(userId) || 0, String(title || '新的对话').slice(0, 40), now, now]);
    return get('SELECT * FROM gxh_ai_session WHERE id = ?', [Number(r.lastInsertRowid)]);
  }

  /**
   * 查询会话
   * @param {number} id - 会话主键
   * @returns {Promise<Object|undefined>} 会话行
   */
  async function getSession(id) {
    return get('SELECT * FROM gxh_ai_session WHERE id = ?', [Number(id)]);
  }

  /**
   * 会话列表（附带消息条数与最后一句）
   * @param {number} [limit=20] - 条数
   * @param {number} [userId] - 限定用户
   * @returns {Promise<Array<Object>>} 会话数组
   */
  async function listSessions(limit = 20, userId) {
    const hasUser = userId !== undefined && userId !== null && userId !== '';
    const where = hasUser ? 'WHERE s.user_id = ?' : '';
    const params = hasUser ? [Number(userId), Number(limit)] : [Number(limit)];
    return all(
      'SELECT s.*, ' +
      '(SELECT COUNT(*) FROM gxh_ai_message m WHERE m.session_id = s.id) AS msg_count, ' +
      '(SELECT m.content FROM gxh_ai_message m WHERE m.session_id = s.id ORDER BY m.id DESC LIMIT 1) AS last_msg ' +
      `FROM gxh_ai_session s ${where} ORDER BY s.updated_at DESC, s.id DESC LIMIT ?`, params);
  }

  /**
   * 删除会话及其消息
   * @param {number} id - 会话主键
   * @returns {Promise<boolean>} 是否删除
   */
  async function removeSession(id) {
    await run('DELETE FROM gxh_ai_message WHERE session_id = ?', [Number(id)]);
    const r = await run('DELETE FROM gxh_ai_session WHERE id = ?', [Number(id)]);
    return r.changes > 0;
  }

  /**
   * 追加消息并维护会话标题/更新时间
   * @param {number} sessionId - 会话主键
   * @param {'user'|'assistant'} role - 角色
   * @param {string} content - 内容
   * @param {Object} [extra] - { goods_ids, tokens }
   * @returns {Promise<Object|undefined>} 新消息行
   */
  async function appendMessage(sessionId, role, content, extra = {}) {
    const now = formatTime();
    const goodsIds = Array.isArray(extra.goods_ids) ? extra.goods_ids.join(',') : '';
    const r = await run(
      'INSERT INTO gxh_ai_message (session_id, role, content, goods_ids, tokens, created_at) VALUES (?,?,?,?,?,?)',
      [Number(sessionId), role, String(content || ''), goodsIds, Number(extra.tokens) || 0, now]);
    await run('UPDATE gxh_ai_session SET updated_at = ? WHERE id = ?', [now, Number(sessionId)]);
    if (role === 'user') {
      const first = await get(
        "SELECT COUNT(*) AS n FROM gxh_ai_message WHERE session_id = ? AND role = 'user'",
        [Number(sessionId)]);
      if (first.n === 1) {
        await run('UPDATE gxh_ai_session SET title = ? WHERE id = ?',
          [String(content || '').slice(0, 40), Number(sessionId)]);
      }
    }
    return get('SELECT * FROM gxh_ai_message WHERE id = ?', [Number(r.lastInsertRowid)]);
  }

  /**
   * 会话历史消息（最近 N 条，正序）
   * @param {number} sessionId - 会话主键
   * @param {number} [limit=20] - 条数
   * @returns {Promise<Array<Object>>} 消息数组
   */
  async function listMessages(sessionId, limit = 20) {
    const rows = await all(
      'SELECT * FROM gxh_ai_message WHERE session_id = ? ORDER BY id DESC LIMIT ?',
      [Number(sessionId), Number(limit)]);
    return rows.reverse().map(r => ({
      ...r,
      goods_ids: String(r.goods_ids || '').split(',').filter(Boolean)
    }));
  }

  /**
   * 写入大模型调用留证
   * @param {Object} rec - 留证内容
   * @returns {Promise<void>}
   */
  async function logCall(rec) {
    await run(
      'INSERT INTO gxh_ai_call_log (session_id, mode, model, path, prompt, answer, tokens, elapsed_ms, created_at) ' +
      'VALUES (?,?,?,?,?,?,?,?,?)',
      [Number(rec.session_id) || 0, rec.mode || 'real', rec.model || '', rec.path || '',
        rec.prompt || '', rec.answer || '', Number(rec.tokens) || 0, Number(rec.elapsed_ms) || 0,
        formatTime()]);
  }

  /**
   * AI 维度统计
   * @returns {Promise<Object>} 统计结果
   */
  async function aiStats() {
    const s = await get('SELECT COUNT(*) AS n FROM gxh_ai_session');
    const m = await get('SELECT COUNT(*) AS n FROM gxh_ai_message');
    const t = await get('SELECT IFNULL(SUM(tokens),0) AS n FROM gxh_ai_message');
    const c = await get('SELECT COUNT(*) AS n FROM gxh_ai_call_log');
    return { sessions: s.n, messages: m.n, tokens: t.n, calls: c.n };
  }

  /**
   * 大模型调用留证分页列表
   * @param {Object} opt - { page, size }
   * @returns {Promise<{list:Array,total:number}>} 记录与总数
   */
  async function listAiLogs(opt) {
    const totalRow = await get('SELECT COUNT(*) AS n FROM gxh_ai_call_log');
    const list = await all(
      'SELECT id, session_id, mode, model, path, tokens, elapsed_ms, created_at, ' +
      'substr(prompt,1,160) AS prompt_brief, substr(answer,1,160) AS answer_brief ' +
      'FROM gxh_ai_call_log ORDER BY id DESC LIMIT ? OFFSET ?',
      [Number(opt.size), (opt.page - 1) * opt.size]);
    return { list, total: totalRow.n };
  }

  /**
   * 查询单条调用留证
   * @param {number} id - 记录主键
   * @returns {Promise<Object|undefined>} 记录
   */
  async function findAiLog(id) {
    return get('SELECT * FROM gxh_ai_call_log WHERE id = ?', [Number(id)]);
  }

  /**
   * 仪表盘统计
   * @returns {Promise<Object>} 统计结果
   */
  async function statsOverview() {
    const g = await get('SELECT COUNT(*) AS n FROM gxh_goods');
    const c = await get('SELECT COUNT(*) AS n FROM gxh_category');
    const u = await get('SELECT COUNT(*) AS n FROM gxh_user');
    const a = await get('SELECT COUNT(*) AS n FROM gxh_ai_call_log');
    const byCategory = await all(
      'SELECT c.name, COUNT(g.id) AS count FROM gxh_category c ' +
      'LEFT JOIN gxh_goods g ON g.category_id = c.id GROUP BY c.id, c.name, c.sort ORDER BY c.sort');
    const last7days = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const row = await get('SELECT COUNT(*) AS n FROM gxh_goods WHERE substr(created_at,1,10) = ?', [day]);
      last7days.push({ date: day.slice(5), full: day, count: row.n });
    }
    const tokensRow = await get('SELECT IFNULL(SUM(tokens),0) AS n FROM gxh_ai_message');
    return {
      counts: { goods: g.n, categories: c.n, users: u.n, aiCalls: a.n },
      byCategory,
      last7days,
      topGoods: await topGoods(5),
      tokens: tokensRow.n
    };
  }

  /**
   * 数据源连通性自检
   * @returns {Promise<{provider:string,ok:boolean,goods:number}>} 自检结果
   */
  async function ping() {
    const row = await get('SELECT COUNT(*) AS n FROM gxh_goods');
    return { provider: label, ok: true, goods: row.n };
  }

  return {
    listGoods, listAllGoods, findGoods, goodsByIds, relatedGoods,
    createGoods, updateGoods, deleteGoods, nextGoodsId, topGoods,
    listCategories, findCategory, findCategoryByName, createCategory, updateCategory,
    deleteCategory, countGoodsInCategory,
    findUserByUsername, findUserById, createUser, updateUser, updatePassword, markLogin,
    deleteUser, listUsers, clearFavoritesByUser,
    createToken, findTokenUser, deleteToken, deleteTokensByUser, purgeExpiredTokens,
    addFavorite, removeFavorite, listFavorites, clearFavoritesByGoods,
    createSession, getSession, listSessions, removeSession, appendMessage, listMessages,
    logCall, aiStats, statsOverview, listAiLogs, findAiLog, ping
  };
};
