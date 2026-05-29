'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { verifyTurnstile } from '@/lib/turnstile'

export type ActionResult = { error: string } | { ok: true }

export async function sendMagicLink(formData: FormData): Promise<ActionResult> {
  const email = String(formData.get('email') ?? '').trim()
  const token = String(formData.get('cf-turnstile-response') ?? '')

  if (!email || !email.includes('@')) {
    return { error: '请输入有效的邮箱地址' }
  }
  if (!(await verifyTurnstile(token))) {
    return { error: '人机校验未通过，请重试' }
  }

  const origin = String(formData.get('origin') ?? '')
  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origin}/auth/callback` },
  })
  if (error) return { error: error.message }
  return { ok: true }
}

export async function addTodo(formData: FormData): Promise<void> {
  const text = String(formData.get('text') ?? '').trim()
  if (!text || text.length > 500) return

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  await supabase.from('todos').insert({ user_id: user.id, text })
  revalidatePath('/')
}

export async function toggleTodo(formData: FormData): Promise<void> {
  const id = String(formData.get('id') ?? '')
  const currentlyDone = formData.get('done') === '1'

  const supabase = await createClient()
  await supabase
    .from('todos')
    .update({ completed_at: currentlyDone ? null : new Date().toISOString() })
    .eq('id', id)
  revalidatePath('/')
}

export async function deleteTodo(formData: FormData): Promise<void> {
  const id = String(formData.get('id') ?? '')
  const supabase = await createClient()
  await supabase.from('todos').delete().eq('id', id)
  revalidatePath('/')
}

export async function logout(): Promise<void> {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}
