import { useState } from 'react';
import { personOf, useData } from '../store';
import { Tabs, TASK_TABS } from '../tabs';
import { Empty, Ic } from '../ui';
import { plural, assigneesOf, fmtDate, STATUS, STATUS_ORDER, hasAssignee, colorOf, daysBetween, isOverdue, onTime } from '../tasklib';
import { Person } from './Tasks';

const fmtD = n => (n == null || isNaN(n) ? '—' : n < 1 ? '< 1 дн.' : n.toFixed(1).replace('.0', '') + ' дн.');
const pct = (a, b) => (b ? Math.round(a / b * 100) + '%' : '—');

export function stats(tasks, from) {
  // открытые задачи считаем всегда: старая просрочка не должна исчезать из-за выбранного периода
  const inP = t => !from || t.status !== 'done' || new Date(t.createdAt || 0) >= from || (t.acceptedAt && new Date(t.acceptedAt) >= from);
  const all = tasks.filter(inP);
  const done = all.filter(t => t.status === 'done');
  const durs = done.filter(t => t.acceptedAt && t.createdAt).map(t => daysBetween(t.createdAt, t.acceptedAt));
  const withDue = done.filter(t => t.due);
  return {
    total: all.length, done: done.length,
    open: all.filter(t => t.status !== 'done').length,
    review: all.filter(t => t.status === 'review').length,
    overdue: all.filter(isOverdue).length,
    returns: all.reduce((a, t) => a + (t.returns || 0), 0),
    avg: durs.length ? durs.reduce((a, b) => a + b, 0) / durs.length : null,
    onTime: withDue.length ? withDue.filter(onTime).length / withDue.length : null, onTimeN: withDue.length
  };
}

