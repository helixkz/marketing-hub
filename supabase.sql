-- База маркетинг-хаба. Выполните один раз: Supabase → SQL Editor → New query → вставить → Run.
-- Если вы уже выполняли прошлую версию этого файла — выполните эту ещё раз, она обновит права.

create table if not exists public.records (
  collection text not null,          -- раздел: segments, offers, tasks, ideas…
  id text not null,                  -- id записи внутри раздела
  data jsonb not null default '{}',  -- сама запись
  updated_at timestamptz not null default now(),
  primary key (collection, id)
);

-- Доступ только для вошедших сотрудников (вход по почте и паролю на сайте)
alter table public.records enable row level security;
drop policy if exists "team can read" on public.records;
drop policy if exists "team can write" on public.records;
drop policy if exists "staff read" on public.records;
drop policy if exists "staff write" on public.records;
create policy "staff read" on public.records for select to authenticated using (true);
create policy "staff write" on public.records for all to authenticated using (true) with check (true);

revoke all on table public.records from anon;
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.records to authenticated;
-- Функции Supabase работают под ролью service_role: даём ей доступ к таблице
grant usage on schema public to service_role;
grant select, insert, update, delete on table public.records to service_role;


-- Живые обновления: правки коллег появляются у всех без перезагрузки страницы
do $$ begin
  alter publication supabase_realtime add table public.records;
exception when duplicate_object then null; end $$;
