export type Filter = 'all' | 'active' | 'done'

export type Todo = {
  id: string
  text: string
  completed_at: string | null
  created_at: string
}

const VALID: Filter[] = ['all', 'active', 'done']

export function parseFilter(value: string | undefined): Filter {
  return VALID.includes(value as Filter) ? (value as Filter) : 'all'
}

export function filterTodos(todos: Todo[], filter: Filter): Todo[] {
  if (filter === 'active') return todos.filter((t) => t.completed_at === null)
  if (filter === 'done') return todos.filter((t) => t.completed_at !== null)
  return todos
}
