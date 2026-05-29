# Doneish

一个免费部署的极简 Todo 应用，整合 Cloudflare Turnstile + Vercel + Supabase。

## 本地开发

```bash
pnpm install
cp .env.local.example .env.local
# 填入下面四个值
pnpm dev
```

需要的环境变量：

| 变量 | 哪儿拿 |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase Dashboard → Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 同上 |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Cloudflare Turnstile → 你的 site |
| `TURNSTILE_SECRET_KEY` | 同上 |

## 一次性配置

### 1. Supabase

1. 在 https://supabase.com 创建免费项目
2. SQL Editor → 新建 query → 粘贴 `supabase/migrations/0001_init.sql` → Run
3. Authentication → URL Configuration → Redirect URLs 添加：
   - `http://localhost:3000/auth/callback`
   - `https://<你的-vercel-子域>.vercel.app/auth/callback`
4. Settings → API → 复制 URL 和 `anon` key 到环境变量

### 2. Cloudflare Turnstile

1. 在 https://dash.cloudflare.com 注册（不需要域名）
2. Turnstile → Add site
   - Site name: `doneish`
   - Hostnames: 添加 `localhost` 和 `<你的-vercel-子域>.vercel.app`
   - Widget Mode: Managed
3. 复制 Site Key 和 Secret Key 到环境变量

### 3. Vercel

1. 把项目 push 到 GitHub
2. https://vercel.com → Add New → Project → Import 你的仓库
3. Environment Variables 填入上面 4 个
4. Deploy → 拿到 `https://<name>.vercel.app`
5. 回到 Supabase 和 Turnstile 把这个域名添加到 redirect / hostname 列表

## 测试

```bash
pnpm test
```

只测试纯函数（filter / turnstile helper）。UI 走下面的手动验收清单。

## 手动 E2E 验收清单

部署后跑一遍：

- [ ] 打开生产 URL，未登录被重定向到 `/login`
- [ ] 输入邮箱 → 过 Turnstile → 点"发送登录链接" → 看到"检查邮箱"页
- [ ] 邮箱在 30 秒内收到 Supabase 发的 Magic Link
- [ ] 点链接，跳回应用并自动登录到主页
- [ ] 添加 3 条任务，列表显示
- [ ] 勾选 1 条，划线并迁到"已完成"过滤里
- [ ] 切换过滤标签（全部 / 未完成 / 已完成）数字正确
- [ ] 删除 1 条，列表更新
- [ ] 点退出，跳回 `/login`
- [ ] 再次访问 `/`，再次被跳到 `/login`
- [ ] 用另一个邮箱再注册一次，确认只看到自己创建的数据
- [ ] Supabase SQL Editor 跑 `select user_id, count(*) from todos group by 1;`，确认每个 user_id 行数和体验一致
- [ ] 故意把 Turnstile token 篡改（DevTools 改 hidden input 值再提交），确认表单返回"人机校验未通过"

## 技术栈

Next.js 16 (App Router) · React 19 · Tailwind 4 · TypeScript · @supabase/ssr · Vitest

部署：Vercel · DB & Auth：Supabase · Captcha：Cloudflare Turnstile
