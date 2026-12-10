/**
 * 姓名：gaoxinhe | 学号：24001010223 |
 * 时间：2026-12-06 | 大模型：DeepSeek-V4-Flash |
 * 离线模拟回复模块（LLM_MOCK=1 时启用）
 * 功能简介：在没有配置真实 API Key 的环境下，用规则匹配生成"格式与真实调用完全一致"的回复，
 *           用于本地联调、页面截图与自动化测试；不消耗任何模型额度。
 * 注意：本模块只在 demo 演示时使用，正式提交/考核必须切换 LLM_MOCK=0 真实调用大模型。
 */
const { GOODS_CATALOG } = require('../../catalog');
const { pickGoods } = require('./prompts');

const CATEGORY_WORDS = {
  食品: ['食品', '零食', '吃', '面包', '牛奶', '小鱼干', '屯粮'],
  百货: ['百货', '家居', '狗窝', '挂钩', '净水器', '坐垫', '手机壳', '显卡', '代打', '狗', '宠物', '保暖'],
  男装: ['男装', '卫衣', '冲锋衣', '衣服', '外套', '送男生', '送礼'],
  鞋包: ['鞋包', '鞋', '背包', '电脑包'],
  水果: ['水果', '橙', '苹果', '蓝莓', '脐橙', '划算', '比价'],
  医药: ['医药', '口罩', '耳塞', '洗面奶', '护肤']
};

/**
 * 领域同义词 → 商品编号 的映射
 * 说明：补足"冬天/怕冷/宿舍"这类口语词与商品的语义距离，
 *       属于轻量语义检索，真实项目中由向量检索（RAG）承担这一职责。
 */
const SYNONYM_GOODS = [
  { words: ['狗', '土狗', '狗狗', '宠物', '怕冷', '保暖', '冬天', '冬季', '寒'], ids: ['G1005', 'G1001'] },
  { words: ['屯粮', '宿舍', '零食', '吃', '饿', '囤货'], ids: ['G1006', 'G1007', 'G1008'] },
  { words: ['水果', '橙', '苹果', '蓝莓', '划算', '比价'], ids: ['G1014', 'G1016', 'G1015'] },
  { words: ['送男生', '送礼', '礼物', '男生', '男朋友'], ids: ['G1010', 'G1013', 'G1009'] },
  { words: ['鞋', '白鞋', '小白鞋', '男鞋'], ids: ['G1011', 'G1012'] },
  { words: ['耳塞', '睡眠', '噪音', '宿舍'], ids: ['G1018'] },
  { words: ['口罩', '防护'], ids: ['G1017'] },
  { words: ['洗面奶', '护肤', '洁面'], ids: ['G1019'] },
  { words: ['手机壳', 'iqoo'], ids: ['G1020'] },
  { words: ['显卡', '电脑', '电竞'], ids: ['G1021'] },
  { words: ['代打', '上分', '王者'], ids: ['G1022'] },
  { words: ['背包', '通勤', '电脑包'], ids: ['G1013'] },
  { words: ['挂钩', '卫生间', '厨房'], ids: ['G1002'] },
  { words: ['净水器', '喝水', '水质'], ids: ['G1003'] },
  { words: ['坐垫', '久坐', '椅子'], ids: ['G1004'] }
];


/**
 * 从问句中推测分类
 * @param {string} q - 用户问句
 * @returns {string} 分类名，识别不到时返回"无"
 */
function guessCategory(q) {
  for (const [cat, words] of Object.entries(CATEGORY_WORDS)) {
    if (words.some(w => q.includes(w))) return cat;
  }
  return '无';
}

/**
 * 从问句中解析预算上限
 * @param {string} q - 用户问句
 * @returns {number|null} 预算金额，解析不到时返回 null
 */
function guessBudget(q) {
  const patterns = [
    /(\d+(?:\.\d+)?)\s*(?:元|块|rmb)/i,
    /(\d+(?:\.\d+)?)\s*以内/,
    /预算\s*(\d+(?:\.\d+)?)/,
    /(\d+(?:\.\d+)?)\s*以下/
  ];
  for (const re of patterns) {
    const m = q.match(re);
    if (m) return Number(m[1]);
  }
  return null;
}

/**
 * 按领域同义词召回商品
 * @param {string} q - 用户问句
 * @returns {Array<Object>} 命中的商品数组（按命中顺序）
 */
