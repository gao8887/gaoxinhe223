/**
 * MySQL 测试数据初始化
 * 功能简介：建表后写入分类、商品、用户、token、收藏、AI 会话、消息与调用留证，
 *           每张表不少于 8 条有业务意义的数据（商品 22 条、用户 8 条等）。
 * 姓名：gaoxinhe | 学号：24001010223 | 时间：2026-12-07 | 大模型：DeepSeek-V4-Flash
 * 说明：商品基础信息复用项目根目录 catalog.js（与 AI 提示词共用同一份商品库）。
 */
const { GOODS_CATALOG } = require('../../catalog');
const { hashPassword } = require('../lib/secret');

/**
 * 生成 "YYYY-MM-DD HH:mm:ss"
 * @param {Date} d - 日期
 * @returns {string} 格式化时间
 */
function fmt(d) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ` +
    `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

/**
 * 生成"若干天前"的时间字符串
 * @param {number} days - 距今天数
 * @param {number} [hour=10] - 小时
 * @param {number} [minute=0] - 分钟
 * @returns {string} 格式化时间
 */
function daysAgo(days, hour = 10, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  return fmt(d);
}

/** 分类定义：名称、图标、排序 —— 共 8 个 */
const CATEGORIES = [
  { name: '推荐', icon: '🔥', sort: 1 },
  { name: '食品', icon: '🍞', sort: 2 },
  { name: '百货', icon: '🧺', sort: 3 },
  { name: '男装', icon: '👕', sort: 4 },
  { name: '鞋包', icon: '👟', sort: 5 },
  { name: '水果', icon: '🍊', sort: 6 },
  { name: '医药', icon: '💊', sort: 7 },
  { name: '数码', icon: '💻', sort: 8 }
];

/** 用户定义：用户名、昵称、头像、角色 —— 共 8 个（1 管理员 + 7 普通用户） */
const USERS = [
  { username: 'gxh_admin', nickname: '店铺管理员', avatar: '🧑‍💼', role: 'admin' },
  { username: 'gxh_gaoxinhe', nickname: '高薪和', avatar: '🐶', role: 'user' },
  { username: 'gxh_bianning', nickname: '卞宁', avatar: '🐱', role: 'user' },
  { username: 'gxh_huzhengkai', nickname: '胡正凯', avatar: '🐼', role: 'user' },
  { username: 'gxh_kangyu', nickname: '康宇', avatar: '🐨', role: 'user' },
  { username: 'gxh_liuyuxin', nickname: '刘宇欣', avatar: '🦊', role: 'user' },
  { username: 'gxh_wangzhe', nickname: '王喆', avatar: '🐯', role: 'user' },
  { username: 'gxh_chenxin', nickname: '陈欣', avatar: '🐰', role: 'user' }
];

/**
 * 构造商品详情正文
 * @param {Object} g - 商品对象
 * @returns {string} 多段正文
 */
function buildDetail(g) {
  const save = Math.round((1 - g.price / g.origin) * 100);
  return [
    `【商品编号】${g.id}　【所属分类】${g.category}　【补贴力度】已补 ${save}%`,
    `【商品卖点】${g.tags.join('、')}。${g.desc}`,
    '【规格参数】品牌：拼好货自营仓；发货地：华东仓（浙江义乌）；包装：独立包装 + 防压外箱。',
    `【发货与售后】${g.ship}；支持 7 天无理由退换，运费险已赠送。`,
    '【温馨提示】页面价格为补贴后到手价，实际支付以提交订单页为准。'
  ].join('\n');
}

/**
 * 写入全部测试数据
 * @param {{all:Function,get:Function,run:Function}} db - 原始查询方法
 * @returns {Promise<void>}
 */
