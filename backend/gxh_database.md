# 数据库文档（backend/gxh_database.md）

姓名：gaoxinhe | 学号：24001010223 |
时间：2026-12-08 | 大模型：DeepSeek-V4-Flash |

> 追加式记录：本文件按执行顺序保存建库、建表与测试数据的全部 SQL，
> 仅凭本文件即可在新机器上完整重建数据库（每张表均包含测试数据）。
> 数据库：MySQL 8.0+，字符集 utf8mb4；启动时 `backend/db/mysql.js` 会自动执行本文件中的 DDL。

## 0. 创建数据库

```sql
CREATE DATABASE IF NOT EXISTS `gxh_pdd` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE `gxh_pdd`;
```

## 1. 建表（按外键依赖顺序）

### 1.1 gxh_category

```sql
CREATE TABLE `gxh_category` (
  `id` int NOT NULL AUTO_INCREMENT COMMENT '分类主键',
  `name` varchar(16) NOT NULL COMMENT '分类名称',
  `icon` varchar(8) DEFAULT '' COMMENT '分类图标(emoji)',
  `sort` int DEFAULT '0' COMMENT '排序，越小越靠前',
  `status` tinyint DEFAULT '1' COMMENT '1启用 0停用',
  `created_at` datetime NOT NULL COMMENT '创建时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_gxh_category_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='商品分类表';
```

### 1.2 gxh_goods

```sql
CREATE TABLE `gxh_goods` (
  `id` varchar(10) NOT NULL COMMENT '商品编号，如 G1005',
  `name` varchar(60) NOT NULL COMMENT '商品标题',
  `price` decimal(10,2) NOT NULL COMMENT '售价(元)',
  `origin` decimal(10,2) DEFAULT '0.00' COMMENT '原价(元)',
  `category_id` int NOT NULL COMMENT '所属分类',
  `icon` varchar(8) DEFAULT '' COMMENT '主图占位(emoji)',
  `tags` varchar(120) DEFAULT '' COMMENT '卖点标签，逗号分隔',
  `sold` int DEFAULT '0' COMMENT '已拼件数',
  `ship` varchar(30) DEFAULT '' COMMENT '发货时效',
  `stock` int DEFAULT '100' COMMENT '库存',
  `intro` varchar(255) DEFAULT '' COMMENT '一句话简介',
  `detail` text COMMENT '详情正文',
  `status` tinyint DEFAULT '1' COMMENT '1上架 0下架',
  `created_at` datetime NOT NULL COMMENT '创建时间',
  `updated_at` datetime NOT NULL COMMENT '最后修改时间',
  PRIMARY KEY (`id`),
  KEY `idx_gxh_goods_category` (`category_id`),
  KEY `idx_gxh_goods_created` (`created_at`),
  CONSTRAINT `fk_gxh_goods_category` FOREIGN KEY (`category_id`) REFERENCES `gxh_category` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='商品表';
```

### 1.3 gxh_user

```sql
CREATE TABLE `gxh_user` (
  `id` int NOT NULL AUTO_INCREMENT,
  `username` varchar(32) NOT NULL COMMENT '登录名',
  `password_hash` varchar(128) NOT NULL COMMENT 'scrypt 哈希(hex)',
  `salt` varchar(32) NOT NULL COMMENT '随机盐(hex)',
  `nickname` varchar(32) DEFAULT '' COMMENT '昵称',
  `avatar` varchar(8) DEFAULT '' COMMENT '头像(emoji)',
  `role` varchar(8) DEFAULT 'user' COMMENT 'user/admin',
  `status` tinyint DEFAULT '1' COMMENT '1正常 0禁用',
  `created_at` datetime NOT NULL,
  `last_login_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_gxh_user_username` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='用户表';
```

### 1.4 gxh_token

```sql
CREATE TABLE `gxh_token` (
  `token` char(48) NOT NULL,
  `user_id` int NOT NULL,
  `created_at` datetime NOT NULL,
  `expires_at` datetime NOT NULL,
  PRIMARY KEY (`token`),
  KEY `idx_gxh_token_user` (`user_id`),
  CONSTRAINT `fk_gxh_token_user` FOREIGN KEY (`user_id`) REFERENCES `gxh_user` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='登录态表';
```

### 1.5 gxh_favorite

```sql
CREATE TABLE `gxh_favorite` (
  `user_id` int NOT NULL,
  `goods_id` varchar(10) NOT NULL,
  `created_at` datetime NOT NULL,
  PRIMARY KEY (`user_id`,`goods_id`),
  KEY `fk_gxh_fav_goods` (`goods_id`),
  CONSTRAINT `fk_gxh_fav_goods` FOREIGN KEY (`goods_id`) REFERENCES `gxh_goods` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_gxh_fav_user` FOREIGN KEY (`user_id`) REFERENCES `gxh_user` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='收藏表';
```

### 1.6 gxh_ai_session

```sql
CREATE TABLE `gxh_ai_session` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int DEFAULT '0' COMMENT '0 表示访客',
  `title` varchar(64) NOT NULL COMMENT '会话标题',
  `created_at` datetime NOT NULL,
  `updated_at` datetime NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_gxh_ai_session_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='AI 会话表';
