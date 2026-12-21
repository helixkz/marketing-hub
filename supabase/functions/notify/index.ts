// Функция Supabase «notify» — рассылка уведомлений в Telegram.
// 1) Её вызывает триггер базы при каждом изменении задачи или идеи (supabase-telegram.sql):
//    новая задача, задача на проверке, принята, возвращена, новый комментарий, новая идея.
// 2) Её вызывает расписание: mode "daily" — напоминания о сроках (вт–пт), mode "weekly" — сводка по понедельникам.
import { createClient } from 'npm:@supabase/supabase-js@2';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const TOKEN = Deno.env.get('TELEGRAM_BOT_TOKEN') || '';
const SECRET = Deno.env.get('NOTIFY_SECRET') || '';
const HUB = (Deno.env.get('HUB_URL') || '').replace(/#.*$/, '');
const ADMIN_EMAILS = (Deno.env.get('ADMIN_EMAILS') || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
const DIRECTOR = 'Директор по маркетингу';

type P = { id: string; name?: string; role?: string; email?: string; tgChat?: string };
type T = { id: string; title: string; status: string; due?: string; author?: string; assignee?: string; assignees?: string[]; comments?: any[]; returns?: number; priority?: string };

const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const cut = (s: string, n = 200) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const ids = (t: Partial<T>) => (Array.isArray(t.assignees) && t.assignees.length ? t.assignees : t.assignee ? [t.assignee] : []);
const almatyToday = () => new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10);
const dayDiff = (a: string, b: string) => Math.round((Date.parse(a) - Date.parse(b)) / 864e5);
const fmt = (d?: string) => (d ? new Date(d + 'T12:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }) : '');

async function profiles(): Promise<P[]> {
  const { data } = await db.from('records').select('data').eq('collection', 'profiles');
  return (data || []).map((r: any) => r.data as P);
}
const isAdmin = (p: P) => (ADMIN_EMAILS.length ? ADMIN_EMAILS.includes((p.email || '').toLowerCase()) : p.role === DIRECTOR);

async function send(p: P | undefined, text: string, link = '#/tasks') {
  if (!p?.tgChat || !TOKEN) return;
  const body: Record<string, unknown> = { chat_id: p.tgChat, text, parse_mode: 'HTML', disable_web_page_preview: true };
  if (HUB) body.reply_markup = { inline_keyboard: [[{ text: 'Открыть хаб', url: HUB + link }]] };
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
  if (r && r.status === 403) { // человек заблокировал бота — отвязываем, чтобы не слать впустую
    const { data } = await db.from('records').select('data').eq('collection', 'profiles').eq('id', p.id).maybeSingle();
    if (data) await db.from('records').update({ data: { ...data.data, tgChat: '' } }).eq('collection', 'profiles').eq('id', p.id);
  }
}

// ——— события базы ———
async function onTask(op: string, t: T, old: T | null) {
  const ps = await profiles();
  const by = (id?: string) => ps.find(p => p.id === id);
  const name = (id?: string) => by(id)?.name || 'коллега';
  const title = esc(t.title);
  const cm = t.comments || [], ocm = old?.comments || [];
  const grew = cm.length > ocm.length;
  const last = cm[cm.length - 1];
  const actor: string | undefined = grew ? last?.by : undefined;
  const out = new Map<string, string>();          // один человек — одно сообщение за событие
  const put = (id: string | undefined, text: string) => { if (id && id !== actor && !out.has(id)) out.set(id, text); };
  const who = ids(t).map(name).join(', ');

  if (old && t.status !== old.status) {
    if (t.status === 'review') ps.filter(isAdmin).forEach(a => put(a.id, `🔎 <b>На проверке</b>\n${title}\n${ids(t).length > 1 ? 'Исполнители' : 'Исполнитель'}: ${esc(who)}`));
    else if (old.status === 'review' && t.status === 'done') ids(t).forEach(id => put(id, `✅ <b>Принято</b>\n${title}`));
    else if (old.status === 'review' && t.status === 'progress' && (t.returns || 0) > (old.returns || 0)) {
      const why = [...cm].reverse().find(c => c.kind === 'return')?.text || '';
      ids(t).forEach(id => put(id, `↩️ <b>Вернули на доработку</b>\n${title}${why ? `\n«${esc(cut(why))}»` : ''}`));
    } else if (old.status === 'done') ids(t).forEach(id => put(id, `🔄 <b>Задачу открыли заново</b>\n${title}`));
  }
  const addedTo = op === 'INSERT' ? ids(t) : ids(t).filter(id => !ids(old || {}).includes(id));
  const due = t.due ? `\nСрок: ${fmt(t.due)}${t.priority === 'Срочно' ? ' · 🔥 срочно' : ''}` : t.priority === 'Срочно' ? '\n🔥 срочно' : '';
  addedTo.filter(id => id !== t.author).forEach(id => put(id, `📌 <b>Новая задача</b> от ${esc(name(t.author))}\n${title}${due}${ids(t).length > 1 ? `\nВместе с: ${esc(ids(t).filter(x => x !== id).map(name).join(', '))}` : ''}`));
  if (grew && last?.kind === 'comment') {
    new Set([...ids(t), t.author || '']).forEach(id => put(id, `💬 <b>${esc(name(last.by))}</b> · ${title}\n«${esc(cut(String(last.text)))}»`));
  }
  for (const [id, text] of out) await send(by(id), text);
}

async function onIdea(op: string, i: any, old: any) {
  const ps = await profiles();
  const title = esc(i.title || i.name || 'без названия');
  if (op === 'INSERT' && (!i.status || i.status === 'wait')) {
    for (const a of ps.filter(isAdmin)) if (a.id !== i.authorId) await send(a, `💡 <b>Новая идея ждёт решения</b>\n${title}\nАвтор: ${esc(i.author || '—')}`, '#/ideas');
  } else if (old && old.status !== i.status && (i.status === 'yes' || i.status === 'no') && i.authorId) {
    const ok = i.status === 'yes';
    await send(ps.find(p => p.id === i.authorId), `${ok ? '🟢 <b>Идею одобрили</b>' : '🔴 <b>Идею отклонили</b>'}\n${title}${i.reason ? `\nПричина: ${esc(cut(String(i.reason)))}` : ''}`, '#/ideas');
  }
}

// ——— расписание ———
async function digest(mode: string) {
  const ps = (await profiles()).filter(p => p.tgChat);
  if (!ps.length) return 0;
  const { data } = await db.from('records').select('data').eq('collection', 'tasks');
  const tasks = (data || []).map((r: any) => r.data as T);
  const { data: ideas } = await db.from('records').select('data').eq('collection', 'ideas');
  const waitingIdeas = (ideas || []).filter((r: any) => r.data.status === 'wait').length;
  const today = almatyToday();
  const line = (t: T) => `• ${esc(cut(t.title, 70))}${t.due ? ` — ${fmt(t.due)}` : ''}`;
  let n = 0;
  for (const p of ps) {
    const mine = tasks.filter(t => ids(t).includes(p.id) && (t.status === 'todo' || t.status === 'progress'));
    const late = mine.filter(t => t.due && t.due < today);
    const now = mine.filter(t => t.due === today);
    const tmr = mine.filter(t => t.due && dayDiff(t.due, today) === 1);
    const first = esc((p.name || '').split(' ')[0] || 'коллега');
    const review = isAdmin(p) ? tasks.filter(t => t.status === 'review') : [];
    let text = '';
    if (mode === 'daily') {
      if (!late.length && !now.length && !tmr.length && !review.length) continue;
      text = `☀️ <b>Доброе утро, ${first}!</b>`;
      if (late.length) text += `\n\n🔥 <b>Просрочено (${late.length})</b>\n${late.slice(0, 8).map(line).join('\n')}`;
      if (now.length) text += `\n\n⏰ <b>Срок сегодня</b>\n${now.map(line).join('\n')}`;
      if (tmr.length) text += `\n\n📅 <b>Срок завтра</b>\n${tmr.map(line).join('\n')}`;
      if (review.length) text += `\n\n🔎 <b>Ждут вашей проверки: ${review.length}</b>`;
    } else {
      const week = mine.filter(t => !t.due || dayDiff(t.due, today) <= 7).sort((a, b) => (a.due || '9') < (b.due || '9') ? -1 : 1);
      text = `📋 <b>Неделя, ${first}</b>\nВ работе: ${mine.length} · просрочено: ${late.length}`;
      if (week.length) text += `\n\n<b>Что на этой неделе</b>\n${week.slice(0, 10).map(line).join('\n')}${week.length > 10 ? `\n…и ещё ${week.length - 10}` : ''}`;
      else text += '\n\nНа неделю задач нет. Хорошее время для идей.';
      if (isAdmin(p)) text += `\n\n<b>Для вас:</b> на проверке ${review.length} · идей ждёт решения ${waitingIdeas}`;
    }
    await send(p, text); n++;
  }
  return n;
}

Deno.serve(async req => {
  if (!SECRET || req.headers.get('x-notify-secret') !== SECRET) return new Response('forbidden', { status: 403 });
  let b: any = {}; try { b = await req.json(); } catch { /* пустое тело */ }
  try {
    if (b.mode === 'daily' || b.mode === 'weekly') return Response.json({ sent: await digest(b.mode) });
    if (b.collection === 'tasks' && b.record) await onTask(b.type, b.record, b.old || null);
    else if (b.collection === 'ideas' && b.record) await onIdea(b.type, b.record, b.old || null);
    return Response.json({ ok: true });
  } catch (e) {
    console.error(e); return Response.json({ error: String(e) }, { status: 500 });
  }
});
