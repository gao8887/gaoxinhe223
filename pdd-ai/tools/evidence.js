/**
 * 取证截图脚本
 * 功能简介：1) 用无头 Chrome 打开 AI 客服页并触发一次提问，抓取浏览器控制台输出并渲染成日志截图；
 *           2) 从后端 logs/llm-evidence.log 读取"发给 LLM 的完整提示词"与"LLM 返回内容"，
 *              渲染成终端风格的取证截图，供实验报告直接使用。
 * 用法：node tools/evidence.js
 * 说明：当前若为离线模拟模式（LLM_MOCK=1），截图会明确标注"演示数据"，
 *       正式提交前请把 backend/.env 的 LLM_MOCK 改为 0、填入真实 Key 后重新运行本脚本。
 * 作者：高薪和  学号：24001010223
 */
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8325';
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'shots');
const DEBUG_PORT = 9334;

/**
 * 确保目录存在
 * @param {string} dir - 目录路径
 * @returns {void}
 */
function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

/**
 * 输出 HTML 转义
 * @param {string} s - 原始文本
 * @returns {string} 转义文本
 */
function esc(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * 启动无头 Chrome
 * @returns {Promise<Object>} { proc, wsUrl }
 */
async function launchChrome() {
  ensureDir(OUT);
  const userDir = path.join(OUT, '.chrome-profile-evidence');
  const proc = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=2',
    '--window-size=1280,1600', `--remote-debugging-port=${DEBUG_PORT}`,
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
 * 极简 CDP 客户端（基于 Node 内置 WebSocket）
 */
class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.handlers = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', () => reject(new Error('CDP WebSocket 连接失败')));
    });
    this.ws.addEventListener('message', ev => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const p = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) p.reject(new Error(msg.error.message));
        else p.resolve(msg.result);
      } else if (msg.method && this.handlers.has(msg.method)) {
        this.handlers.get(msg.method).forEach(fn => fn(msg.params));
      }
    });
  }

  /**
   * 发送 CDP 命令（可指定会话）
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

  /**
   * 监听事件
   * @param {string} method - 事件名
   * @param {Function} fn - 回调
   * @returns {void}
   */
  on(method, fn) {
    if (!this.handlers.has(method)) this.handlers.set(method, []);
    this.handlers.get(method).push(fn);
  }

  close() { try { this.ws.close(); } catch (e) { /* 忽略 */ } }
}

/**
 * 抓取浏览器控制台日志
 * @param {CDP} cdp - CDP 客户端
 * @param {string} question - 触发提问
 * @returns {Promise<string[]>} 日志行数组
 */
async function captureBrowserConsole(cdp, question) {
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  const logs = [];

  cdp.on('Runtime.consoleAPICalled', p => {
    const text = (p.args || []).map(a => {
      if (a.type === 'string') return a.value;
      if (a.type === 'object' && a.preview && a.preview.properties) {
        return '{' + a.preview.properties.map(x => x.name + ':' + x.value).join(', ') + '}';
      }
      if (a.value !== undefined) return JSON.stringify(a.value);
      return a.description || a.type;
    }).join(' ');
    logs.push(`[${p.type}] ${text}`);
  });
  cdp.on('Runtime.exceptionThrown', p => {
    logs.push('[exception] ' + (p.exceptionDetails.exception
      ? p.exceptionDetails.exception.description : p.exceptionDetails.text));
  });

  await cdp.send('Page.enable', {}, sessionId);
  await cdp.send('Runtime.enable', {}, sessionId);
  await cdp.send('Emulation.setDeviceMetricsOverride',
    { width: 430, height: 932, deviceScaleFactor: 2, mobile: true }, sessionId);
  await cdp.send('Page.navigate', { url: BASE + '/ai.html' }, sessionId);
  await new Promise(r => setTimeout(r, 1400));

  const q = JSON.stringify(question);
  await cdp.send('Runtime.evaluate', {
    expression: `(function(){var i=document.getElementById('gxh_ai_input');i.value=${q};i.dispatchEvent(new Event('input'));document.getElementById('gxh_ai_send').click();})()`
  }, sessionId);

  // 等待流式回复结束
  for (let i = 0; i < 40; i += 1) {
    await new Promise(r => setTimeout(r, 250));
    const busy = await cdp.send('Runtime.evaluate', {
      expression: 'document.getElementById("gxh_ai_send").disabled'
    }, sessionId);
    if (!busy.result || busy.result.value === false) break;
  }
  await new Promise(r => setTimeout(r, 400));
  await cdp.send('Target.closeTarget', { targetId });
  return logs;
}

/**
 * 用 data URL 渲染一段 HTML 并截图
 * @param {CDP} cdp - CDP 客户端
 * @param {string} html - 页面 HTML
 * @param {string} outFile - 输出文件
 * @param {number} [width=1280] - 视口宽度
 * @returns {Promise<void>} 完成
 */
