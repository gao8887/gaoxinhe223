/**
 * AI 接口路由
 * 功能简介：对外暴露 /api/ai/chat（对话，支持流式）与 /api/ai/recommend（结构化 JSON 输出），
 *           负责参数校验、拼装提示词、调用大模型、解析校验与取证落盘。
 * 作者：高薪和
 */
const express = require('express');
const router = express.Router();
const { GOODS_CATALOG } = require('../../catalog');
const { buildSystemPrompt, buildStructuredPrompt, pickGoods } = require('../lib/prompts');
const { chat, chatStream, chatStructured, modeInfo } = require('../lib/llm');
const { appendEvidence, result } = require('../lib/util');
const store = require('../lib/store');

/** 单次请求允许携带的最大历史消息条数，防止前端传入超长上下文 */
const MAX_HISTORY = 12;

/**
 * 把模型回复里的 [[G1001]] 标记解析成商品对象数组
 * @param {string} text - 模型回复原文
 * @returns {Array<Object>} 命中的商品（去重，最多 3 件）
 */
function parseGoodsTags(text) {
  const ids = [...new Set((String(text).match(/\[\[([A-Z]\d{4})\]\]/g) || [])
    .map(t => t.replace(/[[\]]/g, '')))];
  return ids.slice(0, 3)
    .map(id => GOODS_CATALOG.find(g => g.id === id))
    .filter(Boolean);
}

/**
 * 校验前端传入的 messages 数组
 * @param {*} messages - 原始入参
 * @returns {string|null} 校验失败时返回错误信息，通过返回 null
 */
function validateMessages(messages) {
  if (!Array.isArray(messages)) return 'messages 必须是数组';
  if (!messages.length) return 'messages 不能为空';
  if (messages.length > MAX_HISTORY) return `messages 最多 ${MAX_HISTORY} 条`;
  for (const m of messages) {
    if (!m || typeof m !== 'object') return 'messages 元素必须是对象';
    if (!['user', 'assistant'].includes(m.role)) return 'role 只允许 user / assistant';
    if (typeof m.content !== 'string' || !m.content.trim()) return 'content 不能为空';
  }
  return null;
}

/**
 * POST /api/ai/chat
 * 请求体：{ session_id?: number, messages: [{role, content}], stream?: boolean }
 * 响应体：{ code, msg, data: { reply, goods, usage, model, mode, session_id } }
 */
router.post('/chat', async (req, res) => {
  const startedAt = Date.now();
  const body = req.body || {};
  const messages = body.messages;

  const invalid = validateMessages(messages);
  if (invalid) {
    console.log('[校验失败] /api/ai/chat:', invalid, JSON.stringify(body).slice(0, 200));
    return res.json(result(4001, invalid));
  }

  const lastQuestion = messages[messages.length - 1].content;
  const goodsContext = pickGoods(lastQuestion);
  const systemPrompt = buildSystemPrompt(goodsContext);
  const outbound = [{ role: 'system', content: systemPrompt }, ...messages.slice(-MAX_HISTORY)];

  // 会话：前端未传 session_id 时新建，实现多轮对话持久化
  let sessionId = Number(body.session_id) || 0;
  let session = sessionId ? store.getSession(sessionId) : null;
  if (!session) {
    session = store.createSession(lastQuestion);
    sessionId = session.id;
  }
  store.appendMessage(sessionId, 'user', lastQuestion);

  const info = modeInfo();

  // 流式输出：SSE 逐块推送
  if (body.stream === true) {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders && res.flushHeaders();

    const send = obj => {
      res.write(`data: ${JSON.stringify(obj)}\n\n`);
    };

    try {
      console.log(`\n[请求体] POST /api/ai/chat (stream) session=${sessionId} 模式=${info.mock ? 'mock' : info.model}`);
      console.log('发给 LLM 的 messages：', JSON.stringify(outbound, null, 2));

      const { text, usage } = await chatStream(outbound, delta => send({ delta }));
      const goods = parseGoodsTags(text);
      store.appendMessage(sessionId, 'assistant', text, {
        goods_ids: goods.map(g => g.id),
        tokens: usage ? usage.total_tokens : 0
      });
      send({ done: true, goods, usage, model: info.model, mode: info.mock ? 'mock' : 'real', session_id: sessionId });
      appendEvidence({
        mode: info.mock ? 'mock' : 'real',
        model: info.model,
        path: '/api/ai/chat (stream)',
        prompt: outbound.map(m => `【${m.role}】${m.content}`).join('\n'),
        answer: text,
        usage,
        elapsed_ms: Date.now() - startedAt
      });
      res.end();
    } catch (e) {
      console.error('[流式调用失败]', e.message);
      send({ error: { code: e.code || 5001, msg: `大模型调用失败：${e.message}` } });
      res.end();
    }
    return;
  }

  // 非流式输出
  try {
    console.log(`\n[请求体] POST /api/ai/chat session=${sessionId} 模式=${info.mock ? 'mock' : info.model}`);
    console.log('发给 LLM 的 messages：', JSON.stringify(outbound, null, 2));

    const { text, usage } = await chat(outbound);
    const goods = parseGoodsTags(text);
    store.appendMessage(sessionId, 'assistant', text, {
      goods_ids: goods.map(g => g.id),
      tokens: usage ? usage.total_tokens : 0
    });

    appendEvidence({
      mode: info.mock ? 'mock' : 'real',
      model: info.model,
      path: '/api/ai/chat',
      prompt: outbound.map(m => `【${m.role}】${m.content}`).join('\n'),
      answer: text,
      usage,
      elapsed_ms: Date.now() - startedAt
    });

    console.log('[响应体] 模型返回：', text);
    res.json(result(0, 'ok', {
      session_id: sessionId,
      reply: text,
      goods,
      usage,
      model: info.model,
      mode: info.mock ? 'mock' : 'real',
      elapsed_ms: Date.now() - startedAt
    }));
  } catch (e) {
    console.error('[调用失败]', e.message);
    res.json(result(e.code || 5001, `大模型调用失败：${e.message}`));
  }
});

