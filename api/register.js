import bcrypt from 'bcryptjs';
import { get, set } from './lib/store.js';
import { createToken } from './lib/auth.js';
import { parseBody } from './lib/parseBody.js';
import { sendJson } from './lib/res.js';

const USER_PREFIX = 'user:';
const SALT_ROUNDS = 10;

function uid() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function reply(res, code, obj) {
  sendJson(res, code, obj);
}

export default async function handler(req, res) {
  if ((req.method || '').toUpperCase() !== 'POST') {
    reply(res, 405, { error: 'Method not allowed' });
    return;
  }
  try {
    const body = await parseBody(req);
    const { username, password } = body;
    const name = typeof username === 'string' ? username.trim().toLowerCase() : '';
    if (!name || name.length < 2) {
      reply(res, 400, { error: '用户名至少 2 个字符' });
      return;
    }
    if (typeof password !== 'string' || password.length < 6) {
      reply(res, 400, { error: '密码至少 6 位' });
      return;
    }
    const key = USER_PREFIX + name;
    const existing = await get(key);
    if (existing) {
      reply(res, 400, { error: '该用户名已存在' });
      return;
    }
    const id = uid();
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    await set(key, { id, passwordHash });
    const token = await createToken({ userId: id, username: name });
    reply(res, 200, { token, user: { id, username: name } });
  } catch (e) {
    console.error('register', e);
    const detail =
      (e && (e.message || e.stack || String(e))) ||
      (typeof e === 'string' ? e : '未知错误');
    const stack = e && typeof e.stack === 'string' ? e.stack : '';
    reply(res, 500, {
      error: '注册失败',
      detail: String(detail),
      stack: stack || undefined,
    });
  }
}
