/**
 * 姓名：gaoxinhe | 学号：24001010223 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4-Flash |
 * 数据仓库实现：Supabase（路径 B：BAAS）
 * 功能简介：不直连数据库，改为调用 Supabase 提供的 RESTful 接口（PostgREST）完成
 *           商品、分类、用户、token、收藏、AI 会话与统计的读写，方法签名与 sqlite.js 完全一致，
 *           因此路由与前端无需改动，只切换环境变量 DB_PROVIDER=supabase 即可。
 * 配置（backend/.env）：
 *   DB_PROVIDER=supabase
 *   SUPABASE_URL=https://xxxx.supabase.co
 *   SUPABASE_KEY=服务端用的 service_role key（不要放进前端）
 * 说明：密钥只在服务端使用；浏览器侧若直连，应改用 anon key + RLS 策略，见 supabase/README.md。
 */
const { formatTime } = require('../util');

const BASE = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '') + '/rest/v1';
const KEY = process.env.SUPABASE_KEY || process.env.SUPABASE_SERVICE_KEY || '';
/** 单次请求超时（毫秒） */
const TIMEOUT = Number(process.env.SUPABASE_TIMEOUT || 12000);

/**
 * 把排序标识翻译成 PostgREST 的 order 参数
 * @param {string} sort - 排序标识
 * @returns {string} 形如 sold.desc,id.asc
 */
function orderParam(sort) {
  switch (String(sort || '')) {
    case 'sales': return 'sold.desc,id.asc';
    case 'price_asc': return 'price.asc,id.asc';
    case 'price_desc': return 'price.desc,id.asc';
    case 'new': return 'created_at.desc,id.asc';
    case 'updated': return 'updated_at.desc,id.desc';
    default: return 'sold.desc,id.asc';
  }
}

/**
 * 发起一次 Supabase REST 请求
 * @param {string} path - 表名加查询串，如 gxh_goods?select=*
 * @param {Object} [opt] - { method, body, count, single }
 * @returns {Promise<{data:any, total:number|null}>} 响应数据与总数
 */
async function req(path, opt = {}) {
  if (!process.env.SUPABASE_URL) throw new Error('未配置 SUPABASE_URL，无法使用路径 B');
  const headers = {
    apikey: KEY,
    Authorization: 'Bearer ' + KEY,
    'Content-Type': 'application/json'
  };
  if (opt.count) headers.Prefer = 'count=exact';
  else if (opt.method && opt.method !== 'GET') headers.Prefer = 'return=representation';

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT);
  let resp;
  try {
    resp = await fetch(`${BASE}/${path}`, {
      method: opt.method || 'GET',
      headers,
      body: opt.body === undefined ? undefined : JSON.stringify(opt.body),
      signal: ctrl.signal
    });
  } finally {
    clearTimeout(timer);
  }

  const text = await resp.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }

  if (!resp.ok) {
    const msg = (data && (data.message || data.msg || data.hint)) || resp.statusText;
    throw new Error(`Supabase 请求失败(${resp.status})：${msg}`);
  }

  // Content-Range: 0-7/22 → 总数 22
  let total = null;
  const cr = resp.headers.get('content-range');
  if (cr && cr.includes('/')) {
    const n = cr.split('/')[1];
    total = n === '*' ? null : Number(n);
  }
  return { data, total };
}

/**
 * 把嵌套查询结果里的分类名压平到 category_name
 * @param {Object} row - 原始行（含 gxh_category）
 * @returns {Object} 规范化后的行
 */
function flatGoods(row) {
  if (!row) return row;
  const cat = row.gxh_category;
  const copy = { ...row, category_name: cat && cat.name ? cat.name : row.category_name };
  delete copy.gxh_category;
  return copy;
}

/**
 * 商品分页查询
 * @param {Object} opt - { kw, category, sort, page, size, offset, onlyOn }
 * @returns {Promise<{list:Array,total:number}>} 商品与总数
 */