function recallGoods(q) {
  const ids = [];
  SYNONYM_GOODS.forEach(rule => {
    if (rule.words.some(w => q.includes(w))) {
      rule.ids.forEach(id => { if (!ids.includes(id)) ids.push(id); });
    }
  });
  return ids.map(id => GOODS_CATALOG.find(g => g.id === id)).filter(Boolean);
}

/**
 * 生成模拟的对话回复
 * @param {Array<{role:string,content:string}>} messages - 完整消息数组（含 system / user / assistant）
 * @returns {{text:string, usage:Object}} 回复文本与 Token 估算
 */
function mockChat(messages) {
  const lastUser = [...messages].reverse().find(m => m.role === 'user');
  const question = lastUser ? lastUser.content : '';
  const category = guessCategory(question);
  const budget = guessBudget(question);

  // 先用领域同义词召回，再用关键词兜底
  let pool = recallGoods(question);
  if (!pool.length) pool = pickGoods(question, 30);
  if (category !== '无' && pool.length) {
    const inCat = pool.filter(g => g.category === category);
    if (inCat.length) pool = inCat;
  }
  if (budget !== null) {
    const inBudget = pool.filter(g => g.price <= budget);
    if (inBudget.length) pool = inBudget;
  }
  if (!pool.length) pool = GOODS_CATALOG.slice(0, 3);

  const top = pool.slice(0, 3);
  let text;
  if (!question) {
    text = '您好，我是拼多多 AI 导购小拼～想看什么类目？水果、百货、男装都能帮您挑。';
  } else if (top.length === 1) {
    text = `您说的这类，我更推荐 [[${top[0].id}]] ${top[0].name}，补贴价 ¥${top[0].price}，` +
      `${top[0].tags[0]}，${top[0].ship}。`;
  } else {
    const items = top.map(g => `[[${g.id}]] ${g.name}（¥${g.price}，${g.tags[0]}）`).join('；');
    text = `按您的要求，这几件比较合适：${items}。` +
      (budget !== null ? `都在 ¥${budget} 预算内，` : '') +
      '需要我帮您对比哪一项？';
  }

  const usage = {
    prompt_tokens: messages.reduce((n, m) => n + String(m.content).length, 0),
    completion_tokens: text.length,
    total_tokens: messages.reduce((n, m) => n + String(m.content).length, 0) + text.length,
    mock: true
  };
  return { text, usage };
}

/**
 * 生成模拟的结构化 JSON 回复
 * @param {string} question - 用户问句
 * @returns {{json:Object, usage:Object}} 结构化对象与 Token 估算
 */
function mockStructured(question) {
  const category = guessCategory(question);
  const budget = guessBudget(question);
  let pool = recallGoods(question);
  if (!pool.length) pool = pickGoods(question, 30);
  if (category !== '无' && pool.length) {
    const inCat = pool.filter(g => g.category === category);
    if (inCat.length) pool = inCat;
  }
  if (budget !== null) {
    const inBudget = pool.filter(g => g.price <= budget);
    if (inBudget.length) pool = inBudget;
  }
  if (!pool.length) pool = GOODS_CATALOG.slice(0, 3);
  const ids = pool.slice(0, 3).map(g => g.id);

  let intent = 'recommend';
  if (/发货|快递|多久|什么时候到/.test(question)) intent = 'shipping';
  else if (/退|换|售后|赔/.test(question)) intent = 'after_sale';
  else if (/多少钱|价格|便宜|预算|贵/.test(question)) intent = 'price';
  else if (!question.trim()) intent = 'chitchat';

  const reply = intent === 'shipping'
    ? '现货商品 48 小时内发出，水果类走冷链 48 小时送达。'
    : intent === 'after_sale'
      ? '支持七天无理由，水果坏果包赔，申请后客服会优先处理。'
      : `为您挑了 ${ids.length} 件，价格都在预算内，可以点开卡片看详情。`;

  const json = {
    intent,
    category,
    budget,
    goods_ids: ids,
    reply,
    confidence: intent === 'recommend' ? 0.92 : 0.87,
    need_review: false
  };
  return {
    json,
    usage: { prompt_tokens: question.length * 2, completion_tokens: 120, total_tokens: question.length * 2 + 120, mock: true }
  };
}

module.exports = { mockChat, mockStructured, guessCategory, guessBudget };
