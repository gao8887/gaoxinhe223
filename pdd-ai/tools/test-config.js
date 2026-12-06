/**
 * 配置逻辑自测脚本
 * 功能简介：用伪造的 window / location 验证 gxh_config.js 在各部署场景下算出的接口地址是否正确。
 *           不依赖浏览器，直接 node 运行。
 * 用法：node tools/test-config.js
 * 作者：高薪和
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const src = fs.readFileSync(path.join(__dirname, '..', 'frontend', 'js', 'gxh_config.js'), 'utf8');

/**
 * 在伪造环境中执行配置脚本
 * 说明：配置文件里 GXH_BACKEND_BASE_URL 是硬编码的一行，测试时把那一行替换成
 *       模拟值，等价于"用户编辑配置文件后"的真实状态。
 * @param {string} hostname - 模拟的 location.hostname
 * @param {string} configured - 模拟配置的后端地址
 * @returns {{apiBase:string, logs:string[]}} 计算结果与控制台输出
 */
function run(hostname, configured) {
  const logs = [];
  const patched = src.replace(
    /window\.GXH_BACKEND_BASE_URL\s*=\s*'';/,
    "window.GXH_BACKEND_BASE_URL = " + JSON.stringify(configured) + ";"
  );
  const context = {
    window: {},
    location: { hostname, host: hostname, origin: 'https://' + hostname },
    URL,
    console: {
      log: m => logs.push('log ' + m),
      warn: m => logs.push('warn ' + m),
      error: m => logs.push('error ' + m)
    }
  };
  vm.createContext(context);
  vm.runInContext(patched, context);
  return { apiBase: context.window.GXH_API_BASE, logs };
}

const cases = [
  ['本地同源', 'localhost', '', ''],
  ['本地同源（已配置也不绕公网）', '127.0.0.1', 'https://pdd-ai-223.onrender.com', ''],
  ['Pages + 已配置后端', 'gao8887.github.io', 'https://pdd-ai-223.onrender.com', 'https://pdd-ai-223.onrender.com'],
  ['Pages 未配置', 'gao8887.github.io', '', ''],
  ['前后端一起部署（同域）', 'pdd-ai-223.onrender.com', 'https://pdd-ai-223.onrender.com', ''],
  ['Netlify + 后端', 'pdd-ai.netlify.app', 'https://pdd-ai-223.onrender.com', 'https://pdd-ai-223.onrender.com'],
  ['配置带结尾斜杠', 'gao8887.github.io', 'https://pdd-ai-223.onrender.com/', 'https://pdd-ai-223.onrender.com']
];

let failed = 0;
cases.forEach(([name, host, cfg, expect]) => {
  const { apiBase, logs } = run(host, cfg);
  const ok = apiBase === expect;
  if (!ok) failed += 1;
  console.log((ok ? 'PASS' : 'FAIL') + ' | ' + name +
    ' -> "' + apiBase + '"' + (ok ? '' : '（期望 "' + expect + '"）'));
  if (cfg === '' && host.endsWith('github.io')) {
    const warned = logs.some(l => l.startsWith('warn'));
    console.log('      未配置时给出提示：' + (warned ? '是' : '否'));
    if (!warned) failed += 1;
  }
});

console.log(failed === 0 ? '\n全部通过' : '\n有 ' + failed + ' 项失败');
process.exit(failed === 0 ? 0 : 1);
