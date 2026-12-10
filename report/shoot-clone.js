/**
 * 截图 7 个页面，用于与拼多多真机截图逐页比对
 * 姓名：gaoxinhe | 学号：24001010223 | 时间：2026-12-08 | 大模型：DeepSeek-V4-Flash
 */
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://127.0.0.1:8223';
const OUT = 'C:/gao333/report/clone';
const PORT = 9350;
const PROFILE = 'C:/gao333/shots/.chrome-clone';

const TASKS = [
  { n: '01-home', u: '/index.html' },
  { n: '02-category', u: '/category.html?cat=' + encodeURIComponent('百货') },
  { n: '03-detail', u: '/detail.html?id=G3002' },
  { n: '04-search', u: '/search.html' },
  { n: '05-profile', u: '/profile.html' },
  { n: '06-chat', u: '/chat.html' },
  { n: '07-login', u: '/login.html' },
  { n: '08-coupon', u: '/coupon.html' }
];

fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const proc = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=3',
    `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`, '--no-first-run', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 80; i += 1) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (r.ok) { wsUrl = (await r.json()).webSocketDebuggerUrl; break; }
    } catch (e) { /* wait */ }
    await new Promise(r => setTimeout(r, 250));
  }
  const ws = new WebSocket(wsUrl);
  let id = 0;
  const pending = new Map();
  await new Promise(r => ws.addEventListener('open', r));
  ws.addEventListener('message', ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const p = pending.get(m.id);
      pending.delete(m.id);
      m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result);
    }
  });
  const send = (method, params = {}) => new Promise((res, rej) => {
    const i = ++id;
    pending.set(i, { resolve: res, reject: rej });
    ws.send(JSON.stringify({ id: i, method, params }));
  });

  for (const t of TASKS) {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const s = (method, params = {}) => new Promise((res, rej) => {
      const i = ++id;
      pending.set(i, { resolve: res, reject: rej });
      ws.send(JSON.stringify({ id: i, method, params, sessionId }));
    });
    const logs = [];
    await s('Runtime.enable');
    await s('Page.enable');
    await s('Log.enable');
    await s('Emulation.setDeviceMetricsOverride', {
      width: 430, height: 932, deviceScaleFactor: 3, mobile: true
    });
    await s('Page.navigate', { url: BASE + t.u });
    await new Promise(r => setTimeout(r, 1200));

    const metrics = await s('Page.getLayoutMetrics');
    const h = Math.min(3000, Math.ceil(metrics.cssContentSize.height));
    await s('Emulation.setDeviceMetricsOverride', {
      width: 430, height: h, deviceScaleFactor: 3, mobile: true
    });
    await new Promise(r => setTimeout(r, 400));
    const shot = await s('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT, t.n + '.png'), Buffer.from(shot.data, 'base64'));
    console.log('✅', t.n, '->', 430 + 'x' + h);
    await send('Target.closeTarget', { targetId });
  }
  ws.close();
  proc.kill();
})().catch(e => { console.error('失败：', e.message); process.exit(1); });
