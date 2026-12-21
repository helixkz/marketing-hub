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
export const isOverdue = t => t.due && t.status !== 'done' && day(t.due) < new Date();
export const onTime = t => !t.due || (t.doneAt && new Date(t.doneAt) <= day(t.due));
export const fmtDate = iso => (iso ? new Date(iso.length === 10 ? iso + 'T12:00:00' : iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }) : '');
export const daysBetween = (a, b) => (new Date(b) - new Date(a)) / 864e5;
export const dueLabel = t => {
  if (!t.due) return '';
  const d = Math.ceil((day(t.due) - new Date()) / 864e5) - 1;
  if (t.status === 'done') return 'срок ' + fmtDate(t.due);
  if (d < 0) return 'просрочено на ' + -d + ' дн.';
  if (d === 0) return 'срок сегодня';
  if (d === 1) return 'срок завтра';
  return 'срок ' + fmtDate(t.due);
};
// по срочности: просроченные, затем ближайшие сроки, затем без срока
export const byUrgency = (a, b) => (isOverdue(b) - isOverdue(a)) || ((b.priority === 'Срочно') - (a.priority === 'Срочно')) || ((a.due || '9999') < (b.due || '9999') ? -1 : (a.due || '9999') > (b.due || '9999') ? 1 : 0);
// Исполнители задачи: новый формат — массив assignees, старый — одно поле assignee
export const assigneesOf = t => (Array.isArray(t?.assignees) && t.assignees.length ? t.assignees : t?.assignee ? [t.assignee] : []);
export const hasAssignee = (t, id) => assigneesOf(t).includes(id);
// Связь задачи с идеей, креативом или оффером: task.link = { type, id, title }
export const LINKS = {
  idea: { l: 'Идея', collection: 'ideas', to: () => '/ideas', title: x => x.title },
  creative: { l: 'Креатив', collection: 'creatives', to: x => '/content/creatives?c=' + x.id, title: x => x.name },
  offer: { l: 'Оффер', collection: 'offers', to: () => '/offers', title: x => x.t }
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
