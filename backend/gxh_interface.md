# 接口文档（backend/gxh_interface.md）

姓名：gaoxinhe | 学号：24001010223 |
时间：2026-12-08 | 大模型：DeepSeek-V4-Flash |

> 追加式记录：每次创建或修改接口后追加一条，禁止覆盖已有内容。
> 统一响应体：`{ "code": 0, "msg": "提示信息", "data": {...} }`，`code=0` 成功，非 0 失败。
> 服务地址：`http://localhost:8223`，所有接口以 `/api/` 为前缀。
> 鉴权：需要登录的接口在请求头携带 `Authorization: Bearer <token>`；未登录返回 HTTP 401，非管理员返回 403。

---

## 一、系统

### GET /api/health
**修改时间**：2026-12-08
**请求参数**：无
**响应示例**：
```json
{"code":0,"msg":"ok","data":{"ok":true,"provider":"mysql","port":8223,"model":"deepseek-ai/DeepSeek-V4-Flash","mock":false,"hasKey":true,"datasource":{"provider":"mysql","ok":true,"goods":22},"ai":{"sessions":8,"messages":16,"tokens":3036,"calls":8}}}
```

---

## 二、分类与商品

### GET /api/categories
**修改时间**：2026-12-08
**请求参数**：无
**响应示例**：
```json
{"code":0,"msg":"ok","data":[{"id":1,"name":"推荐","icon":"🔥","sort":1,"status":1,"goods_count":0},{"id":2,"name":"食品","icon":"🍞","sort":2,"status":1,"goods_count":3}]}
```

### GET /api/goods
**修改时间**：2026-12-08
**请求参数**：`category`（分类名，可选）、`kw`（关键词，可选）、`sort`（default/sales/price_asc/price_desc/new）、`page`（默认 1）、`size`（默认 8，最大 50）
**请求示例**：`/api/goods?category=食品&page=1&size=8&sort=sales`
**响应示例**：
```json
{"code":0,"msg":"ok","data":{"list":[{"id":"G1006","name":"劲仔小鱼干 香辣味 20 包整箱","price":19.9,"origin":39.9,"category":"食品","icon":"🐟","tags":["宿舍屯粮","独立小包"],"sold":56000,"soldText":"5.6万","stock":171}],"total":3,"page":1,"size":8,"pages":1}}
```

### GET /api/goods/search
**修改时间**：2026-12-08
**请求参数**：`kw`（必填）、`page`、`size`
**请求示例**：`/api/goods/search?kw=狗&page=1`
**响应示例**：
```json
{"code":0,"msg":"ok","data":{"kw":"狗","list":[{"id":"G1005","name":"狗狗过冬神器 农村土狗加厚狗窝","price":45,"category":"百货"}],"total":2,"page":1,"size":8,"pages":1}}
```

### GET /api/goods/:id
**修改时间**：2026-12-08
**请求参数**：路径参数 `id`（商品编号）
**请求示例**：`/api/goods/G1005`
**响应示例**：
```json
{"code":0,"msg":"ok","data":{"id":"G1005","name":"狗狗过冬神器 农村土狗加厚狗窝","price":45,"detail":"【商品编号】G1005…","related":[{"id":"G1020","name":"iqoo12pro 手机壳"}]}}
```

---

## 三、登录注册与个人中心

### GET /api/auth/captcha
**修改时间**：2026-12-08
**请求参数**：无
**响应示例**：
```json
{"code":0,"msg":"ok","data":{"id":"k3j9d2ab18zk","svg":"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"104\" height=\"40\">…</svg>"}}
```

### POST /api/auth/register
**修改时间**：2026-12-08
**请求参数**：`username`（4~16 位字母开头）、`password`（6~20 位含字母数字）、`password2`、`nickname`（2~12 字）、`captchaId`、`captcha`
**请求示例**：
```json
{"username":"gxh_test01","password":"Gxh@123456","password2":"Gxh@123456","nickname":"测试用户","captchaId":"k3j9d2ab18zk","captcha":"XV7P"}
```
**响应示例**：
```json
{"code":0,"msg":"注册成功","data":{"token":"8f3a…","user":{"id":9,"username":"gxh_test01","nickname":"测试用户","role":"user"}}}
```

### POST /api/auth/login
**修改时间**：2026-12-08
**请求参数**：`username`、`password`；连续失败 3 次后需额外传 `captchaId`、`captcha`
**请求示例**：
```json
{"username":"gxh_admin","password":"Gxh@2026"}
```
**响应示例**：
```json
{"code":0,"msg":"登录成功","data":{"token":"a91c…","user":{"id":1,"username":"gxh_admin","nickname":"店铺管理员","role":"admin"}}}
```
**失败示例**：
```json
{"code":4003,"msg":"用户名或密码错误","data":{"need_captcha":true,"fails":3}}
```

