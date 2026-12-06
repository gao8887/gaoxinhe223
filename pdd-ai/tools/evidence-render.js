/**
 * 证据渲染脚本
 * 功能简介：把浏览器控制台日志与后端取证内容渲染成图片，用于项目报告中的"提示词截图"与"返回内容截图"。
 * 用法：node tools/evidence-render.js
 * 作者：高薪和  学号：24001010223
 */
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'shots');
const DEBUG_PORT = 9335;

/**
 * HTML 转义
 * @param {string} s - 原始文本
 * @returns {string} 转义文本
 */
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * 读取浏览器控制台日志，拆出提问与回复
 * @param {string} file - 日志文件
 * @returns {{question:string, answer:string, lines:string[]}} 解析结果
 */
function parseConsole(file) {
  const lines = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean);
  const qLine = lines.find(l => l.includes('发给 LLM 的 messages'));
  const aLine = lines.find(l => l.includes('收到的 LLM 回复'));
  let question = '';
  if (qLine) {
    try {
      const jsonStr = qLine.slice(qLine.indexOf(':') + 1).trim();
      const arr = JSON.parse(jsonStr);
      question = arr.filter(m => m.role === 'user').map(m => m.content).join('\n');
    } catch (e) {
      question = qLine;
    }
  }
  let answer = '';
  if (aLine) answer = aLine.slice(aLine.indexOf(':') + 1).trim();
  return { question, answer, lines };
}

/**
 * 读取后端最近一次 chat 取证记录
 * @returns {Object|null} 记录对象
 */
function readLastChatEvidence() {
  const candidates = [
    path.join(ROOT, 'backend', 'logs', 'llm-evidence.log'),
    path.join(ROOT, 'logs', 'llm-evidence.log')
  ];
  const file = candidates.find(p => fs.existsSync(p));
  if (!file) return null;
  const raw = fs.readFileSync(file, 'utf8');
  const blocks = raw.split('-'.repeat(80));
  const records = [];
  for (const b of blocks) {
    const t = b.trim();
    const start = t.indexOf('{');
    if (start === -1) continue;
    try {
      records.push(JSON.parse(t.slice(start)));
    } catch (e) { /* 跳过损坏块 */ }
  }
  const chats = records.filter(r => r.path && r.path.includes('/api/ai/chat'));
  return chats.length ? chats[chats.length - 1] : null;
}

/**
 * 极简 CDP 客户端
 */
class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', () => reject(new Error('CDP 连接失败')));
    });
    this.ws.addEventListener('message', ev => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const p = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) p.reject(new Error(msg.error.message));
        else p.resolve(msg.result);
      }
    });
  }

  /**
   * 发送 CDP 命令
   * @param {string} method - 命令
   * @param {Object} params - 参数
   * @param {string} [sessionId] - 会话 id
   * @returns {Promise<any>} 结果
   */
  send(method, params = {}, sessionId) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      const payload = { id, method, params };
      if (sessionId) payload.sessionId = sessionId;
      this.ws.send(JSON.stringify(payload));
    });
  }

  close() { try { this.ws.close(); } catch (e) { /* 忽略 */ } }
}

/**
 * 启动无头 Chrome
 * @returns {Promise<{proc:Object, wsUrl:string}>} 进程与调试地址
 */
