/**
 * 姓名：gaoxinhe | 学号：24001010223 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4-Flash |
 * 鉴权中间件与图形验证码
 * 功能简介：token 签发/校验、登录态中间件（requireAuth / requireAdmin）、4 位图形验证码。
 *           数据读写全部走仓库层，因此 SQLite（路径 A）与 Supabase（路径 B）都可用同一套逻辑。
 */
const repo = require('./repo');
const { makeToken } = require('./secret');
const { formatTime } = require('./util');

/** token 有效期（天） */
const TOKEN_DAYS = 7;

/** 验证码内存缓存：id -> { code, expireAt } */
const captchaStore = new Map();

/**
 * 计算 n 天后的时间字符串
 * @param {number} days - 天数
 * @returns {string} 格式化时间
 */
function daysLater(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return formatTime(d);
}

/**
 * 签发 token 并入库
 * @param {number} userId - 用户主键
 * @returns {Promise<string>} 新 token
 */
async function issueToken(userId) {
  const token = makeToken();
  await repo.createToken({
    token, user_id: Number(userId), created_at: formatTime(), expires_at: daysLater(TOKEN_DAYS)
  });
  await repo.purgeExpiredTokens(userId);
  return token;
}

/**
 * 从请求中提取 token（优先请求头 Authorization: Bearer xxx）
 * @param {Object} req - Express 请求对象
 * @returns {string} token，未携带时为空字符串
 */
function readToken(req) {
  const header = String(req.headers.authorization || '');
  if (header.startsWith('Bearer ')) return header.slice(7).trim();
  return String(req.query.token || (req.body && req.body.token) || '');
}

/**
 * 根据 token 查询用户（校验有效期与账号状态）
 * @param {string} token - 登录凭证
 * @returns {Promise<Object|null>} 用户对象
 */
async function userByToken(token) {
  if (!token) return null;
  const row = await repo.findTokenUser(token);
  if (!row) return null;
  if (row.expires_at < formatTime()) {
    await repo.deleteToken(token);
    return null;
  }
  if (Number(row.status) !== 1) return null;
  return {
    id: row.id, username: row.username, nickname: row.nickname,
    avatar: row.avatar, role: row.role, token: row.token
  };
}

/**
 * 可选登录态：有 token 就解析，没有也放行
 * @param {Object} req - 请求
 * @param {Object} res - 响应
 * @param {Function} next - 下一个中间件
 * @returns {Promise<void>}
 */
async function optionalAuth(req, res, next) {
  req.user = await userByToken(readToken(req));
  next();
}

/**
 * 强制登录：未登录或 token 失效统一返回 401
 * @param {Object} req - 请求
 * @param {Object} res - 响应
 * @param {Function} next - 下一个中间件
 * @returns {Promise<void>}
 */
async function requireAuth(req, res, next) {
  const user = await userByToken(readToken(req));
  if (!user) {
    return res.status(401).json({ code: 401, msg: '未登录或登录已过期，请重新登录', data: null });
  }
  req.user = user;
  next();
}

/**
 * 管理员校验：必须已登录且 role = admin
 * @param {Object} req - 请求
 * @param {Object} res - 响应
 * @param {Function} next - 下一个中间件
 * @returns {Promise<void>}
 */
async function requireAdmin(req, res, next) {
  const user = await userByToken(readToken(req));
  if (!user) {
    return res.status(401).json({ code: 401, msg: '未登录或登录已过期，请重新登录', data: null });
  }
  if (user.role !== 'admin') {
    return res.status(403).json({ code: 403, msg: '无权限：需要管理员账号', data: null });
  }
  req.user = user;
  next();
}

/**
 * 生成 4 位图形验证码
 * 说明：字符集去掉 0/O/1/I/l 等易混淆字符；每个字符在 SVG 中单独旋转，并叠加干扰线。
 * @returns {{id:string, code:string, svg:string}} 编号、答案与 SVG
 */
function createCaptcha() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i += 1) code += chars[Math.floor(Math.random() * chars.length)];

  const id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  captchaStore.set(id, { code, expireAt: Date.now() + 5 * 60 * 1000 });

  const colors = ['#e64398', '#2b6cff', '#17a673', '#f08c00'];
  const texts = code.split('').map((ch, i) => {
    const rotate = -18 + Math.floor(Math.random() * 36);
    const y = 26 + Math.floor(Math.random() * 6);
    return `<text x="${12 + i * 24}" y="${y}" font-size="28" font-family="Verdana,Arial" ` +
      `font-weight="700" fill="${colors[i % colors.length]}" ` +
      `transform="rotate(${rotate} ${14 + i * 24} ${y})">${ch}</text>`;
  }).join('');

  const lines = Array.from({ length: 4 }).map(() => {
    const y1 = Math.floor(Math.random() * 40);
    const y2 = Math.floor(Math.random() * 40);
    return `<line x1="0" y1="${y1}" x2="104" y2="${y2}" stroke="#d9d9d9" stroke-width="1" />`;
  }).join('');

  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="104" height="40" viewBox="0 0 104 40">' +
    `<rect width="104" height="40" rx="6" fill="#f7f7f7" />${lines}${texts}</svg>`;

  const now = Date.now();
  for (const [k, v] of captchaStore) if (v.expireAt < now) captchaStore.delete(k);

  return { id, code, svg };
}

/**
 * 校验验证码（一次性使用）
 * @param {string} id - 验证码编号
 * @param {string} input - 用户输入
 * @returns {boolean} 是否正确
 */
function checkCaptcha(id, input) {
  const item = captchaStore.get(String(id || ''));
  if (!item) return false;
  captchaStore.delete(String(id));
  if (item.expireAt < Date.now()) return false;
  return item.code.toLowerCase() === String(input || '').trim().toLowerCase();
}

module.exports = {
  issueToken, userByToken, readToken, optionalAuth, requireAuth, requireAdmin,
  createCaptcha, checkCaptcha, TOKEN_DAYS
};
