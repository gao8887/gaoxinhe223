# 接口文档（yuan_interface.md）

> 项目：拼多多 · AI 导购客服　|　学号 24001010223　|　姓名 高薪和
> 基地址：`http://localhost:8325`　|　所有接口前缀：`/api/`　|　编码：UTF-8　|　格式：JSON
> 约定：统一响应体 `{ "code": 0, "msg": "提示信息", "data": ... }`，`code` 为 0 表示成功，非 0 表示失败。

## 0. 错误码

| code | 含义 | 触发场景 |
| --- | --- | --- |
| 0 | 成功 | — |
| 4001 | 参数缺失或不合法 | `messages` 为空 / `question` 为空 |
| 4002 | 参数超限 | 提问超过 500 字 |
| 4004 | 资源不存在 | 会话 id、商品 id 不存在；接口路径错误 |
| 5000 | 服务内部错误 | 未捕获异常 |
| 5001 | 大模型调用失败 | 网络错误、Key 无效 |
| 5003 | 调用超时 | 超过 `LLM_TIMEOUT`（默认 60000ms） |
| 5021+HTTP | 模型服务返回非 2xx | 上游限流 / 余额不足等 |

## 1. 健康检查

### `GET /api/health`

用于自检与前端显示「真实调用 / 离线模拟」角标。

**响应示例**

```json
{
  "code": 0,
  "msg": "ok",
  "data": {
    "ok": true,
    "mock": false,
    "model": "deepseek-ai/DeepSeek-V4-Flash",
    "hasKey": true,
    "baseUrl": "https://api.siliconflow.cn/v1",
    "port": 8325,
    "uptime_s": 126,
    "node": "v24.21.0"
  }
}
```

## 2. 商品

### `GET /api/goods?category=食品`

**查询参数**

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `category` | string | 否 | 分类名，缺省或 `推荐` 返回全部 |

**响应示例（节选）**

```json
{
  "code": 0,
  "msg": "ok",
  "data": {
    "list": [
      {
        "id": "G1006",
        "name": "劲仔小鱼干 香辣味 20 包整箱",
        "price": 19.9,
        "origin": 39.9,
        "category": "食品",
        "icon": "🐟",
        "tags": ["宿舍屯粮", "独立小包"],
        "sold": "5.6万",
        "ship": "现货速发",
        "desc": "香辣小鱼干零食，每包15g，共20包，常温保存6个月，适合宿舍囤货。"
      }
    ],
    "categories": ["推荐", "食品", "百货", "男装", "鞋包", "水果", "医药"],
    "total": 3
  }
}
```

### `GET /api/goods/:id`

**响应示例**

```json
{ "code": 0, "msg": "ok", "data": { "id": "G1005", "name": "狗狗过冬神器 农村土狗加厚狗窝", "price": 45, "...": "..." } }
```

商品不存在时：`{ "code": 4004, "msg": "商品不存在", "data": null }`

## 3. AI 对话

### `POST /api/ai/chat`

**请求体**

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `messages` | array | 是 | 对话消息，最多 12 条；每条含 `role`（仅 `user`/`assistant`）与 `content` |
| `session_id` | number | 否 | 会话主键；不传则新建会话 |
| `stream` | boolean | 否 | `true` 时以 SSE 流式返回，默认 `false` |

**请求示例**

```json
{
  "session_id": 1,
  "messages": [
    { "role": "user", "content": "50元以内的宿舍屯粮推荐" }
  ],
  "stream": false
}
```

**非流式响应示例**

```json
{
  "code": 0,
  "msg": "ok",
  "data": {
    "session_id": 12,
    "reply": "按您的要求，这几件比较合适：[[G1006]] 劲仔小鱼干 香辣味 20 包整箱（¥19.9，宿舍屯粮）；[[G1007]] 半成品早餐面包 手撕吐司 1kg（¥24.8，7天短保）；[[G1008]] 纯牛奶整箱 250ml×24 盒（¥49.9，日期新鲜）。都在 ¥50 预算内，需要我帮您对比哪一项？",
    "goods": [
      { "id": "G1006", "name": "劲仔小鱼干 香辣味 20 包整箱", "price": 19.9, "icon": "🐟" }
    ],
    "usage": { "prompt_tokens": 1393, "completion_tokens": 153, "total_tokens": 1546 },
    "model": "deepseek-ai/DeepSeek-V4-Flash",
    "mode": "real",
    "elapsed_ms": 2310
  }
}
```

**流式响应（`stream: true`）**

`Content-Type: text/event-stream; charset=utf-8`，逐条推送 `data:` 事件：

