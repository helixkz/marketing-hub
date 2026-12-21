// Функция Supabase «telegram-webhook».
// Telegram присылает сюда сообщения, которые пишут боту. Когда сотрудник нажал «Подключить Telegram» в личном кабинете
// и нажал Start у бота, приходит /start <код>. Функция находит профиль с этим кодом и записывает в него chat id.
import { createClient } from 'npm:@supabase/supabase-js@2';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const TOKEN = Deno.env.get('TELEGRAM_BOT_TOKEN') || '';
const SECRET = Deno.env.get('TELEGRAM_WEBHOOK_SECRET') || '';

const say = (chat: number | string, text: string) =>
  fetch(`https://api.telegram.org/bot${TOKEN}/sendMessage`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chat, text, parse_mode: 'HTML', disable_web_page_preview: true })
  }).catch(() => {});

async function setProfile(id: string, data: Record<string, unknown>) {
  await db.from('records').update({ data, updated_at: new Date().toISOString() }).eq('collection', 'profiles').eq('id', id);
}

Deno.serve(async req => {
  // Запрос принимаем только от Telegram: он добавляет секрет, заданный при setWebhook
  if (!SECRET || req.headers.get('x-telegram-bot-api-secret-token') !== SECRET) return new Response('forbidden', { status: 403 });
  let u: any; try { u = await req.json(); } catch { return new Response('ok'); }
  const m = u?.message;
  if (!m?.text || !m.chat?.id || m.chat.type !== 'private') return new Response('ok');
  const chat = String(m.chat.id), text = String(m.text).trim();

  const start = text.match(/^\/start(?:@\w+)?\s+([A-Za-z0-9_-]{6,64})$/);
  if (start) {
    const { data: rows } = await db.from('records').select('id,data').eq('collection', 'profiles').eq('data->>tgCode', start[1]).limit(1);
    const row = rows?.[0];
    if (!row) { await say(chat, 'Код не подошёл или устарел. Откройте на сайте «Личный кабинет» → «Подключить Telegram» и нажмите кнопку ещё раз.'); return new Response('ok'); }
    // если этот чат был привязан к другому профилю, отвязываем его
    const { data: old } = await db.from('records').select('id,data').eq('collection', 'profiles').eq('data->>tgChat', chat);
    for (const o of old || []) if (o.id !== row.id) await setProfile(o.id, { ...o.data, tgChat: '' });
    await setProfile(row.id, { ...row.data, tgChat: chat, tgCode: '' });
    await say(chat, `✅ Готово! ${row.data.name ? row.data.name + ', вы' : 'Вы'} подключены к маркетинг-хабу Helix.\n\nСюда будут приходить новые задачи, напоминания о сроках и сводка по понедельникам. Чтобы отключиться, напишите /stop.`);
    return new Response('ok');
  }
  if (/^\/stop\b/.test(text)) {
    const { data: rows } = await db.from('records').select('id,data').eq('collection', 'profiles').eq('data->>tgChat', chat);
    for (const r of rows || []) await setProfile(r.id, { ...r.data, tgChat: '' });
    await say(chat, 'Уведомления отключены. Включить снова можно в личном кабинете на сайте.');
    return new Response('ok');
  }
  await say(chat, 'Я бот маркетинг-хаба Helix и присылаю уведомления о задачах. Чтобы подключиться, откройте на сайте «Личный кабинет» → «Подключить Telegram».');
  return new Response('ok');
});
