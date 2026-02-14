# 部署到 Vercel + 自建多用户（服务器存储密钥）

## 一、行为说明

- **一来就登录页**：每次打开应用先看到登录页；若勾选过「记住密码」，会用本地保存的 token 自动登录。
- **记住密码**：勾选后 token 存在 localStorage，下次打开可自动登录；不勾选则存在 sessionStorage，关掉标签页即退出。
- **忘记密码**：用户需联系你（管理员），由你在后端重置密码（见下文）。

## 二、Vercel 部署

1. 将代码推送到 GitHub。
2. 在 [vercel.com](https://vercel.com) Import 该仓库，框架选 **Vite**，直接 Deploy。
3. 在项目 **Settings → Environment Variables** 添加（见下）。

## 三、环境变量（Vercel）

| 变量 | 说明 |
|------|------|
| `AUTH_SECRET` | JWT 签名密钥，生产环境请用 32 位以上随机字符串。 |
| `ADMIN_SECRET` | 管理员密钥，用于调用「重置密码」接口，请勿泄露。 |
| `KV_REST_API_URL` | Redis 连接 URL（在 Vercel 中创建 Redis 存储后自动注入，或从 Upstash 获取）。 |
| `KV_REST_API_TOKEN` | Redis 连接 Token（同上）。 |

未配置 Redis 时，API 会退化为内存存储（仅单实例、重启丢失，仅适合试跑）。

## 四、Redis 存储（推荐生产使用）

1. 在 Vercel 项目里打开 **Storage**，创建 **Redis**（或从 Marketplace 添加 Upstash Redis）。
2. 绑定到当前项目，Vercel 会自动注入 `KV_REST_API_URL` 与 `KV_REST_API_TOKEN`。
3. 重新部署一次。

## 五、管理员重置用户密码

用户忘记密码时，由你作为管理员调用重置接口：

```bash
curl -X POST 'https://你的域名.vercel.app/api/admin/reset-password' \
  -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer 你的ADMIN_SECRET' \
  -d '{"username":"用户登录名","newPassword":"新密码至少6位"}'
```

或在 Body 里传 `adminSecret` 代替 Header：

```json
{
  "adminSecret": "你的ADMIN_SECRET",
  "username": "用户登录名",
  "newPassword": "新密码至少6位"
}
```

重置成功后告知用户新密码，用户用「用户名 + 新密码」登录即可。

## 六、本地开发（带 API）——解决 404 / 500

**不想先部署 Vercel、只在本地试验时：**

1. **终端 1**：启动本地 API（Node 自带，不依赖 Vercel）  
   ```bash
   npm run api
   ```  
   会起在 `http://localhost:3000`，并提示你开第二个终端。

2. **终端 2**：启动前端  
   ```bash
   npm run dev
   ```  
   浏览器打开 Vite 的地址（如 `http://localhost:5174`）。前端的 `/api` 请求会被代理到 3000，注册/登录会打到本地 API。

**可选（用 Vercel 本地跑 API）：**

- 只跑一个命令：`npx vercel dev`，用终端里给的地址打开（如 `http://localhost:3000`），不再单独开 `npm run dev`。

环境变量可写在项目根目录的 `.env.local`（不要提交）；本地 API 会用内存存用户数据，重启后清空。

## 七、若一直提示「注册失败」或 404

1. **404 / 只跑了前端（`npm run dev`）**  
   没有 API 时，请求 `/api/register` 会 404。请按上面 **「六、本地开发」** 用 **`vercel dev`** 或「vercel dev + npm run dev」方式启动，保证有后端再访问。

2. **看具体错误**  
   若提示「注册失败（xxx）」，括号里的 `xxx` 是服务端报错，可据此排查（例如缺少环境变量、Redis 连接失败等）。

3. **环境变量**  
   部署到 Vercel 后，在 **Settings → Environment Variables** 里至少配置 `AUTH_SECRET` 和 `ADMIN_SECRET`，否则 JWT 或管理员接口会异常。Redis 可选；不配则用内存存储（重启丢失）。
