-- =============================================================================
--  拼多多 · AI 导购（仿拼多多移动端商城）数据库建表脚本
--  作者：高薪和    学号：24001010223      建立时间：2026-12-07
--  数据库：SQLite 3（Node 24 内置 node:sqlite 驱动，无需额外安装）
--  表名前缀：gxh_（本人姓名"高薪和"的姓拼音 gxh，符合"表名以本人姓或名的拼音开头"的规范）
--  执行顺序：本文件按 1~7 顺序执行即可建库，测试数据见 backend/db/seed.js
-- =============================================================================

PRAGMA foreign_keys = ON;

-- -----------------------------------------------------------------------------
-- 1. 商品分类表 gxh_category
--    说明：前台顶部 Tab、后台分类管理共用；sort 控制前台显示顺序。
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS gxh_category (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,  -- 分类主键
  name        TEXT    NOT NULL UNIQUE,            -- 分类名称，如"食品"
  icon        TEXT    DEFAULT '',                 -- 分类图标（emoji，离线可用）
  sort        INTEGER DEFAULT 0,                  -- 排序值，越小越靠前
  status      INTEGER DEFAULT 1,                  -- 1 上架 / 0 下架
  created_at  TEXT    NOT NULL                    -- 创建时间 YYYY-MM-DD HH:mm:ss
);

-- -----------------------------------------------------------------------------
-- 2. 商品表 gxh_goods
--    说明：列表页、详情页、后台商品管理的主表；category_id 关联分类表。
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS gxh_goods (
  id           TEXT    PRIMARY KEY,               -- 商品编号，如 G1005
  name         TEXT    NOT NULL,                  -- 商品标题
  price        REAL    NOT NULL,                  -- 售价（元）
  origin       REAL    DEFAULT 0,                 -- 原价（元），用于显示划线价
  category_id  INTEGER NOT NULL,                  -- 所属分类
  icon         TEXT    DEFAULT '',                -- 商品主图占位（emoji，保证离线可跑）
  tags         TEXT    DEFAULT '',                -- 卖点标签，逗号分隔
  sold         INTEGER DEFAULT 0,                 -- 已拼件数
  ship         TEXT    DEFAULT '',                -- 发货时效
  stock        INTEGER DEFAULT 100,               -- 库存
  intro        TEXT    DEFAULT '',                -- 一句话简介（列表页用）
  detail       TEXT    DEFAULT '',                -- 详情正文（详情页用，内容多于列表）
  status       INTEGER DEFAULT 1,                 -- 1 上架 / 0 下架
  created_at   TEXT    NOT NULL,                  -- 创建时间（仪表盘"近 7 天新增"用）
  updated_at   TEXT    NOT NULL,                  -- 最后修改时间
  FOREIGN KEY (category_id) REFERENCES gxh_category (id)
);

CREATE INDEX IF NOT EXISTS idx_gxh_goods_category ON gxh_goods (category_id);
CREATE INDEX IF NOT EXISTS idx_gxh_goods_created  ON gxh_goods (created_at);

-- -----------------------------------------------------------------------------
-- 3. 用户表 gxh_user
--    说明：登录、注册、个人中心、后台用户管理共用。
--          密码不存明文：password_hash = scrypt(明文, salt)，salt 每用户随机。
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS gxh_user (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  username       TEXT    NOT NULL UNIQUE,         -- 登录名
  password_hash  TEXT    NOT NULL,                -- 加密后的密码（scrypt，64 字节 hex）
  salt           TEXT    NOT NULL,                -- 随机盐（16 字节 hex）
  nickname       TEXT    DEFAULT '',              -- 昵称
  avatar         TEXT    DEFAULT '',              -- 头像（emoji）
  role           TEXT    DEFAULT 'user',          -- user 普通用户 / admin 管理员
  status         INTEGER DEFAULT 1,               -- 1 正常 / 0 禁用
  created_at     TEXT    NOT NULL,
  last_login_at  TEXT    DEFAULT ''
);

-- -----------------------------------------------------------------------------
-- 4. 登录态表 gxh_token
--    说明：登录成功后签发随机 token，前端存 localStorage 并在请求头携带；
--          服务端校验 token 是否存在且未过期，实现"登录状态可保持"与接口鉴权。
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS gxh_token (
  token       TEXT    PRIMARY KEY,
  user_id     INTEGER NOT NULL,
  created_at  TEXT    NOT NULL,
  expires_at  TEXT    NOT NULL,
  FOREIGN KEY (user_id) REFERENCES gxh_user (id)
);

-- -----------------------------------------------------------------------------
-- 5. 收藏表 gxh_favorite
--    说明：个人中心"我的收藏"数据来源，用户与商品多对多。
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS gxh_favorite (
  user_id     INTEGER NOT NULL,
  goods_id    TEXT    NOT NULL,
  created_at  TEXT    NOT NULL,
  PRIMARY KEY (user_id, goods_id),
  FOREIGN KEY (user_id)  REFERENCES gxh_user (id),
  FOREIGN KEY (goods_id) REFERENCES gxh_goods (id)
);

-- -----------------------------------------------------------------------------
-- 6. AI 会话表 gxh_ai_session / 消息表 gxh_ai_message
--    说明：AI 导购的多轮对话落库，刷新页面后仍可恢复历史对话。
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS gxh_ai_session (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER DEFAULT 0,                  -- 0 表示未登录访客
  title       TEXT    NOT NULL,                   -- 会话标题（取首句提问）
  created_at  TEXT    NOT NULL,
  updated_at  TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS gxh_ai_message (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id  INTEGER NOT NULL,
  role        TEXT    NOT NULL,                   -- user / assistant
  content     TEXT    NOT NULL,
  goods_ids   TEXT    DEFAULT '',                 -- 回复中标记的商品编号，逗号分隔
  tokens      INTEGER DEFAULT 0,                  -- 本次消耗 token
  created_at  TEXT    NOT NULL,
  FOREIGN KEY (session_id) REFERENCES gxh_ai_session (id)
);

-- -----------------------------------------------------------------------------
-- 7. 大模型调用留证表 gxh_ai_call_log
--    说明：每次调用把完整提示词与模型返回原文入库，作为"AI 使用过程"的可查证据。
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS gxh_ai_call_log (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id  INTEGER DEFAULT 0,
  mode        TEXT    NOT NULL,                   -- real 真实调用 / mock 离线模拟
  model       TEXT    NOT NULL,
  path        TEXT    NOT NULL,                   -- 调用的接口路径
  prompt      TEXT    NOT NULL,                   -- 发出的完整提示词
  answer      TEXT    NOT NULL,                   -- 模型返回原文
  tokens      INTEGER DEFAULT 0,
  elapsed_ms  INTEGER DEFAULT 0,
  created_at  TEXT    NOT NULL
);
