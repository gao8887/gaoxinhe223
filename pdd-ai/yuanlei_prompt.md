# 提示词与 AI 协作记录（yuanlei_prompt.md）

> 记录规则：每次向 AI 发出开发指令后，按 `时间 | 模型 | 提示词全文` 追加到文件末尾，只追加不覆盖。
> 作者：高薪和　学号：24001010223　班级：计算机24002

---

**时间**：2026-11-19
**模型**：Trae AI

**提示词内容**：
搭建《高级网页设计I》LLM应用设计实验的项目骨架：在仿拼多多移动端页面（pdd.html / pdd.css）基础上做 AI 导购客服。技术栈为原生 HTML/CSS/JS 前端 + Node.js/Express 后端，后端端口固定 8325（学号后三位），API Key 只放后端 .env。先不要写业务逻辑，只建目录、写 AGENTS.md 与 README.md，说明目录边界与验证方式。

---

**时间**：2026-11-19
**模型**：Trae AI

**提示词内容**：
编写商品目录 catalog.js，22 件商品，字段包含 id、name、price、origin、category、icon（emoji 占位图，保证离线可跑）、tags、sold、ship、desc。分类为推荐/食品/百货/男装/鞋包/水果/医药，商品内容要与 pdd.html 里原有的商品（狗窝、挂钩、净水器、坐垫等）对应，便于截图与演示。

---

**时间**：2026-11-20
**模型**：Trae AI

**提示词内容**：
实现后端中间层：POST /api/ai/chat（支持 stream 流式）、POST /api/ai/recommend（结构化 JSON 输出）、GET /api/goods、GET /api/sessions、GET /api/health。要求：统一响应体 { code, msg, data }；system prompt 由后端强制注入，前端只能传 user/assistant；把发给 LLM 的提示词与 LLM 返回内容打印到终端并落盘到 logs/llm-evidence.log 作为取证；错误码要可区分参数错误、超时、上游错误。

---

**时间**：2026-11-20
**模型**：Trae AI

**提示词内容**：
写 system prompt：角色是"拼多多 AI 导购客服"，给顾客做推荐、比价、使用建议、售后指引。约束：只能推荐商品库中真实存在的商品，不能编造价格和销量；每次最多推荐 3 件；推荐时用 [[商品编号]] 标注便于前端渲染卡片；回答不超过 150 字，口语化。再写一个结构化输出的 system prompt，要求模型只输出 JSON，字段为 intent/category/budget/goods_ids/reply/confidence/need_review。

---

**时间**：2026-11-21
**模型**：Trae AI

**提示词内容**：
写前端 AI 客服页 ai.html 与 gxh_ai.js：移动端风格与 pdd.css 一致（主色 #e64398）。要求：支持 Enter 发送、Shift+Enter 换行；流式逐字渲染；AI 回复下方渲染商品卡片（横向滑动）；顶部显示"真实调用/离线模拟"角标；提供快捷提问按钮；把发给 LLM 的 messages、收到的回复、Token 用量都打印到浏览器控制台，作为报告里的控制台截图取证。

---

**时间**：2026-11-22
**模型**：Trae AI

**提示词内容**：
把我课上写的 pdd.html / pdd.css 迁移成新项目的前端（frontend/index.html + css/pdd.css），保留原样式与商品卡片布局，把外网图片（picsum.photos）换成本地 emoji 占位，避免离线或断网时页面空白。所有 CSS 类名、DOM id、JS 变量统一加 gxh_ 前缀，原有的 gxh- 连字符写法改成下划线。

---

**时间**：2026-11-23
**模型**：Trae AI

**提示词内容**：
补后端离线模拟能力：没有 API Key 时（LLM_MOCK=1）用本地规则生成回复，格式与真实调用完全一致，界面上明确标注"离线模拟"，不能把模拟数据伪装成真实模型输出。模拟回复要根据问题召回商品：用领域同义词映射（狗/保暖→G1005,G1001；屯粮/宿舍→G1006,G1007,G1008 等），并解析"50元以内""预算300"这类预算数字，按分类和预算过滤。

---

**时间**：2026-11-24
**模型**：Trae AI

**提示词内容**：
写数据库部分：MySQL 8.0 建表脚本 schema.sql，六张表 chat_session、chat_message、goods、chat_message_goods、ai_call_log、user，含外键与索引，goods 写 22 条商品数据，会话/消息写不少于 8 条演示数据。同时写 yuan_database.md 说明每张表字段、E-R 关系、接口与表的对应关系，以及"无 MySQL 时降级为 JSON 文件"的设计取舍。

---

**时间**：2026-11-24
**模型**：Trae AI

**提示词内容**：
用 Chrome DevTools Protocol 写截图脚本 tools/shoot.js：无头模式打开 http://localhost:8325 的首页、AI 客服页、搜索页，模拟输入问题并等待流式回复结束，保存 PNG 到 shots/，同时把浏览器控制台的 console.log 保存成 txt。不要依赖 puppeteer，用 Node 24 内置的 WebSocket 直连 CDP 即可。

---

**时间**：2026-11-25
**模型**：Trae AI

**提示词内容**：
写 tools/evidence.js 与 tools/evidence-render.js：一个负责真实触发一次前端提问并收集控制台日志，一个负责把"浏览器控制台日志"和"后端终端里的提示词/返回内容"渲染成暗色终端风格的 PNG 取证图。离线模拟模式下必须在图上明确标注"演示数据"，防止误用。

---

**时间**：2026-11-25
**模型**：Trae AI

**提示词内容**：
检查并修正样式：移动端首页底部固定导航遮挡了商品价格，把 body 的 padding-bottom 调大到 96px；JSON 模式截图时页面要停留在单轮对话（先切模式再输入问题），不要带上一次会话的历史；控制台截图高度按内容裁剪，不要留大片空白。

---
