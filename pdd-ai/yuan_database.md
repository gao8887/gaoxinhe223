# 数据库设计说明（yuan_database.md）

> 项目：拼多多 · AI 导购客服　|　学号 24001010223　|　姓名 高薪和
> 目的：仅凭本文件 + `backend/sql/schema.sql` 即可完整重建数据库并复现全部接口数据。

## 1. 选型与环境

- 数据库：MySQL 8.0，字符集 `utf8mb4`，排序规则 `utf8mb4_0900_ai_ci`
- 库名：`pdd_ai`
- 连接配置（`backend/.env`）：`DB_HOST` / `DB_PORT` / `DB_USER` / `DB_PASSWORD` / `DB_NAME`
- 说明：本实验环境未强制部署 MySQL，`backend/lib/store.js` 默认使用 JSON 文件（`backend/data/pdd_ai.json`）持久化，表结构与本文档完全对应；配置 MySQL 后可按同一套表结构迁移，接口层无需改动。

## 2. E-R 关系

```
chat_session 1 ──── n chat_message        （一次会话包含多条消息，级联删除）
goods        1 ──── n chat_message_goods  （消息与推荐商品的多对多关联）
ai_call_log  独立表                        （每次模型调用留证，便于统计与排错）
user         独立表                        （访客标识，当前为匿名游客）
```

## 3. 表结构

### 3.1 `chat_session` 会话表

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | PK, AUTO_INCREMENT | 会话主键 |
| `session_key` | VARCHAR(64) | UNIQUE, NOT NULL | 前端会话标识（uuid），用于匿名访客 |
| `title` | VARCHAR(80) | NOT NULL | 会话标题，首句提问截取 |
| `model` | VARCHAR(64) | NOT NULL | 使用的模型名 |
| `message_count` | INT | NOT NULL DEFAULT 0 | 消息条数（冗余字段，便于列表展示） |
| `created_at` | DATETIME | NOT NULL DEFAULT CURRENT_TIMESTAMP | 创建时间 |
| `updated_at` | DATETIME | NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP | 最近活跃时间 |

### 3.2 `chat_message` 消息表

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | PK, AUTO_INCREMENT | 消息主键 |
| `session_id` | BIGINT UNSIGNED | FK → chat_session.id，ON DELETE CASCADE | 所属会话 |
| `role` | ENUM('user','assistant','system') | NOT NULL | 消息角色 |
| `content` | TEXT | NOT NULL | 消息内容 |
| `token_count` | INT | NOT NULL DEFAULT 0 | 该条消息消耗的 Token |
| `latency_ms` | INT | NOT NULL DEFAULT 0 | 模型响应耗时 |
| `created_at` | DATETIME | NOT NULL DEFAULT CURRENT_TIMESTAMP | 发送时间 |

索引：`idx_msg_session (session_id, id)`，按会话顺序取历史消息用。

### 3.3 `goods` 商品表

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| `id` | VARCHAR(8) | PK | 商品编号，如 `G1005` |
| `name` | VARCHAR(120) | NOT NULL | 商品名称 |
| `price` | DECIMAL(10,2) | NOT NULL | 售价 |
| `origin_price` | DECIMAL(10,2) | NOT NULL | 原价 |
| `category` | VARCHAR(16) | NOT NULL | 分类：食品/百货/男装/鞋包/水果/医药 |
| `icon` | VARCHAR(16) | NOT NULL | 图片占位符（emoji，离线演示用） |
| `tags` | VARCHAR(255) | NOT NULL | 卖点标签，顿号分隔 |
| `sold` | VARCHAR(16) | NOT NULL | 已拼件数（展示用字符串） |
| `ship` | VARCHAR(32) | NOT NULL | 发货时效 |
| `description` | TEXT | NOT NULL | 商品简介（拼进提示词供模型理解） |
| `is_active` | TINYINT(1) | NOT NULL DEFAULT 1 | 是否上架 |

