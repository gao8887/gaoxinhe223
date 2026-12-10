/**
 * 姓名：gaoxinhe | 学号：24001010223 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4-Flash |
 * 展示层格式化工具
 * 功能简介：销量数字转"1.2万"这类中文展示文案，供仓库层与前端接口共用。
 */

/**
 * 把销量数字格式化成中文展示文案
 * @param {number} n - 销量
 * @returns {string} 形如 8642 或 1.7万
 */
function soldText(n) {
  const num = Number(n) || 0;
  return num >= 10000
    ? (num / 10000).toFixed(1).replace(/\.0$/, '') + '万'
    : String(num);
}

module.exports = { soldText };
