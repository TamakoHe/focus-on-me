import bcrypt from 'bcryptjs';
import { get, set } from '../lib/store.js';
import { parseBody } from '../lib/parseBody.js';
import { sendJson } from '../lib/res.js';

const USER_PREFIX = 'user:';
const SALT_ROUNDS = 10;
const ADMIN_SECRET = process.env.ADMIN_SECRET || '';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { error: 'Method not allowed' });
  }
  let body = {};
  try {
    body = await parseBody(req);
  } catch (_e) {}
  const adminSecret = (req.headers?.authorization || req.headers?.Authorization || '')
    .replace(/^Bearer\s+/i, '').trim() || body?.adminSecret;
  if (!ADMIN_SECRET || adminSecret !== ADMIN_SECRET) {
    return sendJson(res, 403, { error: '无权限' });
  }
  try {
    const { username, newPassword } = body;
    const name = typeof username === 'string' ? username.trim().toLowerCase() : '';
    if (!name) {
      return sendJson(res, 400, { error: '请提供用户名' });
    }
    if (typeof newPassword !== 'string' || newPassword.length < 6) {
      return sendJson(res, 400, { error: '新密码至少 6 位' });
    }
    const key = USER_PREFIX + name;
    const user = await get(key);
    if (!user) {
      return sendJson(res, 404, { error: '用户不存在' });
    }
    user.passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    await set(key, user);
    return sendJson(res, 200, { ok: true, message: '密码已重置' });
  } catch (e) {
    console.error('admin reset-password', e);
    return sendJson(res, 500, { error: '重置失败', detail: e?.message });
  }
}
