import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { parseFilter, filterTodos, type Todo } from '@/lib/filter'
import { addTodo, toggleTodo, deleteTodo, logout } from '@/app/actions'

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>
}) {
  const { filter: rawFilter } = await searchParams
  const filter = parseFilter(rawFilter)

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data } = await supabase
    .from('todos')
    .select('id, text, completed_at, created_at')
    .order('created_at', { ascending: false })

  const todos = (data ?? []) as Todo[]
  const visible = filterTodos(todos, filter)
  const activeCount = todos.filter((t) => !t.completed_at).length
  const doneCount = todos.length - activeCount

  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <header className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Doneish</h1>
        <form action={logout}>
          <button className="text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100">
            {user.email} · 退出
          </button>
        </form>
      </header>

      <nav className="mb-4 flex gap-2 text-xs">
        <FilterTab current={filter} value="all"    label={`全部 (${todos.length})`} />
        <FilterTab current={filter} value="active" label={`未完成 (${activeCount})`} />
        <FilterTab current={filter} value="done"   label={`已完成 (${doneCount})`} />
      </nav>

      <form action={addTodo} className="mb-4">
        <input
          name="text"
          required
          maxLength={500}
          placeholder="添加新任务，回车确认…"
          className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
        />
      </form>

      <ul className="flex flex-col gap-1">
        {visible.length === 0 && (
          <li className="py-6 text-center text-sm text-neutral-500">
            {filter === 'done' ? '还没完成的任务' : '空空如也'}
          </li>
        )}
        {visible.map((t) => {
          const done = t.completed_at !== null
          return (
            <li
              key={t.id}
              className="flex items-center justify-between rounded-lg border border-neutral-200 bg-white px-3 py-2 dark:border-neutral-800 dark:bg-neutral-900"
            >
              <form action={toggleTodo} className="flex flex-1 items-center gap-2">
                <input type="hidden" name="id" value={t.id} />
                <input type="hidden" name="done" value={done ? '1' : '0'} />
                <button
                  type="submit"
                  aria-label={done ? '标为未完成' : '标为完成'}
                  className="text-sm"
                >
                  {done ? '☑' : '☐'}
                </button>
                <span className={`text-sm ${done ? 'text-neutral-400 line-through' : ''}`}>
                  {t.text}
                </span>
              </form>
              <form action={deleteTodo}>
                <input type="hidden" name="id" value={t.id} />
                <button
                  type="submit"
                  aria-label="删除"
                  className="text-xs text-neutral-400 hover:text-red-500"
                >
                  ✕
                </button>
              </form>
            </li>
          )
        })}
      </ul>
    </main>
  )
}

function FilterTab({
  current,
  value,
  label,
}: {
  current: string
  value: string
  label: string
}) {
  const active = current === value
  const href = value === 'all' ? '/' : `/?filter=${value}`
  return (
    <a
      href={href}
      className={
        'rounded-full px-3 py-1 ' +
        (active
          ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
          : 'border border-neutral-300 text-neutral-600 dark:border-neutral-700 dark:text-neutral-400')
      }
    >
      {label}
    </a>
  )
}