export default function Analytics() {
  const { data, flash } = useData();
  const [per, setPer] = useState('30');
  const from = per === 'all' ? null : new Date(Date.now() - Number(per) * 864e5);
  const s = stats(data.tasks, from);
  const people = data.profiles.map(p => ({ p, ...stats(data.tasks.filter(t => hasAssignee(t, p.id)), from), ideas: data.ideas.filter(i => i.authorId === p.id || (!i.authorId && i.author === p.name)).length }))
    .sort((a, b) => b.done - a.done || b.total - a.total);
  const maxDone = Math.max(1, ...people.map(x => x.total));
  // выполнено по неделям (8 недель)
  const weeks = [...Array(8)].map((_, i) => {
    const end = new Date(); end.setHours(23, 59, 59); end.setDate(end.getDate() - (7 - i) * 7 + 0);
    const start = new Date(end); start.setDate(start.getDate() - 7);
    const n = data.tasks.filter(t => t.acceptedAt && new Date(t.acceptedAt) > start && new Date(t.acceptedAt) <= end).length;
    return { n, label: new Date(+start + 864e5).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }) };
  });
  const wMax = Math.max(1, ...weeks.map(w => w.n));
  const byStatus = STATUS_ORDER.map(k => ({ k, n: data.tasks.filter(t => t.status === k && (!from || new Date(t.createdAt || 0) >= from || t.status !== 'done')).length }));
  const bsTotal = byStatus.reduce((a, b) => a + b.n, 0) || 1;
  const ideas = { wait: data.ideas.filter(i => i.status === 'wait').length, yes: data.ideas.filter(i => i.status === 'yes').length, no: data.ideas.filter(i => i.status === 'no').length };
  const K = [
    ['Выполнено', s.done, 'thumb', '#12B76A', 'принято директором'], ['В работе', s.open, 'clock', '#2E90FA', `из них на проверке: ${s.review}`],
    ['Просрочено', s.overdue, 'alert', '#F04438', 'сейчас открыты после срока'], ['В срок', s.onTime == null ? '—' : Math.round(s.onTime * 100) + '%', 'calendar', '#7A5AF8', `из ${s.onTimeN} задач со сроком`],
    ['Средний срок', fmtD(s.avg), 'trend', '#F79009', 'от постановки до приёма'], ['Возвраты', s.returns, 'arrow', '#EE46BC', 'раз отправляли на доработку']
  ];
  const report = () => {
    const names = t => assigneesOf(t).map(id => personOf(data, id)?.name).filter(Boolean).join(', ') || 'без исполнителя';
    const done = data.tasks.filter(t => t.status === 'done' && t.acceptedAt && (!from || new Date(t.acceptedAt) >= from));
    const late = data.tasks.filter(isOverdue), rev = data.tasks.filter(t => t.status === 'review');
    const sec = (h, l, f) => (l.length ? [``, h + ' (' + l.length + ')', ...l.slice(0, 20).map(f), ...(l.length > 20 ? ['…и ещё ' + (l.length - 20)] : [])] : []);
    return [
      'Отчёт отдела маркетинга' + (per === 'all' ? ' за всё время' : ' за ' + per + ' ' + plural(Number(per), 'день', 'дня', 'дней')) + ', на ' + new Date().toLocaleDateString('ru-RU'),
      `Выполнено: ${done.length} · в работе: ${s.open} · на проверке: ${rev.length} · просрочено: ${late.length}` + (s.onTime == null ? '' : ` · в срок: ${Math.round(s.onTime * 100)}%`),
      ...sec('Сделали', done, t => `• ${t.title} — ${names(t)}`),
      ...sec('Просрочено', late, t => `• ${t.title} — ${names(t)}, срок был ${fmtDate(t.due)}`),
      ...sec('Ждут проверки', rev, t => `• ${t.title} — ${names(t)}`),
      ...(ideas.wait ? ['', 'Идей ждут решения: ' + ideas.wait] : [])
    ].join('\n');
  };
  return (
    <main className="page">
      <div className="head"><h1>Аналитика</h1><Tabs items={TASK_TABS} /></div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {[['7', '7 дней'], ['30', '30 дней'], ['90', '3 месяца'], ['all', 'Всё время']].map(([k, l]) => <button key={k} className={'filter' + (per === k ? ' on' : '')} onClick={() => setPer(k)}>{l}</button>)}
        <button className="btn ghost sm" style={{ marginLeft: 'auto' }} onClick={() => navigator.clipboard.writeText(report()).then(() => flash('Отчёт скопирован — вставьте его в чат или письмо'), () => flash('Браузер не дал скопировать отчёт'))}>Скопировать отчёт</button>
      </div>
      <section className="grid kpi" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
        {K.map(([l, v, icon, c, sub]) => (
          <div key={l} className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <Ic name={icon} color={c} size={40} invertOnDark={l !== 'Просрочено' || !v} />
            <div><div style={{ fontSize: 30, fontWeight: 700, lineHeight: 1 }}>{v}</div><div style={{ fontWeight: 700, marginTop: 6 }}>{l}</div><div className="small muted">{sub}</div></div>
          </div>
        ))}
      </section>

      <section className="card pad">
        <h2 style={{ fontSize: 20, fontWeight: 700 }}>Продуктивность команды</h2>
        {people.length ? (
          <div style={{ overflowX: 'auto', marginTop: 14 }}>
            <table className="tbl">
              <thead><tr><th>Сотрудник</th><th style={{ minWidth: 180 }}>Задачи</th><th>Выполнено</th><th>В работе</th><th>Просрочено</th><th>В срок</th><th>Ср. срок</th><th>Возвраты</th><th>Идеи</th></tr></thead>
              <tbody>
                {people.map(x => (
                  <tr key={x.p.id}>
                    <td><Person p={x.p} sub /></td>
                    <td>
                      <div style={{ display: 'flex', height: 12, borderRadius: 6, overflow: 'hidden', background: 'var(--chip)', width: Math.max(8, x.total / maxDone * 100) + '%' }}>
                        <span style={{ width: pct(x.done, x.total), background: '#12B76A' }} /><span style={{ width: pct(x.open - x.overdue, x.total), background: '#2E90FA' }} /><span style={{ width: pct(x.overdue, x.total), background: '#F04438' }} />
                      </div>
                      <span className="small muted">{x.total} всего</span>
                    </td>
                    <td><b>{x.done}</b></td><td>{x.open}</td><td style={{ color: x.overdue ? '#D92D20' : undefined, fontWeight: x.overdue ? 800 : 400 }}>{x.overdue}</td>
                    <td>{x.onTime == null ? '—' : Math.round(x.onTime * 100) + '%'}</td><td>{fmtD(x.avg)}</td><td>{x.returns}</td><td>{x.ideas}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="small muted" style={{ display: 'flex', gap: 14, marginTop: 10, flexWrap: 'wrap' }}><span><span className="dot" style={{ background: '#12B76A' }} /> выполнено</span><span><span className="dot" style={{ background: '#2E90FA' }} /> в работе</span><span><span className="dot" style={{ background: '#F04438' }} /> просрочено</span></div>
          </div>
        ) : <Empty>Пока никто не зарегистрировался</Empty>}
      </section>

      <section className="row-flex" style={{ alignItems: 'stretch' }}>
        <div className="card pad" style={{ flex: '999 1 480px', minWidth: 0 }}>
          <h2 style={{ fontSize: 20, fontWeight: 700 }}>Выполнено по неделям</h2>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 180, marginTop: 18 }}>
            {weeks.map((w, i) => (
              <div key={i} style={{ flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, height: '100%', justifyContent: 'flex-end' }}>
                <b className="small">{w.n || ''}</b>
                <span style={{ width: '100%', maxWidth: 48, height: Math.max(4, w.n / wMax * 130), background: i === 7 ? '#12B76A' : '#A6F4C5', borderRadius: 8 }} />
                <span style={{ fontSize: 11, color: 'var(--mute)', whiteSpace: 'nowrap', maxWidth: '100%', overflow: 'hidden', textOverflow: 'clip' }}>{w.label}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="card pad" style={{ flex: '1 1 300px' }}>
          <h2 style={{ fontSize: 20, fontWeight: 700 }}>Сейчас по статусам</h2>
          <div style={{ display: 'flex', height: 16, borderRadius: 8, overflow: 'hidden', marginTop: 18 }}>{byStatus.map(b => <span key={b.k} style={{ width: b.n / bsTotal * 100 + '%', background: STATUS[b.k].dot }} />)}</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 14 }}>{byStatus.map(b => <div key={b.k} style={{ display: 'flex', justifyContent: 'space-between' }}><span><span className="dot" style={{ background: STATUS[b.k].dot }} /> {STATUS[b.k].l}</span><b>{b.n}</b></div>)}</div>
          <h2 style={{ fontSize: 20, fontWeight: 700, marginTop: 22 }}>Идеи</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Ждут решения</span><b>{ideas.wait}</b></div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Согласовано</span><b style={{ color: '#079455' }}>{ideas.yes}</b></div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Отказано</span><b style={{ color: '#D92D20' }}>{ideas.no}</b></div>
          </div>
        </div>
      </section>
      <p className="note">«В срок» — задача сдана на проверку не позже срока. «Средний срок» — от постановки задачи до приёма директором. Открытые и просроченные задачи показаны все, выполненные — за выбранный период.</p>
    </main>
  );
}

export const personColor = colorOf;
