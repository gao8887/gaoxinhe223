/**
 * 姓名：gaoxinhe | 学号：24001010223 |
 * 时间：2026-12-06 | 大模型：DeepSeek-V4-Flash |
 * AI 导购客服页脚本
 * 功能简介：负责聊天交互——发送消息、流式接收回复、渲染商品卡片、
 *           切换"智能对话 / 结构化输出"两种模式、恢复历史会话。
 * 说明：前端只提交 messages，API Key 与提示词均由后端负责，符合实验安全要求。
 */

/** 页面状态 */
const gxh_ai_state = {
  /** 当前会话主键，0 表示新会话 */
  session: 0,
  /** 多轮上下文（只保留最近 10 条，避免提示词过长） */
  history: [],
  /** 当前模式：chat / json */
  mode: 'chat',
  /** 是否正在请求，防止连续点击 */
  busy: false
};

/** 常用 DOM 引用 */
const gxh_el = {
  msgs: document.getElementById('gxh_ai_msgs'),
  input: document.getElementById('gxh_ai_input'),
  send: document.getElementById('gxh_ai_send'),
  badge: document.getElementById('gxh_mode_badge'),
  sub: document.getElementById('gxh_ai_sub'),
  hint: document.getElementById('gxh_mode_hint'),
  tip: document.getElementById('gxh_ai_tip')
};

/**
 * 把消息区滚动到底部
 * @returns {void}
 */
function gxh_ai_scroll() {
  gxh_el.msgs.scrollTop = gxh_el.msgs.scrollHeight;
}

/**
 * 插入一条用户消息
 * @param {string} text - 消息内容
 * @returns {void}
 */
function gxh_ai_add_user(text) {
  const div = document.createElement('div');
  div.className = 'gxh_ai_msg gxh_ai_msg_user';
  div.innerHTML = '<div class="gxh_ai_msg_avatar">👤</div>' +
    '<div class="gxh_ai_bubble">' + gxh_escape(text) + '</div>';
  gxh_el.msgs.appendChild(div);
  gxh_ai_scroll();
}

/**
 * 插入一条 AI 消息，可附带商品卡片
 * @param {string} text - 回复文本（已去掉 [[商品编号]] 标记）
 * @param {Array<Object>} [goods] - 推荐商品数组
 * @param {string} [meta] - 小字元信息（模型名 / Token 用量）
 * @returns {HTMLElement} 气泡 DOM，便于流式追加文本
 */
function gxh_ai_add_ai(text, goods, meta) {
  const div = document.createElement('div');
  div.className = 'gxh_ai_msg gxh_ai_msg_ai';
  div.innerHTML =
    '<div class="gxh_ai_msg_avatar">🤖</div>' +
    '<div class="gxh_ai_bubble">' +
    (meta ? '<div class="gxh_ai_meta">' + gxh_escape(meta) + '</div>' : '') +
    '<span class="gxh_ai_text"></span>' +
    gxh_ai_cards(goods) +
    '</div>';
  div.querySelector('.gxh_ai_text').textContent = text || '';
  gxh_el.msgs.appendChild(div);
  gxh_ai_scroll();
  return div;
}

/**
 * 插入"思考中"占位气泡
 * @returns {HTMLElement} 占位气泡
 */
function gxh_ai_thinking() {
  const div = document.createElement('div');
  div.className = 'gxh_ai_msg gxh_ai_msg_ai';
  div.id = 'gxh_ai_thinking';
  div.innerHTML = '<div class="gxh_ai_msg_avatar">🤖</div>' +
    '<div class="gxh_ai_bubble"><div class="gxh_ai_thinking"><span></span><span></span><span></span></div></div>';
  gxh_el.msgs.appendChild(div);
  gxh_ai_scroll();
  return div;
}

/**
 * 移除"思考中"占位
 * @returns {void}
 */
function gxh_ai_stop_thinking() {
  const t = document.getElementById('gxh_ai_thinking');
  if (t) t.remove();
}

/**
 * 读取后端运行状态，展示真实调用 / 离线模拟
 * @returns {Promise<void>} 完成
 */
async function gxh_ai_load_mode() {
  try {
    const info = await gxh_get('/health');
    const isMock = Boolean(info.mock);
    gxh_el.badge.textContent = isMock ? '离线模拟' : '真实调用';
    gxh_el.badge.className = 'gxh_mode_badge' + (isMock ? ' gxh_mode_mock' : '');
    gxh_el.sub.textContent = (isMock ? '演示模式 · ' : '') + info.model + ' · 多轮对话';
    gxh_el.tip.textContent = isMock
      ? '当前为离线模拟（LLM_MOCK=1）：回复由本地规则生成，用于联调与截图；把 backend/.env 的 LLM_MOCK 改为 0 并填入真实 Key 即为真实调用'
      : 'API Key 仅保存在后端 .env，前端只传消息；商品价格与库存以商品库为准';
  } catch (e) {
    gxh_el.badge.textContent = '未连接';
    gxh_el.sub.textContent = '后端未启动，请运行 npm start';
    console.error('[健康检查]', e);
  }
}

