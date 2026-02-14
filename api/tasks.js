import { get, set } from './lib/store.js';
import { verifyToken } from './lib/auth.js';
import { parseBody } from './lib/parseBody.js';
import { sendJson } from './lib/res.js';

const TASKS_PREFIX = 'tasks:';

function getAuth(req) {
  const auth = req.headers?.authorization || req.headers?.Authorization;
  if (!auth || !String(auth).startsWith('Bearer ')) return null;
  return String(auth).slice(7).trim();
}

export default async function handler(req, res) {
  const token = getAuth(req);
  const payload = token ? await verifyToken(token) : null;
  if (!payload || !payload.userId) {
    return sendJson(res, 401, { error: '请先登录' });
  }
  const userId = payload.userId;

  if (req.method === 'GET') {
    try {
      const data = await get(TASKS_PREFIX + userId);
      const list = Array.isArray(data) ? data : [];
      return sendJson(res, 200, list);
    } catch (e) {
      console.error('tasks get', e);
      return sendJson(res, 500, { error: '获取失败', detail: e?.message });
    }
  }

  if (req.method === 'PUT') {
    try {
      const body = await parseBody(req);
      const list = Array.isArray(body) ? body : [];
      await set(TASKS_PREFIX + userId, list);
      return sendJson(res, 200, { ok: true });
    } catch (e) {
      console.error('tasks put', e);
      return sendJson(res, 500, { error: '保存失败', detail: e?.message });
    }
  }

  res.setHeader('Allow', 'GET, PUT');
  return sendJson(res, 405, { error: 'Method not allowed' });
}
