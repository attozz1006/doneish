-- 0001_init.sql
-- Doneish: 单表 todos + RLS

create extension if not exists "pgcrypto";

create table public.todos (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  text         text not null check (char_length(text) between 1 and 500),
  completed_at timestamptz,
  created_at   timestamptz not null default now()
);

create index todos_user_created_idx
  on public.todos (user_id, created_at desc);

alter table public.todos enable row level security;

create policy "todos: select own"
  on public.todos for select
  using (auth.uid() = user_id);

create policy "todos: insert own"
  on public.todos for insert
  with check (auth.uid() = user_id);

create policy "todos: update own"
  on public.todos for update
  using (auth.uid() = user_id);

create policy "todos: delete own"
  on public.todos for delete
  using (auth.uid() = user_id);