/**
 * 恢复历史会话
 * @param {number} sessionId - 会话主键
 * @returns {Promise<void>} 完成
 */
async function gxh_ai_restore(sessionId) {
  if (!sessionId) return;
  try {
    const data = await gxh_get('/sessions/' + sessionId + '/messages');
    gxh_ai_state.session = Number(sessionId);
    gxh_el.msgs.innerHTML = '';
    (data.list || []).forEach(m => {
      if (m.role === 'user') {
        gxh_ai_add_user(m.content);
        gxh_ai_state.history.push({ role: 'user', content: m.content });
      } else {
        gxh_ai_add_ai(gxh_strip_goods_tags(m.content), [], '历史消息');
        gxh_ai_state.history.push({ role: 'assistant', content: m.content });
      }
    });
    console.log('[会话] 已恢复 #' + sessionId + '，共 ' + (data.list || []).length + ' 条消息');
  } catch (e) {
    console.error('[会话恢复失败]', e);
  }
}

/**
 * 智能对话模式：以流式方式发送消息
 * @param {string} text - 用户输入
 * @returns {Promise<void>} 请求完成
 */
async function gxh_ai_send_chat(text) {
  gxh_ai_state.history.push({ role: 'user', content: text });
  const payload = {
    session_id: gxh_ai_state.session || undefined,
    messages: gxh_ai_state.history.slice(-10),
    stream: true
  };

  // 实验要求：把"发给 LLM 的提示词"打印到浏览器控制台，作为报告取证依据
  console.log('[gxh_ai] 发给 LLM 的 messages（前端侧，不含 system）:', JSON.stringify(payload.messages));
  console.log('[gxh_ai] 请求接口：POST /api/ai/chat  session=' + (gxh_ai_state.session || '新会话'));

  gxh_ai_thinking();

  const resp = await fetch(GXH_API + '/ai/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!resp.ok || !resp.body) throw new Error('HTTP ' + resp.status);

  const reader = resp.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let bubble = null;
  let fullText = '';
  let finished = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      const s = line.trim();
      if (!s.startsWith('data:')) continue;
      let obj;
      try {
        obj = JSON.parse(s.slice(5).trim());
      } catch (e) {
        continue;
      }

      if (obj.error) {
        gxh_ai_stop_thinking();
        gxh_ai_add_ai('调用失败：' + obj.error.msg + '（错误码 ' + obj.error.code + '）', [], '调用失败');
        throw new Error(obj.error.msg);
      }

      if (typeof obj.delta === 'string') {
        if (!bubble) {
          gxh_ai_stop_thinking();
          bubble = gxh_ai_add_ai('', [], '正在回复…');
        }
        fullText += obj.delta;
        bubble.querySelector('.gxh_ai_text').textContent = gxh_strip_goods_tags(fullText);
        gxh_ai_scroll();
      }

      if (obj.done) finished = obj;
    }
  }

  if (!bubble) {
    gxh_ai_stop_thinking();
    bubble = gxh_ai_add_ai('', [], '回复为空');
  }

  if (finished) {
    gxh_ai_state.session = finished.session_id || gxh_ai_state.session;
    const meta = (finished.mode === 'mock' ? '演示回复 · ' : '') + (finished.model || '') +
      (finished.usage ? ' · ' + finished.usage.total_tokens + ' tokens' : '');
    const bubbleBox = bubble.querySelector('.gxh_ai_bubble');
    bubbleBox.querySelector('.gxh_ai_text').textContent = gxh_strip_goods_tags(fullText);
    const metaEl = bubbleBox.querySelector('.gxh_ai_meta');
    if (metaEl) metaEl.textContent = meta;
    if (finished.goods && finished.goods.length) {
      bubbleBox.insertAdjacentHTML('beforeend', gxh_ai_cards(finished.goods));
    }
    gxh_ai_state.history.push({ role: 'assistant', content: fullText });
    console.log('[gxh_ai] 收到的 LLM 回复：', fullText);
    console.log('[gxh_ai] 命中的商品卡片：', JSON.stringify((finished.goods || []).map(g => g.id + ' ' + g.name)));
    console.log('[gxh_ai] Token 用量：', JSON.stringify(finished.usage));
    console.log('[AI 回复] 会话 #' + gxh_ai_state.session + ' | ' + meta);
  }
  gxh_ai_scroll();
}

/**
 * 结构化输出模式：请求 /api/ai/recommend，把 JSON 原样展示并附上商品卡片
 * @param {string} text - 用户输入
 * @returns {Promise<void>} 请求完成
 */