module.exports = async function seed({ all, get, run }) {
  // ---------- 1. 分类（8 条） ----------
  for (const c of CATEGORIES) {
    await run('INSERT INTO gxh_category (name, icon, sort, status, created_at) VALUES (?,?,?,1,?)',
      [c.name, c.icon, c.sort, daysAgo(30, 9, 0)]);
  }
  const catRows = await all('SELECT id, name FROM gxh_category');
  const catId = {};
  catRows.forEach(r => { catId[r.name] = r.id; });

  // ---------- 2. 商品（22 条） ----------
  for (let i = 0; i < GOODS_CATALOG.length; i += 1) {
    const g = GOODS_CATALOG[i];
    const soldNum = String(g.sold).includes('万')
      ? Math.round(parseFloat(g.sold) * 10000)
      : Number(g.sold) || 0;
    const created = daysAgo(i % 7, 9 + (i % 8), (i * 7) % 60);
    await run(
      'INSERT INTO gxh_goods (id, name, price, origin, category_id, icon, tags, sold, ship, stock, ' +
      'intro, detail, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,1,?,?)',
      [g.id, g.name, g.price, g.origin, catId[g.category], g.icon, g.tags.join(','),
        soldNum, g.ship, 80 + ((i * 13) % 400), g.desc, buildDetail(g), created, created]);
  }

  // ---------- 3. 用户（8 条） ----------
  const userId = {};
  for (let i = 0; i < USERS.length; i += 1) {
    const u = USERS[i];
    const plain = u.role === 'admin' ? 'Gxh@2026' : 'Gxh@123456';
    const h = hashPassword(plain);
    await run(
      'INSERT INTO gxh_user (username, password_hash, salt, nickname, avatar, role, status, ' +
      'created_at, last_login_at) VALUES (?,?,?,?,?,?,1,?,?)',
      [u.username, h.password_hash, h.salt, u.nickname, u.avatar, u.role,
        daysAgo(20 - i, 9, i * 3), daysAgo(i % 4, 8 + i % 10, i * 5)]);
    userId[u.username] = (await get('SELECT id FROM gxh_user WHERE username = ?', [u.username])).id;
  }

  // ---------- 4. 登录态 token（8 条） ----------
  for (let i = 0; i < USERS.length; i += 1) {
    const token = (i + 1).toString(16).padStart(2, '0').repeat(24).slice(0, 48);
    await run('INSERT INTO gxh_token (token, user_id, created_at, expires_at) VALUES (?,?,?,?)',
      [token, userId[USERS[i].username], daysAgo(i % 3, 8, i), daysAgo(-7 - (i % 3), 8, i)]);
  }

  // ---------- 5. 收藏（10 条） ----------
  const favPlan = [
    ['gxh_gaoxinhe', 'G1005'], ['gxh_gaoxinhe', 'G1006'], ['gxh_gaoxinhe', 'G1014'],
    ['gxh_gaoxinhe', 'G1018'], ['gxh_gaoxinhe', 'G1021'],
    ['gxh_bianning', 'G1008'], ['gxh_bianning', 'G1011'],
    ['gxh_huzhengkai', 'G1009'], ['gxh_huzhengkai', 'G1015'],
    ['gxh_kangyu', 'G1017']
  ];
  for (let i = 0; i < favPlan.length; i += 1) {
    const [u, gid] = favPlan[i];
    await run('INSERT INTO gxh_favorite (user_id, goods_id, created_at) VALUES (?,?,?)',
      [userId[u], gid, daysAgo(i % 5, 20, i * 4)]);
  }

  // ---------- 6. AI 会话（8 条） ----------
  const sessionPlan = [
    '冬天农村土狗怕冷，有什么保暖的？',
    '50元以内的宿舍屯粮推荐',
    '送男生朋友什么礼物好，预算300',
    '有没有适合办公室久坐的坐垫',
    '水果哪个划算，想囤一点',
    '口罩和耳塞一起买有优惠吗',
    '显卡能装进小机箱吗',
    '白鞋脏了怎么洗'
  ];
  for (let i = 0; i < sessionPlan.length; i += 1) {
    await run(
      'INSERT INTO gxh_ai_session (user_id, title, created_at, updated_at) VALUES (?,?,?,?)',
      [userId[['gxh_gaoxinhe', 'gxh_bianning', 'gxh_huzhengkai'][i % 3]],
        sessionPlan[i], daysAgo(6 - (i % 6), 14, i * 5), daysAgo(6 - (i % 6), 14, i * 5 + 1)]);
  }

  // ---------- 7. AI 消息（16 条，每个会话一问一答） ----------
  const answers = [
    '农村院子里的土狗过冬，关键是挡风 + 隔潮。推荐 [[G1005]] 加厚狗窝（带防潮垫，-10℃ 可用）和 [[G1001]] 防水寒衣。',
    '宿舍屯粮优先独立小包、常温可放：[[G1006]] 小鱼干 ¥19.9、[[G1007]] 手撕吐司 ¥24.8、[[G1008]] 纯牛奶 ¥49.9，都在 50 元内。',
    '300 元预算送男生，[[G1013]] 通勤双肩包 ¥99 实用，[[G1010]] 三合一冲锋衣 ¥268 更有分量。',
    '久坐推荐 [[G1004]] 记忆棉坐垫 ¥39.9，5cm 加厚、外套可拆洗，办公室和宿舍都能用。',
    '水果里 [[G1014]] 赣南脐橙 5 斤 ¥29.9 最划算，[[G1016]] 冰糖心苹果 10 斤 ¥35.8 适合整箱囤。',
    '可以一起下单：[[G1017]] 外科口罩 100 只 ¥15.9 + [[G1018]] 耳塞 30 对 ¥12.9，都包邮。',
    '[[G1021]] RTX3050 是双风扇短卡，长度约 24cm，小机箱建议先量一下显卡位再下单。',
    '[[G1011]] 小白鞋是头层牛皮，脏了用软毛刷 + 中性洗涤剂轻刷，别机洗，阴干就行。'
  ];
  for (let i = 0; i < 8; i += 1) {
    const sid = i + 1;
    await run(
      'INSERT INTO gxh_ai_message (session_id, role, content, goods_ids, tokens, created_at) VALUES (?,?,?,?,?,?)',
      [sid, 'user', sessionPlan[i], '', 0, daysAgo(6 - (i % 6), 14, i * 5)]);
    const ids = (answers[i].match(/\[\[([A-Z]\d{4})\]\]/g) || []).map(t => t.replace(/[[\]]/g, '')).join(',');
    await run(
      'INSERT INTO gxh_ai_message (session_id, role, content, goods_ids, tokens, created_at) VALUES (?,?,?,?,?,?)',
      [sid, 'assistant', answers[i], ids, 320 + i * 17, daysAgo(6 - (i % 6), 14, i * 5 + 1)]);
  }

  // ---------- 8. 大模型调用留证（8 条） ----------
  for (let i = 0; i < 8; i += 1) {
    await run(
      'INSERT INTO gxh_ai_call_log (session_id, mode, model, path, prompt, answer, tokens, elapsed_ms, created_at) ' +
      'VALUES (?,?,?,?,?,?,?,?,?)',
      [i + 1, 'real', 'deepseek-ai/DeepSeek-V4-Flash',
        i % 2 === 0 ? '/api/ai/chat' : '/api/ai/recommend',
        `【system】你是拼多多 AI 导购客服…（商品库上下文 12 条）\n【user】${sessionPlan[i]}`,
        answers[i], 320 + i * 17, 2400 + i * 130, daysAgo(6 - (i % 6), 14, i * 5 + 1)]);
  }

  console.log('[seed] 分类 %d、商品 %d、用户 %d、token %d、收藏 %d、会话 %d、消息 16、留证 8',
    CATEGORIES.length, GOODS_CATALOG.length, USERS.length, USERS.length, favPlan.length, sessionPlan.length);
};
