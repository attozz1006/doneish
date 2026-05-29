'use client'

import { Suspense, useState, useTransition } from 'react'
import Script from 'next/script'
import { useSearchParams } from 'next/navigation'
import { sendMagicLink } from '@/app/actions'

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  )
}

function LoginForm() {
  const search = useSearchParams()
  const initialError =
    search.get('error') === 'invalid_link' ? '登录链接已失效，请重新发送' : null
  const [error, setError] = useState<string | null>(initialError)
  const [sent, setSent] = useState(false)
  const [pending, startTransition] = useTransition()

  function onSubmit(formData: FormData) {
    setError(null)
    formData.set('origin', window.location.origin)
    startTransition(async () => {
      const res = await sendMagicLink(formData)
      if ('error' in res) setError(res.error)
      else setSent(true)
    })
  }

  if (sent) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center p-6 text-center">
        <h1 className="mb-2 text-2xl font-semibold">检查邮箱</h1>
        <p className="text-sm text-neutral-500">
          我们已发送登录链接到你的邮箱，点击即可登录。
        </p>
      </main>
    )
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center p-6">
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js"
        strategy="afterInteractive"
      />
      <h1 className="mb-1 text-3xl font-semibold">Doneish</h1>
      <p className="mb-6 text-sm text-neutral-500">一件件搞定</p>
      <form action={onSubmit} className="flex w-full flex-col gap-3">
        <input
          name="email"
          type="email"
          required
          placeholder="you@example.com"
          className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
        />
        <div
          className="cf-turnstile"
          data-sitekey={SITE_KEY}
          data-theme="auto"
        />
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-neutral-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-white dark:text-neutral-900"
        >
          {pending ? '发送中…' : '发送登录链接'}
        </button>
        {error && <p className="text-sm text-red-500">{error}</p>}
        <p className="mt-2 text-xs text-neutral-500">
          点击链接即可登录，无需密码
        </p>
      </form>
    </main>
  )
}
