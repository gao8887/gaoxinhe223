# 提示词记录（gaoxinhe_prompt.md）

姓名：gaoxinhe | 学号：24001010223 |
时间：2026-12-08 | 大模型：DeepSeek-V4-Flash |

> 记录规则：每次向 AI 发出开发指令后，追加一条「时间 | 提示词全文 | 大模型名称」，只追加不覆盖。
> 第 01~11 条为早期协作记录（迁移自 yuanlei_prompt.md），第 12~19 条为本项目扩展阶段记录。

## 一、历史记录（2026-11-19 ~ 2026-12-06）

### 01 时间：2026-11-19 ｜ 大模型：Trae AI

提示词全文：

> 搭建《高级网页设计I》LLM应用设计实验的项目骨架：在仿拼多多移动端页面（pdd.html / pdd.css）基础上做 AI 导购客服。技术栈为原生 HTML/CSS/JS 前端 + Node.js/Express 后端，后端端口固定 8325（学号后三位），API Key 只放后端 .env。先不要写业务逻辑，只建目录、写 AGENTS.md 与 README.md，说明目录边界与验证方式。

### 02 时间：2026-11-19 ｜ 大模型：Trae AI

提示词全文：

> 编写商品目录 catalog.js，22 件商品，字段包含 id、name、price、origin、category、icon（emoji 占位图，保证离线可跑）、tags、sold、ship、desc。分类为推荐/食品/百货/男装/鞋包/水果/医药，商品内容要与 pdd.html 里原有的商品（狗窝、挂钩、净水器、坐垫等）对应，便于截图与演示。

### 03 时间：2026-11-20 ｜ 大模型：Trae AI

提示词全文：

> 实现后端中间层：POST /api/ai/chat（支持 stream 流式）、POST /api/ai/recommend（结构化 JSON 输出）、GET /api/goods、GET /api/sessions、GET /api/health。要求：统一响应体 { code, msg, data }；system prompt 由后端强制注入，前端只能传 user/assistant；把发给 LLM 的提示词与 LLM 返回内容打印到终端并落盘到 logs/llm-evidence.log 作为取证；错误码要可区分参数错误、超时、上游错误。

### 04 时间：2026-11-20 ｜ 大模型：Trae AI

提示词全文：

> 写 system prompt：角色是"拼多多 AI 导购客服"，给顾客做推荐、比价、使用建议、售后指引。约束：只能推荐商品库中真实存在的商品，不能编造价格和销量；每次最多推荐 3 件；推荐时用 [[商品编号]] 标注便于前端渲染卡片；回答不超过 150 字，口语化。再写一个结构化输出的 system prompt，要求模型只输出 JSON，字段为 intent/category/budget/goods_ids/reply/confidence/need_review。

### 05 时间：2026-11-21 ｜ 大模型：Trae AI

提示词全文：

> 写前端 AI 客服页 ai.html 与 gxh_ai.js：移动端风格与 pdd.css 一致（主色 #e64398）。要求：支持 Enter 发送、Shift+Enter 换行；流式逐字渲染；AI 回复下方渲染商品卡片（横向滑动）；顶部显示"真实调用/离线模拟"角标；提供快捷提问按钮；把发给 LLM 的 messages、收到的回复、Token 用量都打印到浏览器控制台，作为报告里的控制台截图取证。

### 06 时间：2026-11-22 ｜ 大模型：Trae AI

提示词全文：

> 把我课上写的 pdd.html / pdd.css 迁移成新项目的前端（frontend/index.html + css/pdd.css），保留原样式与商品卡片布局，把外网图片（picsum.photos）换成本地 emoji 占位，避免离线或断网时页面空白。所有 CSS 类名、DOM id、JS 变量统一加 gxh_ 前缀，原有的 gxh- 连字符写法改成下划线。

### 07 时间：2026-11-23 ｜ 大模型：Trae AI

提示词全文：

> 补后端离线模拟能力：没有 API Key 时（LLM_MOCK=1）用本地规则生成回复，格式与真实调用完全一致，界面上明确标注"离线模拟"，不能把模拟数据伪装成真实模型输出。模拟回复要根据问题召回商品：用领域同义词映射（狗/保暖→G1005,G1001；屯粮/宿舍→G1006,G1007,G1008 等），并解析"50元以内""预算300"这类预算数字，按分类和预算过滤。

### 08 时间：2026-11-24 ｜ 大模型：Trae AI

提示词全文：

> 写数据库部分：MySQL 8.0 建表脚本 schema.sql，六张表 chat_session、chat_message、goods、chat_message_goods、ai_call_log、user，含外键与索引，goods 写 22 条商品数据，会话/消息写不少于 8 条演示数据。同时写 yuan_database.md 说明每张表字段、E-R 关系、接口与表的对应关系，以及"无 MySQL 时降级为 JSON 文件"的设计取舍。