### GET /api/auth/me
**修改时间**：2026-12-08
**请求参数**：请求头 `Authorization: Bearer <token>`
**响应示例**：
```json
{"code":0,"msg":"ok","data":{"id":2,"username":"gxh_gaoxinhe","nickname":"高薪和","role":"user","created_at":"2026-11-18 11:00:00"}}
```

### POST /api/auth/logout
**修改时间**：2026-12-08
**请求参数**：请求头 token
**响应示例**：
```json
{"code":0,"msg":"已退出登录","data":null}
```

### PUT /api/auth/profile
**修改时间**：2026-12-08
**请求参数**：`nickname`（可选）、`avatar`（可选，emoji）
**请求示例**：
```json
{"nickname":"新高薪和","avatar":"🐶"}
```
**响应示例**：
```json
{"code":0,"msg":"已保存","data":{"id":2,"nickname":"新高薪和","avatar":"🐶"}}
```

### PUT /api/auth/password
**修改时间**：2026-12-08
**请求参数**：`oldPassword`、`newPassword`
**请求示例**：
```json
{"oldPassword":"Gxh@123456","newPassword":"Gxh@654321"}
```
**响应示例**：
```json
{"code":0,"msg":"密码已修改，其它设备已下线","data":null}
```

### GET /api/favorites
**修改时间**：2026-12-08
**请求参数**：请求头 token
**响应示例**：
```json
{"code":0,"msg":"ok","data":{"total":5,"list":[{"goods_id":"G1005","name":"狗狗过冬神器","price":45,"icon":"🏠","tags":["冬季爆款"],"soldText":"2.3万"}]}}
```

### POST /api/favorites/:goodsId
**修改时间**：2026-12-08
**请求参数**：路径参数 `goodsId`，请求头 token
**请求示例**：`POST /api/favorites/G1005`
**响应示例**：
```json
{"code":0,"msg":"已收藏","data":{"favorited":true,"added":true}}
```

### DELETE /api/favorites/:goodsId
**修改时间**：2026-12-08
**请求参数**：路径参数 `goodsId`，请求头 token
**响应示例**：
```json
{"code":0,"msg":"已取消收藏","data":{"favorited":false,"removed":true}}
```

---

## 四、AI 导购

### POST /api/ai/chat
**修改时间**：2026-12-08
**请求参数**：`messages`（`[{role,content}]`，最多 12 条，role 仅限 user/assistant）、`session_id`（可选，续聊）、`stream`（可选，true 走 SSE）
**请求示例**：
```json
{"messages":[{"role":"user","content":"冬天农村土狗怕冷，有什么保暖的？"}],"stream":false}
```
**响应示例**：
```json
{"code":0,"msg":"ok","data":{"session_id":9,"reply":"可以看看 [[G1005]] 加厚狗窝…","goods":[{"id":"G1005","name":"狗狗过冬神器"}],"usage":{"total_tokens":412},"model":"deepseek-ai/DeepSeek-V4-Flash","mode":"real","elapsed_ms":2860}}
```

### POST /api/ai/recommend
**修改时间**：2026-12-08
**请求参数**：`question`（≤500 字）
**请求示例**：
```json
{"question":"50元以内的宿舍屯粮推荐"}
```
**响应示例**：
```json
{"code":0,"msg":"ok","data":{"intent":"recommend","category":"食品","budget":50,"goods_ids":["G1006","G1007"],"reply":"给你挑了三件…","confidence":0.86,"need_review":false,"retried":false}}
```

### GET /api/sessions
**修改时间**：2026-12-08
**请求参数**：`user_id`（可选，只查某用户）
**响应示例**：
```json
{"code":0,"msg":"ok","data":{"list":[{"id":1,"title":"冬天农村土狗怕冷","msg_count":2,"last_msg":"…"}],"stats":{"sessions":8,"messages":16,"tokens":3036,"calls":8}}}
```

### GET /api/sessions/:id/messages
**修改时间**：2026-12-08
**请求参数**：路径参数 `id`
**响应示例**：
```json
{"code":0,"msg":"ok","data":{"session":{"id":1,"title":"冬天农村土狗怕冷"},"list":[{"id":1,"role":"user","content":"…"}]}}
```

### DELETE /api/sessions/:id
**修改时间**：2026-12-08
**请求参数**：路径参数 `id`
**响应示例**：
```json
{"code":0,"msg":"已删除","data":null}
```

---

## 五、后台管理（均需管理员 token，未登录 401 / 非管理员 403）

### GET /api/admin/stats/overview
**修改时间**：2026-12-08
**请求参数**：请求头 token
**响应示例**：
```json
{"code":0,"msg":"ok","data":{"counts":{"goods":22,"categories":8,"users":8,"aiCalls":8},"byCategory":[{"name":"食品","count":3},{"name":"百货","count":6}],"last7days":[{"date":"12-02","count":3}],"topGoods":[{"id":"G1014","name":"赣南脐橙","sold":126000}],"tokens":3036}}
```

