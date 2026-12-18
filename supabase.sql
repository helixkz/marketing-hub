-- Таблица для общей базы маркетинг-хаба.
-- Выполните этот код один раз: Supabase → SQL Editor → New query → вставить → Run.

create table if not exists public.records (
  collection text not null,          -- раздел: segments, offers, competitors, ideas…
  id text not null,                  -- id записи внутри раздела
  data jsonb not null default '{}',  -- сама запись
  updated_at timestamptz not null default now(),
  primary key (collection, id)
);

-- Доступ: читать и менять может любой, у кого есть ссылка на сайт и публичный ключ.
-- Так решили: править данные и согласовывать идеи может любой сотрудник.
alter table public.records enable row level security;
drop policy if exists "team can read" on public.records;
drop policy if exists "team can write" on public.records;
create policy "team can read" on public.records for select using (true);
create policy "team can write" on public.records for all using (true) with check (true);

-- Живые обновления: правки коллег появляются у всех без перезагрузки страницы
alter publication supabase_realtime add table public.records;