### 09 时间：2026-11-24 ｜ 大模型：Trae AI

提示词全文：

> 用 Chrome DevTools Protocol 写截图脚本 tools/shoot.js：无头模式打开 http://localhost:8325 的首页、AI 客服页、搜索页，模拟输入问题并等待流式回复结束，保存 PNG 到 shots/，同时把浏览器控制台的 console.log 保存成 txt。不要依赖 puppeteer，用 Node 24 内置的 WebSocket 直连 CDP 即可。

### 10 时间：2026-11-25 ｜ 大模型：Trae AI

提示词全文：

> 写 tools/evidence.js 与 tools/evidence-render.js：一个负责真实触发一次前端提问并收集控制台日志，一个负责把"浏览器控制台日志"和"后端终端里的提示词/返回内容"渲染成暗色终端风格的 PNG 取证图。离线模拟模式下必须在图上明确标注"演示数据"，防止误用。

### 11 时间：2026-11-25 ｜ 大模型：Trae AI

提示词全文：

> 检查并修正样式：移动端首页底部固定导航遮挡了商品价格，把 body 的 padding-bottom 调大到 96px；JSON 模式截图时页面要停留在单轮对话（先切模式再输入问题），不要带上一次会话的历史；控制台截图高度按内容裁剪，不要留大片空白。


## 二、扩展阶段记录（2026-12-07 ~ 2026-12-08）

### 12 时间：2026-12-07 13:40 ｜ 大模型：DeepSeek-V4-Flash

提示词全文：

> 对照《高级网页设计I 三级项目报告2026》模板与《三级项目实验指导书》，盘点现有 pdd-ai 项目：指出旧报告用的是 LLM 应用设计模板、前台只有 2 个页面，不满足指导书「不少于 8 个前台页面」的硬性要求，给出把项目扩展成完整三级项目的方案。

### 13 时间：2026-12-07 13:52 ｜ 大模型：DeepSeek-V4-Flash

提示词全文：

> 把前台从 2 页扩展为 8 页：首页、列表页、详情页、搜索页、登录页、注册页、个人中心、AI 导购。要求原生 HTML/CSS/JS、禁止任何框架与 CDN、移动端 480px 布局、JavaScript 效果不少于 6 个、动画不少于 3 类，并抽取公共 JS 与公共 CSS。

### 14 时间：2026-12-07 14:05 ｜ 大模型：DeepSeek-V4-Flash

提示词全文：

> 数据层从 JSON 文件 mock 迁移到真实关系库：用 Node 24 内置 node:sqlite 建 8 张 gxh_ 前缀表，写入分类/商品/用户/收藏/AI 会话等测试数据，删除所有 mock 分支，接口统一响应体不变。

### 15 时间：2026-12-07 14:16 ｜ 大模型：DeepSeek-V4-Flash

提示词全文：

> 实现后台管理 4 个页面：数据看板、商品管理、分类管理、用户管理；三个实体都要有增删改查、搜索与分页，仪表盘图表必须由统计接口的真实数据驱动，未登录访问管理接口要被拦截。图表用原生 canvas 自绘，不引第三方库。

### 16 时间：2026-12-07 14:33 ｜ 大模型：DeepSeek-V4-Flash

提示词全文：

> 追加全栈项目规则到 AGENTS.md：端口固定 8223、数据库改用 MySQL（凭据写进 backend/.env）、类名/变量/函数/表名统一 gxh_ 前缀、文件头注释含姓名学号时间模型、建立 gaoxinhe_prompt.md、backend/gxh_interface.md、backend/gxh_database.md 三份追加式记录文件。按规则把 npm 源切到 npmmirror 并安装 mysql2 与 cors。

### 17 时间：2026-12-07 14:47 ｜ 大模型：DeepSeek-V4-Flash

提示词全文：

> 把项目整体从 C:/ggggaaaammmeee/web/pdd-ai 迁移到 C:/gao333：先复制并校验一致性，再删除原目录，保证迁移后 8 个前台页与 4 个后台页全部可访问。

### 18 时间：2026-12-08 09:45 ｜ 大模型：DeepSeek-V4-Flash

提示词全文：

> 在 C:/gao333 初始化 git 仓库，按功能拆分提交：工程配置、数据库、接口、前台 8 页、后台 4 页、文档、测试脚本，commit message 使用 Conventional Commits 前缀。

### 19 时间：2026-12-08 09:55 ｜ 大模型：DeepSeek-V4-Flash

提示词全文：

> 统一全部源文件的文件头注释为「姓名、学号、时间、大模型」四要素格式；在 frontend/index.html 追加所有页面的超链接入口（文件名含 detail 的页面除外）；用真实数据库导出 backend/gxh_database.md，并整理 backend/gxh_interface.md。
