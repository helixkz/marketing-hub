// Функция Supabase «ping».
// Раз в сутки её дёргает расписание (supabase-cron.sql), чтобы проект не считался неактивным.
// Бесплатный проект Supabase ставится на паузу после недели без обращений.
import { createClient } from 'npm:@supabase/supabase-js@2';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

Deno.serve(async () => {
  const { count, error } = await db.from('records').select('id', { count: 'exact', head: true });
  return Response.json({ ok: !error, records: count ?? null, at: new Date().toISOString(), error: error?.message });
});
