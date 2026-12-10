/**
 * 姓名：gaoxinhe | 学号：24001010223 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4-Flash |
 * 登录注册接口路由
 * 功能简介：图形验证码、注册、登录、当前用户、退出登录、改昵称、改密码。
 *           数据读写经仓库层，SQLite（路径 A）与 Supabase（路径 B）行为一致。
 * 高阶功能：① 密码 scrypt 加盐哈希存储；② 注册与连续失败后的登录需图形验证码。
 */
const express = require('express');
const router = express.Router();
const repo = require('../lib/repo');
const { result } = require('../lib/util');
const { hashPassword, verifyPassword } = require('../lib/secret');
const { createCaptcha, checkCaptcha, issueToken, requireAuth } = require('../lib/auth');

/** 登录失败计数：username -> { count }，用于触发验证码与简单限流 */
const loginFails = new Map();

/** 失败多少次后强制验证码 */
const FAIL_LIMIT = 3;

/** 用户名规则：4~16 位字母、数字或下划线，字母开头 */
const isUsername = v => /^[A-Za-z][A-Za-z0-9_]{3,15}$/.test(v);

/** 密码规则：6~20 位，同时包含字母与数字 */
const isPassword = v => /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d_@.\-]{6,20}$/.test(v);

/**
 * 去掉用户对象中的敏感字段
 * @param {Object} row - 数据库行
 * @returns {Object} 可返回给前端的用户信息
 */
function publicUser(row) {
  return {
    id: row.id, username: row.username, nickname: row.nickname,
    avatar: row.avatar, role: row.role, created_at: row.created_at,
    last_login_at: row.last_login_at
  };
}

/**
 * GET /api/auth/captcha
 * 功能：返回 4 位图形验证码（SVG 内联）
 */
router.get('/captcha', (req, res) => {
  const { id, svg } = createCaptcha();
  res.json(result(0, 'ok', { id, svg }));
});

/**
 * POST /api/auth/register
 * 请求体：{ username, password, password2, nickname, captchaId, captcha }
 * 功能：校验格式 → 校验验证码 → 查重 → 加盐哈希入库 → 直接签发 token
 */
router.post('/register', async (req, res) => {
  const body = req.body || {};
  const username = String(body.username || '').trim();
  const password = String(body.password || '');
  const password2 = String(body.password2 || '');
  const nickname = String(body.nickname || '').trim() || username;

  if (!isUsername(username)) {
    return res.json(result(4001, '用户名需为 4~16 位字母、数字或下划线，且以字母开头'));
  }
  if (!isPassword(password)) {
    return res.json(result(4002, '密码需为 6~20 位，且同时包含字母与数字'));
  }
  if (password !== password2) return res.json(result(4003, '两次输入的密码不一致'));
  if (nickname.length < 2 || nickname.length > 12) {
    return res.json(result(4004, '昵称长度需为 2~12 个字符'));
  }
  if (!checkCaptcha(body.captchaId, body.captcha)) {
    return res.json(result(4005, '验证码错误或已过期'));
  }
  const exists = await repo.findUserByUsername(username);
  if (exists) return res.json(result(4006, '该用户名已被注册'));

  const { password_hash, salt } = hashPassword(password);
  const user = await repo.createUser({
    username, password_hash, salt, nickname, avatar: '🙂', role: 'user'
  });
  const token = await issueToken(user.id);
  console.log(`[注册] 新用户 ${username}（id=${user.id}）已写入，密码以 scrypt 哈希存储`);
  res.json(result(0, '注册成功', { token, user: publicUser(user) }));
});

/**
 * POST /api/auth/login
 * 请求体：{ username, password, captchaId?, captcha? }
 * 功能：校验账号密码，连续失败 3 次后必须输入验证码；成功后签发 token
 */
router.post('/login', async (req, res) => {
  const body = req.body || {};
  const username = String(body.username || '').trim();
  const password = String(body.password || '');
  if (!username || !password) return res.json(result(4001, '请输入用户名与密码'));

  const fail = loginFails.get(username);
  const needCaptcha = Boolean(fail && fail.count >= FAIL_LIMIT);
  if (needCaptcha && !checkCaptcha(body.captchaId, body.captcha)) {
    return res.json({ code: 4002, msg: '密码错误次数过多，请输入图形验证码', data: { need_captcha: true } });
  }

  const row = await repo.findUserByUsername(username);
  const pass = row && verifyPassword(password, row.password_hash, row.salt);
  if (!pass) {
    const count = (fail ? fail.count : 0) + 1;
    loginFails.set(username, { count });
    return res.json({
      code: 4003, msg: '用户名或密码错误',
      data: { need_captcha: count >= FAIL_LIMIT, fails: count }
    });
  }
  if (Number(row.status) !== 1) return res.json(result(4004, '账号已被禁用，请联系管理员'));

  loginFails.delete(username);
  await repo.markLogin(row.id);
  const token = await issueToken(row.id);
  console.log(`[登录] ${username} 登录成功，已签发 token（7 天有效）`);
  res.json(result(0, '登录成功', { token, user: publicUser(row) }));
});

/**
 * GET /api/auth/me
 * 功能：用 token 换取当前登录用户信息（刷新页面恢复登录态）
 */
router.get('/me', requireAuth, async (req, res) => {
  const row = await repo.findUserById(req.user.id);
  res.json(result(0, 'ok', publicUser(row)));
});

/**
 * POST /api/auth/logout
 * 功能：服务端销毁 token
 */
router.post('/logout', requireAuth, async (req, res) => {
  await repo.deleteToken(req.user.token);
  res.json(result(0, '已退出登录'));
});

/**
 * PUT /api/auth/profile
 * 请求体：{ nickname?, avatar? }
 * 功能：修改昵称与头像
 */
router.put('/profile', requireAuth, async (req, res) => {
  const nickname = String((req.body && req.body.nickname) || '').trim();
  const avatar = String((req.body && req.body.avatar) || '').trim();
  if (nickname && (nickname.length < 2 || nickname.length > 12)) {
    return res.json(result(4001, '昵称长度需为 2~12 个字符'));
  }
  const patch = {};
  if (nickname) patch.nickname = nickname;
  if (avatar) patch.avatar = avatar;
  if (Object.keys(patch).length) await repo.updateUser(req.user.id, patch);
  const row = await repo.findUserById(req.user.id);
  res.json(result(0, '已保存', publicUser(row)));
});

/**
 * PUT /api/auth/password
 * 请求体：{ oldPassword, newPassword }
 * 功能：校验旧密码后重新加盐哈希，并让其它设备下线
 */
router.put('/password', requireAuth, async (req, res) => {
  const oldPassword = String((req.body && req.body.oldPassword) || '');
  const newPassword = String((req.body && req.body.newPassword) || '');
  const row = await repo.findUserById(req.user.id);
  if (!verifyPassword(oldPassword, row.password_hash, row.salt)) {
    return res.json(result(4001, '原密码错误'));
  }
  if (!isPassword(newPassword)) {
    return res.json(result(4002, '新密码需为 6~20 位，且同时包含字母与数字'));
  }
  const { password_hash, salt } = hashPassword(newPassword);
  await repo.updatePassword(req.user.id, password_hash, salt);
  await repo.deleteTokensByUser(req.user.id, req.user.token);
  res.json(result(0, '密码已修改，其它设备已下线'));
});

module.exports = router;
