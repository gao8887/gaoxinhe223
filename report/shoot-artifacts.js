/**
 * 报告素材截图：把 report/src 下的 HTML 渲染成 PNG（无头 Chrome + CDP）
 * 姓名：gaoxinhe | 学号：24001010223 | 时间：2026-12-08 | 大模型：DeepSeek-V4-Flash
 */
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SRC = 'C:/gao333/report/src';
const OUT = 'C:/gao333/report/img';
const PORT = 9341;
const PROFILE = 'C:/gao333/shots/.chrome-report';

const TASKS = [
  { name: 'prototype', w: 1180, h: 760 },
  { name: 'tree', w: 1000, h: 1200 },
  { name: 'prompt', w: 1000, h: 1000 },
  { name: 'db', w: 1000, h: 900 },
  { name: 'api', w: 1000, h: 1000 },
  { name: 'git', w: 1000, h: 700 },
  { name: 'ai-log', w: 1000, h: 620 }
];

(async () => {
  const proc = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=2',
    `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`, '--no-first-run', 'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 80; i += 1) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (r.ok) { wsUrl = (await r.json()).webSocketDebuggerUrl; break; }
    } catch (e) { /* 等待 */ }
    await new Promise(r => setTimeout(r, 250));
  }
  if (!wsUrl) throw new Error('Chrome 未就绪');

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
    await s('Page.enable');
    await s('Emulation.setDeviceMetricsOverride', {
      width: t.w, height: t.h, deviceScaleFactor: 2, mobile: false
    });
    await s('Page.navigate', { url: 'file:///' + path.join(SRC, t.name + '.html').replace(/\\/g, '/') });
    await new Promise(r => setTimeout(r, 900));
    const metrics = await s('Page.getLayoutMetrics');
    const h = Math.min(4000, Math.ceil(metrics.cssContentSize.height) + 16);
    await s('Emulation.setDeviceMetricsOverride', {
      width: t.w, height: h, deviceScaleFactor: 2, mobile: false
    });
    await new Promise(r => setTimeout(r, 350));
    const shot = await s('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT, t.name + '.png'), Buffer.from(shot.data, 'base64'));
    console.log('✅', t.name, '->', t.w + 'x' + h);
    await send('Target.closeTarget', { targetId });
  }

  ws.close();
  proc.kill();
})().catch(e => { console.error('截图失败：', e.message); process.exit(1); });