async function renderHtmlToPng(cdp, html, outFile, width = 1280) {
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  await cdp.send('Page.enable', {}, sessionId);
  await cdp.send('Emulation.setDeviceMetricsOverride',
    { width, height: 900, deviceScaleFactor: 2, mobile: false }, sessionId);
  const dataUrl = 'data:text/html;charset=utf-8,' + encodeURIComponent(html);
  await cdp.send('Page.navigate', { url: dataUrl }, sessionId);
  await new Promise(r => setTimeout(r, 900));
  const metrics = await cdp.send('Page.getLayoutMetrics', {}, sessionId);
  const h = Math.min(Math.ceil(metrics.cssContentSize.height) + 8, 2400);
  await cdp.send('Emulation.setDeviceMetricsOverride',
    { width, height: h, deviceScaleFactor: 2, mobile: false }, sessionId);
  await new Promise(r => setTimeout(r, 300));
  const shot = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }, sessionId);
  fs.writeFileSync(outFile, Buffer.from(shot.data, 'base64'));
  await cdp.send('Target.closeTarget', { targetId });
}

const CONSOLE_CSS = `
  body{margin:0;background:#0b0e14;color:#d7dae0;font-family:Consolas,"Cascadia Mono","Microsoft YaHei",monospace;font-size:13px;line-height:1.7}
  .bar{background:#161b24;padding:10px 16px;display:flex;align-items:center;gap:8px;border-bottom:1px solid #232a36}
  .dot{width:11px;height:11px;border-radius:50%}
  .r{background:#ff5f57}.y{background:#febc2e}.g{background:#28c840}
  .title{margin-left:10px;color:#8b93a1;font-size:12px}
  .tab{padding:6px 14px;background:#0b0e14;color:#e8eaf0;border-top:2px solid #ff7a45;font-size:12px}
  .body{padding:14px 18px}
  .ln{white-space:pre-wrap;word-break:break-all;margin-bottom:2px}
  .t{color:#565f73}
  .tag{color:#e0af68}
  .ok{color:#9ece6a}
  .num{color:#7aa2f7}
  .note{margin:10px 16px 0;padding:8px 12px;background:#2a2113;border-left:3px solid #e0af68;color:#e0af68;font-size:12px;border-radius:4px}
`;

/**
 * 渲染浏览器控制台截图
 * @param {Array<string>} logs - 日志行
 * @param {string} mode - real / mock
 * @param {string} outFile - 输出文件
 * @param {CDP} cdp - CDP 客户端
 * @returns {Promise<void>} 完成
 */
