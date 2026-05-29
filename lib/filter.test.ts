import { describe, it, expect } from 'vitest'
import { parseFilter, filterTodos, type Todo } from './filter'

const todos: Todo[] = [
  { id: '1', text: 'a', completed_at: null,                created_at: '2026-01-01' },
  { id: '2', text: 'b', completed_at: '2026-01-02T00:00Z', created_at: '2026-01-02' },
  { id: '3', text: 'c', completed_at: null,                created_at: '2026-01-03' },
]

describe('parseFilter', () => {
  it('defaults to "all" when value missing or unknown', () => {
    expect(parseFilter(undefined)).toBe('all')
    expect(parseFilter('weird')).toBe('all')
  })
  it('accepts "all" | "active" | "done"', () => {
    expect(parseFilter('all')).toBe('all')
    expect(parseFilter('active')).toBe('active')
    expect(parseFilter('done')).toBe('done')
  })
})

describe('filterTodos', () => {
  it('returns all when filter=all', () => {
    expect(filterTodos(todos, 'all')).toHaveLength(3)
  })
  it('returns only incomplete when filter=active', () => {
    const r = filterTodos(todos, 'active')
    expect(r.map((t) => t.id)).toEqual(['1', '3'])
  })
  it('returns only completed when filter=done', () => {
    const r = filterTodos(todos, 'done')
    expect(r.map((t) => t.id)).toEqual(['2'])
  })
})
