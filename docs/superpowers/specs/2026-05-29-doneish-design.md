# Doneish · 设计文档

> 一个免费部署的极简 Todo 应用，作为 Cloudflare + Vercel + Supabase 整合的 demo。

- 日期：2026-05-29
- 状态：草稿（待实施）

## 1. 目标 & 范围

### 目标
- 用户通过邮箱 Magic Link 登录后，管理一个属于自己的 Todo 列表。
- 完整跑通 **Cloudflare + Vercel + Supabase** 三家免费服务的整合，且无需购买域名即可上线。
- 半天内可从零部署到 `<name>.vercel.app` 并完整使用。

### 非目标
- 多用户协作 / 共享列表
- 移动端 App（仅响应式 Web）
- 离线模式 / PWA
- 任务的截止日期、提醒、标签、优先级、子任务（保持单一字段 `text`）
- 自定义域名（架构兼容，但本期不接入）

## 2. 技术栈 & 服务分工

| 组件 | 选择 | 角色 |
|---|---|---|
| 前端框架 | **Next.js 15 (App Router)** | SSR + Server Actions + Cookie 鉴权 |
| 部署 | **Vercel** | Next.js 一键部署，免费 100 GB 流量/月，默认子域 `.vercel.app` |
| 数据库 | **Supabase Postgres** | 单表 `todos`，启用 RLS |
| 鉴权 | **Supabase Auth (Magic Link)** | 邮箱验证链接登录，免密码 |
| 邮件 | **Supabase 内置邮件服务** | 发送 Magic Link |
| 防机器人 | **Cloudflare Turnstile** | `/login` 表单 captcha，防止 Magic Link 被刷邮件 |
| 样式 | **Tailwind CSS 4** | 直接用 utility class |
| 语言 | **TypeScript** | 严格模式 |

不使用：Redis、queue、自定义 backend、ORM、状态管理库、组件库。

## 3. 系统架构

```
                          ┌──────────────────────────────┐
                          │       浏览器 (用户)            │
                          │  Next.js 客户端 + Turnstile    │
                          └──────────────┬───────────────┘
                                         │
                       ① 请求页面 / 提交表单
                                         ▼
       ┌─────────────────────────────────────────────────┐
       │            Vercel  (·vercel.app)                │
       │                                                 │
       │  Next.js 15 App Router                          │
       │   • Server Components → 服务端读 Supabase        │
       │   • Server Actions    → 写入 todos              │
       │   • /auth/callback    → 处理 Magic Link 回跳     │
       │   • middleware.ts     → 刷新 session cookie     │
       └──────┬─────────────────────────────────────┬────┘
              │                                     │
              │ ② Auth + DB (HTTPS)                 │ ③ 校验 Turnstile token
              ▼                                     ▼
       ┌──────────────────────┐          ┌──────────────────────┐
       │  Supabase (免费层)    │          │ Cloudflare Turnstile  │
       │  • Postgres + RLS    │          │   (siteverify API)    │
       │  • Auth (Magic Link) │          │  注册 / 登录提交时校验  │
       │  • 邮件发送 (内置)    │          └──────────────────────┘
       └──────────────────────┘
```

## 4. 数据模型

### 表 `public.todos`

| 列 | 类型 | 约束 |
|---|---|---|
| `id` | `uuid` | `primary key default gen_random_uuid()` |
| `user_id` | `uuid` | `not null references auth.users(id) on delete cascade` |
| `text` | `text` | `not null check (char_length(text) between 1 and 500)` |
| `completed_at` | `timestamptz` | `null` 表示未完成 |
| `created_at` | `timestamptz` | `not null default now()` |

索引：`(user_id, created_at desc)`。

### RLS 策略

`alter table todos enable row level security`，然后四条策略：
- `select` / `insert` / `update` / `delete`：均要求 `auth.uid() = user_id`（insert 用 `with check`，其他用 `using`）。

`auth.users` 由 Supabase 托管，本应用不直接读写。

## 5. 页面 & 路由

| 路径 | 类型 | 说明 |
|---|---|---|
| `/` | Server Component | 已登录看 Todo 列表；未登录由 middleware 跳 `/login` |
| `/login` | Client Component | 邮箱输入框 + Turnstile widget + "发送登录链接"按钮；读取 `?error=` 显示错误（如 `invalid_link`） |
| `/auth/callback` | Route Handler (`route.ts`) | 处理 Supabase Magic Link 回跳，`exchangeCodeForSession` 后写 cookie 并 302 到 `/` |
| `middleware.ts` | 全局中间件 | 用 `@supabase/ssr` 刷新 session cookie；未登录访问 `/` 跳 `/login` |

### 用户流

