-- =============================================================================
--  schema.sql —— 「拼多多 · AI 导购客服」数据库建表脚本
--  作者：高薪和　学号：24001010223　班级：计算机24002
--  课程：高级网页设计I（52001CC0DM）　实验：LLM应用设计
--  说明：MySQL 8.0，执行后自动建库、建表并写入演示数据。
--  用法：mysql -u root -p < backend/sql/schema.sql
-- =============================================================================

DROP DATABASE IF EXISTS pdd_ai;
CREATE DATABASE pdd_ai DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE pdd_ai;

-- -----------------------------------------------------------------------------
-- 1. 访客表
-- -----------------------------------------------------------------------------
CREATE TABLE `user` (
  `id`         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  `nickname`   VARCHAR(32)     NOT NULL                COMMENT '昵称',
  `avatar`     VARCHAR(255)    DEFAULT NULL            COMMENT '头像地址',
  `created_at` DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='访客表';

-- -----------------------------------------------------------------------------
-- 2. 商品表
-- -----------------------------------------------------------------------------
CREATE TABLE `goods` (
  `id`           VARCHAR(8)     NOT NULL                COMMENT '商品编号，如 G1005',
  `name`         VARCHAR(120)   NOT NULL                COMMENT '商品名称',
  `price`        DECIMAL(10,2)  NOT NULL                COMMENT '售价',
  `origin_price` DECIMAL(10,2)  NOT NULL                COMMENT '原价',
  `category`     VARCHAR(16)    NOT NULL                COMMENT '分类',
  `icon`         VARCHAR(16)    NOT NULL                COMMENT '图片占位符（emoji）',
  `tags`         VARCHAR(255)   NOT NULL                COMMENT '卖点标签，顿号分隔',
  `sold`         VARCHAR(16)    NOT NULL                COMMENT '已拼件数',
  `ship`         VARCHAR(32)    NOT NULL                COMMENT '发货时效',
  `description`  TEXT           NOT NULL                COMMENT '商品简介，拼入提示词',
  `is_active`    TINYINT(1)     NOT NULL DEFAULT 1      COMMENT '是否上架',
  PRIMARY KEY (`id`),
  KEY `idx_goods_category` (`category`, `is_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='商品表';

-- -----------------------------------------------------------------------------
-- 3. 会话表
-- -----------------------------------------------------------------------------
CREATE TABLE `chat_session` (
  `id`             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '会话主键',
  `session_key`    VARCHAR(64)     NOT NULL                COMMENT '前端会话标识',
  `title`          VARCHAR(80)     NOT NULL                COMMENT '会话标题',
  `model`          VARCHAR(64)     NOT NULL                COMMENT '使用模型',
  `message_count`  INT             NOT NULL DEFAULT 0      COMMENT '消息条数',
  `created_at`     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updated_at`     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '最近活跃时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_session_key` (`session_key`),
  KEY `idx_session_updated` (`updated_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='会话表';

-- -----------------------------------------------------------------------------
-- 4. 消息表
-- -----------------------------------------------------------------------------
CREATE TABLE `chat_message` (
  `id`          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '消息主键',
  `session_id`  BIGINT UNSIGNED NOT NULL                COMMENT '所属会话',
  `role`        ENUM('user','assistant','system') NOT NULL COMMENT '角色',
  `content`     TEXT            NOT NULL                COMMENT '消息内容',
  `token_count` INT             NOT NULL DEFAULT 0      COMMENT '消耗 Token',
  `latency_ms`  INT             NOT NULL DEFAULT 0      COMMENT '模型耗时',
  `created_at`  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '发送时间',
  PRIMARY KEY (`id`),
  KEY `idx_msg_session` (`session_id`, `id`),
  CONSTRAINT `fk_msg_session` FOREIGN KEY (`session_id`)
    REFERENCES `chat_session` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='会话消息表';

-- -----------------------------------------------------------------------------
-- 5. 消息-商品关联表
-- -----------------------------------------------------------------------------
CREATE TABLE `chat_message_goods` (
  `id`         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  `message_id` BIGINT UNSIGNED NOT NULL                COMMENT '消息 id',
  `goods_id`   VARCHAR(8)      NOT NULL                COMMENT '商品编号',
  `rank`       TINYINT         NOT NULL DEFAULT 0      COMMENT '推荐位次',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_msg_goods` (`message_id`, `goods_id`),
  CONSTRAINT `fk_mg_message` FOREIGN KEY (`message_id`)
    REFERENCES `chat_message` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_mg_goods` FOREIGN KEY (`goods_id`)
    REFERENCES `goods` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='消息与推荐商品关联表';

-- -----------------------------------------------------------------------------
-- 6. 模型调用留证表
-- -----------------------------------------------------------------------------
CREATE TABLE `ai_call_log` (
  `id`                BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  `session_id`        BIGINT UNSIGNED DEFAULT NULL            COMMENT '关联会话',
  `api_path`          VARCHAR(64)     NOT NULL                COMMENT '接口路径',
  `mode`              ENUM('real','mock') NOT NULL            COMMENT '真实调用 / 离线模拟',
  `model`             VARCHAR(64)     NOT NULL                COMMENT '模型名',
  `prompt`            MEDIUMTEXT      NOT NULL                COMMENT '完整提示词',
  `answer`            MEDIUMTEXT      NOT NULL                COMMENT '模型返回原文',
  `prompt_tokens`     INT             NOT NULL DEFAULT 0      COMMENT '输入 Token',
  `completion_tokens` INT             NOT NULL DEFAULT 0      COMMENT '输出 Token',
  `total_tokens`      INT             NOT NULL DEFAULT 0      COMMENT '总 Token',
  `latency_ms`        INT             NOT NULL DEFAULT 0      COMMENT '耗时',
  `success`           TINYINT(1)      NOT NULL DEFAULT 1      COMMENT '是否成功',
  `error_msg`         VARCHAR(255)    DEFAULT NULL            COMMENT '失败原因',
  `created_at`        DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '调用时间',
  PRIMARY KEY (`id`),
  KEY `idx_log_session` (`session_id`),
  KEY `idx_log_mode` (`mode`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='大模型调用留证表';

-- =============================================================================
--  演示数据
-- =============================================================================

-- 访客
INSERT INTO `user` (`nickname`, `avatar`) VALUES
  ('游客-高薪和', NULL),
  ('游客', NULL);

-- 商品（22 条，与前端 catalog.js 保持一致）
INSERT INTO `goods` (`id`,`name`,`price`,`origin_price`,`category`,`icon`,`tags`,`sold`,`ship`,`description`) VALUES
('G1001','猫狗四季雨雪保暖防水寒衣',28.00,59.00,'百货','🧥','1.7万人收藏、先用后付、包邮','1.7万','48小时内发货','加厚防水面料，雨雪天可穿，背部魔术贴可调节，适合10斤以内小型犬猫，可机洗。'),
('G1002','【沃之沃】无痕吸盘挂钩 20 枚装',11.90,29.90,'百货','🪝','回头客573人、已包邮、正品险','573','48小时内发货','免打孔吸盘挂钩，承重5kg，可反复拆装不伤墙面，卫生间厨房通用。'),
('G1003','小型净水器 小巧机身 安装不占地',299.00,499.00,'百货','🚰','官方补贴、一年换新','2356','现货速发','厨下式四级过滤净水器，机身宽度仅12cm，适合小户型厨房，含上门安装。'),
('G1004','椅子坐垫加厚 记忆棉办公室久坐',39.90,89.00,'百货','🪑','久坐不累、可拆洗','8642','48小时内发货','5cm加厚记忆棉坐垫，人体工学U型设计，缓解尾椎压力，外套可拆洗。'),
('G1005','狗狗过冬神器 农村土狗加厚狗窝',45.00,99.00,'百货','🏠','冬季爆款、可拆洗','2.3万','48小时内发货','加厚棉絮狗窝，底部防潮垫，适合室外庭院使用，-10℃可用，尺寸60×50cm。'),
('G1006','劲仔小鱼干 香辣味 20 包整箱',19.90,39.90,'食品','🐟','宿舍屯粮、独立小包','5.6万','现货速发','香辣小鱼干零食，每包15g，共20包，常温保存6个月，适合宿舍囤货。'),
('G1007','半成品早餐面包 手撕吐司 1kg',24.80,45.00,'食品','🍞','7天短保、冷链发货','1.2万','冷链48小时','现烤手撕吐司，1kg整条，含奶香味，需冷链运输，收到后7天内食用。'),
('G1008','纯牛奶整箱 250ml×24 盒',49.90,79.00,'食品','🥛','日期新鲜、整箱包邮','8.9万','现货速发','3.6g乳蛋白全脂纯牛奶，250ml×24盒整箱，生产日期近30天内。'),
('G1009','男士加绒卫衣 冬季加厚连帽',89.00,199.00,'男装','👕','加绒加厚、七天无理由','1.5万','48小时内发货','380g加绒面料连帽卫衣，宽松版型，M-4XL，黑白灰藏青四色可选。'),
('G1010','男士冬季冲锋衣 三合一可拆卸',268.00,599.00,'男装','🧥','防风防水、可拆内胆','6721','48小时内发货','三合一冲锋衣，外层防风防水指数10000mm，内胆抓绒可拆，适合-5℃至15℃。'),
('G1011','白鞋 小白鞋 百搭板鞋 情侣款',79.00,169.00,'鞋包','👟','百搭、退换包邮','3.4万','48小时内发货','头层牛皮小白鞋，橡胶大底防滑，35-44码，男女同款。'),
('G1012','男鞋 冬季加绒保暖棉鞋',128.00,259.00,'鞋包','🥾','加绒保暖、防滑','9128','48小时内发货','加绒内里保暖棉鞋，防滑橡胶底，适合北方冬季通勤，39-45码。'),
('G1013','双肩背包 大容量通勤电脑包',99.00,219.00,'鞋包','🎒','可放15.6寸、防泼水','2.1万','现货速发','防泼水尼龙面料，独立电脑仓可放15.6英寸笔记本，USB外接充电口。'),
('G1014','赣南脐橙 5 斤装 现摘现发',29.90,59.90,'水果','🍊','坏果包赔、现摘现发','12.6万','产地直发','江西赣南脐橙，果径65-75mm，5斤装约12-15个，酸甜适中，坏果包赔。'),
('G1015','云南高山蓝莓 125g×4 盒',39.90,79.00,'水果','🫐','冷链直达、大果','4.3万','冷链48小时','云南高山蓝莓，果径18mm以上，125g×4盒，冷链直达，需冷藏。'),
('G1016','冰糖心苹果 10 斤整箱',35.80,69.00,'水果','🍎','脆甜多汁、整箱包邮','6.8万','产地直发','新疆阿克苏冰糖心苹果，10斤整箱，果径80mm以上，脆甜多汁。'),
('G1017','医用外科口罩 独立包装 100 只',15.90,39.90,'医药','😷','械字号、独立包装','9.2万','现货速发','二类医疗器械外科口罩，三层熔喷布，独立包装100只装。'),
('G1018','耳塞 睡眠防噪音 30 对装',12.90,29.90,'医药','🎧','宿舍神器、降噪32dB','5.5万','现货速发','慢回弹海绵耳塞，降噪32dB，30对独立包装，适合宿舍与差旅。'),
('G1019','洗面奶 氨基酸温和洁面 120g',32.90,69.00,'医药','🧴','温和不刺激、敏感肌可用','2.8万','现货速发','氨基酸表活洁面乳，pH5.5弱酸性，敏感肌可用，120g。'),
('G1020','iqoo12pro 手机壳 磨砂防摔',9.90,29.90,'百货','📱','热销、防指纹','4.1万','48小时内发货','iqoo12pro专用磨砂手机壳，四角气囊防摔，镜头全包，含防指纹涂层。'),
('G1021','RTX3050 独立显卡 6G 电竞显卡',5598.00,6299.00,'百货','🎮','整机可装、三年质保','1287','现货速发','RTX3050 6G独立显卡，双风扇散热，支持光追，整机可代装，三年质保。'),
('G1022','王者荣耀代打上分套餐',20.00,30.00,'百货','🏆','秒接单、不满意退','7654','即时服务','王者荣耀代打上分服务，按段位计费，20元起，秒接单，不满意全额退。');

-- 会话演示数据（3 条）
INSERT INTO `chat_session` (`session_key`,`title`,`model`,`message_count`) VALUES
('demo-session-001','冬天农村土狗怕冷，有什么保暖的？','deepseek-ai/DeepSeek-V4-Flash',4),
('demo-session-002','50元以内的宿舍屯粮推荐','deepseek-ai/DeepSeek-V4-Flash',2),
('demo-session-003','送男生朋友什么礼物好，预算300','deepseek-ai/DeepSeek-V4-Flash',2);

-- 消息演示数据（8 条，满足"不少于 8 条测试数据"）
INSERT INTO `chat_message` (`session_id`,`role`,`content`,`token_count`,`latency_ms`) VALUES
(1,'user','冬天农村土狗怕冷，有什么保暖的？',0,0),
(1,'assistant','可以看看 [[G1005]] 加厚狗窝，60×50cm 带防潮垫，-45 元包邮；出门再加 [[G1001]] 防水寒衣 28 元。',1546,2310),
(1,'user','狗窝多少钱？',0,0),
(1,'assistant','[[G1005]] 补贴价 ¥45，原价 ¥99，48 小时内发货。',1580,1875),
(2,'user','50元以内的宿舍屯粮推荐',0,0),
(2,'assistant','推荐 [[G1006]] 劲仔小鱼干 ¥19.9、[[G1007]] 手撕吐司 ¥24.8、[[G1008]] 纯牛奶 ¥49.9，都在 50 元预算内。',1567,2044),
(3,'user','送男生朋友什么礼物好，预算300',0,0),
(3,'assistant','预算 300 内可以选 [[G1010]] 三合一冲锋衣 ¥268 或 [[G1009]] 加绒卫衣 ¥89，实用不出错。',1602,2213);

-- 消息-商品关联演示数据（5 条）
INSERT INTO `chat_message_goods` (`message_id`,`goods_id`,`rank`) VALUES
(2,'G1005',0),
(2,'G1001',1),
(4,'G1005',0),
(6,'G1006',0),
(8,'G1010',0);

-- 调用留证演示数据（1 条）
INSERT INTO `ai_call_log`
  (`session_id`,`api_path`,`mode`,`model`,`prompt`,`answer`,
   `prompt_tokens`,`completion_tokens`,`total_tokens`,`latency_ms`,`success`)
VALUES
(1,'/api/ai/chat','mock','deepseek-ai/DeepSeek-V4-Flash',
'【system】你是「拼多多 · AI 导购客服」…（完整提示词见运行日志）',
'可以看看 [[G1005]] 加厚狗窝，60×50cm 带防潮垫，45 元包邮。',
1393,153,1546,2310,1);

-- =============================================================================
--  常用查询
-- =============================================================================
-- 1) 查看每个会话的消息条数
-- SELECT s.id, s.title, COUNT(m.id) AS msg_count
-- FROM chat_session s LEFT JOIN chat_message m ON m.session_id = s.id
-- GROUP BY s.id ORDER BY s.updated_at DESC;

-- 2) 统计每个商品被 AI 推荐的次数
-- SELECT g.id, g.name, COUNT(*) AS recommended_times
-- FROM chat_message_goods mg JOIN goods g ON g.id = mg.goods_id
-- GROUP BY g.id ORDER BY recommended_times DESC;

-- 3) 真实调用与离线模拟的占比
-- SELECT mode, COUNT(*) AS calls FROM ai_call_log GROUP BY mode;