### GET /api/admin/goods
**修改时间**：2026-12-08
**请求参数**：`kw`（可选，名称/编号/分类）、`page`、`size`
**请求示例**：`/api/admin/goods?kw=狗&page=1&size=8`
**响应示例**：
```json
{"code":0,"msg":"ok","data":{"list":[{"id":"G1005","name":"狗狗过冬神器","status":1,"stock":132}],"total":2,"page":1,"size":8,"pages":1}}
```

### POST /api/admin/goods
**修改时间**：2026-12-08
**请求参数**：`name`、`price`、`origin`、`category_id`、`icon`、`tags`（逗号分隔）、`sold`、`stock`、`ship`、`intro`、`detail`、`status`；`id` 留空自动生成
**请求示例**：
```json
{"name":"测试商品","price":9.9,"origin":19.9,"category_id":3,"icon":"📦","tags":"包邮,新品","stock":100,"status":1}
```
**响应示例**：
```json
{"code":0,"msg":"新增成功","data":{"id":"G1023","name":"测试商品","price":9.9}}
```

### PUT /api/admin/goods/:id
**修改时间**：2026-12-08
**请求参数**：同新增（不含 `id`）
**响应示例**：
```json
{"code":0,"msg":"保存成功","data":{"id":"G1023","name":"测试商品·改"}}
```

### DELETE /api/admin/goods/:id
**修改时间**：2026-12-08
**请求参数**：路径参数 `id`
**响应示例**：
```json
{"code":0,"msg":"已删除","data":null}
```

### GET /api/admin/categories
**修改时间**：2026-12-08
**请求参数**：`kw`、`page`、`size`
**响应示例**：
```json
{"code":0,"msg":"ok","data":{"list":[{"id":3,"name":"百货","icon":"🧺","goods_count":6}],"total":8,"page":1,"size":8,"pages":1}}
```

### POST /api/admin/categories
**修改时间**：2026-12-08
**请求参数**：`name`（≤10 字）、`icon`、`sort`、`status`
**请求示例**：
```json
{"name":"数码","icon":"💻","sort":8,"status":1}
```
**响应示例**：
```json
{"code":0,"msg":"新增成功","data":{"id":8,"name":"数码"}}
```

### PUT /api/admin/categories/:id
**修改时间**：2026-12-08
**请求参数**：同新增
**响应示例**：
```json
{"code":0,"msg":"保存成功","data":{"id":8,"name":"数码配件"}}
```

### DELETE /api/admin/categories/:id
**修改时间**：2026-12-08
**请求参数**：路径参数 `id`；分类下有商品时拒绝
**响应示例**：
```json
{"code":4003,"msg":"该分类下还有 6 件商品，请先移出或删除商品","data":null}
```

### GET /api/admin/users
**修改时间**：2026-12-08
**请求参数**：`kw`（用户名/昵称）、`page`、`size`
**响应示例**：
```json
{"code":0,"msg":"ok","data":{"list":[{"id":1,"username":"gxh_admin","nickname":"店铺管理员","role":"admin","status":1}],"total":8,"page":1,"size":8,"pages":1}}
```

### PUT /api/admin/users/:id
**修改时间**：2026-12-08
**请求参数**：`nickname`、`role`（user/admin）、`status`（1/0）；不能禁用或降权自己
**请求示例**：
```json
{"nickname":"卞宁","role":"user","status":0}
```
**响应示例**：
```json
{"code":0,"msg":"保存成功","data":null}
```

### DELETE /api/admin/users/:id
**修改时间**：2026-12-08
**请求参数**：路径参数 `id`；不能删除自己
**响应示例**：
```json
{"code":0,"msg":"已删除","data":null}
```

### GET /api/admin/ai/logs
**修改时间**：2026-12-08
**请求参数**：`page`、`size`
**响应示例**：
```json
{"code":0,"msg":"ok","data":{"list":[{"id":8,"path":"/api/ai/recommend","model":"deepseek-ai/DeepSeek-V4-Flash","tokens":439,"elapsed_ms":3310,"answer_brief":"…"}],"total":8,"page":1,"size":8,"pages":1}}
```

### GET /api/admin/ai/logs/:id
**修改时间**：2026-12-08
**请求参数**：路径参数 `id`
**响应示例**：
```json
{"code":0,"msg":"ok","data":{"id":8,"prompt":"【system】你是拼多多 AI 导购…","answer":"…","created_at":"2026-12-07 14:35:01"}}
```

---

## 六、错误码约定

| code | 含义 | 出现场景 |
| --- | --- | --- |
| 0 | 成功 | 全部接口 |
| 4001~4006 | 参数校验失败 | 用户名/密码格式、验证码、重复注册、分类无效等 |
| 401 | 未登录或 token 过期 | 需要登录的接口 |
| 403 | 无权限 | 非管理员访问 `/api/admin/*` |
| 4004 | 资源不存在 | 商品/分类/用户/会话不存在 |
| 5001 | 大模型调用失败 | `/api/ai/*` |
| 5003 | 大模型调用超时 | `/api/ai/*` |
| 5000 | 服务内部错误 | 未捕获异常 |