async function launchChrome() {
  if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });
  const userDir = path.join(OUT, '.chrome-profile-render');
  const proc = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=2',
    '--window-size=1280,900', `--remote-debugging-port=${DEBUG_PORT}`,
    `--user-data-dir=${userDir}`, '--no-first-run', '--no-default-browser-check', 'about:blank'
  ], { stdio: 'ignore' });

  for (let i = 0; i < 60; i += 1) {
    try {
      const r = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/version`);
      if (r.ok) {
        const info = await r.json();
        return { proc, wsUrl: info.webSocketDebuggerUrl };
      }
    } catch (e) { /* 重试 */ }
    await new Promise(r2 => setTimeout(r2, 250));
  }
  throw new Error('Chrome 调试端口未就绪');
}

/**
 * 渲染 HTML 为 PNG（按内容高度裁剪）
 * @param {CDP} cdp - CDP 客户端
 * @param {string} html - HTML 内容
 * @param {string} outFile - 输出路径
 * @param {number} width - 视口宽度
 * @param {number} maxHeight - 最大高度（0 表示不限制）
 * @returns {Promise<void>} 完成
 */
async function render(cdp, html, outFile, width = 1200, maxHeight = 0) {
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  await cdp.send('Page.enable', {}, sessionId);
  await cdp.send('Emulation.setDeviceMetricsOverride',
    { width, height: 900, deviceScaleFactor: 2, mobile: false }, sessionId);
  await cdp.send('Page.navigate', {
    url: 'data:text/html;charset=utf-8,' + encodeURIComponent(html)
  }, sessionId);
  await new Promise(r => setTimeout(r, 700));
  const m = await cdp.send('Page.getLayoutMetrics', {}, sessionId);
  const content = Math.ceil(m.cssContentSize.height) + 4;
  const h = maxHeight ? Math.min(content, maxHeight) : content;
  await cdp.send('Emulation.setDeviceMetricsOverride',
    { width, height: h, deviceScaleFactor: 2, mobile: false }, sessionId);
  await new Promise(r => setTimeout(r, 250));
  const shot = await cdp.send('Page.captureScreenshot',
    { format: 'png', captureBeyondViewport: true }, sessionId);
  fs.writeFileSync(outFile, Buffer.from(shot.data, 'base64'));
  await cdp.send('Target.closeTarget', { targetId });
  console.log('  写出：' + outFile + ' (' + h + 'px)');
}

const BASE_CSS = `
  *{box-sizing:border-box}
  body{margin:0;background:#0b0e14;color:#d7dae0;
       font-family:Consolas,"Cascadia Mono","Microsoft YaHei",monospace;font-size:13px;line-height:1.7}
  .bar{background:#161b24;padding:9px 16px;display:flex;align-items:center;gap:8px;border-bottom:1px solid #232a36}
  .dot{width:11px;height:11px;border-radius:50%}.r{background:#ff5f57}.y{background:#febc2e}.g{background:#28c840}
  .title{margin-left:10px;color:#8b93a1;font-size:12px}
  .body{padding:14px 18px}
  .ln{white-space:pre-wrap;word-break:break-word;margin:0 0 3px}
  .k{color:#e0af68}.ok{color:#9ece6a}.num{color:#7aa2f7}.warnc{color:#f7768e}
  pre{margin:0;white-space:pre-wrap;word-break:break-word;background:#11151d;border:1px solid #232a36;
      border-radius:6px;padding:12px 14px;color:#c9d1d9;font-size:12.5px}
  h3{font-size:12.5px;color:#7aa2f7;margin:16px 0 7px;font-weight:normal}
  h3:first-child{margin-top:0}
  .warn{margin:12px 18px 14px;padding:9px 13px;background:#2a2113;border-left:3px solid #e0af68;
        color:#e0af68;font-size:12px;border-radius:4px;line-height:1.6}
  .ok-box{margin:12px 18px 14px;padding:9px 13px;background:#12261a;border-left:3px solid #28c840;
        color:#9ece6a;font-size:12px;border-radius:4px}
`;

/**
 * 渲染浏览器控制台截图
 * @param {Object} ctx - { question, answer, lines }
 * @param {string} mode - real / mock
 * @param {CDP} cdp - CDP 客户端
 * @param {string} outFile - 输出路径
 * @returns {Promise<void>} 完成
 */
async function renderBrowserConsole(ctx, mode, cdp, outFile) {
  const rows = ctx.lines.map(line => {
    const colored = esc(line)
      .replace(/^\[log\]\s*/, '<span class="ok">[log]</span> ')
      .replace(/^\[warning\]\s*/, '<span class="k">[warning]</span> ')
      .replace(/^\[error\]\s*/, '<span class="warnc">[error]</span> ')
      .replace(/\[gxh_ai\]/g, '<span class="ok">[gxh_ai]</span>')
      .replace(/\[API\]/g, '<span class="num">[API]</span>');
    return '<div class="ln">' + colored + '</div>';
  }).join('');

  const note = mode === 'mock'
    ? '<div class="warn">本图为离线模拟（LLM_MOCK=1）下的演示数据，仅用于展示取证格式与日志结构。<br>' +
      '正式提交前：在 backend/.env 填入真实 API Key 并把 LLM_MOCK 改为 0，重启服务后重新运行即可得到真实调用截图。</div>'
    : '<div class="ok-box">本图为真实调用大模型时的浏览器控制台输出。</div>';

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${BASE_CSS}
    html,body{height:auto}</style></head><body>
    <div class="bar"><span class="dot r"></span><span class="dot y"></span><span class="dot g"></span>
      <span class="title">http://localhost:8325/ai.html —— Chrome DevTools · Console</span></div>
    <div class="body">${rows}</div>${note}</body></html>`;

  await render(cdp, html, outFile, 1180, 500);
}

/**
 * 渲染后端终端取证截图（prompt + answer）
 * @param {Object} rec - 取证记录
 * @param {CDP} cdp - CDP 客户端
 * @param {string} outFile - 输出路径
 * @returns {Promise<void>} 完成
 */
async function renderBackendEvidence(rec, cdp, outFile) {
  const note = rec.mode === 'mock'
    ? '<div class="warn">本图为离线模拟（LLM_MOCK=1）下的演示数据：提示词结构与真实调用一致，' +
      '"LLM 返回内容"由本地规则生成。<br>正式取证：在 backend/.env 填入真实 API Key 并设置 LLM_MOCK=0，' +
      '重启后重新提问，terminal 中即为真实模型返回。</div>'
    : '<div class="ok-box">本图为真实调用大模型时的后端终端输出。</div>';

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${BASE_CSS}</style></head><body>
    <div class="bar"><span class="dot r"></span><span class="dot y"></span><span class="dot g"></span>
      <span class="title">后端终端 —— node backend/server.js（大模型调用取证）</span></div>
    <div class="body">
      <h3>■ 运行信息</h3>
      <pre><span class="k">时间</span>  : ${esc(rec.time)}
<span class="k">模式</span>  : ${rec.mode === 'mock' ? 'mock（离线模拟，无真实 Key）' : 'real（真实调用）'}
<span class="k">模型</span>  : ${esc(rec.model)}
<span class="k">接口</span>  : ${esc(rec.path)}
<span class="k">耗时</span>  : ${esc(String(rec.elapsed_ms))} ms
<span class="k">Token</span> : ${esc(JSON.stringify(rec.usage || {}))}</pre>

      <h3>■ 发给 LLM 的提示词（system prompt + 多轮 messages）</h3>
      <pre>${esc(rec.prompt)}</pre>

      <h3>■ LLM 返回内容</h3>
      <pre>${esc(rec.answer)}</pre>
    </div>${note}</body></html>`;

  await render(cdp, html, outFile, 1180, 0);
}

(async () => {
  const consoleTxt = path.join(OUT, '07-console-browser.txt');
  const rec = readLastChatEvidence();
  if (!fs.existsSync(consoleTxt)) {
    console.error('缺少 ' + consoleTxt + '，请先运行 node tools/evidence.js');
    process.exit(1);
  }
  const ctx = parseConsole(consoleTxt);
  const mode = rec && rec.mode === 'mock' ? 'mock' : 'real';

  const { proc, wsUrl } = await launchChrome();
  const cdp = new CDP(wsUrl);
  await cdp.ready;

  await renderBrowserConsole(ctx, mode, cdp, path.join(OUT, '07-console-browser.png'));
  if (rec) {
    fs.writeFileSync(path.join(OUT, '08-prompt-response.txt'), JSON.stringify(rec, null, 2), 'utf8');
    await renderBackendEvidence(rec, cdp, path.join(OUT, '08-prompt-response.png'));
  }

  cdp.close();
  proc.kill();
  console.log('完成。提问：' + ctx.question.slice(0, 40));
})().catch(e => {
  console.error('渲染失败：', e);
  process.exit(1);
});