/**
 * 校验结构化输出字段
 * @param {Object} json - 模型解析出的对象
 * @returns {string|null} 校验失败返回原因，通过返回 null
 */
function validateStructured(json) {
  const intents = ['recommend', 'price', 'shipping', 'after_sale', 'chitchat'];
  if (!json || typeof json !== 'object') return '不是 JSON 对象';
  if (!intents.includes(json.intent)) return 'intent 取值非法';
  if (!Array.isArray(json.goods_ids)) return 'goods_ids 必须是数组';
  if (typeof json.reply !== 'string' || !json.reply.trim()) return 'reply 不能为空';
  if (typeof json.confidence !== 'number' || json.confidence < 0 || json.confidence > 1) return 'confidence 必须是 0~1';
  json.goods_ids = json.goods_ids.filter(id => GOODS_CATALOG.some(g => g.id === id));
  json.need_review = Boolean(json.need_review || json.confidence < 0.6);
  return null;
}

/**
 * POST /api/ai/recommend
 * 功能：把自然语言问句转成结构化 JSON（Harness Engineering 方向），
 *       后端做字段校验，失败自动重试一次，再失败返回兜底数据。
 * 请求体：{ question: string }
 * 响应体：{ code, msg, data: { ...结构化字段, goods, usage, model, mode, retried } }
 */
router.post('/recommend', async (req, res) => {
  const startedAt = Date.now();
  const question = String((req.body && req.body.question) || '').trim();
  if (!question) return res.json(result(4001, 'question 不能为空'));
  if (question.length > 500) return res.json(result(4002, 'question 不能超过 500 字'));

  const systemPrompt = buildStructuredPrompt();
  const info = modeInfo();
  let json = null;
  let usage = null;
  let rawText = '';
  let retried = false;
  let lastError = '';

  // 失败重试一次：提示词里追加"上一次输出不合法"的纠正指令
  for (let attempt = 0; attempt < 2 && !json; attempt += 1) {
    const prompt = attempt === 0
      ? systemPrompt
      : `${systemPrompt}\n\n【纠正】上一次输出未通过校验（${lastError}），请严格按 JSON 结构重新输出。`;
    try {
      console.log(`\n[请求体] POST /api/ai/recommend attempt=${attempt + 1} question=${question}`);
      const r = await chatStructured(prompt, question);
      rawText = r.rawText;
      usage = r.usage;
      lastError = validateStructured(r.json) || '';
      if (!lastError) json = r.json;
      else retried = true;
    } catch (e) {
      lastError = e.message;
      retried = true;
    }
  }

  if (!json) {
    // 兜底：保证前端拿到的永远是合法结构
    json = {
      intent: 'chitchat',
      category: '无',
      budget: null,
      goods_ids: [],
      reply: '抱歉，暂时没能理解您的问题，可以换个说法再问一次～',
      confidence: 0,
      need_review: true
    };
    console.warn('[结构化输出] 校验失败已走兜底：', lastError);
  }

  json.goods = json.goods_ids
    .map(id => GOODS_CATALOG.find(g => g.id === id))
    .filter(Boolean);

  appendEvidence({
    mode: info.mock ? 'mock' : 'real',
    model: info.model,
    path: '/api/ai/recommend',
    prompt: `【system】${systemPrompt}\n【user】${question}`,
    answer: rawText,
    usage,
    retried,
    elapsed_ms: Date.now() - startedAt
  });

  console.log('[响应体] 结构化结果：', JSON.stringify(json, null, 2));
  res.json(result(0, 'ok', {
    ...json,
    usage,
    model: info.model,
    mode: info.mock ? 'mock' : 'real',
    retried,
    elapsed_ms: Date.now() - startedAt
  }));
});

module.exports = router;