```

### 1.7 gxh_ai_message

```sql
CREATE TABLE `gxh_ai_message` (
  `id` int NOT NULL AUTO_INCREMENT,
  `session_id` int NOT NULL,
  `role` varchar(12) NOT NULL COMMENT 'user/assistant',
  `content` text NOT NULL,
  `goods_ids` varchar(64) DEFAULT '' COMMENT '回复中涉及的商品编号',
  `tokens` int DEFAULT '0',
  `created_at` datetime NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_gxh_ai_message_session` (`session_id`),
  CONSTRAINT `fk_gxh_ai_message_session` FOREIGN KEY (`session_id`) REFERENCES `gxh_ai_session` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='AI 消息表';
```

### 1.8 gxh_ai_call_log

```sql
CREATE TABLE `gxh_ai_call_log` (
  `id` int NOT NULL AUTO_INCREMENT,
  `session_id` int DEFAULT '0',
  `mode` varchar(8) NOT NULL COMMENT 'real/mock',
  `model` varchar(64) NOT NULL,
  `path` varchar(64) NOT NULL COMMENT '调用的接口路径',
  `prompt` mediumtext NOT NULL COMMENT '发出的完整提示词',
  `answer` mediumtext NOT NULL COMMENT '模型返回原文',
  `tokens` int DEFAULT '0',
  `elapsed_ms` int DEFAULT '0',
  `created_at` datetime NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='大模型调用留证表';
```

## 2. 测试数据

### 2.1 gxh_category（共 8 条）

```sql
INSERT INTO `gxh_category` (`id`,`name`,`icon`,`sort`,`status`,`created_at`) VALUES (1, '推荐', '🔥', 1, 1, '2026-11-07 09:00:00');
INSERT INTO `gxh_category` (`id`,`name`,`icon`,`sort`,`status`,`created_at`) VALUES (2, '食品', '🍞', 2, 1, '2026-11-07 09:00:00');
INSERT INTO `gxh_category` (`id`,`name`,`icon`,`sort`,`status`,`created_at`) VALUES (3, '百货', '🧺', 3, 1, '2026-11-07 09:00:00');
INSERT INTO `gxh_category` (`id`,`name`,`icon`,`sort`,`status`,`created_at`) VALUES (4, '男装', '👕', 4, 1, '2026-11-07 09:00:00');
INSERT INTO `gxh_category` (`id`,`name`,`icon`,`sort`,`status`,`created_at`) VALUES (5, '鞋包', '👟', 5, 1, '2026-11-07 09:00:00');
INSERT INTO `gxh_category` (`id`,`name`,`icon`,`sort`,`status`,`created_at`) VALUES (6, '水果', '🍊', 6, 1, '2026-11-07 09:00:00');
INSERT INTO `gxh_category` (`id`,`name`,`icon`,`sort`,`status`,`created_at`) VALUES (7, '医药', '💊', 7, 1, '2026-11-07 09:00:00');
INSERT INTO `gxh_category` (`id`,`name`,`icon`,`sort`,`status`,`created_at`) VALUES (8, '数码', '💻', 8, 1, '2026-11-07 09:00:00');
```

### 2.2 gxh_goods（共 22 条）

```sql
INSERT INTO `gxh_goods` (`id`,`name`,`price`,`origin`,`category_id`,`icon`,`tags`,`sold`,`ship`,`stock`,`intro`,`detail`,`status`,`created_at`,`updated_at`) VALUES ('G1001', '猫狗四季雨雪保暖防水寒衣', 28, 59, 3, '🧥', '1.7万人收藏,先用后付,包邮', 17000, '48小时内发货', 80, '加厚防水面料，雨雪天可穿，背部魔术贴可调节，适合10斤以内小型犬猫，可机洗。', '【商品编号】G1001　【所属分类】百货　【补贴力度】已补 53%\n【商品卖点】1.7万人收藏、先用后付、包邮。加厚防水面料，雨雪天可穿，背部魔术贴可调节，适合10斤以内小型犬猫，可机洗。\n【规格参数】品牌：拼好货自营仓；发货地：华东仓（浙江义乌）；包装：独立包装 + 防压外箱。\n【发货与售后】48小时内发货；支持 7 天无理由退换，运费险已赠送。\n【温馨提示】页面价格为补贴后到手价，实际支付以提交订单页为准。', 1, '2026-12-07 09:00:00', '2026-12-07 09:00:00');
INSERT INTO `gxh_goods` (`id`,`name`,`price`,`origin`,`category_id`,`icon`,`tags`,`sold`,`ship`,`stock`,`intro`,`detail`,`status`,`created_at`,`updated_at`) VALUES ('G1002', '【沃之沃】无痕吸盘挂钩 20 枚装', 11.9, 29.9, 3, '🪝', '回头客573人,已包邮,正品险', 573, '48小时内发货', 93, '免打孔吸盘挂钩，承重5kg，可反复拆装不伤墙面，卫生间厨房通用。', '【商品编号】G1002　【所属分类】百货　【补贴力度】已补 60%\n【商品卖点】回头客573人、已包邮、正品险。免打孔吸盘挂钩，承重5kg，可反复拆装不伤墙面，卫生间厨房通用。\n【规格参数】品牌：拼好货自营仓；发货地：华东仓（浙江义乌）；包装：独立包装 + 防压外箱。\n【发货与售后】48小时内发货；支持 7 天无理由退换，运费险已赠送。\n【温馨提示】页面价格为补贴后到手价，实际支付以提交订单页为准。', 1, '2026-12-06 10:07:00', '2026-12-06 10:07:00');
INSERT INTO `gxh_goods` (`id`,`name`,`price`,`origin`,`category_id`,`icon`,`tags`,`sold`,`ship`,`stock`,`intro`,`detail`,`status`,`created_at`,`updated_at`) VALUES ('G1003', '小型净水器 小巧机身 安装不占地', 299, 499, 3, '🚰', '官方补贴,一年换新', 2356, '现货速发', 106, '厨下式四级过滤净水器，机身宽度仅12cm，适合小户型厨房，含上门安装。', '【商品编号】G1003　【所属分类】百货　【补贴力度】已补 40%\n【商品卖点】官方补贴、一年换新。厨下式四级过滤净水器，机身宽度仅12cm，适合小户型厨房，含上门安装。\n【规格参数】品牌：拼好货自营仓；发货地：华东仓（浙江义乌）；包装：独立包装 + 防压外箱。\n【发货与售后】现货速发；支持 7 天无理由退换，运费险已赠送。\n【温馨提示】页面价格为补贴后到手价，实际支付以提交订单页为准。', 1, '2026-12-05 11:14:00', '2026-12-05 11:14:00');
INSERT INTO `gxh_goods` (`id`,`name`,`price`,`origin`,`category_id`,`icon`,`tags`,`sold`,`ship`,`stock`,`intro`,`detail`,`status`,`created_at`,`updated_at`) VALUES ('G1004', '椅子坐垫加厚 记忆棉办公室久坐', 39.9, 89, 3, '🪑', '久坐不累,可拆洗', 8642, '48小时内发货', 119, '5cm加厚记忆棉坐垫，人体工学U型设计，缓解尾椎压力，外套可拆洗。', '【商品编号】G1004　【所属分类】百货　【补贴力度】已补 55%\n【商品卖点】久坐不累、可拆洗。5cm加厚记忆棉坐垫，人体工学U型设计，缓解尾椎压力，外套可拆洗。\n【规格参数】品牌：拼好货自营仓；发货地：华东仓（浙江义乌）；包装：独立包装 + 防压外箱。\n【发货与售后】48小时内发货；支持 7 天无理由退换，运费险已赠送。\n【温馨提示】页面价格为补贴后到手价，实际支付以提交订单页为准。', 1, '2026-12-04 12:21:00', '2026-12-04 12:21:00');
INSERT INTO `gxh_goods` (`id`,`name`,`price`,`origin`,`category_id`,`icon`,`tags`,`sold`,`ship`,`stock`,`intro`,`detail`,`status`,`created_at`,`updated_at`) VALUES ('G1005', '狗狗过冬神器 农村土狗加厚狗窝', 45, 99, 3, '🏠', '冬季爆款,可拆洗', 23000, '48小时内发货', 132, '加厚棉絮狗窝，底部防潮垫，适合室外庭院使用，-10℃可用，尺寸60×50cm。', '【商品编号】G1005　【所属分类】百货　【补贴力度】已补 55%\n【商品卖点】冬季爆款、可拆洗。加厚棉絮狗窝，底部防潮垫，适合室外庭院使用，-10℃可用，尺寸60×50cm。\n【规格参数】品牌：拼好货自营仓；发货地：华东仓（浙江义乌）；包装：独立包装 + 防压外箱。\n【发货与售后】48小时内发货；支持 7 天无理由退换，运费险已赠送。\n【温馨提示】页面价格为补贴后到手价，实际支付以提交订单页为准。', 1, '2026-12-03 13:28:00', '2026-12-03 13:28:00');
INSERT INTO `gxh_goods` (`id`,`name`,`price`,`origin`,`category_id`,`icon`,`tags`,`sold`,`ship`,`stock`,`intro`,`detail`,`status`,`created_at`,`updated_at`) VALUES ('G1006', '劲仔小鱼干 香辣味 20 包整箱', 19.9, 39.9, 2, '🐟', '宿舍屯粮,独立小包', 56000, '现货速发', 145, '香辣小鱼干零食，每包15g，共20包，常温保存6个月，适合宿舍囤货。', '【商品编号】G1006　【所属分类】食品　【补贴力度】已补 50%\n【商品卖点】宿舍屯粮、独立小包。香辣小鱼干零食，每包15g，共20包，常温保存6个月，适合宿舍囤货。\n【规格参数】品牌：拼好货自营仓；发货地：华东仓（浙江义乌）；包装：独立包装 + 防压外箱。\n【发货与售后】现货速发；支持 7 天无理由退换，运费险已赠送。\n【温馨提示】页面价格为补贴后到手价，实际支付以提交订单页为准。', 1, '2026-12-02 14:35:00', '2026-12-02 14:35:00');
INSERT INTO `gxh_goods` (`id`,`name`,`price`,`origin`,`category_id`,`icon`,`tags`,`sold`,`ship`,`stock`,`intro`,`detail`,`status`,`created_at`,`updated_at`) VALUES ('G1007', '半成品早餐面包 手撕吐司 1kg', 24.8, 45, 2, '🍞', '7天短保,冷链发货', 12000, '冷链48小时', 158, '现烤手撕吐司，1kg整条，含奶香味，需冷链运输，收到后7天内食用。', '【商品编号】G1007　【所属分类】食品　【补贴力度】已补 45%\n【商品卖点】7天短保、冷链发货。现烤手撕吐司，1kg整条，含奶香味，需冷链运输，收到后7天内食用。\n【规格参数】品牌：拼好货自营仓；发货地：华东仓（浙江义乌）；包装：独立包装 + 防压外箱。\n【发货与售后】冷链48小时；支持 7 天无理由退换，运费险已赠送。\n【温馨提示】页面价格为补贴后到手价，实际支付以提交订单页为准。', 1, '2026-12-01 15:42:00', '2026-12-01 15:42:00');
INSERT INTO `gxh_goods` (`id`,`name`,`price`,`origin`,`category_id`,`icon`,`tags`,`sold`,`ship`,`stock`,`intro`,`detail`,`status`,`created_at`,`updated_at`) VALUES ('G1008', '纯牛奶整箱 250ml×24 盒', 49.9, 79, 2, '🥛', '日期新鲜,整箱包邮', 89000, '现货速发', 171, '3.6g乳蛋白全脂纯牛奶，250ml×24盒整箱，生产日期近30天内。', '【商品编号】G1008　【所属分类】食品　【补贴力度】已补 37%\n【商品卖点】日期新鲜、整箱包邮。3.6g乳蛋白全脂纯牛奶，250ml×24盒整箱，生产日期近30天内。\n【规格参数】品牌：拼好货自营仓；发货地：华东仓（浙江义乌）；包装：独立包装 + 防压外箱。\n【发货与售后】现货速发；支持 7 天无理由退换，运费险已赠送。\n【温馨提示】页面价格为补贴后到手价，实际支付以提交订单页为准。', 1, '2026-12-07 16:49:00', '2026-12-07 16:49:00');
INSERT INTO `gxh_goods` (`id`,`name`,`price`,`origin`,`category_id`,`icon`,`tags`,`sold`,`ship`,`stock`,`intro`,`detail`,`status`,`created_at`,`updated_at`) VALUES ('G1009', '男士加绒卫衣 冬季加厚连帽', 89, 199, 4, '👕', '加绒加厚,七天无理由', 15000, '48小时内发货', 184, '380g加绒面料连帽卫衣，宽松版型，M-4XL，黑白灰藏青四色可选。', '【商品编号】G1009　【所属分类】男装　【补贴力度】已补 55%\n【商品卖点】加绒加厚、七天无理由。380g加绒面料连帽卫衣，宽松版型，M-4XL，黑白灰藏青四色可选。\n【规格参数】品牌：拼好货自营仓；发货地：华东仓（浙江义乌）；包装：独立包装 + 防压外箱。\n【发货与售后】48小时内发货；支持 7 天无理由退换，运费险已赠送。\n【温馨提示】页面价格为补贴后到手价，实际支付以提交订单页为准。', 1, '2026-12-06 09:56:00', '2026-12-06 09:56:00');
INSERT INTO `gxh_goods` (`id`,`name`,`price`,`origin`,`category_id`,`icon`,`tags`,`sold`,`ship`,`stock`,`intro`,`detail`,`status`,`created_at`,`updated_at`) VALUES ('G1010', '男士冬季冲锋衣 三合一可拆卸', 268, 599, 4, '🧥', '防风防水,可拆内胆', 6721, '48小时内发货', 197, '三合一冲锋衣，外层防风防水指数10000mm，内胆抓绒可拆，适合-5℃至15℃。', '【商品编号】G1010　【所属分类】男装　【补贴力度】已补 55%\n【商品卖点】防风防水、可拆内胆。三合一冲锋衣，外层防风防水指数10000mm，内胆抓绒可拆，适合-5℃至15℃。\n【规格参数】品牌：拼好货自营仓；发货地：华东仓（浙江义乌）；包装：独立包装 + 防压外箱。\n【发货与售后】48小时内发货；支持 7 天无理由退换，运费险已赠送。\n【温馨提示】页面价格为补贴后到手价，实际支付以提交订单页为准。', 1, '2026-12-05 10:03:00', '2026-12-05 10:03:00');
INSERT INTO `gxh_goods` (`id`,`name`,`price`,`origin`,`category_id`,`icon`,`tags`,`sold`,`ship`,`stock`,`intro`,`detail`,`status`,`created_at`,`updated_at`) VALUES ('G1011', '白鞋 小白鞋 百搭板鞋 情侣款', 79, 169, 5, '👟', '百搭,退换包邮', 34000, '48小时内发货', 210, '头层牛皮小白鞋，橡胶大底防滑，35-44码，男女同款。', '【商品编号】G1011　【所属分类】鞋包　【补贴力度】已补 53%\n【商品卖点】百搭、退换包邮。头层牛皮小白鞋，橡胶大底防滑，35-44码，男女同款。\n【规格参数】品牌：拼好货自营仓；发货地：华东仓（浙江义乌）；包装：独立包装 + 防压外箱。\n【发货与售后】48小时内发货；支持 7 天无理由退换，运费险已赠送。\n【温馨提示】页面价格为补贴后到手价，实际支付以提交订单页为准。', 1, '2026-12-04 11:10:00', '2026-12-04 11:10:00');
INSERT INTO `gxh_goods` (`id`,`name`,`price`,`origin`,`category_id`,`icon`,`tags`,`sold`,`ship`,`stock`,`intro`,`detail`,`status`,`created_at`,`updated_at`) VALUES ('G1012', '男鞋 冬季加绒保暖棉鞋', 128, 259, 5, '🥾', '加绒保暖,防滑', 9128, '48小时内发货', 223, '加绒内里保暖棉鞋，防滑橡胶底，适合北方冬季通勤，39-45码。', '【商品编号】G1012　【所属分类】鞋包　【补贴力度】已补 51%\n【商品卖点】加绒保暖、防滑。加绒内里保暖棉鞋，防滑橡胶底，适合北方冬季通勤，39-45码。\n【规格参数】品牌：拼好货自营仓；发货地：华东仓（浙江义乌）；包装：独立包装 + 防压外箱。\n【发货与售后】48小时内发货；支持 7 天无理由退换，运费险已赠送。\n【温馨提示】页面价格为补贴后到手价，实际支付以提交订单页为准。', 1, '2026-12-03 12:17:00', '2026-12-03 12:17:00');
INSERT INTO `gxh_goods` (`id`,`name`,`price`,`origin`,`category_id`,`icon`,`tags`,`sold`,`ship`,`stock`,`intro`,`detail`,`status`,`created_at`,`updated_at`) VALUES ('G1013', '双肩背包 大容量通勤电脑包', 99, 219, 5, '🎒', '可放15.6寸,防泼水', 21000, '现货速发', 236, '防泼水尼龙面料，独立电脑仓可放15.6英寸笔记本，USB外接充电口。', '【商品编号】G1013　【所属分类】鞋包　【补贴力度】已补 55%\n【商品卖点】可放15.6寸、防泼水。防泼水尼龙面料，独立电脑仓可放15.6英寸笔记本，USB外接充电口。\n【规格参数】品牌：拼好货自营仓；发货地：华东仓（浙江义乌）；包装：独立包装 + 防压外箱。\n【发货与售后】现货速发；支持 7 天无理由退换，运费险已赠送。\n【温馨提示】页面价格为补贴后到手价，实际支付以提交订单页为准。', 1, '2026-12-02 13:24:00', '2026-12-02 13:24:00');
INSERT INTO `gxh_goods` (`id`,`name`,`price`,`origin`,`category_id`,`icon`,`tags`,`sold`,`ship`,`stock`,`intro`,`detail`,`status`,`created_at`,`updated_at`) VALUES ('G1014', '赣南脐橙 5 斤装 现摘现发', 29.9, 59.9, 6, '🍊', '坏果包赔,现摘现发', 126000, '产地直发', 249, '江西赣南脐橙，果径65-75mm，5斤装约12-15个，酸甜适中，坏果包赔。', '【商品编号】G1014　【所属分类】水果　【补贴力度】已补 50%\n【商品卖点】坏果包赔、现摘现发。江西赣南脐橙，果径65-75mm，5斤装约12-15个，酸甜适中，坏果包赔。\n【规格参数】品牌：拼好货自营仓；发货地：华东仓（浙江义乌）；包装：独立包装 + 防压外箱。\n【发货与售后】产地直发；支持 7 天无理由退换，运费险已赠送。\n【温馨提示】页面价格为补贴后到手价，实际支付以提交订单页为准。', 1, '2026-12-01 14:31:00', '2026-12-01 14:31:00');
INSERT INTO `gxh_goods` (`id`,`name`,`price`,`origin`,`category_id`,`icon`,`tags`,`sold`,`ship`,`stock`,`intro`,`detail`,`status`,`created_at`,`updated_at`) VALUES ('G1015', '云南高山蓝莓 125g×4 盒', 39.9, 79, 6, '🫐', '冷链直达,大果', 43000, '冷链48小时', 262, '云南高山蓝莓，果径18mm以上，125g×4盒，冷链直达，需冷藏。', '【商品编号】G1015　【所属分类】水果　【补贴力度】已补 49%\n【商品卖点】冷链直达、大果。云南高山蓝莓，果径18mm以上，125g×4盒，冷链直达，需冷藏。\n【规格参数】品牌：拼好货自营仓；发货地：华东仓（浙江义乌）；包装：独立包装 + 防压外箱。\n【发货与售后】冷链48小时；支持 7 天无理由退换，运费险已赠送。\n【温馨提示】页面价格为补贴后到手价，实际支付以提交订单页为准。', 1, '2026-12-07 15:38:00', '2026-12-07 15:38:00');
INSERT INTO `gxh_goods` (`id`,`name`,`price`,`origin`,`category_id`,`icon`,`tags`,`sold`,`ship`,`stock`,`intro`,`detail`,`status`,`created_at`,`updated_at`) VALUES ('G1016', '冰糖心苹果 10 斤整箱', 35.8, 69, 6, '🍎', '脆甜多汁,整箱包邮', 68000, '产地直发', 275, '新疆阿克苏冰糖心苹果，10斤整箱，果径80mm以上，脆甜多汁。', '【商品编号】G1016　【所属分类】水果　【补贴力度】已补 48%\n【商品卖点】脆甜多汁、整箱包邮。新疆阿克苏冰糖心苹果，10斤整箱，果径80mm以上，脆甜多汁。\n【规格参数】品牌：拼好货自营仓；发货地：华东仓（浙江义乌）；包装：独立包装 + 防压外箱。\n【发货与售后】产地直发；支持 7 天无理由退换，运费险已赠送。\n【温馨提示】页面价格为补贴后到手价，实际支付以提交订单页为准。', 1, '2026-12-06 16:45:00', '2026-12-06 16:45:00');
INSERT INTO `gxh_goods` (`id`,`name`,`price`,`origin`,`category_id`,`icon`,`tags`,`sold`,`ship`,`stock`,`intro`,`detail`,`status`,`created_at`,`updated_at`) VALUES ('G1017', '医用外科口罩 独立包装 100 只', 15.9, 39.9, 7, '😷', '械字号,独立包装', 92000, '现货速发', 288, '二类医疗器械外科口罩，三层熔喷布，独立包装100只装。', '【商品编号】G1017　【所属分类】医药　【补贴力度】已补 60%\n【商品卖点】械字号、独立包装。二类医疗器械外科口罩，三层熔喷布，独立包装100只装。\n【规格参数】品牌：拼好货自营仓；发货地：华东仓（浙江义乌）；包装：独立包装 + 防压外箱。\n【发货与售后】现货速发；支持 7 天无理由退换，运费险已赠送。\n【温馨提示】页面价格为补贴后到手价，实际支付以提交订单页为准。', 1, '2026-12-05 09:52:00', '2026-12-05 09:52:00');
INSERT INTO `gxh_goods` (`id`,`name`,`price`,`origin`,`category_id`,`icon`,`tags`,`sold`,`ship`,`stock`,`intro`,`detail`,`status`,`created_at`,`updated_at`) VALUES ('G1018', '耳塞 睡眠防噪音 30 对装', 12.9, 29.9, 7, '🎧', '宿舍神器,降噪32dB', 55000, '现货速发', 301, '慢回弹海绵耳塞，降噪32dB，30对独立包装，适合宿舍与差旅。', '【商品编号】G1018　【所属分类】医药　【补贴力度】已补 57%\n【商品卖点】宿舍神器、降噪32dB。慢回弹海绵耳塞，降噪32dB，30对独立包装，适合宿舍与差旅。\n【规格参数】品牌：拼好货自营仓；发货地：华东仓（浙江义乌）；包装：独立包装 + 防压外箱。\n【发货与售后】现货速发；支持 7 天无理由退换，运费险已赠送。\n【温馨提示】页面价格为补贴后到手价，实际支付以提交订单页为准。', 1, '2026-12-04 10:59:00', '2026-12-04 10:59:00');
INSERT INTO `gxh_goods` (`id`,`name`,`price`,`origin`,`category_id`,`icon`,`tags`,`sold`,`ship`,`stock`,`intro`,`detail`,`status`,`created_at`,`updated_at`) VALUES ('G1019', '洗面奶 氨基酸温和洁面 120g', 32.9, 69, 7, '🧴', '温和不刺激,敏感肌可用', 28000, '现货速发', 314, '氨基酸表活洁面乳，pH5.5弱酸性，敏感肌可用，120g。', '【商品编号】G1019　【所属分类】医药　【补贴力度】已补 52%\n【商品卖点】温和不刺激、敏感肌可用。氨基酸表活洁面乳，pH5.5弱酸性，敏感肌可用，120g。\n【规格参数】品牌：拼好货自营仓；发货地：华东仓（浙江义乌）；包装：独立包装 + 防压外箱。\n【发货与售后】现货速发；支持 7 天无理由退换，运费险已赠送。\n【温馨提示】页面价格为补贴后到手价，实际支付以提交订单页为准。', 1, '2026-12-03 11:06:00', '2026-12-03 11:06:00');
INSERT INTO `gxh_goods` (`id`,`name`,`price`,`origin`,`category_id`,`icon`,`tags`,`sold`,`ship`,`stock`,`intro`,`detail`,`status`,`created_at`,`updated_at`) VALUES ('G1020', 'iqoo12pro 手机壳 磨砂防摔', 9.9, 29.9, 8, '📱', '热销,防指纹', 41000, '48小时内发货', 327, 'iqoo12pro专用磨砂手机壳，四角气囊防摔，镜头全包，含防指纹涂层。', '【商品编号】G1020　【所属分类】数码　【补贴力度】已补 67%\n【商品卖点】热销、防指纹。iqoo12pro专用磨砂手机壳，四角气囊防摔，镜头全包，含防指纹涂层。\n【规格参数】品牌：拼好货自营仓；发货地：华东仓（浙江义乌）；包装：独立包装 + 防压外箱。\n【发货与售后】48小时内发货；支持 7 天无理由退换，运费险已赠送。\n【温馨提示】页面价格为补贴后到手价，实际支付以提交订单页为准。', 1, '2026-12-02 12:13:00', '2026-12-02 12:13:00');
INSERT INTO `gxh_goods` (`id`,`name`,`price`,`origin`,`category_id`,`icon`,`tags`,`sold`,`ship`,`stock`,`intro`,`detail`,`status`,`created_at`,`updated_at`) VALUES ('G1021', 'RTX3050 独立显卡 6G 电竞显卡', 5598, 6299, 8, '🎮', '整机可装,三年质保', 1287, '现货速发', 340, 'RTX3050 6G独立显卡，双风扇散热，支持光追，整机可代装，三年质保。', '【商品编号】G1021　【所属分类】数码　【补贴力度】已补 11%\n【商品卖点】整机可装、三年质保。RTX3050 6G独立显卡，双风扇散热，支持光追，整机可代装，三年质保。\n【规格参数】品牌：拼好货自营仓；发货地：华东仓（浙江义乌）；包装：独立包装 + 防压外箱。\n【发货与售后】现货速发；支持 7 天无理由退换，运费险已赠送。\n【温馨提示】页面价格为补贴后到手价，实际支付以提交订单页为准。', 1, '2026-12-01 13:20:00', '2026-12-01 13:20:00');
INSERT INTO `gxh_goods` (`id`,`name`,`price`,`origin`,`category_id`,`icon`,`tags`,`sold`,`ship`,`stock`,`intro`,`detail`,`status`,`created_at`,`updated_at`) VALUES ('G1022', '王者荣耀代打上分套餐', 20, 30, 3, '🏆', '秒接单,不满意退', 7654, '即时服务', 353, '王者荣耀代打上分服务，按段位计费，20元起，秒接单，不满意全额退。', '【商品编号】G1022　【所属分类】百货　【补贴力度】已补 33%\n【商品卖点】秒接单、不满意退。王者荣耀代打上分服务，按段位计费，20元起，秒接单，不满意全额退。\n【规格参数】品牌：拼好货自营仓；发货地：华东仓（浙江义乌）；包装：独立包装 + 防压外箱。\n【发货与售后】即时服务；支持 7 天无理由退换，运费险已赠送。\n【温馨提示】页面价格为补贴后到手价，实际支付以提交订单页为准。', 1, '2026-12-07 14:27:00', '2026-12-07 14:27:00');
```

### 2.3 gxh_user（共 8 条）

```sql
INSERT INTO `gxh_user` (`id`,`username`,`password_hash`,`salt`,`nickname`,`avatar`,`role`,`status`,`created_at`,`last_login_at`) VALUES (1, 'gxh_admin', 'a5b175fa0679db74efcc842294e60fe8d66d506466d0861a0f80696d273288b9adc01ffaed2a094932ab1c879ce799bbd2c5fd91b1248bd4ef5cd6bac8a388ed', '7a8dd2dd31a6c74a3d52467c81384750', '店铺管理员', '🧑‍💼', 'admin', 1, '2026-11-17 09:00:00', '2026-12-07 14:49:52');
INSERT INTO `gxh_user` (`id`,`username`,`password_hash`,`salt`,`nickname`,`avatar`,`role`,`status`,`created_at`,`last_login_at`) VALUES (2, 'gxh_gaoxinhe', '6fc1cfee6dfe856b52314a7788fd6683cb3ff9439ff0bc5e56a7ff05debade19902f038090b6f138b60fc7fc4cbf273187d97d621ffcb72d6ffb2fb663f6da7e', 'bdfc17cdc1dafebf289b11c6255bc788', '高薪和', '🐶', 'user', 1, '2026-11-18 09:03:00', '2026-12-06 09:05:00');
INSERT INTO `gxh_user` (`id`,`username`,`password_hash`,`salt`,`nickname`,`avatar`,`role`,`status`,`created_at`,`last_login_at`) VALUES (3, 'gxh_bianning', 'b9030a54984b8b363239f40710befcd15b7618cccb5feccedc68b49104404547b423e266a3665b4ec8f5390d4f48864b4fd6f2e651ea788252fd71c755697573', 'ae27ff0bede2918a43b83d4620681b7d', '卞宁', '🐱', 'user', 1, '2026-11-19 09:06:00', '2026-12-05 10:10:00');
INSERT INTO `gxh_user` (`id`,`username`,`password_hash`,`salt`,`nickname`,`avatar`,`role`,`status`,`created_at`,`last_login_at`) VALUES (4, 'gxh_huzhengkai', 'e489639ee750c1cea51cc57dd75b7d94c73979c2ae79de88e33b85525ca001ab72b672ef6aec7d33f91febbc550ea90bdc68d9e83620067259d9812c692bd539', '40d7a2d0c804e92ee0b442ebbf014966', '胡正凯', '🐼', 'user', 1, '2026-11-20 09:09:00', '2026-12-04 11:15:00');
INSERT INTO `gxh_user` (`id`,`username`,`password_hash`,`salt`,`nickname`,`avatar`,`role`,`status`,`created_at`,`last_login_at`) VALUES (5, 'gxh_kangyu', '82dafb288ad374147dab399204f44be753d424364405c6ba6d93a4a2c7eb982b34058ec9e2de2241fd846409e838f9d56a475c95139dd169a25540b7664f7c99', '8d9029a033ac52e6e443fbaf7d78a470', '康宇', '🐨', 'user', 1, '2026-11-21 09:12:00', '2026-12-07 12:20:00');
INSERT INTO `gxh_user` (`id`,`username`,`password_hash`,`salt`,`nickname`,`avatar`,`role`,`status`,`created_at`,`last_login_at`) VALUES (6, 'gxh_liuyuxin', '0c751991bca1becc96b7fbbfca0e8020e9d955f8ab123d13bcfc9e5a11285105033a25400a677f5707ca4d7f7a7d9a884348f8b604e946cce93d5f8bc466a25f', 'a478eb815f53bac87da1cb9088741256', '刘宇欣', '🦊', 'user', 1, '2026-11-22 09:15:00', '2026-12-06 13:25:00');
INSERT INTO `gxh_user` (`id`,`username`,`password_hash`,`salt`,`nickname`,`avatar`,`role`,`status`,`created_at`,`last_login_at`) VALUES (7, 'gxh_wangzhe', 'b71c8f91ba844b51d52d43521441879445692dc1bd54ba300fd014c6cbf700244bb14aa20f0fb592a2a1eb594860851aabeac3d318bc251bd66a8967bf6e2476', '15267d5b5bd354b2d45d058a7a5ec346', '王喆', '🐯', 'user', 1, '2026-11-23 09:18:00', '2026-12-05 14:30:00');
INSERT INTO `gxh_user` (`id`,`username`,`password_hash`,`salt`,`nickname`,`avatar`,`role`,`status`,`created_at`,`last_login_at`) VALUES (8, 'gxh_chenxin', 'ac84d9ed48b7a0751b81a0623e0c5db8b9e5e00bf9cfca96397e9f6f85d30fbe766e04b9e24eedc2ea2861e493c1ad7449df50f8237a0da45dd2c98a3902f15c', '121b390efee3735ac68b71643ae5382f', '陈欣', '🐰', 'user', 1, '2026-11-24 09:21:00', '2026-12-04 15:35:00');
```

### 2.4 gxh_token（共 9 条）

```sql
INSERT INTO `gxh_token` (`token`,`user_id`,`created_at`,`expires_at`) VALUES ('010101010101010101010101010101010101010101010101', 1, '2026-12-07 08:00:00', '2026-12-14 08:00:00');
INSERT INTO `gxh_token` (`token`,`user_id`,`created_at`,`expires_at`) VALUES ('020202020202020202020202020202020202020202020202', 2, '2026-12-06 08:01:00', '2026-12-15 08:01:00');
INSERT INTO `gxh_token` (`token`,`user_id`,`created_at`,`expires_at`) VALUES ('030303030303030303030303030303030303030303030303', 3, '2026-12-05 08:02:00', '2026-12-16 08:02:00');
INSERT INTO `gxh_token` (`token`,`user_id`,`created_at`,`expires_at`) VALUES ('040404040404040404040404040404040404040404040404', 4, '2026-12-07 08:03:00', '2026-12-14 08:03:00');
INSERT INTO `gxh_token` (`token`,`user_id`,`created_at`,`expires_at`) VALUES ('050505050505050505050505050505050505050505050505', 5, '2026-12-06 08:04:00', '2026-12-15 08:04:00');
INSERT INTO `gxh_token` (`token`,`user_id`,`created_at`,`expires_at`) VALUES ('060606060606060606060606060606060606060606060606', 6, '2026-12-05 08:05:00', '2026-12-16 08:05:00');
INSERT INTO `gxh_token` (`token`,`user_id`,`created_at`,`expires_at`) VALUES ('070707070707070707070707070707070707070707070707', 7, '2026-12-07 08:06:00', '2026-12-14 08:06:00');
INSERT INTO `gxh_token` (`token`,`user_id`,`created_at`,`expires_at`) VALUES ('080808080808080808080808080808080808080808080808', 8, '2026-12-06 08:07:00', '2026-12-15 08:07:00');
INSERT INTO `gxh_token` (`token`,`user_id`,`created_at`,`expires_at`) VALUES ('24bbb9396ee05274455d08e9efd32c3bf6c0d93469c336af', 1, '2026-12-07 14:49:52', '2026-12-14 14:49:52');
```

### 2.5 gxh_favorite（共 10 条）

```sql
INSERT INTO `gxh_favorite` (`user_id`,`goods_id`,`created_at`) VALUES (2, 'G1005', '2026-12-07 20:00:00');
INSERT INTO `gxh_favorite` (`user_id`,`goods_id`,`created_at`) VALUES (2, 'G1006', '2026-12-06 20:04:00');
INSERT INTO `gxh_favorite` (`user_id`,`goods_id`,`created_at`) VALUES (2, 'G1014', '2026-12-05 20:08:00');
INSERT INTO `gxh_favorite` (`user_id`,`goods_id`,`created_at`) VALUES (2, 'G1018', '2026-12-04 20:12:00');
INSERT INTO `gxh_favorite` (`user_id`,`goods_id`,`created_at`) VALUES (2, 'G1021', '2026-12-03 20:16:00');
INSERT INTO `gxh_favorite` (`user_id`,`goods_id`,`created_at`) VALUES (3, 'G1008', '2026-12-07 20:20:00');
INSERT INTO `gxh_favorite` (`user_id`,`goods_id`,`created_at`) VALUES (3, 'G1011', '2026-12-06 20:24:00');
INSERT INTO `gxh_favorite` (`user_id`,`goods_id`,`created_at`) VALUES (4, 'G1009', '2026-12-05 20:28:00');
INSERT INTO `gxh_favorite` (`user_id`,`goods_id`,`created_at`) VALUES (4, 'G1015', '2026-12-04 20:32:00');
INSERT INTO `gxh_favorite` (`user_id`,`goods_id`,`created_at`) VALUES (5, 'G1017', '2026-12-03 20:36:00');
```

### 2.6 gxh_ai_session（共 8 条）

```sql
INSERT INTO `gxh_ai_session` (`id`,`user_id`,`title`,`created_at`,`updated_at`) VALUES (1, 2, '冬天农村土狗怕冷，有什么保暖的？', '2026-12-01 14:00:00', '2026-12-01 14:01:00');
INSERT INTO `gxh_ai_session` (`id`,`user_id`,`title`,`created_at`,`updated_at`) VALUES (2, 3, '50元以内的宿舍屯粮推荐', '2026-12-02 14:05:00', '2026-12-02 14:06:00');
INSERT INTO `gxh_ai_session` (`id`,`user_id`,`title`,`created_at`,`updated_at`) VALUES (3, 4, '送男生朋友什么礼物好，预算300', '2026-12-03 14:10:00', '2026-12-03 14:11:00');
INSERT INTO `gxh_ai_session` (`id`,`user_id`,`title`,`created_at`,`updated_at`) VALUES (4, 2, '有没有适合办公室久坐的坐垫', '2026-12-04 14:15:00', '2026-12-04 14:16:00');
INSERT INTO `gxh_ai_session` (`id`,`user_id`,`title`,`created_at`,`updated_at`) VALUES (5, 3, '水果哪个划算，想囤一点', '2026-12-05 14:20:00', '2026-12-05 14:21:00');
INSERT INTO `gxh_ai_session` (`id`,`user_id`,`title`,`created_at`,`updated_at`) VALUES (6, 4, '口罩和耳塞一起买有优惠吗', '2026-12-06 14:25:00', '2026-12-06 14:26:00');
INSERT INTO `gxh_ai_session` (`id`,`user_id`,`title`,`created_at`,`updated_at`) VALUES (7, 2, '显卡能装进小机箱吗', '2026-12-01 14:30:00', '2026-12-01 14:31:00');
INSERT INTO `gxh_ai_session` (`id`,`user_id`,`title`,`created_at`,`updated_at`) VALUES (8, 3, '白鞋脏了怎么洗', '2026-12-02 14:35:00', '2026-12-02 14:36:00');
```

### 2.7 gxh_ai_message（共 16 条）

```sql
INSERT INTO `gxh_ai_message` (`id`,`session_id`,`role`,`content`,`goods_ids`,`tokens`,`created_at`) VALUES (1, 1, 'user', '冬天农村土狗怕冷，有什么保暖的？', '', 0, '2026-12-01 14:00:00');
INSERT INTO `gxh_ai_message` (`id`,`session_id`,`role`,`content`,`goods_ids`,`tokens`,`created_at`) VALUES (2, 1, 'assistant', '农村院子里的土狗过冬，关键是挡风 + 隔潮。推荐 [[G1005]] 加厚狗窝（带防潮垫，-10℃ 可用）和 [[G1001]] 防水寒衣。', 'G1005,G1001', 320, '2026-12-01 14:01:00');
INSERT INTO `gxh_ai_message` (`id`,`session_id`,`role`,`content`,`goods_ids`,`tokens`,`created_at`) VALUES (3, 2, 'user', '50元以内的宿舍屯粮推荐', '', 0, '2026-12-02 14:05:00');
INSERT INTO `gxh_ai_message` (`id`,`session_id`,`role`,`content`,`goods_ids`,`tokens`,`created_at`) VALUES (4, 2, 'assistant', '宿舍屯粮优先独立小包、常温可放：[[G1006]] 小鱼干 ¥19.9、[[G1007]] 手撕吐司 ¥24.8、[[G1008]] 纯牛奶 ¥49.9，都在 50 元内。', 'G1006,G1007,G1008', 337, '2026-12-02 14:06:00');
INSERT INTO `gxh_ai_message` (`id`,`session_id`,`role`,`content`,`goods_ids`,`tokens`,`created_at`) VALUES (5, 3, 'user', '送男生朋友什么礼物好，预算300', '', 0, '2026-12-03 14:10:00');
INSERT INTO `gxh_ai_message` (`id`,`session_id`,`role`,`content`,`goods_ids`,`tokens`,`created_at`) VALUES (6, 3, 'assistant', '300 元预算送男生，[[G1013]] 通勤双肩包 ¥99 实用，[[G1010]] 三合一冲锋衣 ¥268 更有分量。', 'G1013,G1010', 354, '2026-12-03 14:11:00');
INSERT INTO `gxh_ai_message` (`id`,`session_id`,`role`,`content`,`goods_ids`,`tokens`,`created_at`) VALUES (7, 4, 'user', '有没有适合办公室久坐的坐垫', '', 0, '2026-12-04 14:15:00');
INSERT INTO `gxh_ai_message` (`id`,`session_id`,`role`,`content`,`goods_ids`,`tokens`,`created_at`) VALUES (8, 4, 'assistant', '久坐推荐 [[G1004]] 记忆棉坐垫 ¥39.9，5cm 加厚、外套可拆洗，办公室和宿舍都能用。', 'G1004', 371, '2026-12-04 14:16:00');
INSERT INTO `gxh_ai_message` (`id`,`session_id`,`role`,`content`,`goods_ids`,`tokens`,`created_at`) VALUES (9, 5, 'user', '水果哪个划算，想囤一点', '', 0, '2026-12-05 14:20:00');
INSERT INTO `gxh_ai_message` (`id`,`session_id`,`role`,`content`,`goods_ids`,`tokens`,`created_at`) VALUES (10, 5, 'assistant', '水果里 [[G1014]] 赣南脐橙 5 斤 ¥29.9 最划算，[[G1016]] 冰糖心苹果 10 斤 ¥35.8 适合整箱囤。', 'G1014,G1016', 388, '2026-12-05 14:21:00');
INSERT INTO `gxh_ai_message` (`id`,`session_id`,`role`,`content`,`goods_ids`,`tokens`,`created_at`) VALUES (11, 6, 'user', '口罩和耳塞一起买有优惠吗', '', 0, '2026-12-06 14:25:00');
INSERT INTO `gxh_ai_message` (`id`,`session_id`,`role`,`content`,`goods_ids`,`tokens`,`created_at`) VALUES (12, 6, 'assistant', '可以一起下单：[[G1017]] 外科口罩 100 只 ¥15.9 + [[G1018]] 耳塞 30 对 ¥12.9，都包邮。', 'G1017,G1018', 405, '2026-12-06 14:26:00');
INSERT INTO `gxh_ai_message` (`id`,`session_id`,`role`,`content`,`goods_ids`,`tokens`,`created_at`) VALUES (13, 7, 'user', '显卡能装进小机箱吗', '', 0, '2026-12-01 14:30:00');
INSERT INTO `gxh_ai_message` (`id`,`session_id`,`role`,`content`,`goods_ids`,`tokens`,`created_at`) VALUES (14, 7, 'assistant', '[[G1021]] RTX3050 是双风扇短卡，长度约 24cm，小机箱建议先量一下显卡位再下单。', 'G1021', 422, '2026-12-01 14:31:00');
INSERT INTO `gxh_ai_message` (`id`,`session_id`,`role`,`content`,`goods_ids`,`tokens`,`created_at`) VALUES (15, 8, 'user', '白鞋脏了怎么洗', '', 0, '2026-12-02 14:35:00');
INSERT INTO `gxh_ai_message` (`id`,`session_id`,`role`,`content`,`goods_ids`,`tokens`,`created_at`) VALUES (16, 8, 'assistant', '[[G1011]] 小白鞋是头层牛皮，脏了用软毛刷 + 中性洗涤剂轻刷，别机洗，阴干就行。', 'G1011', 439, '2026-12-02 14:36:00');
```

### 2.8 gxh_ai_call_log（共 8 条）

```sql
INSERT INTO `gxh_ai_call_log` (`id`,`session_id`,`mode`,`model`,`path`,`prompt`,`answer`,`tokens`,`elapsed_ms`,`created_at`) VALUES (1, 1, 'real', 'deepseek-ai/DeepSeek-V4-Flash', '/api/ai/chat', '【system】你是拼多多 AI 导购客服…（商品库上下文 12 条）\n【user】冬天农村土狗怕冷，有什么保暖的？', '农村院子里的土狗过冬，关键是挡风 + 隔潮。推荐 [[G1005]] 加厚狗窝（带防潮垫，-10℃ 可用）和 [[G1001]] 防水寒衣。', 320, 2400, '2026-12-01 14:01:00');
INSERT INTO `gxh_ai_call_log` (`id`,`session_id`,`mode`,`model`,`path`,`prompt`,`answer`,`tokens`,`elapsed_ms`,`created_at`) VALUES (2, 2, 'real', 'deepseek-ai/DeepSeek-V4-Flash', '/api/ai/recommend', '【system】你是拼多多 AI 导购客服…（商品库上下文 12 条）\n【user】50元以内的宿舍屯粮推荐', '宿舍屯粮优先独立小包、常温可放：[[G1006]] 小鱼干 ¥19.9、[[G1007]] 手撕吐司 ¥24.8、[[G1008]] 纯牛奶 ¥49.9，都在 50 元内。', 337, 2530, '2026-12-02 14:06:00');
INSERT INTO `gxh_ai_call_log` (`id`,`session_id`,`mode`,`model`,`path`,`prompt`,`answer`,`tokens`,`elapsed_ms`,`created_at`) VALUES (3, 3, 'real', 'deepseek-ai/DeepSeek-V4-Flash', '/api/ai/chat', '【system】你是拼多多 AI 导购客服…（商品库上下文 12 条）\n【user】送男生朋友什么礼物好，预算300', '300 元预算送男生，[[G1013]] 通勤双肩包 ¥99 实用，[[G1010]] 三合一冲锋衣 ¥268 更有分量。', 354, 2660, '2026-12-03 14:11:00');
INSERT INTO `gxh_ai_call_log` (`id`,`session_id`,`mode`,`model`,`path`,`prompt`,`answer`,`tokens`,`elapsed_ms`,`created_at`) VALUES (4, 4, 'real', 'deepseek-ai/DeepSeek-V4-Flash', '/api/ai/recommend', '【system】你是拼多多 AI 导购客服…（商品库上下文 12 条）\n【user】有没有适合办公室久坐的坐垫', '久坐推荐 [[G1004]] 记忆棉坐垫 ¥39.9，5cm 加厚、外套可拆洗，办公室和宿舍都能用。', 371, 2790, '2026-12-04 14:16:00');
INSERT INTO `gxh_ai_call_log` (`id`,`session_id`,`mode`,`model`,`path`,`prompt`,`answer`,`tokens`,`elapsed_ms`,`created_at`) VALUES (5, 5, 'real', 'deepseek-ai/DeepSeek-V4-Flash', '/api/ai/chat', '【system】你是拼多多 AI 导购客服…（商品库上下文 12 条）\n【user】水果哪个划算，想囤一点', '水果里 [[G1014]] 赣南脐橙 5 斤 ¥29.9 最划算，[[G1016]] 冰糖心苹果 10 斤 ¥35.8 适合整箱囤。', 388, 2920, '2026-12-05 14:21:00');
INSERT INTO `gxh_ai_call_log` (`id`,`session_id`,`mode`,`model`,`path`,`prompt`,`answer`,`tokens`,`elapsed_ms`,`created_at`) VALUES (6, 6, 'real', 'deepseek-ai/DeepSeek-V4-Flash', '/api/ai/recommend', '【system】你是拼多多 AI 导购客服…（商品库上下文 12 条）\n【user】口罩和耳塞一起买有优惠吗', '可以一起下单：[[G1017]] 外科口罩 100 只 ¥15.9 + [[G1018]] 耳塞 30 对 ¥12.9，都包邮。', 405, 3050, '2026-12-06 14:26:00');
INSERT INTO `gxh_ai_call_log` (`id`,`session_id`,`mode`,`model`,`path`,`prompt`,`answer`,`tokens`,`elapsed_ms`,`created_at`) VALUES (7, 7, 'real', 'deepseek-ai/DeepSeek-V4-Flash', '/api/ai/chat', '【system】你是拼多多 AI 导购客服…（商品库上下文 12 条）\n【user】显卡能装进小机箱吗', '[[G1021]] RTX3050 是双风扇短卡，长度约 24cm，小机箱建议先量一下显卡位再下单。', 422, 3180, '2026-12-01 14:31:00');
INSERT INTO `gxh_ai_call_log` (`id`,`session_id`,`mode`,`model`,`path`,`prompt`,`answer`,`tokens`,`elapsed_ms`,`created_at`) VALUES (8, 8, 'real', 'deepseek-ai/DeepSeek-V4-Flash', '/api/ai/recommend', '【system】你是拼多多 AI 导购客服…（商品库上下文 12 条）\n【user】白鞋脏了怎么洗', '[[G1011]] 小白鞋是头层牛皮，脏了用软毛刷 + 中性洗涤剂轻刷，别机洗，阴干就行。', 439, 3310, '2026-12-02 14:36:00');
```

## 3. 重建步骤

1. 启动 MySQL，确认 `backend/.env` 中的 `DB_HOST / DB_PORT / DB_USER / DB_PASSWORD / DB_NAME` 正确；
2. 方式一（推荐）：`npm start`，`backend/db/mysql.js` 会自动建库、建表并在商品表为空时写入测试数据；
3. 方式二（手动）：新建库 → 依次执行第 1 节的建表语句 → 执行第 2 节的 INSERT 语句；
4. 验证：`SELECT COUNT(*) FROM gxh_goods;` 应返回 22，`SELECT COUNT(*) FROM gxh_user;` 应返回 8。
