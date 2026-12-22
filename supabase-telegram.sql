-- Уведомления в Telegram. Выполнять ПОСЛЕ того, как загружены функции notify и telegram-webhook (см. README, раздел 6).
-- Замените в этом файле два значения:
--   ВАШ_ID_ПРОЕКТА  — id из адреса проекта https://ВАШ_ID_ПРОЕКТА.supabase.co
--   ВАШ_СЕКРЕТ      — любая длинная случайная строка; точно такую же задайте в секрете NOTIFY_SECRET функции notify
-- (замените каждое значение везде, где оно встречается: Ctrl+H в редакторе)

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Каждое изменение задачи или идеи отправляется в функцию notify, она сама решает, кому и что написать
create or replace function public.notify_telegram() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare payload jsonb;
begin
  if new.collection = 'tasks' then
    payload := jsonb_build_object('type', tg_op, 'collection', 'tasks', 'record', new.data || jsonb_build_object('id', new.id),
      'old', case when tg_op = 'UPDATE' then old.data else null end);
  elsif new.collection = 'ideas' then
    -- картинки идей в запрос не берём: они тяжёлые и для уведомления не нужны
    payload := jsonb_build_object('type', tg_op, 'collection', 'ideas',
      'record', jsonb_build_object('id', new.id, 'title', new.data->'title', 'author', new.data->'author', 'authorId', new.data->'authorId', 'status', new.data->'status', 'reason', new.data->'reason'),
      'old', case when tg_op = 'UPDATE' then jsonb_build_object('status', old.data->'status') else null end);
  else
    return new;
  end if;
  perform net.http_post(
    url := 'https://ВАШ_ID_ПРОЕКТА.supabase.co/functions/v1/notify',
    headers := '{"Content-Type": "application/json", "x-notify-secret": "ВАШ_СЕКРЕТ"}'::jsonb,
    body := payload,
    timeout_milliseconds := 10000
  );
  return new;
exception when others then
  return new;   -- уведомления никогда не должны мешать сохранению данных
end $$;

drop trigger if exists records_notify on public.records;
create trigger records_notify after insert or update on public.records
  for each row when (new.collection in ('tasks', 'ideas'))
  execute function public.notify_telegram();

-- Напоминания о сроках: вторник–пятница в 09:00 по Алматы (04:00 UTC)
select cron.unschedule('helix-tg-daily') where exists (select 1 from cron.job where jobname = 'helix-tg-daily');
select cron.schedule('helix-tg-daily', '0 4 * * 2-5', $$ select net.http_post(
  url := 'https://ВАШ_ID_ПРОЕКТА.supabase.co/functions/v1/notify',
  headers := '{"Content-Type": "application/json", "x-notify-secret": "ВАШ_СЕКРЕТ"}'::jsonb,
  body := '{"mode": "daily"}'::jsonb, timeout_milliseconds := 60000); $$);

-- Сводка на неделю: понедельник в 09:00 по Алматы
select cron.unschedule('helix-tg-weekly') where exists (select 1 from cron.job where jobname = 'helix-tg-weekly');
select cron.schedule('helix-tg-weekly', '0 4 * * 1', $$ select net.http_post(
  url := 'https://ВАШ_ID_ПРОЕКТА.supabase.co/functions/v1/notify',
  headers := '{"Content-Type": "application/json", "x-notify-secret": "ВАШ_СЕКРЕТ"}'::jsonb,
  body := '{"mode": "weekly"}'::jsonb, timeout_milliseconds := 60000); $$);

-- Функции Supabase работают под ролью service_role: даём ей доступ к таблице
grant usage on schema public to service_role;
grant select, insert, update, delete on table public.records to service_role;