async function gxh_ai_send_json(text) {
  gxh_ai_thinking();
  const data = await gxh_post('/ai/recommend', { question: text });
  gxh_ai_stop_thinking();

  const meta = '结构化输出 · ' + (data.mode === 'mock' ? '演示 · ' : '') +
    (data.model || '') + ' · 置信度 ' + Number(data.confidence).toFixed(2) +
    (data.retried ? ' · 已重试' : '');

  const div = document.createElement('div');
  div.className = 'gxh_ai_msg gxh_ai_msg_ai';
  div.innerHTML =
    '<div class="gxh_ai_msg_avatar">🤖</div>' +
    '<div class="gxh_ai_bubble">' +
    '<div class="gxh_ai_meta">' + gxh_escape(meta) + '</div>' +
    '<div>' + gxh_escape(data.reply) + '</div>' +
    '<div class="gxh_json_box">' + gxh_escape(JSON.stringify({
      intent: data.intent,
      category: data.category,
      budget: data.budget,
      goods_ids: data.goods_ids,
      reply: data.reply,
      confidence: data.confidence,
      need_review: data.need_review
    }, null, 2)) + '</div>' +
    gxh_ai_cards(data.goods) +
    '</div>';
  gxh_el.msgs.appendChild(div);
  gxh_ai_scroll();
  console.log('[结构化输出] 完整返回：', JSON.stringify(data));
}

/**
 * 发送入口：区分模式、禁用按钮、统一异常处理
 * @param {string} [preset] - 快捷提问传入的文本
 * @returns {Promise<void>} 发送完成
 */
async function gxh_ai_send(preset) {
  if (gxh_ai_state.busy) return;
  const text = String(preset || gxh_el.input.value || '').trim();
  if (!text) return;

  gxh_ai_state.busy = true;
  gxh_el.send.disabled = true;
  gxh_ai_add_user(text);
  if (!preset) {
    gxh_el.input.value = '';
    gxh_el.input.style.height = 'auto';
  }

  try {
    if (gxh_ai_state.mode === 'json') {
      await gxh_ai_send_json(text);
    } else {
      await gxh_ai_send_chat(text);
    }
  } catch (e) {
    gxh_ai_stop_thinking();
    gxh_ai_add_ai('请求失败：' + e.message, [], '请求异常');
    console.error('[发送失败]', e);
  } finally {
    gxh_ai_state.busy = false;
    gxh_el.send.disabled = false;
    gxh_el.input.focus();
  }
}

/**
 * 切换模式
 * @param {'chat'|'json'} mode - 目标模式
 * @returns {void}
 */
function gxh_ai_switch_mode(mode) {
  gxh_ai_state.mode = mode;
  document.querySelectorAll('.gxh_mode_tab').forEach(tab => {
    tab.classList.toggle('gxh_active', tab.dataset.mode === mode);
  });
  gxh_el.hint.textContent = mode === 'json'
    ? '自然语言 → 结构化 JSON · 字段校验与兜底'
    : '多轮上下文 · 商品卡片推荐';
  console.log('[模式切换] ' + mode);
}

/**
 * 绑定页面事件
 * @returns {void}
 */
function gxh_ai_bind() {
  gxh_el.send.onclick = () => gxh_ai_send();

  gxh_el.input.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      gxh_ai_send();
    }
  });

  gxh_el.input.addEventListener('input', function () {
    this.style.height = 'auto';
    this.style.height = Math.min(this.scrollHeight, 120) + 'px';
  });

  document.querySelectorAll('.gxh_mode_tab').forEach(tab => {
    tab.onclick = () => gxh_ai_switch_mode(tab.dataset.mode);
  });

  document.querySelectorAll('.gxh_quick_btn').forEach(btn => {
    btn.onclick = () => gxh_ai_send(btn.dataset.q);
  });
}

/**
 * 页面初始化：读取模式、恢复会话、渲染欢迎语
 * @returns {Promise<void>} 完成
 */
async function gxh_ai_init() {
  gxh_ai_bind();
  await gxh_ai_load_mode();

  const sessionId = Number(gxh_query('session') || 0);
  if (sessionId) {
    await gxh_ai_restore(sessionId);
  } else {
    gxh_ai_add_ai(
      '您好，我是 AI 导购小拼。\n' +
      '直接说需求就行，比如"50 元以内的宿舍屯粮""送男生礼物 300 预算""狗狗冬天怕冷怎么办"。\n' +
      '我会从商城商品库里帮您挑，并在下面给出商品卡片。',
      [],
      'AI 导购客服 · 已就绪'
    );
  }

  // 支持 ?q= 直接带入问题，便于测试与截图取证
  const presetQ = gxh_query('q');
  if (presetQ) gxh_ai_send(presetQ);
}

document.addEventListener('DOMContentLoaded', gxh_ai_init);
