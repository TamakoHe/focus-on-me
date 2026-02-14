// 兼容 Node ServerResponse 与 Vercel/Web 风格，确保一定能写出 JSON
function safeSend(res, code, obj) {
  const body = JSON.stringify(obj);
  try {
    if (typeof res.statusCode !== 'undefined') res.statusCode = code;
    if (typeof res.status === 'function') res.status(code);
  } catch (_e) {}
  try {
    if (typeof res.setHeader === 'function') {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
    } else if (res.headers && typeof res.headers.set === 'function') {
      res.headers.set('Content-Type', 'application/json; charset=utf-8');
    }
  } catch (_e) {}
  try {
    if (typeof res.end === 'function') {
      res.end(body);
      return;
    }
    if (typeof res.send === 'function') {
      res.send(body);
      return;
    }
    if (typeof res.write === 'function') {
      res.write(body);
      if (typeof res.end === 'function') res.end();
      return;
    }
  } catch (e) {
    console.error('safeSend write failed', e);
  }
}

export function sendJson(res, code, obj) {
  safeSend(res, code, obj);
}
