# 拼多多 · AI 导购（仿拼多多移动端商城）

> 《高级网页设计I》三级项目　|　学号 24001010223　|　姓名 高薪和　|　班级 计算机24002
>
> 在线仓库：<https://gitee.com/gaoxinhe0628/gao223>（公开，main 分支）

在课上完成的「仿拼多多移动端商城」页面上，扩展为**前后端分离的完整网站**：
前台 8 个页面全部由接口数据驱动，后台配备真实数据库、登录鉴权，并接入大语言模型做 AI 导购客服。

## 前台页面清单（8 页）

| # | 页面 | 文件 | 层级 | 主要功能 |
| --- | --- | --- | --- | --- |
| 1 | 首页 | `index.html` | 一级 | 自动轮播（canvas 粒子背景）、分类 Tab 原地切换、百亿补贴四列区、猜你喜欢商品流 |
| 2 | 栏目/列表页 | `list.html` | 二级 | 分类筛选、综合/销量/价格排序、分页、空状态与骨架屏 |
| 3 | 内容/详情页 | `detail.html?id=xxx` | 三级 | URL 传参取 id、价格区、规格参数表、详情正文、同类推荐、收藏、购买栏 |
| 4 | 搜索页 | `search.html?kw=` | — | 关键词搜索、localStorage 搜索历史（增删清空）、热词推荐 |
| 5 | 登录页 | `login.html` | — | 表单校验、密码登录、连续失败 3 次出现图形验证码、登录态保持 |
| 6 | 注册页 | `register.html` | — | 用户名/昵称/密码/确认密码/验证码五项校验、密码强度条、注册即登录 |
| 7 | 个人中心 | `profile.html` | — | 用户信息、收藏/AI 会话/注册天数统计、我的收藏、改昵称、退出登录 |
| 8 | AI 导购 | `ai.html` | — | LLM 多轮对话、流式输出、商品卡片推荐、结构化 JSON 输出 |

## 技术栈

- 前端：原生 HTML5 / CSS3 / JavaScript（ES6+，无框架、无 CDN，图标字体与图片全部本地）
- 布局与动效：Flex + Grid；`transition` 悬停反馈、`@keyframes` 指示点呼吸与骨架屏、`canvas` 粒子背景与图表
- 后端：Node.js 24 + Express 4（统一响应、CORS、请求日志、错误兜底）
- 数据库：MySQL 8.0+（默认，8 张 `gxh_` 前缀表）；通过 `DB_PROVIDER` 可切换为 SQLite（零安装演示）或 Supabase（BAAS）
- 鉴权：`scrypt` 加盐密码哈希 + 服务端 token 表（7 天有效期）+ 接口 401 统一拦截
- 大模型：硅基流动 SiliconFlow，默认 `deepseek-ai/DeepSeek-V4-Flash`（API Key 只在后端 `.env`）
- 工具：Chrome DevTools Protocol 截图脚本、交互冒烟测试脚本（无需 puppeteer）

## 目录结构

```
gao333/
├── AGENTS.md                    # 项目规则（技术栈、命名、记录文件、前端约定）
├── README.md
├── catalog.js                   # 商品种子数据（建库时导入数据库）
├── package.json
├── gaoxinhe_prompt.md           # 提示词与 AI 协作记录（追加式）
├── backend/
│   ├── .env                     # 环境变量（已 gitignore）
│   ├── gxh_interface.md         # 接口文档（路径/方法/参数/响应示例，追加式）
│   ├── gxh_database.md          # 数据库文档（建库建表 SQL + 测试数据，可重建）
│   ├── server.js                # 服务入口，端口 8223
│   ├── db/
│   │   ├── mysql.js             # MySQL 连接池 + 自动建库建表 + 首次灌数据
│   │   ├── schema.mysql.sql     # MySQL 建表脚本（8 张 gxh_ 表）
│   │   ├── seed.mysql.js        # MySQL 测试数据（每表 ≥8 条）
│   │   ├── index.js             # SQLite 连接与查询封装（备选数据源）
│   │   ├── schema.sql           # SQLite 建表脚本
│   │   └── seed.js              # SQLite 测试数据
│   ├── lib/
│   │   ├── auth.js              # token 签发校验、图形验证码
│   │   ├── secret.js            # scrypt 密码哈希
│   │   ├── catalog.js           # 商品数据适配
│   │   ├── repo/                # 数据仓库：mysql / sqlite / supabase 三种实现
│   │   ├── llm.js               # 大模型调用（流式 / JSON）
│   │   ├── prompts.js           # system prompt（提示词工程）
│   │   ├── store.js             # 会话/消息/收藏数据访问
│   │   └── util.js              # 统一响应、时间格式化、取证落盘
│   ├── routes/
│   │   ├── auth.js              # 注册 / 登录 / 验证码 / 个人资料
│   │   ├── shop.js              # 分类 / 商品 / 搜索 / 收藏 / 会话 / 健康检查
│   │   ├── admin.js             # 后台统计与三个实体 CRUD
│   │   └── ai.js                # /api/ai/chat、/api/ai/recommend
│   └── data/                    # SQLite 演示库（可选数据源，已 gitignore）
├── frontend/
│   ├── index.html  list.html  detail.html  search.html
│   ├── login.html  register.html  profile.html  ai.html
│   ├── admin/       index.html  goods.html  category.html  user.html
│   ├── css/  pdd.css  gxh_ui.css  gxh_ai.css  gxh_admin.css
│   ├── js/   gxh_config.js  gxh_common.js  gxh_home.js  gxh_list.js  gxh_detail.js
│   │         gxh_search.js  gxh_auth.js  gxh_profile.js  gxh_ai.js
│   │         gxh_admin.js  gxh_chart.js
│   └── font/                    # 本地 iconfont 图标字体
├── tools/                       # 截图、冒烟测试、接口自测脚本
└── shots/                       # 截图产物（r01~r08 对应 8 个前台页面）
```