async function renderConsolePng(logs, mode, outFile, cdp) {
  const rows = logs.map(line => {
    const t = new Date().toTimeString().slice(0, 8);
    let cls = 'ln';
    if (line.startsWith('[error]')) cls = 'ln'; // 保持样式简单，用颜色区分关键字
    const colored = esc(line)
      .replace(/^\[warning\]/, '<span class="tag">[warning]</span>')
      .replace(/^\[error\]/, '<span class="tag">[error]</span>')
      .replace(/^\[log\]/, '<span class="ok">[log]</span>')
      .replace(/^\[gxh_ai\]/, '<span class="ok">[gxh_ai]</span>')
      .replace(/^\[API\]/, '<span class="num">[API]</span>');
    return `<div class="${cls}"><span class="t">${t}</span>  ${colored}</div>`;
  }).join('');

  const note = mode === 'mock'
    ? '<div class="note">⚠ 本次为离线模拟（LLM_MOCK=1）下的演示数据，仅用于展示取证格式；替换真实 Key 并设 LLM_MOCK=0 后重新运行本脚本即可得到真实调用截图。</div>'
    : '';

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${CONSOLE_CSS}</style></head><body>
    <div class="bar"><span class="dot r"></span><span class="dot y"></span><span class="dot g"></span>
      <span class="title">http://localhost:8325/ai.html —— DevTools Console</span></div>
    <div class="tab">Console</div>
    <div class="body">${rows}</div>${note}
  </body></html>`;

  await renderHtmlToPng(cdp, html, outFile);
}

/**
 * 从取证日志中取最近一次 chat 记录
 * @returns {Object|null} 记录对象
 */
function readLastEvidence() {
  const file = path.join(ROOT, 'logs', 'llm-evidence.log');
  if (!fs.existsSync(file)) return null;
  const raw = fs.readFileSync(file, 'utf8');
  const blocks = raw.split('-'.repeat(80)).map(s => s.trim()).filter(Boolean);
  const records = [];
  for (const b of blocks) {
    const start = b.indexOf('{');
    if (start === -1) continue;
    try {
      records.push(JSON.parse(b.slice(start)));
    } catch (e) { /* 跳过损坏行 */ }
  }
  const chats = records.filter(r => r.path && r.path.includes('/api/ai/chat'));
  return chats.length ? chats[chats.length - 1] : records[records.length - 1] || null;
}

/**
 * 渲染后端终端取证截图（提示词 + 返回内容）
 * @param {Object} rec - 取证记录
 * @param {CDP} cdp - CDP 客户端
 * @param {string} outFile - 输出文件
 * @returns {Promise<void>} 完成
 */
async function renderPromptPng(rec, cdp, outFile) {
  const note = rec.mode === 'mock'
    ? '<div class="warn">⚠ 当前为离线模拟模式（LLM_MOCK=1），以下内容为本地规则生成的演示数据；<br>正式取证请在 backend/.env 填入真实 API Key 并设置 LLM_MOCK=0，重启后重新提问。</div>'
    : '';

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    body{margin:0;background:#0b0e14;color:#d7dae0;font-family:Consolas,"Cascadia Mono","Microsoft YaHei",monospace;font-size:13px;line-height:1.75}
    .bar{background:#161b24;padding:10px 16px;display:flex;align-items:center;gap:8px;border-bottom:1px solid #232a36}
    .dot{width:11px;height:11px;border-radius:50%}.r{background:#ff5f57}.y{background:#febc2e}.g{background:#28c840}
    .title{margin-left:10px;color:#8b93a1;font-size:12px}
    .body{padding:16px 20px}
    h3{font-size:13px;color:#7aa2f7;margin:18px 0 8px;font-weight:normal}
    h3:first-child{margin-top:0}
    pre{margin:0;white-space:pre-wrap;word-break:break-all;background:#11151d;border:1px solid #232a36;border-radius:6px;padding:12px 14px;color:#c9d1d9}
    .k{color:#e0af68}.v{color:#9ece6a}
    .warn{margin:14px 20px 0;padding:10px 14px;background:#2a2113;border-left:3px solid #e0af68;color:#e0af68;font-size:12px;border-radius:4px;line-height:1.6}
  </style></head><body>
    <div class="bar"><span class="dot r"></span><span class="dot y"></span><span class="dot g"></span>
      <span class="title">后端终端 —— node backend/server.js（AI 调用取证）</span></div>
    <div class="body">
      <h3>■ 运行信息</h3>
      <pre><span class="k">时间</span>     : ${esc(rec.time)}
<span class="k">模式</span>     : ${rec.mode === 'mock' ? 'mock（离线模拟）' : 'real（真实调用）'}
<span class="k">模型</span>     : ${esc(rec.model)}
<span class="k">接口</span>     : ${esc(rec.path)}
<span class="k">耗时</span>     : ${rec.elapsed_ms} ms
<span class="k">Token</span>    : ${rec.usage ? esc(JSON.stringify(rec.usage)) : '—'}</pre>

      <h3>■ 发给 LLM 的提示词（system + 多轮 messages）</h3>
      <pre>${esc(rec.prompt)}</pre>

      <h3>■ LLM 返回内容</h3>
      <pre>${esc(rec.answer)}</pre>
    </div>
    ${note}
  </body></html>`;

  await renderHtmlToPng(cdp, html, outFile);
}

(async () => {
  ensureDir(OUT);
  const { proc, wsUrl } = await launchChrome();
  const cdp = new CDP(wsUrl);
  await cdp.ready;

  // 1) 浏览器控制台取证：触发一次真实的前端请求
  const question = '50元以内的宿舍屯粮推荐';
  const logs = await captureBrowserConsole(cdp, question);
  fs.writeFileSync(path.join(OUT, '07-console-browser.txt'), logs.join('\n'), 'utf8');
  const health = await (await fetch(BASE + '/api/health')).json();
  const mode = health.data.mock ? 'mock' : 'real';
  await renderConsolePng(logs, mode, path.join(OUT, '07-console-browser.png'), cdp);

  // 2) 后端终端取证：提示词 + 返回内容
  const rec = readLastEvidence();
  if (rec) {
    fs.writeFileSync(path.join(OUT, '08-prompt-response.txt'),
      JSON.stringify(rec, null, 2), 'utf8');
    await renderPromptPng(rec, cdp, path.join(OUT, '08-prompt-response.png'));
  }

  cdp.close();
  proc.kill();
  console.log('✅ 控制台取证截图：shots/07-console-browser.png');
  console.log('✅ 提示词与回复截图：shots/08-prompt-response.png');
  console.log('当前模式：' + (mode === 'mock' ? '离线模拟（演示数据）' : '真实调用'));
})().catch(e => {
  console.error('取证脚本失败：', e);
  process.exit(1);
});
