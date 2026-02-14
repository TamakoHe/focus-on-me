import bcrypt from 'bcryptjs';
import { get } from './lib/store.js';
import { createToken } from './lib/auth.js';
import { parseBody } from './lib/parseBody.js';
import { sendJson } from './lib/res.js';

const USER_PREFIX = 'user:';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { error: 'Method not allowed' });
  }
  try {
    const body = await parseBody(req);
    const { username, password } = body;
    const name = typeof username === 'string' ? username.trim().toLowerCase() : '';
    if (!name || !password) {
      return sendJson(res, 400, { error: '请填写用户名和密码' });
    }
    const key = USER_PREFIX + name;
    const user = await get(key);
    if (!user || !user.passwordHash) {
      return sendJson(res, 401, { error: '用户名或密码错误' });
    }
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      return sendJson(res, 401, { error: '用户名或密码错误' });
    }
    const token = await createToken({ userId: user.id, username: name });
    return sendJson(res, 200, { token, user: { id: user.id, username: name } });
  } catch (e) {
    console.error('login', e);
    return sendJson(res, 500, { error: '登录失败', detail: e?.message || String(e) });
  }
}
