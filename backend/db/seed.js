/**
 * 姓名：gaoxinhe | 学号：24001010223 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4-Flash |
 * 测试数据初始化脚本
 * 功能简介：建表后写入分类、商品、用户、收藏、AI 会话与调用日志等演示数据，
 *           数据量与字段覆盖前台的列表/详情/搜索与后台的三个实体管理。
 * 说明：商品基础信息复用项目根目录 catalog.js（与 AI 提示词共用同一份商品库），
 *       这里补充库存、详情正文、上架时间等后台管理字段。
 */
const { GOODS_CATALOG } = require('../../catalog');
const { hashPassword } = require('../lib/secret');

/**
 * 补零
 * @param {number} n - 数字
 * @returns {string} 两位字符串
 */
const pad = n => String(n).padStart(2, '0');

/**
 * 生成 "YYYY-MM-DD HH:mm:ss"
 * @param {Date} d - 日期对象
 * @returns {string} 格式化时间
 */
function fmt(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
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

/** 分类定义：名称、图标、排序 */
const CATEGORIES = [
  { name: '推荐', icon: '🔥', sort: 1 },
  { name: '食品', icon: '🍞', sort: 2 },
  { name: '百货', icon: '🧺', sort: 3 },
  { name: '男装', icon: '👕', sort: 4 },
  { name: '鞋包', icon: '👟', sort: 5 },
  { name: '水果', icon: '🍊', sort: 6 },
  { name: '医药', icon: '💊', sort: 7 }
];

/**
 * 构造商品详情正文（详情页内容必须多于列表页，这里给出规格、包装、售后三段）
 * @param {Object} g - catalog 中的商品
 * @returns {string} 多段正文，段落间用 \n 分隔
 */
function buildDetail(g) {
  const save = Math.round((1 - g.price / g.origin) * 100);
  return [
    `【商品编号】${g.id}　【所属分类】${g.category}　【补贴力度】已补 ${save}%`,
    `【商品卖点】${g.tags.join('、')}。${g.desc}`,
    `【规格参数】品牌：拼好货自营仓；发货地：华东仓（浙江义乌）；` +
      `保质/质保：按品类标准执行；包装：独立包装 + 防压外箱；重量以实际称重为准。`,
    `【发货与售后】${g.ship}；支持 7 天无理由退换，运费险已赠送；` +
      `坏果、破损、漏发可在订单页一键申请，客服 30 分钟内响应。`,
    `【温馨提示】页面价格为补贴后到手价，实际支付以提交订单页为准；` +
      `如遇库存不足，系统会自动为您推荐同款替代商品。`
  ].join('\n');
}

/**
 * 写入全部测试数据
 * @param {{db:Object, all:Function, get:Function, run:Function}} conn - 数据库连接与查询方法
 * @returns {void}
 */
module.exports = function seed({ all, get, run }) {
  const now = fmt(new Date());

  // ---------- 1. 分类 ----------
  const catSql = 'INSERT INTO gxh_category (name, icon, sort, status, created_at) VALUES (?, ?, ?, 1, ?)';
  CATEGORIES.forEach(c => run(catSql, [c.name, c.icon, c.sort, now]));

  const catRows = all('SELECT id, name FROM gxh_category');
  /** 分类名 -> 主键 */
  const catId = {};
  catRows.forEach(r => { catId[r.name] = r.id; });

  // ---------- 2. 商品 ----------
  const goodsSql =
    'INSERT INTO gxh_goods (id, name, price, origin, category_id, icon, tags, sold, ship, stock, ' +
    'intro, detail, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,1,?,?)';

  GOODS_CATALOG.forEach((g, i) => {
    // 把"1.7万"这类展示文案换算成数字，便于后台按销量排序
    const soldNum = String(g.sold).includes('万')
      ? Math.round(parseFloat(g.sold) * 10000)
      : Number(g.sold) || 0;
    // 上架时间分散在最近 7 天，仪表盘"近 7 天新增商品"折线才有真实起伏
    const created = daysAgo(i % 7, 9 + (i % 8), (i * 7) % 60);
    run(goodsSql, [
      g.id, g.name, g.price, g.origin, catId[g.category], g.icon, g.tags.join(','),
      soldNum, g.ship, 80 + ((i * 13) % 400),
      g.desc, buildDetail(g), created, created
    ]);
  });

  // ---------- 3. 用户（1 管理员 + 2 普通用户） ----------
  const userSql =
    'INSERT INTO gxh_user (username, password_hash, salt, nickname, avatar, role, status, ' +
    'created_at, last_login_at) VALUES (?,?,?,?,?,?,1,?,?)';

  const admin = hashPassword('Gxh@2026');
  run(userSql, ['gxh_admin', admin.password_hash, admin.salt, '店铺管理员', '🧑‍💼', 'admin',
    daysAgo(20, 9, 0), daysAgo(0, 8, 30)]);

  const u1 = hashPassword('Gxh@123456');
  run(userSql, ['gxh_gaoxinhe', u1.password_hash, u1.salt, '高薪和', '🐶', 'user',
    daysAgo(6, 20, 12), daysAgo(0, 9, 5)]);

  const u2 = hashPassword('Gxh@123456');
  run(userSql, ['gxh_bianning', u2.password_hash, u2.salt, '卞宁', '🐱', 'user',
    daysAgo(4, 15, 40), daysAgo(1, 19, 22)]);

  // ---------- 4. 收藏 ----------
  const favSql = 'INSERT INTO gxh_favorite (user_id, goods_id, created_at) VALUES (?,?,?)';
  const favGoods = ['G1005', 'G1006', 'G1014', 'G1018', 'G1021'];
  favGoods.forEach((gid, i) => run(favSql, [2, gid, daysAgo(3 - (i % 3), 21, i * 5)]));

  // ---------- 5. AI 会话与消息 ----------
  const sessSql = 'INSERT INTO gxh_ai_session (user_id, title, created_at, updated_at) VALUES (?,?,?,?)';
  run(sessSql, [2, '冬天农村土狗怕冷，有什么保暖的？', daysAgo(2, 14, 20), daysAgo(2, 14, 21)]);
  run(sessSql, [2, '50元以内的宿舍屯粮推荐', daysAgo(1, 16, 3), daysAgo(1, 16, 4)]);

  const msgSql =
    'INSERT INTO gxh_ai_message (session_id, role, content, goods_ids, tokens, created_at) VALUES (?,?,?,?,?,?)';
  run(msgSql, [1, 'user', '冬天农村土狗怕冷，有什么保暖的？', '', 0, daysAgo(2, 14, 20)]);
  run(msgSql, [1, 'assistant',
    '农村院子里的土狗过冬，关键是挡风 + 隔潮。给你挑了两件：加厚狗窝底下有防潮垫，' +
    '-10℃ 也能用；再加一件防水寒衣，雨雪天出门不怕湿。',
    'G1005,G1001', 412, daysAgo(2, 14, 21)]);
  run(msgSql, [2, 'user', '50元以内的宿舍屯粮推荐', '', 0, daysAgo(1, 16, 3)]);
  run(msgSql, [2, 'assistant',
    '宿舍屯粮优先选独立小包、常温能放的：劲仔小鱼干 20 包 ¥19.9，饿了撕一包就行；' +
    '手撕吐司 1kg ¥24.8，需要冷链，收到尽快吃；纯牛奶整箱 ¥49.9 刚好卡在预算内。',
    'G1006,G1007,G1008', 468, daysAgo(1, 16, 4)]);

  // ---------- 6. 大模型调用留证 ----------
  const logSql =
    'INSERT INTO gxh_ai_call_log (session_id, mode, model, path, prompt, answer, tokens, ' +
    'elapsed_ms, created_at) VALUES (?,?,?,?,?,?,?,?,?)';
  run(logSql, [1, 'real', 'deepseek-ai/DeepSeek-V4-Flash', '/api/ai/chat',
    '【system】你是拼多多 AI 导购…（商品库上下文 12 条）\n【user】冬天农村土狗怕冷，有什么保暖的？',
    '农村院子里的土狗过冬，关键是挡风 + 隔潮…[[G1005]][[G1001]]', 412, 2860, daysAgo(2, 14, 21)]);
  run(logSql, [2, 'real', 'deepseek-ai/DeepSeek-V4-Flash', '/api/ai/recommend',
    '【system】你是结构化解析器…（JSON 结构约定）\n【user】50元以内的宿舍屯粮推荐',
    '{"intent":"recommend","category":"食品","budget":50,"goods_ids":["G1006","G1007","G1008"]}', 468, 3120, daysAgo(1, 16, 4)]);

  console.log('[seed] 分类 %d 条、商品 %d 条、用户 3 条、收藏 5 条、AI 会话 2 条',
    CATEGORIES.length, GOODS_CATALOG.length);
};
