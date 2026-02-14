// 使用 Vercel KV（需配置 KV_REST_API_URL + KV_REST_API_TOKEN）。未配置时用内存（仅开发）
const memory = new Map();
let kvClient = null;

async function getKv() {
  if (kvClient !== null) return kvClient;
  if (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN) {
    try {
      const { kv } = await import('@vercel/kv');
      kvClient = kv;
      return kv;
    } catch (_e) {}
  }
  kvClient = false;
  return false;
}

export async function get(key) {
  const kv = await getKv();
  if (kv) return await kv.get(key);
  return memory.get(key) ?? null;
}

export async function set(key, value) {
  const kv = await getKv();
  if (kv) await kv.set(key, value);
  else memory.set(key, value);
}

export async function del(key) {
  const kv = await getKv();
  if (kv) await kv.del(key);
  else memory.delete(key);
}
