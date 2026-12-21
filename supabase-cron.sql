-- Ежемесячное обновление акций (Helix и конкуренты).
-- Выполнять ПОСЛЕ того, как функция update-promos загружена (см. README, шаг «Автообновление акций»).
-- Замените ВАШ_ID_ПРОЕКТА на id из адреса проекта: https://ВАШ_ID_ПРОЕКТА.supabase.co

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- 1-го числа каждого месяца в 08:00 по Алматы (03:00 UTC)
select cron.unschedule('helix-promos-monthly') where exists (select 1 from cron.job where jobname = 'helix-promos-monthly');
select cron.schedule(
  'helix-promos-monthly',
  '0 3 1 * *',
  $$ select net.http_post(
       url := 'https://ВАШ_ID_ПРОЕКТА.supabase.co/functions/v1/update-promos',
       headers := '{"Content-Type": "application/json"}'::jsonb,
       body := '{}'::jsonb,
       timeout_milliseconds := 120000
     ); $$
);

-- Автоотчёт по креативам: 1-го числа в 08:10 по Алматы собирает лучшие и худшие креативы прошлого месяца из Meta Ads
-- (выполнять после загрузки функции update-creatives и секретов META_TOKEN, META_ACCOUNT_IDS)
select cron.unschedule('helix-creatives-monthly') where exists (select 1 from cron.job where jobname = 'helix-creatives-monthly');
select cron.schedule(
  'helix-creatives-monthly',
  '10 3 1 * *',
  $$ select net.http_post(
       url := 'https://ВАШ_ID_ПРОЕКТА.supabase.co/functions/v1/update-creatives',
       headers := '{"Content-Type": "application/json"}'::jsonb,
       body := '{}'::jsonb,
       timeout_milliseconds := 120000
     ); $$
);

-- Ежедневный «пинг» базы: раз в сутки в 10:00 по Алматы (05:00 UTC) обращается к функции ping,
-- чтобы бесплатный проект не ушёл на паузу после недели тишины.
-- Перед этим загрузите функцию ping (supabase/functions/ping/index.ts) и выключите у неё Enforce JWT verification.
select cron.unschedule('helix-ping-daily') where exists (select 1 from cron.job where jobname = 'helix-ping-daily');
select cron.schedule(
  'helix-ping-daily',
  '0 5 * * *',
  $$ select net.http_post(
       url := 'https://ВАШ_ID_ПРОЕКТА.supabase.co/functions/v1/ping',
       headers := '{"Content-Type": "application/json"}'::jsonb,
       body := '{}'::jsonb,
       timeout_milliseconds := 30000
     ); $$
);
