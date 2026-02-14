// 自建后端 API 客户端（与 Vercel Serverless 同源 /api）

const BASE = '';

function getToken(storage) {
  try {
    return storage.getItem('focusOnMeToken') || null;
  } catch {
    return null;
  }
}

function setToken(storage, token) {
  try {
    if (token) storage.setItem('focusOnMeToken', token);
    else storage.removeItem('focusOnMeToken');
  } catch (_e) {}
}

export function getRememberMe() {
  try {
    return localStorage.getItem('focusOnMeRemember') === '1';
  } catch {
    return false;
  }
}

export function setRememberMe(remember) {
  try {
    if (remember) localStorage.setItem('focusOnMeRemember', '1');
    else localStorage.removeItem('focusOnMeRemember');
  } catch (_e) {}
}

export function getStoredToken() {
  if (getRememberMe()) return getToken(localStorage);
  return getToken(sessionStorage);
}

export function setStoredToken(token, remember) {
  setRememberMe(!!remember);
  localStorage.removeItem('focusOnMeToken');
  sessionStorage.removeItem('focusOnMeToken');
  const storage = remember ? localStorage : sessionStorage;
  setToken(storage, token);
}


export function clearStoredToken() {
  localStorage.removeItem('focusOnMeToken');
  sessionStorage.removeItem('focusOnMeToken');
  localStorage.removeItem('focusOnMeUser');
  sessionStorage.removeItem('focusOnMeUser');
}

function getStorage(remember) {
  return remember ? localStorage : sessionStorage;
}

export function setStoredUser(user, remember) {
  const s = getStorage(remember);
  try {
    if (user) s.setItem('focusOnMeUser', JSON.stringify(user));
    else s.removeItem('focusOnMeUser');
  } catch (_e) {}
}

export function getStoredUser() {
  try {
    if (getRememberMe()) {
      const raw = localStorage.getItem('focusOnMeUser');
      if (raw) return JSON.parse(raw);
    }
    const raw = sessionStorage.getItem('focusOnMeUser');
    if (raw) return JSON.parse(raw);
  } catch (_e) {}
  return null;
}

async function request(url, options) {
  let res;
  try {
    res = await fetch(url, options);
  } catch (e) {
    throw new Error('无法连接服务器，请检查网络或确认 API 已启动（如本地请运行 vercel dev）');
  }
  return res;
}

export async function apiRegister(username, password) {
  const res = await request(`${BASE}/api/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch (_e) {
    throw new Error(`注册失败（HTTP ${res.status}，响应非 JSON，请查看控制台或网络面板）`);
  }
  if (!res.ok) {
    if (res.status === 404) {
      throw new Error(
        '接口不存在(404)。本地请运行 npx vercel dev 再试；若已部署，请确认 Vercel 项目已包含 api 目录并重新部署。'
      );
    }
    const msg = data.error || '注册失败';
    const detail = (data.detail != null && data.detail !== '') ? `\n原因：${data.detail}` : '';
    const stack = data.stack ? `\n\n${data.stack}` : '';
    const full = `${msg}${detail}${stack}`.trim() || msg;
    if (!detail && !stack) {
      console.error('[注册] API 返回无 detail，原始响应:', { status: res.status, data, raw: text?.slice(0, 500) });
    }
    throw new Error(full);
  }
  return data;
}

export async function apiLogin(username, password) {
  const res = await request(`${BASE}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data.error || '登录失败';
    throw new Error(data.detail ? `${msg}（${data.detail}）` : msg);
  }
  return data;
}

export async function apiTasksGet(token) {
  const res = await request(`${BASE}/api/tasks`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || '获取失败');
  return Array.isArray(data) ? data : [];
}


export async function apiTasksPut(token, tasks) {
  const res = await request(`${BASE}/api/tasks`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(tasks),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || '保存失败');
  return data;
}
