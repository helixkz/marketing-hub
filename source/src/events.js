// Лента событий: что произошло с моими задачами и идеями. Собирается из уже существующих записей,
// отдельная таблица не нужна. Прочитанное хранится в профиле (seen), поэтому совпадает на телефоне и компьютере.
import { hasAssignee } from './tasklib';

const day = 864e5;
export const seenAt = me => me?.seen || new Date(Date.now() - 3 * day).toISOString();

export function eventsFor(data, me, isAdmin) {
  const out = [], name = id => data.profiles.find(p => p.id === id)?.name || 'Коллега';
  const since = new Date(Date.now() - 30 * day).toISOString();
  data.tasks.forEach(t => {
    const mine = hasAssignee(t, me.id), author = t.author === me.id;
    (t.comments || []).forEach((c, i) => {
      if (!c.at || c.at < since || c.by === me.id) return;
      const called = (c.to || []).includes(me.id);
      let say = '';
      if (c.kind === 'comment') { if (called) say = 'упоминает вас'; else if (mine || author) say = 'пишет'; }
      else if (c.kind === 'return') { if (mine) say = 'возвращает на доработку'; }
      else if (i === 0 && /создал/.test(c.text)) { if (mine) say = 'ставит вам задачу'; }
      else if (/проверк/.test(c.text)) { if (author || isAdmin) say = 'сдаёт на проверку'; }
      else if (/принял/.test(c.text)) { if (mine) say = 'принимает работу'; }
      else if (mine || author) say = c.text.replace('взял(а)', 'берёт').replace('открыл(а)', 'открывает');
      if (say) out.push({ id: t.id + i, at: c.at, by: c.by, who: name(c.by), say, title: t.title, text: c.kind === 'log' ? '' : c.text || (c.img ? 'Картинка' : ''), to: '/tasks?t=' + t.id, hot: called || c.kind === 'return' });
    });
  });
  data.ideas.forEach(i => {
    if (isAdmin && i.at && i.at > since && i.authorId !== me.id) out.push({ id: i.id, at: i.at, by: i.authorId, who: i.author, say: 'предлагает идею', title: i.title, to: '/ideas?i=' + i.id });
    if (i.authorId === me.id && i.decidedOn && i.decidedOn > since && i.decidedBy !== me.name && i.status !== 'wait') out.push({ id: i.id + 'd', at: i.decidedOn, by: i.deciderId, who: i.decidedBy, say: i.status === 'yes' ? 'согласует вашу идею' : 'отклоняет вашу идею', title: i.title, text: i.reason, to: '/ideas?i=' + i.id });
  });
  return out.sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 60);
}

export function ago(iso) {
  const m = Math.round((Date.now() - new Date(iso)) / 6e4);
  if (m < 1) return 'только что'; if (m < 60) return m + ' мин назад'; if (m < 60 * 24) return Math.round(m / 60) + ' ч назад';
  return new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}
