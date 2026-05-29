import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { verifyTurnstile } from './turnstile'

describe('verifyTurnstile', () => {
  const originalFetch = globalThis.fetch
  beforeEach(() => {
    process.env.TURNSTILE_SECRET_KEY = 'test-secret'
  })
  afterEach(() => {
    globalThis.fetch = originalFetch
    vi.restoreAllMocks()
  })

  it('returns true when Cloudflare reports success', async () => {
    globalThis.fetch = vi.fn(async () =>
      new Response(JSON.stringify({ success: true }), { status: 200 }),
    ) as typeof fetch
    expect(await verifyTurnstile('any-token')).toBe(true)
  })

  it('returns false when Cloudflare reports failure', async () => {
    globalThis.fetch = vi.fn(async () =>
      new Response(JSON.stringify({ success: false }), { status: 200 }),
    ) as typeof fetch
    expect(await verifyTurnstile('bad-token')).toBe(false)
  })

  it('returns false when token is empty', async () => {
    const spy = vi.fn()
    globalThis.fetch = spy as unknown as typeof fetch
    expect(await verifyTurnstile('')).toBe(false)
    expect(spy).not.toHaveBeenCalled()
  })

  it('returns false when fetch throws', async () => {
    globalThis.fetch = vi.fn(async () => {
      throw new Error('network')
    }) as typeof fetch
    expect(await verifyTurnstile('any-token')).toBe(false)
  })
})
