/**
 * 截图与前端取证脚本
 * 功能简介：通过 Chrome DevTools Protocol 驱动无头 Chrome，打开页面并截图，
 *           同时收集浏览器控制台日志，用于实验报告中的"实现截图"与"控制台取证"。
 * 用法：
 *   node tools/shoot.js              # 截图全部页面
 *   node tools/shoot.js ai           # 只截图 AI 客服页
 * 说明：使用 Node 24 内置 WebSocket，无需安装 puppeteer。
 * 作者：高薪和
 */
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8325';
const OUT_DIR = path.join(__dirname, '..', 'shots');
const DEBUG_PORT = 9333;

/** 截图任务定义 */
const TASKS = [
  {
    name: '01-home',
    url: '/index.html',
    wait: 1200,
    desc: '商城首页（商品由 /api/goods 渲染）'
  },
  {
    name: '02-ai-welcome',
    url: '/ai.html',
    wait: 1200,
    desc: 'AI 客服页初始状态'
  },
  {
    name: '03-ai-chat',
    url: '/ai.html?q=' + encodeURIComponent('冬天农村土狗怕冷，有什么保暖的？'),
    wait: 9000,
    desc: 'AI 对话：商品推荐 + 卡片'
  },
  {
    name: '04-ai-chat-2',
    url: '/ai.html?q=' + encodeURIComponent('50元以内的宿舍屯粮推荐'),
    wait: 9000,
    desc: 'AI 对话：预算约束下的推荐'
  },
  {
    name: '05-ai-json',
    url: '/ai.html',
    wait: 1200,
    clickTab: 'json',
    typeText: '送男生朋友什么礼物好，预算300',
    desc: '结构化 JSON 输出'
  },
  {
    name: '06-search',
    url: '/index.html',
    wait: 1200,
    after: async (send) => {
      await send('Runtime.evaluate', { expression: 'document.getElementById("gxh_go_search").click()' });
      await new Promise(r => setTimeout(r, 400));
    },
    desc: '搜索页'
  }
];

/**
 * 确保目录存在
 * @param {string} dir - 目录路径
 * @returns {void}
 */
function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

/**
 * 简易 CDP 客户端：基于 Node 内置 WebSocket 实现
 */
class CDP {
  /**
   * @param {string} wsUrl - 浏览器 WebSocket 调试地址
   */
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.handlers = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', () => resolve());
      this.ws.addEventListener('error', e => reject(new Error('WebSocket 连接失败')));
    });
    this.ws.addEventListener('message', ev => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method && this.handlers.has(msg.method)) {
        this.handlers.get(msg.method).forEach(fn => fn(msg.params));
      }
    });
  }

  /**
   * 发送 CDP 命令
   * @param {string} method - 命令名
   * @param {Object} [params] - 参数
   * @returns {Promise<any>} 命令结果
   */
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  /**
   * 监听 CDP 事件
   * @param {string} method - 事件名
   * @param {Function} fn - 回调
   * @returns {void}
   */
  on(method, fn) {
    if (!this.handlers.has(method)) this.handlers.set(method, []);
    this.handlers.get(method).push(fn);
  }

  /** 关闭连接 */
  close() {
    try {
      this.ws.close();
    } catch (e) { /* 忽略关闭异常 */ }
  }
}

/**
 * 启动无头 Chrome 并返回调试地址
 * @returns {Promise<{proc:ChildProcess, wsUrl:string}>} 进程与调试地址
 */
async function launchChrome() {
  ensureDir(OUT_DIR);
  const userDir = path.join(OUT_DIR, '.chrome-profile');
  const proc = spawn(CHROME, [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-device-scale-factor=2',
    '--window-size=430,932',
    `--remote-debugging-port=${DEBUG_PORT}`,
    `--user-data-dir=${userDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    'about:blank'
  ], { stdio: 'ignore' });

  // 等待调试端口可用
  for (let i = 0; i < 60; i += 1) {
    try {
      const resp = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/version`);
      if (resp.ok) {
        const info = await resp.json();
        return { proc, wsUrl: info.webSocketDebuggerUrl };
      }
    } catch (e) { /* 继续重试 */ }
    await new Promise(r => setTimeout(r, 250));
  }
  throw new Error('Chrome 调试端口未就绪');
}

/**
 * 执行单个截图任务
 * @param {CDP} cdp - CDP 客户端
 * @param {Object} task - 任务定义
 * @param {number} index - 任务序号
 * @returns {Promise<Object>} 任务结果（含控制台日志）
 */
