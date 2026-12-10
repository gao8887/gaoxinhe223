/**
 * 姓名：gaoxinhe | 学号：24001010223 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4-Flash |
 * 接口自测脚本
 * 功能简介：按顺序调用健康检查、商品、对话、结构化输出与会话接口，把结果打印到终端，
 *           用于验证全链路是否可用（不依赖浏览器）。
 * 用法：node tools/test-api.js [baseUrl]
 */
const base = process.argv[2] || 'http://127.0.0.1:8223';

/**
 * 发起 POST 请求并打印结果
 * @param {string} path - 接口路径
 * @param {Object} body - 请求体
 * @returns {Promise<Object>} 解析后的 JSON
 */
async function post(path, body) {
  const resp = await fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const json = await resp.json();
  console.log(`\n=== POST ${path} ===`);
  console.log(JSON.stringify(json, null, 2));
  return json;
}

/**
 * 发起 GET 请求并打印结果
 * @param {string} path - 接口路径
 * @returns {Promise<Object>} 解析后的 JSON
 */
async function get(path) {
  const resp = await fetch(base + path);
  const json = await resp.json();
  console.log(`\n=== GET ${path} ===`);
  console.log(JSON.stringify(json, null, 2).slice(0, 1200));
  return json;
}

(async () => {
  const health = await get('/api/health');
  const goods = await get('/api/goods');
  console.log('商品总数：', goods.data.total);

  const chat1 = await post('/api/ai/chat', {
    messages: [{ role: 'user', content: '冬天农村土狗怕冷，有什么保暖的？' }],
    stream: false
  });
  console.log('\n[结论] 回复商品：', chat1.data.goods.map(g => g.id + ' ' + g.name).join(' | '));

  const chat2 = await post('/api/ai/chat', {
    session_id: chat1.data.session_id,
    messages: [
      { role: 'user', content: '冬天农村土狗怕冷，有什么保暖的？' },
      { role: 'assistant', content: chat1.data.reply },
      { role: 'user', content: '那个狗窝多少钱？' }
    ],
    stream: false
  });
  console.log('\n[结论] 多轮追问：', chat2.data.reply);

  const rec = await post('/api/ai/recommend', { question: '50元以内的宿舍屯粮推荐' });
  console.log('\n[结论] 结构化：', JSON.stringify({
    intent: rec.data.intent, category: rec.data.category, budget: rec.data.budget,
    ids: rec.data.goods_ids, confidence: rec.data.confidence
  }));

  const sessions = await get('/api/sessions');
  console.log('会话数：', sessions.data.stats.sessions, '消息数：', sessions.data.stats.messages);

  console.log('\n全部接口调用完成。模式：', health.data.mock ? '离线模拟(mock)' : '真实调用(real)');
})().catch(e => {
  console.error('测试失败：', e);
  process.exit(1);
});