async function listGoods(opt) {
  const q = new URLSearchParams();
  const select = opt.category && opt.category !== '推荐'
    ? '*,gxh_category!inner(name)'
    : '*,gxh_category(name)';
  q.set('select', select);
  q.set('order', orderParam(opt.sort));
  q.set('limit', String(opt.size));
  q.set('offset', String(opt.offset !== undefined ? opt.offset : (opt.page - 1) * opt.size));
  if (opt.onlyOn) q.set('status', 'eq.1');
  if (opt.category && opt.category !== '推荐') q.set('gxh_category.name', 'eq.' + opt.category);
  if (opt.kw) {
    q.set('or', `(name.ilike.*${opt.kw}*,intro.ilike.*${opt.kw}*,tags.ilike.*${opt.kw}*,id.ilike.*${opt.kw}*)`);
  }
  const { data, total } = await req('gxh_goods?' + q.toString(), { count: true });
  return { list: (data || []).map(flatGoods), total: total || 0 };
}

/**
 * 查询全部商品（AI 提示词用）
 * @returns {Promise<Array<Object>>} 商品行
 */
async function listAllGoods() {
  const { data } = await req('gxh_goods?select=*,gxh_category(name)&order=id.asc');
  return (data || []).map(flatGoods);
}

/**
 * 按编号查询商品
 * @param {string} id - 商品编号
 * @returns {Promise<Object|null>} 商品行
 */
async function findGoods(id) {
  const { data } = await req(
    `gxh_goods?id=eq.${encodeURIComponent(id)}&select=*,gxh_category(name)&limit=1`);
  return data && data.length ? flatGoods(data[0]) : null;
}

/**
 * 按编号集合查询（保持入参顺序）
 * @param {Array<string>} ids - 商品编号
 * @returns {Promise<Array<Object>>} 商品行
 */
async function goodsByIds(ids) {
  const list = Array.isArray(ids) ? ids.filter(Boolean) : [];
  if (!list.length) return [];
  const { data } = await req(
    `gxh_goods?id=in.(${list.map(encodeURIComponent).join(',')})&select=*,gxh_category(name)`);
  const map = new Map((data || []).map(r => [r.id, flatGoods(r)]));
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
  const { data } = await req(
    `gxh_goods?category_id=eq.${categoryId}&id=neq.${encodeURIComponent(excludeId)}&status=eq.1` +
    `&order=sold.desc&limit=${limit}&select=*,gxh_category(name)`);
  return (data || []).map(flatGoods);
}

/**
 * 新增商品
 * @param {Object} d - 商品字段
 * @returns {Promise<Object|null>} 新增后的行
 */
async function createGoods(d) {
  const now = formatTime();
  const { data } = await req('gxh_goods', {
    method: 'POST',
    body: { ...d, created_at: now, updated_at: now }
  });
  return data && data.length ? flatGoods(data[0]) : null;
}

/**
 * 更新商品
 * @param {string} id - 商品编号
 * @param {Object} d - 商品字段
 * @returns {Promise<Object|null>} 更新后的行
 */
