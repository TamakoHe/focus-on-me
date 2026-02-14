/**
 * 本地 API 服务（不依赖 Vercel），方便在本地试验
 * 运行: node scripts/local-api.mjs
 * 然后 npm run dev，Vite 会把 /api 代理到本机 3000 端口
 */
import http from 'http';
import { fileURLToPath, pathToFileURL } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const PORT = 3000;

// 动态加载 handler（ESM，用 pathToFileURL 兼容 Windows）
async function loadHandler(relativePath) {
  const full = join(root, relativePath);
  const mod = await import(pathToFileURL(full).href);
  return mod.default;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');
  const pathname = url.pathname;

  if (!pathname.startsWith('/api/')) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Not Found' }));
    return;
  }

  try {
    if (pathname === '/api/register' && req.method === 'POST') {
      const handler = await loadHandler('api/register.js');
      return handler(req, res);
    }
    if (pathname === '/api/login' && req.method === 'POST') {
      const handler = await loadHandler('api/login.js');
      return handler(req, res);
    }
    if (pathname === '/api/tasks') {
      const handler = await loadHandler('api/tasks.js');
      return handler(req, res);
    }
    if (pathname === '/api/admin/reset-password' && req.method === 'POST') {
      const handler = await loadHandler('api/admin/reset-password.js');
      return handler(req, res);
    }

    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Not Found' }));
  } catch (e) {
    console.error('local-api', e);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({
      error: '注册失败',
      detail: e?.message || String(e),
      stack: e?.stack,
    }));
  }
});

server.listen(PORT, () => {
  console.log(`本地 API 已启动: http://localhost:${PORT}`);
  console.log(`请另开终端运行 npm run dev，浏览器访问 Vite 的地址（如 5174）即可。`);
});
