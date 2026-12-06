# 拼多多 · AI 导购客服

> 《高级网页设计I》LLM 应用设计实验　|　学号 24001010223　|　姓名 高薪和　|　班级 计算机24002

在课上完成的「仿拼多多移动端商城」页面上，接入大语言模型，做成一个**能真的聊、能推荐商品、能输出结构化 JSON** 的 AI 导购客服。

## 功能清单

| 模块 | 功能 | 说明 |
| --- | --- | --- |
| 商城首页 | 商品流、分类 Tab、搜索、底部导航、AI 导购入口 | 商品数据来自 `/api/goods`，22 件演示商品 |
| AI 导购客服 | 多轮对话、流式输出、商品卡片推荐 | 对话上下文保存到数据库，`/sessions` 可回放 |
| 结构化输出 | 自然语言 → JSON，字段校验 + 失败重试 + 兜底 | 对应实验的 Harness Engineering 方向 |
| 消息中心 | 会话列表、历史消息回放 | 从数据库读取，点击可继续对话 |
| 安全 | API Key 只存在后端 `.env`，前端零接触 | 前端只提交 `messages`，`system prompt` 由后端注入 |

## 技术栈

- 前端：原生 HTML / CSS / JavaScript（无框架、无 CDN，字体图标本地化）
- 后端：Node.js 24 + Express 4（中间层代理、SSE 流式转发）
- 大模型：硅基流动 SiliconFlow，默认 `deepseek-ai/DeepSeek-V4-Flash`
- 数据库：MySQL 8.0（无库环境自动降级为 JSON 文件存储）
- 工具：Chrome DevTools Protocol 截图取证脚本

## 目录结构

```
pdd-ai/
├── AGENTS.md                    # 给 AI 助手的项目规则
├── catalog.js                   # 商品目录（前后端共用）
├── package.json
├── README.md
├── backend/
│   ├── .env                     # 环境变量（已 gitignore）
│   ├── server.js                # 服务入口，端口 8325
│   ├── lib/
│   │   ├── llm.js               # 大模型调用（流式 / JSON）
│   │   ├── mock.js              # 离线模拟回复（无 Key 时联调用）
│   │   ├── prompts.js           # system prompt（提示词工程）
│   │   ├── store.js             # 数据访问层
│   │   └── util.js              # 日志、统一响应、取证落盘
│   ├── routes/
│   │   ├── ai.js                # /api/ai/chat、/api/ai/recommend
│   │   └── store.js             # /api/goods、/api/sessions、/api/health
│   ├── sql/schema.sql           # 建表 SQL + 测试数据
│   └── logs/                    # 运行期取证日志（已 gitignore）
├── frontend/
│   ├── index.html               # 商城首页
│   ├── ai.html                  # AI 导购客服页
│   ├── css/pdd.css              # 商城样式（由课上 pdd.css 迁移）
│   ├── css/gxh_ai.css           # AI 相关样式
│   ├── js/gxh_common.js         # 公共请求与渲染
│   ├── js/gxh_shop.js           # 商城页逻辑
│   ├── js/gxh_ai.js             # 聊天页逻辑
│   └── font/                    # 本地图标字体
├── tools/                       # 自测、截图、取证脚本
├── shots/                       # 截图产物
├── yuan_interface.md            # 接口文档
├── yuan_database.md             # 数据库文档
└── yuanlei_prompt.md            # 提示词与 AI 协作记录
```

## 快速开始

```bash
npm install

# 方式一：离线演示（无需 API Key，回复由本地规则生成，用于联调与截图）
# backend/.env 保持 LLM_MOCK=1

# 方式二：真实调用（考核/提交使用）
# 编辑 backend/.env：
#   LLM_API_KEY=sk-你的密钥
#   LLM_MOCK=0

npm start
# 浏览器打开 http://localhost:8325/index.html
```

## 部署上线（公网可访问）

GitHub Pages 只能托管静态文件，跑不了 Node 后端，所以**前端放 Pages、后端单独部署**：

1. 后端部署到 Render（免费版够用），仓库里已带 `render.yaml` 蓝图与 `Dockerfile`；
2. 在 [frontend/js/gxh_config.js](frontend/js/gxh_config.js) 里把 `GXH_BACKEND_BASE_URL` 填成后端公网地址；
3. 推送后 Pages 会自动更新，链接即可正常加载商品、对话。

完整步骤见 [部署上线.md](部署上线.md)，环境变量模板见 [.env.example](.env.example)。
后端已开放 CORS（`Access-Control-Allow-Origin: *`），跨域请求可直接用。

后端启动后终端会打印：

```
 拼多多 · AI 导购客服  已启动
 地址：http://localhost:8325/index.html
 端口：8325（学号后三位）
 模型：deepseek-ai/DeepSeek-V4-Flash  模式：真实调用(real)
 接口：POST /api/ai/chat | POST /api/ai/recommend | GET /api/goods | GET /api/health
```

## 接口速览

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/health` | 运行状态、当前模型、真实/模拟模式 |
| GET | `/api/goods?category=食品` | 商品列表 |
| POST | `/api/ai/chat` | 对话，`stream:true` 时返回 SSE 流 |
| POST | `/api/ai/recommend` | 结构化 JSON 输出（带校验与重试） |
| GET | `/api/sessions` | 会话列表 |
| GET | `/api/sessions/:id/messages` | 历史消息 |
| DELETE | `/api/sessions/:id` | 删除会话 |

完整字段说明见 `yuan_interface.md`。

## 数据库

```bash
mysql -u root -p < backend/sql/schema.sql
```

建库、建表与测试数据都在 `backend/sql/schema.sql`，表结构说明见 `yuan_database.md`。
未配置 MySQL 时，`backend/lib/store.js` 会自动把数据写到 `backend/data/pdd_ai.json`，接口行为不变，方便在没有数据库的机器上演示。

## 取证与截图

```bash
node tools/test-api.js                       # 接口自测，验证全链路
node tools/shoot.js                          # 页面截图 -> shots/
node tools/evidence.js                       # 抓浏览器控制台 + 后端提示词 -> shots/
node tools/evidence-render.js                # 把日志渲染成图片
```

截图会标注当前是「真实调用」还是「离线模拟」：`LLM_MOCK=1` 的截图仅用于展示格式，正式报告请用真实 Key 重新生成。

## 安全说明

- API Key 只出现在 `backend/.env`，已加入 `.gitignore`；
- 前端只传 `messages`，无法覆盖 `system prompt`；
- 所有接口返回统一结构，错误不向前端泄漏堆栈与密钥；
- 截图展示密钥时使用 `key_masked.html` 的打码样式（前 12 位 + 后 8 位）。

## 提交清单

- [ ] 源码压缩包：`24001010223-高薪和.zip`（删除 `node_modules`、`backend/.env`、`shots/.chrome-profile*`）
- [ ] 项目报告：`24001010223-高薪和.docx`
- [ ] 数据库脚本：`backend/sql/schema.sql`
- [ ] 文档：`README.md`、`yuan_interface.md`、`yuan_database.md`、`yuanlei_prompt.md`、`AGENTS.md`
