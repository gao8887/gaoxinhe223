# AGENTS.md

> 本文件用于告诉 AI 编程助手（Trae / CodeBuddy / OpenCode 等）本项目的规则、目录边界与验证方式。
> 作者：高薪和　学号：24001010223　课程：高级网页设计I（52001CC0DM）　实验：LLM应用设计

## 1. 项目定位

「拼多多 · AI 导购客服」是《高级网页设计I》的 LLM 应用设计实验成果，也是课程三级项目的一部分。

- **前端**：纯原生 HTML + CSS + JavaScript，不引入任何第三方框架，不使用 CDN，图标与字体全部本地化。
- **后端**：Node.js 24 + Express 4，作为中间层保管 API Key、转发 LLM 请求、统一响应格式。
- **数据层**：MySQL 8.0（表结构见 `backend/sql/schema.sql`），无数据库环境时由 JSON 文件兜底，接口行为一致。
- **大模型**：硅基流动 SiliconFlow，默认模型 `deepseek-ai/DeepSeek-V4-Flash`。

## 2. 目录边界

| 目录 / 文件 | 职责 | 修改约束 |
| --- | --- | --- |
| `frontend/index.html` | 商城首页（商品流、分类、底部导航） | 只能通过 `js/gxh_shop.js` 操作 DOM，不写内联脚本 |
| `frontend/ai.html` | AI 导购客服页（对话 + 结构化输出） | 交互逻辑全部放 `js/gxh_ai.js` |
| `frontend/css/pdd.css` | 商城基础样式（由课上 `pdd.css` 迁移并加前缀） | 类名统一 `gxh_` 前缀 |
| `frontend/css/gxh_ai.css` | AI 相关新增样式 | 类名统一 `gxh_` 前缀，颜色沿用 `#e64398` |
| `frontend/js/gxh_common.js` | 接口封装、响应校验、商品卡片渲染 | 被两个页面共用，改动需回归首页与客服页 |
| `frontend/js/gxh_shop.js` | 商城页交互 | 只调用 `/api/goods`、`/api/sessions` |
| `frontend/js/gxh_ai.js` | 聊天页交互（流式、结构化） | 只调用 `/api/ai/*`、`/api/health` |
| `backend/server.js` | 服务入口、中间件、静态托管 | 端口固定 8325，不要改成随机端口 |
| `backend/routes/ai.js` | `/api/ai/chat`、`/api/ai/recommend` | 修改必须同步 `yuan_interface.md` |
| `backend/routes/store.js` | 商品、会话、健康检查 | 返回结构必须是 `{code,msg,data}` |
| `backend/lib/prompts.js` | 全部提示词（system prompt） | 提示词改动必须记录到 `yuanlei_prompt.md` |
| `backend/lib/llm.js` | 大模型调用（流式 / 非流式 / JSON） | Key 只能从 `process.env` 读取 |
| `backend/lib/store.js` | 数据访问层 | 表结构改动必须同步 `yuan_database.md` 与 `schema.sql` |
| `catalog.js` | 商品目录（前后端共用） | 商品编号 `Gxxxx` 一旦发布不得复用 |
| `tools/` | 自测与截图脚本 | 不属于生产代码，可在提交前删除 |

## 3. 硬性规则

1. **凭据零泄露**：`backend/.env` 已被 `.gitignore` 排除；前端代码、`console.log`、`yuan_interface.md`、`AGENTS.md` 中都不得出现完整 API Key。截图一律使用 `frontend/key_masked.html` 的打码样式。
2. **统一响应体**：所有接口返回 `{ "code": 0, "msg": "...", "data": ... }`，`code` 为 0 表示成功，非 0 表示失败。禁止直接 `res.send(obj)` 裸返。
3. **提示词只在后端**：`system prompt` 由后端强制注入（`buildSystemPrompt`），前端传入的 messages 只能是 `user` / `assistant` 角色，后端必须校验并拒绝 `system` 角色。
4. **标识符前缀**：新增 CSS 类、DOM id、JS 变量统一以 `gxh_` 开头（`pdd.css` 迁移时已全部改写）。
5. **文件头注释**：新建 HTML / JS 文件必须在文件顶部写注释块，包含 页面名称、功能简介、作者、建立时间、使用模型、依赖。
6. **函数注释**：JS 每个独立函数必须有中文注释，说明功能、参数、返回值。
7. **提示词留痕**：每次向 AI 发出开发指令，先把 `时间 | 模型 | 提示词全文` 追加到 `yuanlei_prompt.md`，只追加不覆盖。
8. **端口**：后端固定 `8325`（学号 24001010223 后三位），前端由 `express.static` 托管，不另起静态服务器。

## 4. 本地运行与验证

```bash
# 1. 安装依赖
npm install

# 2. 配置环境变量（真实调用）
#    把 backend/.env 中 LLM_API_KEY 填上，并把 LLM_MOCK 改为 0
#    离线演示则保持 LLM_MOCK=1 即可，无需 Key

# 3. 启动
npm start
# 打开 http://localhost:8325/index.html

# 4. 自测（不依赖浏览器）
node tools/test-api.js

# 5. 截图与取证（可选，需要本机有 Chrome）
node tools/shoot.js
node tools/evidence.js && node tools/evidence-render.js
```

验证清单：

- [ ] `GET /api/health` 返回 `code:0`，`mock` 与实际模式一致
- [ ] 首页能渲染 22 件商品，分类切换、搜索可用
- [ ] AI 页发送消息后逐字流式输出，回复下方出现商品卡片
- [ ] 切到"结构化输出"模式后，返回 JSON 且字段齐全（intent / category / budget / goods_ids / reply / confidence / need_review）
- [ ] 浏览器控制台能看到 `[gxh_ai] 发给 LLM 的 messages` 与 `[gxh_ai] 收到的 LLM 回复`
- [ ] 后端终端能看到 `[取证] 发给 LLM 的提示词` 与 `[取证] LLM 返回内容`
- [ ] 前端源码与 git 历史中检索不到 `sk-` 开头的完整密钥

## 5. 常见坑

- **跨域**：前端页面由同一 Express 托管，接口同源；若单独用 `file://` 打开页面，`fetch` 会失败，必须走 `http://localhost:8325`。
- **流式响应**：`rep.body.getReader()` 需要 Node 18+ 的全局 `fetch`；`Content-Type` 必须是 `text/event-stream`，且服务端每个 chunk 后要 flush。
- **JSON 围栏**：模型可能输出 ```json ... ``` 包裹的内容，`extractJson()` 已做兼容，不要让前端直接 `JSON.parse`。
- **离线模式**：`LLM_MOCK=1` 时回复来自 `backend/lib/mock.js`，界面会显示"离线模拟"角标，避免误当作真实调用。
