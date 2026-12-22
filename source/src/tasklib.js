// Общие правила для задач

export const STATUS = {
  todo: { l: 'Новая', bg: '#F2F4F7', fg: '#344054', dot: '#98A2B3' },
  progress: { l: 'В работе', bg: '#D1E9FF', fg: '#194185', dot: '#2E90FA' },
  review: { l: 'На проверке', bg: '#FEF0C7', fg: '#93370D', dot: '#F79009' },
  done: { l: 'Выполнено', bg: '#DCFAE6', fg: '#05603A', dot: '#12B76A' }
};
export const STATUS_ORDER = ['todo', 'progress', 'review', 'done'];
export const PRIORITY = ['Обычный', 'Срочно'];

const day = d => new Date(d + 'T23:59:59');
export const onTime = t => !t.due || !!(t.doneAt && new Date(t.doneAt) <= day(t.due));
// Сдал вовремя и ждёт проверки — это уже не просрочка исполнителя
export const isOverdue = t => !!t.due && t.status !== 'done' && day(t.due) < new Date() && !(t.status === 'review' && onTime(t));
export const plural = (n, one, few, many) => { const a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? many : b === 1 ? one : b > 1 && b < 5 ? few : many; };
export const fmtDate = iso => (iso ? new Date(iso.length === 10 ? iso + 'T12:00:00' : iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }) : '');
export const daysBetween = (a, b) => (new Date(b) - new Date(a)) / 864e5;
export const dueLabel = t => {
  if (!t.due) return '';
  const d = Math.ceil((day(t.due) - new Date()) / 864e5) - 1;
  if (t.status === 'done') return 'срок ' + fmtDate(t.due);
  if (t.status === 'review' && onTime(t)) return 'сдана в срок';
  if (d < 0) return 'просрочено на ' + -d + ' дн.';
  if (d === 0) return 'срок сегодня';
  if (d === 1) return 'срок завтра';
  return 'срок ' + fmtDate(t.due);
};
// по срочности: просроченные, затем ближайшие сроки, затем без срока
export const byUrgency = (a, b) => (isOverdue(b) - isOverdue(a)) || ((b.priority === 'Срочно') - (a.priority === 'Срочно')) || ((a.due || '9999') < (b.due || '9999') ? -1 : (a.due || '9999') > (b.due || '9999') ? 1 : 0);
// Выполненные: сначала те, что приняли последними
export const byDone = (a, b) => ((a.acceptedAt || a.doneAt || a.createdAt || '') < (b.acceptedAt || b.doneAt || b.createdAt || '') ? 1 : -1);
export const REPEAT = { '': 'Не повторять', week: 'Каждую неделю', month: 'Каждый месяц' };
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
// Следующий срок повторяющейся задачи: от старого срока, но всегда в будущем
export function nextDue(due, repeat, now = new Date()) {
  const from = due ? new Date(due + 'T12:00:00') : new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  for (let i = 1; i < 600; i++) {
    let d;
    if (repeat === 'week') { d = new Date(from); d.setDate(d.getDate() + 7 * i); }
    else { const last = new Date(from.getFullYear(), from.getMonth() + i + 1, 0).getDate(); d = new Date(from.getFullYear(), from.getMonth() + i, Math.min(from.getDate(), last), 12); }
    if (ymd(d) > ymd(now)) return ymd(d);
  }
  return '';
}
// Срок акции записан текстом «31.12.2026»: сколько дней осталось (null — даты нет)
export function daysLeft(until, now = new Date()) {
  const m = String(until || '').match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/); if (!m) return null;
  return Math.round((new Date(+m[3], m[2] - 1, +m[1]) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
}
export const newId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const safeUrl = u => { const s = String(u || '').trim(); return !s ? '' : /^https?:\/\//i.test(s) ? s : /^[a-z][a-z0-9+.-]*:/i.test(s) ? '' : 'https://' + s; };
// Исполнители задачи: новый формат — массив assignees, старый — одно поле assignee
export const assigneesOf = t => (Array.isArray(t?.assignees) && t.assignees.length ? t.assignees : t?.assignee ? [t.assignee] : []);
export const hasAssignee = (t, id) => assigneesOf(t).includes(id);
// Связь задачи с идеей, креативом или оффером: task.link = { type, id, title }
export const LINKS = {
  idea: { l: 'Идея', collection: 'ideas', to: x => '/ideas?i=' + x.id, title: x => x.title },
  creative: { l: 'Креатив', collection: 'creatives', to: x => '/content/creatives?c=' + x.id, title: x => x.name },
  test: { l: 'Тест', collection: 'tests', to: x => '/content/tests?x=' + x.id, title: x => x.title },
  ad: { l: 'Реклама конкурента', collection: 'compAds', to: x => '/competitors/ads?a=' + x.id, title: x => x.title },
  plan: { l: 'Публикация', collection: 'plan', to: x => '/content/plan?p=' + x.id, title: x => x.title },
  offer: { l: 'Оффер', collection: 'offers', to: x => '/offers?o=' + x.id, title: x => x.t }
};
export const linkOf = (data, t) => {
  const k = LINKS[t?.link?.type];
  if (!k) return null;
  const item = (data[k.collection] || []).find(x => x.id === t.link.id);
  return { type: t.link.type, l: k.l, item, title: item ? k.title(item) : (t.link.title || 'удалено'), to: item ? k.to(item) : null };
};
export const initials = n => (n || '?').trim().split(/\s+/).map(s => s[0]).slice(0, 2).join('').toUpperCase();
const PAL = ['#155EEF', '#7A5AF8', '#EE46BC', '#F79009', '#12B76A', '#06AED4', '#D92D20'];
export const colorOf = id => PAL[[...String(id || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % PAL.length];