async function runTask(cdp, task, index) {
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });

  // 会话级命令封装
  const session = {
    send: (method, params = {}) => cdp.send(method, params).then(r => r)
  };

  // 为 flatten 会话单独建立一条 WebSocket 不现实，这里改用 browser.send 携带 sessionId：
  // CDP 的 flatten 模式下需在消息体里加 sessionId，因此包一层。
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++cdp.id;
    cdp.pending.set(id, { resolve, reject });
    cdp.ws.send(JSON.stringify({ id, method, params, sessionId }));
  });

  const logs = [];
  cdp.on('Runtime.consoleAPICalled', p => {
    const text = (p.args || []).map(a => {
      if (a.type === 'string') return a.value;
      if (a.value !== undefined) return JSON.stringify(a.value);
      if (a.preview && a.preview.properties) {
        return '{' + a.preview.properties.map(x => x.name + ':' + x.value).join(',') + '}';
      }
      return a.description || a.type;
    }).join(' ');
    logs.push(`[console.${p.type}] ${text}`);
  });
  cdp.on('Runtime.exceptionThrown', p => {
    logs.push('[exception] ' + (p.exceptionDetails.exception
      ? p.exceptionDetails.exception.description
      : p.exceptionDetails.text));
  });

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 430, height: 932, deviceScaleFactor: 2, mobile: true
  });

  await send('Page.navigate', { url: BASE + task.url });
  await new Promise(r => setTimeout(r, task.wait || 1000));

  /**
   * 等待页面把请求处理完（发送按钮从 disabled 恢复）
   * 说明：真实大模型调用耗时不确定，固定 sleep 容易截到"正在思考"，
   *       所以改成轮询按钮状态，最多等 timeout 毫秒。
   * @param {number} [timeout=25000] - 最长等待时间
   * @returns {Promise<void>} 完成
   */
  const waitIdle = async (timeout = 25000) => {
    const startedAt = Date.now();
    while (Date.now() - startedAt < timeout) {
      const r = await send('Runtime.evaluate', {
        expression: 'document.getElementById("gxh_ai_send") ? document.getElementById("gxh_ai_send").disabled : false'
      });
      if (r.result && r.result.value === false) {
        // 再多等 300ms，确保 DOM 渲染与滚动完成
        await new Promise(res => setTimeout(res, 300));
        return;
      }
      await new Promise(res => setTimeout(res, 300));
    }
    console.warn('  ⚠ 等待超时（' + timeout + 'ms），可能仍在请求中');
  };

  // 结构化输出任务：先切到 JSON 模式，再由脚本模拟用户输入并点击发送
  if (task.clickTab) {
    await send('Runtime.evaluate', {
      expression: `document.querySelector('.gxh_mode_tab[data-mode="${task.clickTab}"]').click()`
    });
    await new Promise(r => setTimeout(r, 200));
    if (task.typeText) {
      const q = JSON.stringify(task.typeText);
      await send('Runtime.evaluate', {
        expression: `(function(){var i=document.getElementById('gxh_ai_input');i.value=${q};i.dispatchEvent(new Event('input'));document.getElementById('gxh_ai_send').click();})()`
      });
      await waitIdle();
    }
  }

  // 页面自带 ?q= 参数的对话任务，同样等回复结束再截图
  if (task.url.includes('?q=')) await waitIdle();

  if (task.after) await task.after(send);

  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  const file = path.join(OUT_DIR, task.name + '.png');
  fs.writeFileSync(file, Buffer.from(shot.data, 'base64'));

  fs.writeFileSync(path.join(OUT_DIR, task.name + '.console.txt'),
    logs.join('\n') || '（无控制台输出）', 'utf8');

  await cdp.send('Target.closeTarget', { targetId });
  return { name: task.name, file, logs, desc: task.desc };
}

(async () => {
  const only = process.argv[2];
  const { proc, wsUrl } = await launchChrome();
  const cdp = new CDP(wsUrl);
  await cdp.ready;

  const results = [];
  for (let i = 0; i < TASKS.length; i += 1) {
    const task = TASKS[i];
    if (only && !task.name.includes(only)) continue;
    try {
      const r = await runTask(cdp, task, i);
      results.push(r);
      console.log(`✅ ${r.name}  ${r.desc}  -> ${r.file}  (console ${r.logs.length} 条)`);
    } catch (e) {
      console.error(`❌ ${task.name} 失败：`, e.message);
    }
  }

  cdp.close();
  proc.kill();
  console.log(`\n共生成 ${results.length} 张截图，目录：${OUT_DIR}`);
})().catch(e => {
  console.error('截图脚本失败：', e);
  process.exit(1);
});
