/**
 * 抓取一张真实的 AI 导购对话截图（含商品卡片），用于报告 2.1.6。
 * 姓名：gaoxinhe | 学号：24001010223 | 时间：2026-12-08 | 大模型：DeepSeek-V4-Flash
 */
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9342;
const PROFILE = 'C:/gao333/shots/.chrome-ai';
const OUT = 'C:/gao333/report/img/page-ai-raw.png';
const URL = 'http://127.0.0.1:8223/ai.html?q=' + encodeURIComponent('冬天农村土狗怕冷，有什么保暖的？');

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

  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const s = (method, params = {}) => new Promise((res, rej) => {
    const i = ++id;
    pending.set(i, { resolve: res, reject: rej });
    ws.send(JSON.stringify({ id: i, method, params, sessionId }));
  });
  await s('Page.enable');
  await s('Runtime.enable');
  await s('Emulation.setDeviceMetricsOverride', { width: 430, height: 1600, deviceScaleFactor: 2, mobile: true });
  await s('Page.navigate', { url: URL });

  // 等待真实大模型回复结束（发送按钮恢复可用）
  for (let i = 0; i < 60; i += 1) {
    await new Promise(r => setTimeout(r, 700));
    const r = await s('Runtime.evaluate', {
      expression: 'document.getElementById("gxh_ai_send") ? document.getElementById("gxh_ai_send").disabled : false',
      returnByValue: true
    });
    if (r.result && r.result.value === false && i > 3) break;
  }
  await new Promise(r => setTimeout(r, 800));

  const metrics = await s('Page.getLayoutMetrics');
  const h = Math.min(2400, Math.ceil(metrics.cssContentSize.height));
  await s('Emulation.setDeviceMetricsOverride', { width: 430, height: h, deviceScaleFactor: 2, mobile: true });
  await new Promise(r => setTimeout(r, 500));
  const shot = await s('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(OUT, Buffer.from(shot.data, 'base64'));
  console.log('已保存', OUT, '高度', h);
  ws.close();
  proc.kill();
})().catch(e => { console.error('失败：', e.message); process.exit(1); });
