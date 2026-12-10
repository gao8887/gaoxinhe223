/**
 * 姓名：gaoxinhe | 学号：24001010223 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4-Flash |
 * 提示词工程模块
 * 功能简介：统一维护 AI 导购客服的 system prompt 与结构化输出的 JSON 约定，
 *           由后端强制注入，前端无法覆盖，避免提示词被篡改。
 *           商品上下文来自仓库层（数据库实时数据），因此后台新增的商品会立刻出现在提示词里。
 */
const { getGoods } = require('./catalog');

/** 每次跟随问题附带进提示词的商品上下文条数上限，防止提示词过长 */
const GOODS_CONTEXT_LIMIT = 12;

/**
 * 把单个商品压成模型易读的一行文本
 * @param {Object} g - 商品对象
 * @returns {string} 形如 "G1001｜名称｜¥28｜百货｜卖点：…"
 */
function goodsLine(g) {
  return `${g.id}｜${g.name}｜¥${g.price}｜${g.category}｜卖点：${(g.tags || []).join('、')}｜${g.desc}`;
}

/**
 * 按关键词粗筛出与用户问题最相关的商品，作为提示词上下文
 * 说明：这是"轻量检索"，与 RAG 思路一致，只是检索手段为关键词匹配而非向量召回。
 * @param {string} question - 用户最新一句提问
 * @param {number} [limit=GOODS_CONTEXT_LIMIT] - 最多返回条数
 * @returns {Promise<Array<Object>>} 命中的商品数组
 */
async function pickGoods(question, limit = GOODS_CONTEXT_LIMIT) {
  const catalog = await getGoods();
  const q = String(question || '');
  const words = [...new Set(q.match(/[\u4e00-\u9fa5]{2,}/g) || [])];

  const scored = catalog.map(g => {
    const hay = g.name + g.category + (g.tags || []).join('') + g.desc;
    let score = 0;
    words.forEach(w => { if (hay.includes(w)) score += 1; });
    (g.tags || []).forEach(t => { if (q.includes(t.slice(0, 2))) score += 1; });
    return { g, score };
  }).sort((a, b) => b.score - a.score);

  const hits = scored.filter(s => s.score > 0).map(s => s.g);
  const pool = hits.length ? hits.concat(catalog.filter(g => !hits.includes(g))) : catalog;
  return pool.slice(0, limit);
}

/**
 * 构造普通对话的 system prompt
 * @param {Array<Object>} goods - 本次注入的商品上下文
 * @returns {string} system prompt 全文
 */
function buildSystemPrompt(goods) {
  return [
    '你是「拼多多 · AI 导购客服」，服务于本商城的顾客，身份是专业、耐心、口语化的购物顾问。',
    '',
    '【任务】根据顾客的问题，结合下方商品库，给出推荐、比价、使用建议或售后指引。',
    '',
    '【约束】',
    '1. 只能推荐商品库中真实存在的商品，禁止编造商品名、价格、销量与优惠。',
    '2. 回答不超过 150 字，口语化，不要罗列 Markdown 表格。',
    '3. 推荐商品时必须使用格式 [[商品编号]] 标注，例如 [[G1005]]，便于前端渲染商品卡片。',
    '4. 每次最多推荐 3 件商品；顾客问题与商品无关时，先简短回应，再引导回购物场景。',
    '5. 涉及价格以商品库为准；未标注的信息回答"详情页可以查看"。',
    '',
    '【商品库】（编号｜名称｜价格｜分类｜卖点｜简介）',
    ...goods.map(goodsLine),
    '',
    '【示例】',
    '顾客：冬天农村土狗怕冷，有什么能保暖的？',
    '回答：可以看看 [[G1005]] 加厚狗窝，60×50cm 带防潮垫，-10℃ 也能用，45 元包邮；如果狗要出门，[[G1001]] 防水寒衣 28 元也合适。'
  ].join('\n');
}

/**
 * 构造"结构化输出"的 system prompt（Harness Engineering 方向）
 * @param {Array<Object>} goods - 商品库
 * @returns {string} system prompt 全文
 */
function buildStructuredPrompt(goods) {
  return [
    '你是电商客服的意图解析引擎，只输出 JSON，不要输出任何解释文字、不要加代码块围栏。',
    '',
    '【输出 JSON 结构】',
    '{',
    '  "intent": "recommend | price | shipping | after_sale | chitchat",',
    '  "category": "食品 | 百货 | 男装 | 鞋包 | 水果 | 医药 | 无",',
    '  "budget": 数字或 null,',
    '  "goods_ids": ["商品编号", "最多3个"],',
    '  "reply": "给顾客看的口语化回答，不超过80字",',
    '  "confidence": 0到1之间的小数,',
    '  "need_review": true或false（当 confidence 小于 0.6 时为 true）',
    '}',
    '',
    '【商品库】（编号｜名称｜分类｜价格）',
    ...goods.map(g => `${g.id}｜${g.name}｜${g.category}｜¥${g.price}`),
    '',
    '【约束】',
    '1. 字段名、类型必须与上面完全一致，不能少字段、不能多字段。',
    '2. goods_ids 只能从上表挑选真实编号，严禁编造；确实无合适商品时才给空数组。',
    '3. 判断为推荐类（recommend / price）时，goods_ids 至少给 1 个。',
    '4. reply 面向顾客，不能出现"JSON""字段""编号"等术语。'
  ].join('\n');
}

module.exports = { GOODS_CONTEXT_LIMIT, buildSystemPrompt, buildStructuredPrompt, pickGoods, goodsLine };