### 3.4 `chat_message_goods` 消息-商品关联表

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | PK, AUTO_INCREMENT | 主键 |
| `message_id` | BIGINT UNSIGNED | FK → chat_message.id，ON DELETE CASCADE | 消息 |
| `goods_id` | VARCHAR(8) | FK → goods.id | 商品 |
| `rank` | TINYINT | NOT NULL DEFAULT 0 | 推荐位次（0 为最推荐） |

唯一索引：`uk_msg_goods (message_id, goods_id)`，避免同一条消息重复关联同一商品。

### 3.5 `ai_call_log` 调用留证表

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | PK, AUTO_INCREMENT | 主键 |
| `session_id` | BIGINT UNSIGNED | NULL | 关联会话 |
| `api_path` | VARCHAR(64) | NOT NULL | 接口路径 |
| `mode` | ENUM('real','mock') | NOT NULL | 真实调用 / 离线模拟 |
| `model` | VARCHAR(64) | NOT NULL | 模型名 |
| `prompt` | MEDIUMTEXT | NOT NULL | 完整提示词（取证用） |
| `answer` | MEDIUMTEXT | NOT NULL | 模型返回原文 |
| `prompt_tokens` | INT | NOT NULL DEFAULT 0 | 输入 Token |
| `completion_tokens` | INT | NOT NULL DEFAULT 0 | 输出 Token |
| `total_tokens` | INT | NOT NULL DEFAULT 0 | 总 Token |
| `latency_ms` | INT | NOT NULL DEFAULT 0 | 耗时 |
| `success` | TINYINT(1) | NOT NULL DEFAULT 1 | 是否成功 |
| `error_msg` | VARCHAR(255) | NULL | 失败原因 |
| `created_at` | DATETIME | NOT NULL DEFAULT CURRENT_TIMESTAMP | 调用时间 |

### 3.6 `user` 访客表

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| `id` | BIGINT UNSIGNED | PK, AUTO_INCREMENT | 主键 |
| `nickname` | VARCHAR(32) | NOT NULL | 昵称（游客为"游客"） |
| `avatar` | VARCHAR(255) | NULL | 头像地址 |
| `created_at` | DATETIME | NOT NULL DEFAULT CURRENT_TIMESTAMP | 创建时间 |

## 4. 接口与表的对应关系

| 接口 | 读写的表 |
| --- | --- |
| `GET /api/goods` | `goods` |
| `POST /api/ai/chat` | `chat_session`、`chat_message`、`chat_message_goods`、`ai_call_log` |
| `POST /api/ai/recommend` | `ai_call_log` |
| `GET /api/sessions` | `chat_session` |
| `GET /api/sessions/:id/messages` | `chat_session`、`chat_message`、`chat_message_goods`、`goods` |
| `DELETE /api/sessions/:id` | `chat_session`（级联删除 `chat_message`） |

## 5. 建表与测试数据

完整 SQL 见 `backend/sql/schema.sql`，包含：

- 6 张表（含 2 张关联/日志表）的 `CREATE TABLE`
- `goods` 的 22 条商品初始化数据
- `chat_session` 3 条、`chat_message` 8 条、`chat_message_goods` 5 条的演示数据（满足"不少于 8 条测试数据"的要求）

执行方式：

```bash
mysql -u root -p < backend/sql/schema.sql
```

## 6. 设计说明与取舍

1. **为什么单独建 `chat_message_goods`**：一条 AI 回复可能推荐 1~3 件商品，用关联表避免在消息表里存 JSON 数组，便于按商品统计"被推荐次数"。
2. **为什么 `goods` 与 `catalog.js` 同时存在**：`catalog.js` 是运行期数据源（字段完全一致），`goods` 表用于持久化与统计；上线时把 `catalog.js` 改成从 `goods` 表读取即可，提示词构造逻辑不变。
3. **`ai_call_log.prompt` 用 MEDIUMTEXT**：system prompt 加多轮上下文可达数千字，TEXT 不够用。
4. **`mode` 字段区分 real / mock**：避免把离线模拟数据误当作真实调用结果，也方便统计真实调用占比。
