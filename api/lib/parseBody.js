// 兼容 Vercel：可能是 Web Request（req.json）或 Node IncomingMessage（req.on）
export async function parseBody(req) {
  // Web 标准 Request
  if (typeof req?.json === 'function') {
    try {
      return await req.json();
    } catch (_e) {
      return {};
    }
  }
  // 已有 body 对象（部分运行时会预解析）
  if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
    return req.body;
  }
  if (req.body && typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch (_e) {
      return {};
    }
  }
  // Node IncomingMessage：从流读取
  if (typeof req?.on === 'function') {
    return new Promise((resolve) => {
      let data = '';
      req.on('data', (chunk) => { data += (chunk || '').toString(); });
      req.on('end', () => {
        try {
          resolve(data ? JSON.parse(data) : {});
        } catch (_e) {
          resolve({});
        }
      });
      req.on('error', () => resolve({}));
    });
  }
  return {};
}