async function updateGoods(id, d) {
  await req(`gxh_goods?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: { ...d, updated_at: formatTime() }
  });
  return findGoods(id);
}

/**
 * 删除商品
 * @param {string} id - 商品编号
 * @returns {Promise<boolean>} 是否删除
 */
async function deleteGoods(id) {
  const { data } = await req(`gxh_goods?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
  return !!(data && data.length);
}

/**
 * 生成下一个商品编号
 * @returns {Promise<string>} 新编号
 */
async function nextGoodsId() {
  const { data } = await req("gxh_goods?select=id&id=like.G*");
  const max = (data || []).reduce((m, r) => Math.max(m, Number(String(r.id).slice(1)) || 0), 1000);
  return 'G' + (max + 1);
}

/**
 * 热销 Top N
 * @param {number} [limit=5] - 条数
 * @returns {Promise<Array<Object>>} 商品数组
 */
async function topGoods(limit = 5) {
  const { data } = await req(`gxh_goods?select=id,name,sold,price&order=sold.desc&limit=${limit}`);
  return data || [];
}

/**
 * 分类列表（带每个分类的商品数）
 * @param {Object} opt - { onlyOn, kw, page, size }
 * @returns {Promise<{list:Array,total:number}>} 分类与总数
 */
async function listCategories(opt = {}) {
  const q = new URLSearchParams();
  q.set('select', 'id,name,icon,sort,status,created_at,gxh_goods(count)');
  q.set('order', 'sort.asc,id.asc');
  if (opt.onlyOn) q.set('status', 'eq.1');
  if (opt.kw) q.set('name', 'ilike.*' + opt.kw + '*');
  if (opt.page) {
    q.set('limit', String(opt.size));
    q.set('offset', String((opt.page - 1) * opt.size));
  }
  const { data, total } = await req('gxh_category?' + q.toString(), { count: true });
  const list = (data || []).map(r => {
    const agg = Array.isArray(r.gxh_goods) && r.gxh_goods.length ? r.gxh_goods[0].count : 0;
    return { ...r, goods_count: agg || 0, gxh_goods: undefined };
  });
  return { list, total: total === null ? list.length : total };
}

/**
 * 按主键查分类
 * @param {number} id - 分类主键
 * @returns {Promise<Object|null>} 分类行
 */
async function findCategory(id) {
  const { data } = await req(`gxh_category?id=eq.${Number(id)}&limit=1`);
  return data && data.length ? data[0] : null;
}

/**
 * 按名称查分类
 * @param {string} name - 分类名
 * @returns {Promise<Object|null>} 分类行
 */
async function findCategoryByName(name) {
  const { data } = await req(`gxh_category?name=eq.${encodeURIComponent(name)}&limit=1`);
  return data && data.length ? data[0] : null;
}

/**
 * 新增分类
 * @param {Object} d - 分类字段
 * @returns {Promise<Object|null>} 新增后的行
 */
async function createCategory(d) {
  const { data } = await req('gxh_category', {
    method: 'POST', body: { ...d, created_at: formatTime() }
  });
  return data && data.length ? data[0] : null;
}

/**
 * 更新分类
 * @param {number} id - 分类主键
 * @param {Object} d - 分类字段
 * @returns {Promise<Object|null>} 更新后的行
 */
async function updateCategory(id, d) {
  await req(`gxh_category?id=eq.${Number(id)}`, { method: 'PATCH', body: d });
  return findCategory(id);
}

/**
 * 删除分类
 * @param {number} id - 分类主键
 * @returns {Promise<boolean>} 是否删除
 */
async function deleteCategory(id) {
  const { data } = await req(`gxh_category?id=eq.${Number(id)}`, { method: 'DELETE' });
  return !!(data && data.length);
}

/**
 * 统计分类下的商品数
 * @param {number} id - 分类主键
 * @returns {Promise<number>} 数量
 */
async function countGoodsInCategory(id) {
  const { total } = await req(`gxh_goods?category_id=eq.${Number(id)}&select=id&limit=1`, { count: true });
  return total || 0;
}

/**
 * 按用户名查用户
 * @param {string} username - 登录名
 * @returns {Promise<Object|null>} 用户行
 */
async function findUserByUsername(username) {
  const { data } = await req(`gxh_user?username=eq.${encodeURIComponent(username)}&limit=1`);
  return data && data.length ? data[0] : null;
}

/**
 * 按主键查用户
 * @param {number} id - 用户主键
 * @returns {Promise<Object|null>} 用户行
 */
async function findUserById(id) {
  const { data } = await req(`gxh_user?id=eq.${Number(id)}&limit=1`);
  return data && data.length ? data[0] : null;
}

/**
 * 新增用户
 * @param {Object} d - 用户字段
 * @returns {Promise<Object|null>} 新增后的行
 */
async function createUser(d) {
  const now = formatTime();
  const { data } = await req('gxh_user', {
    method: 'POST',
    body: {
      username: d.username, password_hash: d.password_hash, salt: d.salt,
      nickname: d.nickname, avatar: d.avatar, role: d.role || 'user',
      status: 1, created_at: now, last_login_at: now
    }
  });
  return data && data.length ? data[0] : null;
}

/**
 * 更新用户可编辑字段
 * @param {number} id - 用户主键
 * @param {Object} d - { nickname, avatar, role, status }
 * @returns {Promise<void>}
 */
async function updateUser(id, d) {
  const body = {};
  ['nickname', 'avatar', 'role', 'status'].forEach(k => {
    if (d[k] !== undefined) body[k] = d[k];
  });
  await req(`gxh_user?id=eq.${Number(id)}`, { method: 'PATCH', body });
}

/**
 * 更新密码哈希
 * @param {number} id - 用户主键
 * @param {string} hash - 新哈希
 * @param {string} salt - 新盐
 * @returns {Promise<void>}
 */
async function updatePassword(id, hash, salt) {
  await req(`gxh_user?id=eq.${Number(id)}`, {
    method: 'PATCH', body: { password_hash: hash, salt }
  });
}

/**
 * 记录登录时间
 * @param {number} id - 用户主键
 * @returns {Promise<void>}
 */
async function markLogin(id) {
  await req(`gxh_user?id=eq.${Number(id)}`, {
    method: 'PATCH', body: { last_login_at: formatTime() }
  });
}

/**
 * 删除用户
 * @param {number} id - 用户主键
 * @returns {Promise<boolean>} 是否删除
 */
async function deleteUser(id) {
  const { data } = await req(`gxh_user?id=eq.${Number(id)}`, { method: 'DELETE' });
  return !!(data && data.length);
}

/**
 * 用户分页列表
 * @param {Object} opt - { kw, page, size }
 * @returns {Promise<{list:Array,total:number}>} 用户与总数
 */
async function listUsers(opt) {
  const q = new URLSearchParams();
  q.set('select', 'id,username,nickname,avatar,role,status,created_at,last_login_at');
  q.set('order', 'id.desc');
  q.set('limit', String(opt.size));
  q.set('offset', String((opt.page - 1) * opt.size));
  if (opt.kw) q.set('or', `(username.ilike.*${opt.kw}*,nickname.ilike.*${opt.kw}*)`);
  const { data, total } = await req('gxh_user?' + q.toString(), { count: true });
  return { list: data || [], total: total || 0 };
}

/**
 * 清空某用户收藏
 * @param {number} userId - 用户主键
 * @returns {Promise<void>}
 */
async function clearFavoritesByUser(userId) {
  await req(`gxh_favorite?user_id=eq.${Number(userId)}`, { method: 'DELETE' });
}

/**
 * 清空某商品收藏
 * @param {string} goodsId - 商品编号
 * @returns {Promise<void>}
 */
async function clearFavoritesByGoods(goodsId) {
  await req(`gxh_favorite?goods_id=eq.${encodeURIComponent(goodsId)}`, { method: 'DELETE' });
}

/**
 * 签发 token
 * @param {{token:string,user_id:number,created_at:string,expires_at:string}} rec - 记录
 * @returns {Promise<void>}
 */
async function createToken(rec) {
  await req('gxh_token', { method: 'POST', body: rec });
}

/**
 * 查 token 对应用户（含有效期）
 * @param {string} token - 登录凭证
 * @returns {Promise<Object|null>} 用户行（已展开 user 字段）
 */
async function findTokenUser(token) {
  const { data } = await req(
    `gxh_token?token=eq.${encodeURIComponent(token)}` +
    '&select=token,expires_at,gxh_user(id,username,nickname,avatar,role,status)&limit=1');
  if (!data || !data.length) return null;
  const row = data[0];
  const u = row.gxh_user || {};
  return {
    token: row.token, expires_at: row.expires_at,
    id: u.id, username: u.username, nickname: u.nickname,
    avatar: u.avatar, role: u.role, status: u.status
  };
}

/**
 * 删除指定 token
 * @param {string} token - 登录凭证
 * @returns {Promise<void>}
 */
async function deleteToken(token) {
  await req(`gxh_token?token=eq.${encodeURIComponent(token)}`, { method: 'DELETE' });
}

/**
 * 删除某用户全部 token（可保留当前）
 * @param {number} userId - 用户主键
 * @param {string} [exceptToken] - 保留的 token
 * @returns {Promise<void>}
 */
async function deleteTokensByUser(userId, exceptToken) {
  const suffix = exceptToken ? `&token=neq.${encodeURIComponent(exceptToken)}` : '';
  await req(`gxh_token?user_id=eq.${Number(userId)}${suffix}`, { method: 'DELETE' });
}

/**
 * 清理过期 token
 * @param {number} userId - 用户主键
 * @returns {Promise<void>}
 */
async function purgeExpiredTokens(userId) {
  await req(`gxh_token?user_id=eq.${Number(userId)}&expires_at=lt.${encodeURIComponent(formatTime())}`,
    { method: 'DELETE' });
}

/**
 * 收藏商品
 * @param {number} userId - 用户主键
 * @param {string} goodsId - 商品编号
 * @returns {Promise<boolean>} 是否新增（重复收藏返回 false）
 */
async function addFavorite(userId, goodsId) {
  try {
    await req('gxh_favorite', {
      method: 'POST',
      body: { user_id: Number(userId), goods_id: String(goodsId), created_at: formatTime() }
    });
    return true;
  } catch (e) {
    if (/409|duplicate|unique/i.test(e.message)) return false;
    throw e;
  }
}

/**
 * 取消收藏
 * @param {number} userId - 用户主键
 * @param {string} goodsId - 商品编号
 * @returns {Promise<boolean>} 是否删除
 */
async function removeFavorite(userId, goodsId) {
  const { data } = await req(
    `gxh_favorite?user_id=eq.${Number(userId)}&goods_id=eq.${encodeURIComponent(goodsId)}`,
    { method: 'DELETE' });
  return !!(data && data.length);
}

/**
 * 收藏列表（含商品信息）
 * @param {number} userId - 用户主键
 * @returns {Promise<Array<Object>>} 收藏记录
 */
async function listFavorites(userId) {
  const { data } = await req(
    `gxh_favorite?user_id=eq.${Number(userId)}&select=goods_id,created_at,` +
    'gxh_goods(name,price,origin,icon,tags,sold,ship,gxh_category(name))&order=created_at.desc');
  return (data || []).map(r => {
    const g = r.gxh_goods || {};
    const cat = g.gxh_category || {};
    return {
      goods_id: r.goods_id, created_at: r.created_at, name: g.name, price: g.price,
      origin: g.origin, icon: g.icon, tags: g.tags, sold: g.sold, ship: g.ship,
      category: cat.name
    };
  });
}

/**
 * 新建 AI 会话
 * @param {string} title - 标题
 * @param {number} [userId=0] - 用户主键
 * @returns {Promise<Object|null>} 会话行
 */
async function createSession(title, userId = 0) {
  const now = formatTime();
  const { data } = await req('gxh_ai_session', {
    method: 'POST',
    body: {
      user_id: Number(userId) || 0,
      title: String(title || '新的对话').slice(0, 40),
      created_at: now, updated_at: now
    }
  });
  return data && data.length ? data[0] : null;
}

/**
 * 查询会话
 * @param {number} id - 会话主键
 * @returns {Promise<Object|null>} 会话行
 */
async function getSession(id) {
  const { data } = await req(`gxh_ai_session?id=eq.${Number(id)}&limit=1`);
  return data && data.length ? data[0] : null;
}

/**
 * 会话列表（附带消息条数与最后一句）
 * @param {number} [limit=20] - 条数
 * @param {number} [userId] - 限定用户
 * @returns {Promise<Array<Object>>} 会话数组
 */
async function listSessions(limit = 20, userId) {
  const uf = userId !== undefined && userId !== null && userId !== '' ? `&user_id=eq.${Number(userId)}` : '';
  const { data } = await req(
    `gxh_ai_session?select=*${uf}&order=updated_at.desc,id.desc&limit=${limit}`);
  const rows = data || [];
  if (!rows.length) return rows;
  const ids = rows.map(r => r.id).join(',');
  const { data: msgs } = await req(
    `gxh_ai_message?session_id=in.(${ids})&select=session_id,content,role,id&order=id.asc`);
  const bySession = new Map();
  (msgs || []).forEach(m => {
    if (!bySession.has(m.session_id)) bySession.set(m.session_id, []);
    bySession.get(m.session_id).push(m);
  });
  return rows.map(r => {
    const list = bySession.get(r.id) || [];
    return {
      ...r,
      msg_count: list.length,
      last_msg: list.length ? list[list.length - 1].content : null
    };
  });
}

/**
 * 删除会话及其消息
 * @param {number} id - 会话主键
 * @returns {Promise<boolean>} 是否删除
 */
async function removeSession(id) {
  await req(`gxh_ai_message?session_id=eq.${Number(id)}`, { method: 'DELETE' });
  const { data } = await req(`gxh_ai_session?id=eq.${Number(id)}`, { method: 'DELETE' });
  return !!(data && data.length);
}

/**
 * 追加消息并维护会话标题/更新时间
 * @param {number} sessionId - 会话主键
 * @param {'user'|'assistant'} role - 角色
 * @param {string} content - 内容
 * @param {Object} [extra] - { goods_ids, tokens }
 * @returns {Promise<Object|null>} 新消息行
 */
async function appendMessage(sessionId, role, content, extra = {}) {
  const now = formatTime();
  const { data } = await req('gxh_ai_message', {
    method: 'POST',
    body: {
      session_id: Number(sessionId), role, content: String(content || ''),
      goods_ids: Array.isArray(extra.goods_ids) ? extra.goods_ids.join(',') : '',
      tokens: Number(extra.tokens) || 0, created_at: now
    }
  });
  await req(`gxh_ai_session?id=eq.${Number(sessionId)}`, {
    method: 'PATCH', body: { updated_at: now }
  });
  if (role === 'user') {
    const { total } = await req(
      `gxh_ai_message?session_id=eq.${Number(sessionId)}&role=eq.user&select=id&limit=1`, { count: true });
    if (total === 1) {
      await req(`gxh_ai_session?id=eq.${Number(sessionId)}`, {
        method: 'PATCH', body: { title: String(content || '').slice(0, 40) }
      });
    }
  }
  return data && data.length ? data[0] : null;
}

/**
 * 会话历史消息
 * @param {number} sessionId - 会话主键
 * @param {number} [limit=20] - 条数
 * @returns {Promise<Array<Object>>} 消息数组（正序）
 */
async function listMessages(sessionId, limit = 20) {
  const { data } = await req(
    `gxh_ai_message?session_id=eq.${Number(sessionId)}&order=id.desc&limit=${limit}`);
  return (data || []).reverse().map(r => ({
    ...r, goods_ids: String(r.goods_ids || '').split(',').filter(Boolean)
  }));
}

/**
 * 写入大模型调用留证
 * @param {Object} rec - 留证内容
 * @returns {Promise<void>}
 */
async function logCall(rec) {
  await req('gxh_ai_call_log', {
    method: 'POST',
    body: {
      session_id: Number(rec.session_id) || 0, mode: rec.mode || 'real', model: rec.model || '',
      path: rec.path || '', prompt: rec.prompt || '', answer: rec.answer || '',
      tokens: Number(rec.tokens) || 0, elapsed_ms: Number(rec.elapsed_ms) || 0,
      created_at: formatTime()
    }
  });
}

/**
 * AI 维度统计
 * @returns {Promise<{sessions:number,messages:number,tokens:number,calls:number}>} 统计
 */
async function aiStats() {
  const [s, m, c] = await Promise.all([
    req('gxh_ai_session?select=id&limit=1', { count: true }),
    req('gxh_ai_message?select=id,tokens', { count: true }),
    req('gxh_ai_call_log?select=id&limit=1', { count: true })
  ]);
  const tokens = ((m.data) || []).reduce((n, r) => n + (r.tokens || 0), 0);
  return { sessions: s.total || 0, messages: m.total || 0, tokens, calls: c.total || 0 };
}

/**
 * 仪表盘统计
 * @returns {Promise<Object>} 统计结果
 */
async function statsOverview() {
  const [goods, cats, users, calls, catRows, top] = await Promise.all([
    req('gxh_goods?select=id&limit=1', { count: true }),
    req('gxh_category?select=id&limit=1', { count: true }),
    req('gxh_user?select=id&limit=1', { count: true }),
    req('gxh_ai_call_log?select=id&limit=1', { count: true }),
    listCategories({ onlyOn: false }),
    topGoods(5)
  ]);

  const byCategory = (catRows.list || []).map(c => ({ name: c.name, count: c.goods_count }));

  // 近 7 天逐日统计：每天一次 count 请求，结果为真实数据库统计
  const last7days = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const next = new Date(d.getTime() + 86400000);
    const nextDay = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`;
    const { total } = await req(
      `gxh_goods?created_at=gte.${encodeURIComponent(day + ' 00:00:00')}` +
      `&created_at=lt.${encodeURIComponent(nextDay + ' 00:00:00')}&select=id&limit=1`, { count: true });
    last7days.push({ date: day.slice(5), full: day, count: total || 0 });
  }

  const stat = await aiStats();
  return {
    counts: {
      goods: goods.total || 0, categories: cats.total || 0,
      users: users.total || 0, aiCalls: calls.total || 0
    },
    byCategory,
    last7days,
    topGoods: top,
    tokens: stat.tokens
  };
}

/**
 * 大模型调用留证分页列表
 * @param {Object} opt - { page, size }
 * @returns {Promise<{list:Array,total:number}>} 记录与总数
 */
async function listAiLogs(opt) {
  const { data, total } = await req(
    'gxh_ai_call_log?select=id,session_id,mode,model,path,tokens,elapsed_ms,created_at,prompt,answer' +
    `&order=id.desc&limit=${opt.size}&offset=${(opt.page - 1) * opt.size}`, { count: true });
  const list = (data || []).map(r => ({
    ...r,
    prompt_brief: String(r.prompt || '').slice(0, 160),
    answer_brief: String(r.answer || '').slice(0, 160),
    prompt: undefined,
    answer: undefined
  }));
  return { list, total: total || 0 };
}

/**
 * 查询单条调用留证
 * @param {number} id - 记录主键
 * @returns {Promise<Object|null>} 记录
 */
async function findAiLog(id) {
  const { data } = await req(`gxh_ai_call_log?id=eq.${Number(id)}&limit=1`);
  return data && data.length ? data[0] : null;
}

/**
 * 数据源连通性自检
 * @returns {Promise<{provider:string,ok:boolean,goods:number}>} 自检结果
 */
async function ping() {
  const { total } = await req('gxh_goods?select=id&limit=1', { count: true });
  return { provider: 'supabase', ok: true, goods: total || 0 };
}

module.exports = {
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
