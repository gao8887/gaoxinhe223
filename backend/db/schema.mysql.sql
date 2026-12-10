-- =============================================================================
--  拼多多 · AI 导购（仿拼多多移动端商城）MySQL 建表脚本
--  姓名：gaoxinhe | 学号：24001010223 | 时间：2026-12-07 | 大模型：DeepSeek-V4-Flash
--  数据库：MySQL 8.0+，字符集 utf8mb4
--  表名前缀：gxh_（姓名拼音开头，符合项目命名规则）
--  说明：本文件被 backend/db/mysql.js 在启动时自动执行（CREATE TABLE IF NOT EXISTS，可重复执行）；
--        测试数据见 backend/gxh_database.md 与 backend/db/seed.mysql.js，
--        每张表均不少于 8 条有业务意义的数据。
-- =============================================================================

-- 1. 商品分类
CREATE TABLE IF NOT EXISTS gxh_category (
  id          INT           NOT NULL AUTO_INCREMENT COMMENT '分类主键',
  name        VARCHAR(16)   NOT NULL COMMENT '分类名称',
  icon        VARCHAR(8)    DEFAULT '' COMMENT '分类图标(emoji)',
  sort        INT           DEFAULT 0 COMMENT '排序，越小越靠前',
  status      TINYINT       DEFAULT 1 COMMENT '1启用 0停用',
  created_at  DATETIME      NOT NULL COMMENT '创建时间',
  PRIMARY KEY (id),
  UNIQUE KEY uk_gxh_category_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='商品分类表';

-- 2. 商品
CREATE TABLE IF NOT EXISTS gxh_goods (
  id           VARCHAR(10)   NOT NULL COMMENT '商品编号，如 G1005',
  name         VARCHAR(60)   NOT NULL COMMENT '商品标题',
  price        DECIMAL(10,2) NOT NULL COMMENT '售价(元)',
  origin       DECIMAL(10,2) DEFAULT 0.00 COMMENT '原价(元)',
  category_id  INT           NOT NULL COMMENT '所属分类',
  icon         VARCHAR(8)    DEFAULT '' COMMENT '主图占位(emoji)',
  tags         VARCHAR(120)  DEFAULT '' COMMENT '卖点标签，逗号分隔',
  sold         INT           DEFAULT 0 COMMENT '已拼件数',
  ship         VARCHAR(30)   DEFAULT '' COMMENT '发货时效',
  stock        INT           DEFAULT 100 COMMENT '库存',
  intro        VARCHAR(255)  DEFAULT '' COMMENT '一句话简介',
  detail       TEXT          COMMENT '详情正文',
  status       TINYINT       DEFAULT 1 COMMENT '1上架 0下架',
  created_at   DATETIME      NOT NULL COMMENT '创建时间',
  updated_at   DATETIME      NOT NULL COMMENT '最后修改时间',
  PRIMARY KEY (id),
  KEY idx_gxh_goods_category (category_id),
  KEY idx_gxh_goods_created (created_at),
  CONSTRAINT fk_gxh_goods_category FOREIGN KEY (category_id) REFERENCES gxh_category (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='商品表';

-- 3. 用户（密码以 scrypt 加盐哈希存储，不存明文）
CREATE TABLE IF NOT EXISTS gxh_user (
  id             INT         NOT NULL AUTO_INCREMENT,
  username       VARCHAR(32) NOT NULL COMMENT '登录名',
  password_hash  VARCHAR(128) NOT NULL COMMENT 'scrypt 哈希(hex)',
  salt           VARCHAR(32) NOT NULL COMMENT '随机盐(hex)',
  nickname       VARCHAR(32) DEFAULT '' COMMENT '昵称',
  avatar         VARCHAR(8)  DEFAULT '' COMMENT '头像(emoji)',
  role           VARCHAR(8)  DEFAULT 'user' COMMENT 'user/admin',
  status         TINYINT     DEFAULT 1 COMMENT '1正常 0禁用',
  created_at     DATETIME    NOT NULL,
  last_login_at  DATETIME    NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uk_gxh_user_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户表';

-- 4. 登录态 token
CREATE TABLE IF NOT EXISTS gxh_token (
  token       CHAR(48)    NOT NULL,
  user_id     INT         NOT NULL,
  created_at  DATETIME    NOT NULL,
  expires_at  DATETIME    NOT NULL,
  PRIMARY KEY (token),
  KEY idx_gxh_token_user (user_id),
  CONSTRAINT fk_gxh_token_user FOREIGN KEY (user_id) REFERENCES gxh_user (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='登录态表';

-- 5. 收藏
CREATE TABLE IF NOT EXISTS gxh_favorite (
  user_id     INT       NOT NULL,
  goods_id    VARCHAR(10) NOT NULL,
  created_at  DATETIME  NOT NULL,
  PRIMARY KEY (user_id, goods_id),
  CONSTRAINT fk_gxh_fav_user FOREIGN KEY (user_id) REFERENCES gxh_user (id) ON DELETE CASCADE,
  CONSTRAINT fk_gxh_fav_goods FOREIGN KEY (goods_id) REFERENCES gxh_goods (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='收藏表';

-- 6. AI 会话
CREATE TABLE IF NOT EXISTS gxh_ai_session (
  id          INT         NOT NULL AUTO_INCREMENT,
  user_id     INT         DEFAULT 0 COMMENT '0 表示访客',
  title       VARCHAR(64) NOT NULL COMMENT '会话标题',
  created_at  DATETIME    NOT NULL,
  updated_at  DATETIME    NOT NULL,
  PRIMARY KEY (id),
  KEY idx_gxh_ai_session_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='AI 会话表';

-- 7. AI 消息
CREATE TABLE IF NOT EXISTS gxh_ai_message (
  id          INT         NOT NULL AUTO_INCREMENT,
  session_id  INT         NOT NULL,
  role        VARCHAR(12) NOT NULL COMMENT 'user/assistant',
  content     TEXT        NOT NULL,
  goods_ids   VARCHAR(64) DEFAULT '' COMMENT '回复中涉及的商品编号',
  tokens      INT         DEFAULT 0,
  created_at  DATETIME    NOT NULL,
  PRIMARY KEY (id),
  KEY idx_gxh_ai_message_session (session_id),
  CONSTRAINT fk_gxh_ai_message_session FOREIGN KEY (session_id) REFERENCES gxh_ai_session (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='AI 消息表';

-- 8. 大模型调用留证
CREATE TABLE IF NOT EXISTS gxh_ai_call_log (
  id          INT         NOT NULL AUTO_INCREMENT,
  session_id  INT         DEFAULT 0,
  mode        VARCHAR(8)  NOT NULL COMMENT 'real/mock',
  model       VARCHAR(64) NOT NULL,
  path        VARCHAR(64) NOT NULL COMMENT '调用的接口路径',
  prompt      MEDIUMTEXT  NOT NULL COMMENT '发出的完整提示词',
  answer      MEDIUMTEXT  NOT NULL COMMENT '模型返回原文',
  tokens      INT         DEFAULT 0,
  elapsed_ms  INT         DEFAULT 0,
  created_at  DATETIME    NOT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='大模型调用留证表';