## 快速开始

```bash
npm install

# 真实调用大模型（考核/演示使用）：在 backend/.env 中配置
#   LLM_API_KEY=sk-你的密钥
#   LLM_MOCK=0
# 离线模式（无 Key 也能跑通全部页面）：LLM_MOCK=1

npm start
# 前台：http://localhost:8223/index.html
```

首次启动会自动执行 `backend/db/schema.sql` 建表并导入测试数据，
控制台会打印商品数、用户数与当前模型。端口 8223 取自学号后三位。

### 演示账号

| 角色 | 账号 | 密码 |
| --- | --- | --- |
| 管理员 | `gxh_admin` | `Gxh@2026` |
| 普通用户 | `gxh_gaoxinhe` | `Gxh@123456` |

## 接口速览

统一响应：`{ "code": 0, "msg": "ok", "data": { ... } }`，`code` 非 0 表示业务失败。

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/health` | 运行状态、模型、商品/用户/会话数量 |
| GET | `/api/categories` | 分类列表（含每类商品数） |
| GET | `/api/goods?category=&sort=&page=&size=` | 商品分页列表 |
| GET | `/api/goods/search?kw=&page=` | 关键词搜索 |
| GET | `/api/goods/:id` | 商品详情（含同类推荐） |
| GET | `/api/auth/captcha` | 图形验证码（SVG） |
| POST | `/api/auth/register` | 注册（校验 + scrypt 入库 + 自动登录） |
| POST | `/api/auth/login` | 登录（签发 token，失败 3 次需验证码） |
| GET | `/api/auth/me` | 用 token 换取当前用户 |
| POST | `/api/auth/logout` | 退出登录（销毁 token） |
| PUT | `/api/auth/profile`、`/api/auth/password` | 改昵称头像 / 改密码 |
| GET/POST/DELETE | `/api/favorites[/:goodsId]` | 收藏列表 / 收藏 / 取消收藏（需登录） |
| POST | `/api/ai/chat` | AI 对话，`stream:true` 返回 SSE |
| POST | `/api/ai/recommend` | 结构化 JSON 输出（字段校验 + 重试 + 兜底） |
| GET/DELETE | `/api/sessions[/:id[/messages]]` | 会话列表 / 历史消息 / 删除 |
| GET/POST/PUT/DELETE | `/api/admin/goods\|categories\|users` | 后台三个实体 CRUD（需管理员） |
| GET | `/api/admin/stats/overview` | 仪表盘统计（分类数量、近 7 天新增） |

## 数据库

```bash
# 方式一（推荐）：启动服务时自动建库、建表、灌测试数据
npm start        # backend/db/mysql.js 自动执行 schema.mysql.sql + seed.mysql.js
# 方式二：按 backend/gxh_database.md 里的 SQL 手动重建
```

- 8 张表：`gxh_category`、`gxh_goods`、`gxh_user`、`gxh_token`、`gxh_favorite`、`gxh_ai_session`、`gxh_ai_message`、`gxh_ai_call_log`
- 默认数据源 MySQL（`DB_PROVIDER=mysql`），库里已有 22 件商品、8 个分类、8 个用户、每表不少于 8 条测试数据
- 切换数据源只改 `.env`：`DB_PROVIDER=sqlite`（本地文件，零安装）或 `supabase`（BAAS）
- 表名与字段全部英文，表名统一以 `gxh_`（姓名拼音）开头
- 密码只存 `password_hash` 与 `salt`，数据库中无明文

## 截图与自测

```bash
node tools/shoot2.js         # 8 个前台页面截图 -> shots/r01~r08
node tools/shoot2.js home    # 只截某一页
node tools/smoke.js          # 交互冒烟测试（轮播/排序/翻页/搜索/登录/收藏）
node tools/test-api.js       # 接口自测
```

## 部署上线（可选）

前端可托管静态文件，后端需 Node 环境，因此**前端放 GitHub Pages、后端单独部署**：

1. 后端部署到 Render / Zeabur，仓库已带 `Dockerfile` 与 `render.yaml`；
2. 在 [frontend/js/gxh_config.js](frontend/js/gxh_config.js) 的 `GXH_BACKEND_BASE_URL` 填入后端公网地址；
3. 后端已开放 CORS（`Access-Control-Allow-Origin: *`）。

完整步骤见 [部署上线.md](部署上线.md)，环境变量模板见 [.env.example](.env.example)。

## 安全说明

- API Key 只出现在 `backend/.env`，已加入 `.gitignore`；
- 前端只提交 `messages`，`system prompt` 由后端强制注入，且后端拒绝 `role=system`；
- 所有接口统一响应结构，错误不向前端泄漏堆栈与密钥；
- 收藏、个人资料、后台接口均需 token，未登录返回 401，非管理员返回 403。

## 提交清单

- [ ] 源码压缩包：`24001010223-高薪和.zip`（不含 `node_modules`、`backend/.env`、`shots/.chrome-*`）
- [ ] 项目报告：`24001010223-高薪和.docx`
- [ ] 数据库脚本：`backend/db/schema.sql`
- [ ] 文档：`README.md`、`AGENTS.md`、`gaoxinhe_prompt.md`、`backend/gxh_interface.md`、`backend/gxh_database.md`
- [ ] 截图：`shots/` 下 8 个页面截图与 AI 调用取证