1. 未登录访问 `/` → middleware 重定向 `/login`
2. 输入邮箱 → 客户端拿到 Turnstile token → 提交到 Server Action
3. Server Action 调 Turnstile `siteverify` → 通过则调 `supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: '<origin>/auth/callback' }})`
4. 用户邮箱里点链接 → `/auth/callback?code=xxx` → `exchangeCodeForSession(code)` → 302 到 `/`
5. 在 `/` 内通过 Server Actions 增 / 改（toggle 完成）/ 删；每次操作后 `revalidatePath('/')`
6. 过滤切换（全部 / 未完成 / 已完成）用 URL search param `?filter=all|active|done`
7. "退出"按钮触发 Server Action：`signOut()` → 跳 `/login`

## 6. 代码结构

```
global-website/
├── app/
│   ├── layout.tsx
│   ├── page.tsx                 # / Server Component
│   ├── login/page.tsx           # /login Client Component
│   ├── auth/callback/route.ts   # OAuth/OTP 回跳处理
│   ├── actions.ts               # Server Actions: add/toggle/delete/logout/sendMagicLink
│   └── globals.css              # Tailwind 入口
├── lib/
│   └── supabase/
│       ├── server.ts            # createServerClient (读 cookies())
│       ├── client.ts            # createBrowserClient
│       └── middleware.ts        # 中间件用的 helper
├── middleware.ts
├── supabase/
│   └── migrations/
│       └── 0001_init.sql
├── .env.local.example
├── next.config.mjs
├── package.json
└── README.md
```

## 7. 错误处理

只在系统边界处理，不堆防御代码。

| 场景 | 处理 |
|---|---|
| DB 操作失败 | Server Action `try/catch`，返回 `{ error: string }` 给客户端，UI 显示 toast |
| 未登录访问 `/` | `middleware.ts` 重定向 `/login` |
| Server Action 内未登录 | 断言 `user`，未登录直接 `throw` → Next 错误页 |
| Turnstile 校验失败 | `sendMagicLink` Server Action 直接 `return { error: 'captcha 校验失败' }`，不调 Supabase |
| Magic Link 过期 / code 无效 | `/auth/callback` exchange 失败时 302 到 `/login?error=invalid_link` |
| `text` 超长 | 前端 input `maxLength=500`，DB CHECK 约束兜底 |

## 8. 环境变量

| 变量 | 何处使用 | 公开 |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | client + server | 是 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | client + server | 是 |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | client (widget) | 是 |
| `TURNSTILE_SECRET_KEY` | server only | 否 |

不需要 `SUPABASE_SERVICE_ROLE_KEY`——所有写入都走用户 session + RLS，无需绕过。

## 9. 测试

| 层 | 工具 | 覆盖 |
|---|---|---|
| 单元 | Vitest | `verifyTurnstile()`、`addTodoSchema` 之类的纯函数 |
| 集成 | `supabase db reset` 在 CI 跑 | 验证 migration 可重放、RLS 策略不报错 |
| 手动 E2E | README 验收清单 | 注册→收邮件→登录→增→改→删→退出→再登录 |

不写：组件快照测试、覆盖率指标。

## 10. 部署 Runbook

1. **本地脚手架**：在当前空目录里 `pnpm create next-app@latest . --typescript --tailwind --app --eslint --src-dir=false --import-alias='@/*'`
2. **Supabase**
   - 创建免费项目
   - SQL Editor 跑 `supabase/migrations/0001_init.sql`
   - Auth → URL Configuration → Redirect URLs 添加 `http://localhost:3000/auth/callback` 和 `https://<name>.vercel.app/auth/callback`
   - 拿 anon key + URL
3. **Cloudflare Turnstile**
   - 免费注册 Cloudflare 账号（无需域名）
   - Turnstile → 创建 site，Hostnames 添加 `localhost` 和 `<name>.vercel.app`
   - 拿 site key + secret key
4. **Vercel**
   - GitHub 仓库 push
   - Vercel Import 该仓库
   - 配置 4 个环境变量
   - Deploy → 拿到 `https://<name>.vercel.app`
   - 回 Supabase 确认 redirect 列表里有这个域名
5. **验收**：按 README 的清单手动跑一遍

## 11. 验收清单

- [ ] `pnpm dev` 本地能登录、增删改 Todo
- [ ] Magic Link 邮件 30 秒内到达
- [ ] 未登录访问 `/` 跳转到 `/login`
- [ ] 已登录刷新 `/` 仍保持登录态（cookie 持久化）
- [ ] 用 SQL 直接查询 `todos` 表，确认 `user_id` 正确写入
- [ ] 用另一个浏览器 / 隐身窗口注册第二个用户，确认看不到第一个用户的数据（RLS 验证）
- [ ] Turnstile 不通过时无法触发邮件发送
- [ ] Vercel 生产环境上述流程全部通过

## 12. 未来扩展（不在本期）

- 接自定义域名：Cloudflare 注册/管理域名 → DNS CNAME 指向 Vercel
- 任务标签、截止日期、子任务
- GitHub OAuth 作为第二种登录方式
- 离线 PWA + 同步
