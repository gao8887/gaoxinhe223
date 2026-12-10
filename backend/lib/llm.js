/**
 * 姓名：gaoxinhe | 学号：24001010223 |
 * 时间：2026-12-06 | 大模型：DeepSeek-V4-Flash |
 * 大模型调用客户端
 * 功能简介：封装 chat/completions 接口（非流式 / 流式）与 JSON 结构化输出，
 *           统一处理超时、错误码与 Token 统计；LLM_MOCK=1 时走本地模拟。
 * 说明：Key 只从 process.env 读取，任何情况下都不返回给前端。
 */
const { mockChat, mockStructured } = require('./mock');

/** 是否使用离线模拟模式 */
const MOCK = String(process.env.LLM_MOCK || '0') === '1';

/** 模型名，缺省用硅基流动的 DeepSeek-V4-Flash */
const MODEL = process.env.LLM_MODEL || 'deepseek-ai/DeepSeek-V4-Flash';

/** 服务地址，缺省为硅基流动 */
const BASE_URL = (process.env.LLM_BASE_URL || 'https://api.siliconflow.cn/v1').replace(/\/$/, '');

/** 超时时间（毫秒） */
const TIMEOUT = Number(process.env.LLM_TIMEOUT || 60000);

/** 温度，越低输出越稳定 */
const TEMPERATURE = Number(process.env.LLM_TEMPERATURE || 0.3);

/**
 * 当前运行模式描述，用于日志与前端展示
 * @returns {{mock:boolean, model:string, baseUrl:string, hasKey:boolean}} 模式信息
 */
function modeInfo() {
  return { mock: MOCK, model: MODEL, baseUrl: BASE_URL, hasKey: Boolean(process.env.LLM_API_KEY) };
}

/**
 * 发送一次非流式 chat/completions 请求
 * @param {Array<{role:string,content:string}>} messages - 完整消息数组
 * @returns {Promise<{text:string, usage:Object|null, raw:Object}>} 模型回复
 * @throws {Error} 网络错误、超时或服务端错误时抛出，错误对象带 code 字段
 */
async function chat(messages) {
  if (MOCK) {
    const { text, usage } = mockChat(messages);
    return { text, usage, raw: { mock: true } };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);
  try {
    const resp = await fetch(`${BASE_URL}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.LLM_API_KEY}`
      },
      body: JSON.stringify({
        model: MODEL,
        messages,
        temperature: TEMPERATURE,
        stream: false
      })
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const err = new Error(data.error && data.error.message ? data.error.message : `HTTP ${resp.status}`);
      err.code = 5021 + resp.status;
      throw err;
    }
    const text = data.choices && data.choices[0] && data.choices[0].message
      ? data.choices[0].message.content
      : '';
    return { text: String(text || '').trim(), usage: data.usage || null, raw: data };
  } catch (e) {
    if (e.name === 'AbortError') {
      const err = new Error(`调用超时（${TIMEOUT}ms）`);
      err.code = 5003;
      throw err;
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 以流式方式调用大模型
 * @param {Array<{role:string,content:string}>} messages - 完整消息数组
 * @param {(delta:string)=>void} onDelta - 收到增量文本时的回调
 * @returns {Promise<{text:string, usage:Object|null}>} 汇总后的完整回复
 * @throws {Error} 调用失败时抛出
 */
async function chatStream(messages, onDelta) {
  if (MOCK) {
    const { text, usage } = mockChat(messages);
    // 模拟逐字下发，让前端流式渲染的效果与真实调用一致
    for (const ch of text) {
      onDelta(ch);
      await new Promise(r => setTimeout(r, 18));
    }
    return { text, usage };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);
  try {
    const resp = await fetch(`${BASE_URL}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.LLM_API_KEY}`
      },
      body: JSON.stringify({ model: MODEL, messages, temperature: TEMPERATURE, stream: true })
    });
    if (!resp.ok || !resp.body) {
      const err = new Error(`HTTP ${resp.status}`);
      err.code = 5021 + resp.status;
      throw err;
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let full = '';
    let usage = null;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        const s = line.trim();
        if (!s.startsWith('data:')) continue;
        const payload = s.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        try {
          const obj = JSON.parse(payload);
          const delta = obj.choices && obj.choices[0] && obj.choices[0].delta
            ? obj.choices[0].delta.content || ''
            : '';
          if (delta) {
            full += delta;
            onDelta(delta);
          }
          if (obj.usage) usage = obj.usage;
        } catch (e) {
          // 单行解析失败不影响整体流，跳过即可
        }
      }
    }
    return { text: full.trim(), usage };
  } catch (e) {
    if (e.name === 'AbortError') {
      const err = new Error(`调用超时（${TIMEOUT}ms）`);
      err.code = 5003;
      throw err;
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 从模型输出中提取 JSON（兼容 ```json 围栏与前后多余文字）
 * @param {string} raw - 模型原始输出
 * @returns {Object} 解析后的对象
 * @throws {Error} 无法解析时抛出
 */
function extractJson(raw) {
  const text = String(raw || '').trim();
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) throw new Error('输出中未找到 JSON 对象');
  return JSON.parse(candidate.slice(start, end + 1));
}

/**
 * 调用模型并强制得到结构化 JSON
 * @param {string} systemPrompt - 结构化输出的 system prompt
 * @param {string} question - 用户问句
 * @returns {Promise<{json:Object, usage:Object|null, rawText:string}>} 解析结果
 * @throws {Error} 解析失败或字段不合法时抛出
 */
async function chatStructured(systemPrompt, question) {
  if (MOCK) {
    const { json, usage } = mockStructured(question);
    return { json, usage, rawText: JSON.stringify(json) };
  }
  const { text, usage } = await chat([
    { role: 'system', content: systemPrompt },
    { role: 'user', content: question }
  ]);
  return { json: extractJson(text), usage, rawText: text };
}

module.exports = { chat, chatStream, chatStructured, extractJson, modeInfo, MOCK, MODEL };