```
data: {"delta":"按您的要求"}
data: {"delta":"，这几件比较合适"}
data: {"done":true,"goods":[{"id":"G1006",...}],"usage":{...},"model":"deepseek-ai/DeepSeek-V4-Flash","mode":"real","session_id":12}
```

出错时推送：`data: {"error":{"code":5001,"msg":"大模型调用失败：..."}}`

**校验规则**

- `messages` 必须是数组且非空，最多 12 条；
- `role` 只允许 `user` / `assistant`，传 `system` 会被拒绝，防止前端覆盖系统提示词；
- `content` 必须为非空字符串。

## 4. 结构化输出

### `POST /api/ai/recommend`

把自然语言问句转成固定结构的 JSON（Harness Engineering 方向），后端做字段校验，失败自动重试一次，再失败返回兜底结构。

**请求体**

```json
{ "question": "送男生朋友什么礼物好，预算300" }
```

**响应示例**

```json
{
  "code": 0,
  "msg": "ok",
  "data": {
    "intent": "recommend",
    "category": "男装",
    "budget": 300,
    "goods_ids": ["G1010", "G1009"],
    "reply": "为您挑了 2 件，价格都在预算内，可以点开卡片看详情。",
    "confidence": 0.87,
    "need_review": false,
    "goods": [
      { "id": "G1010", "name": "男士冬季冲锋衣 三合一可拆卸", "price": 268 },
      { "id": "G1009", "name": "男士加绒卫衣 冬季加厚连帽", "price": 89 }
    ],
    "usage": { "prompt_tokens": 412, "completion_tokens": 120, "total_tokens": 532 },
    "model": "deepseek-ai/DeepSeek-V4-Flash",
    "mode": "real",
    "retried": false,
    "elapsed_ms": 1988
  }
}
```

**字段约束**

| 字段 | 类型 | 取值范围 |
| --- | --- | --- |
| `intent` | string | `recommend` / `price` / `shipping` / `after_sale` / `chitchat` |
| `category` | string | 食品 / 百货 / 男装 / 鞋包 / 水果 / 医药 / 无 |
| `budget` | number \| null | 预算上限 |
| `goods_ids` | string[] | 必须来自商品库，最多 3 个 |
| `reply` | string | 面向顾客的口语化回答 |
| `confidence` | number | 0~1 |
| `need_review` | boolean | `confidence < 0.6` 时为 `true` |

## 5. 会话管理

### `GET /api/sessions`

**响应示例**

```json
{
  "code": 0,
  "msg": "ok",
  "data": {
    "list": [
      { "id": 3, "title": "50元以内的宿舍屯粮推荐", "created_at": "2026-12-06 11:07:10", "updated_at": "2026-12-06 11:07:16" }
    ],
    "stats": { "sessions": 3, "messages": 8, "tokens": 4620 }
  }
}
```

### `GET /api/sessions/:id/messages`

**响应示例**

```json
{
  "code": 0,
  "msg": "ok",
  "data": {
    "session": { "id": 3, "title": "50元以内的宿舍屯粮推荐", "updated_at": "2026-12-06 11:07:16" },
    "list": [
      { "id": 9, "role": "user", "content": "50元以内的宿舍屯粮推荐", "goods_ids": [], "tokens": 0, "created_at": "2026-12-06 11:07:10" },
      { "id": 10, "role": "assistant", "content": "按您的要求…", "goods_ids": ["G1006","G1007","G1008"], "tokens": 1546, "created_at": "2026-12-06 11:07:16" }
    ]
  }
}
```

### `DELETE /api/sessions/:id`

**响应示例**

```json
{ "code": 0, "msg": "已删除", "data": null }
```

## 6. 接口调用时序

```
浏览器                Express 中间层                    大模型服务
  │  POST /api/ai/chat      │                              │
  │────────────────────────>│ 1. 校验 messages              │
  │                         │ 2. 注入 system prompt         │
  │                         │    + 相关商品上下文           │
  │                         │ 3. 落库 user 消息             │
  │                         │ 4. POST /chat/completions ──>│
  │                         │<────────── 流式/非流式回复 ───│
  │<── SSE 增量 / JSON ─────│ 5. 解析商品标记、落库、写日志 │
  │                         │                              │
```

## 7. 联调建议

- 用 `curl` 或 Apifox 直接打接口，先校验 `code` 与响应结构；
- `stream: true` 时用 `curl -N` 观察逐块输出；
- 前端调试时打开 Chrome 控制台，所有请求与响应都会打印（`[API]` 前缀）。
