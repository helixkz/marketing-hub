import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../store';
import { Empty, Modal, Pill } from '../ui';
import { byDone, plural, STATUS, STATUS_ORDER, hasAssignee, byUrgency, fmtDate, isOverdue } from '../tasklib';
import { stats } from './Analytics';
import { PersonPic, TaskCard, useTaskModals } from './Tasks';

const fmtD = n => (n == null || isNaN(n) ? '—' : n < 1 ? '< 1 дн.' : n.toFixed(1).replace('.0', '') + ' дн.');
const pctTxt = v => (v == null ? '—' : Math.round(v * 100) + '%');

// Оценка продуктивности для цвета карточки: просрочки и возвраты тянут вниз
function mood(s) {
  if (!s.total) return { t: 'Нет задач за период', c: '#98A2B3' };
  if (s.overdue >= 2 || (s.onTime != null && s.onTime < 0.6)) return { t: 'Нужно внимание', c: '#F04438' };
  if (s.overdue === 1 || s.returns >= 2) return { t: 'Есть риски', c: '#F79009' };
  return { t: 'Всё по плану', c: '#12B76A' };
}

export default function Team() {
  const { data, isAdmin, me } = useData();
  const [per, setPer] = useState('30');
  const [open, setOpen] = useState(null);
  const { openTask, newTask, modals } = useTaskModals();
  if (!isAdmin) return <main className="page"><Empty>Раздел «Команда» доступен директору по маркетингу.</Empty></main>;
  const from = per === 'all' ? null : new Date(Date.now() - Number(per) * 864e5);
  const team = data.profiles.map(p => {
    const mine = data.tasks.filter(t => hasAssignee(t, p.id));
    const s = stats(mine, from);
    return { p, s, mood: mood(s), active: mine.filter(t => t.status !== 'done').sort(byUrgency), ideas: data.ideas.filter(i => i.authorId === p.id || (!i.authorId && i.author === p.name)) };
  }).sort((a, b) => (a.p.id === me.id) - (b.p.id === me.id) || b.s.done - a.s.done);
  const sel = team.find(x => x.p.id === open);
  const totalDone = team.reduce((a, x) => a + x.s.done, 0), totalOver = team.reduce((a, x) => a + x.s.overdue, 0), totalOpen = team.reduce((a, x) => a + x.s.open, 0);

  return (
    <main className="page">
      <div className="head">
        <div><h1>Моя команда</h1><p>{team.length} {plural(team.length, 'человек', 'человека', 'человек')} · выполнено {totalDone} · в работе {totalOpen} · просрочено {totalOver}</p></div>
        <Link to="/tasks/analytics" className="btn ghost">Аналитика</Link>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {[['7', '7 дней'], ['30', '30 дней'], ['90', '3 месяца'], ['all', 'Всё время']].map(([k, l]) => <button key={k} className={'filter' + (per === k ? ' on' : '')} onClick={() => setPer(k)}>{l}</button>)}
      </div>

      <section className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 330px), 1fr))', gap: 16 }}>
        {team.map(({ p, s, mood: m, active, ideas }) => (
          <article key={p.id} className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14, borderTop: `5px solid ${m.c}` }}>
            <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
              <PersonPic p={p} size={64} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <b style={{ fontSize: 18, display: 'block' }}>{p.name}{p.id === me.id && <span className="muted" style={{ fontWeight: 600 }}> · вы</span>}</b>
                <div className="small muted">{p.role}</div>
                <Pill bg="var(--chip)" fg={m.c} dot={m.c} style={{ marginTop: 6 }}>{m.t}</Pill>
              </div>
            </div>
            <div className="grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {[['Выполнено', s.done, '#079455'], ['В работе', s.open, 'var(--ink)'], ['Просрочено', s.overdue, s.overdue ? '#D92D20' : 'var(--ink)'], ['В срок', pctTxt(s.onTime), 'var(--ink)'], ['Ср. срок', fmtD(s.avg), 'var(--ink)'], ['Возвраты', s.returns, s.returns ? '#DC6803' : 'var(--ink)']].map(([l, v, c]) => (
                <div key={l} style={{ background: 'var(--chip)', borderRadius: 12, padding: '8px 10px' }}><div style={{ fontSize: 19, fontWeight: 700, color: c }}>{v}</div><div style={{ fontSize: 11.5, color: 'var(--mute)', fontWeight: 700 }}>{l}</div></div>
              ))}
            </div>
            <div>
              <div className="small muted" style={{ fontWeight: 700, marginBottom: 6 }}>Сейчас в работе</div>
              {active.length ? active.slice(0, 3).map(t => (
                <button key={t.id} onClick={() => openTask(t)} style={{ display: 'flex', gap: 8, alignItems: 'center', width: '100%', background: 'none', border: 0, padding: '5px 0', textAlign: 'left', cursor: 'pointer' }}>
                  <span className="dot" style={{ background: STATUS[t.status].dot }} />
                  <span style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.title}</span>
                  {t.due && <span className="small" style={{ fontWeight: 700, color: isOverdue(t) ? '#D92D20' : 'var(--mute)', flex: 'none' }}>{fmtDate(t.due)}</span>}
                </button>
              )) : <span className="small muted">Открытых задач нет</span>}
              {active.length > 3 && <span className="small muted">и ещё {active.length - 3}</span>}
            </div>
            <div className="small muted">Идей подано: <b style={{ color: 'var(--ink)' }}>{ideas.length}</b>{ideas.length > 0 && <> · согласовано {ideas.filter(i => i.status === 'yes').length}</>}</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 'auto' }}>
              <button className="btn sm" onClick={() => newTask({ assignees: [p.id] })}>+ Поставить задачу</button>
              <button className="btn ghost sm" onClick={() => setOpen(p.id)}>Все задачи</button>
            </div>
          </article>
        ))}
        {!team.length && <Empty>Сотрудники появятся здесь, когда зарегистрируются на сайте</Empty>}
      </section>
      <p className="note">Цвет полоски сверху: зелёный — всё по плану, жёлтый — одна просрочка или частые возвраты, красный — две и больше просрочки или меньше 60% задач в срок.</p>

      {sel && (
        <Modal title={sel.p.name + ' · задачи'} onClose={() => setOpen(null)} wide>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {STATUS_ORDER.map(st => {
              const items = data.tasks.filter(t => hasAssignee(t, sel.p.id) && t.status === st).sort(st === 'done' ? byDone : byUrgency);
              return (
                <div key={st}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}><span className="dot" style={{ background: STATUS[st].dot, width: 10, height: 10 }} /><b>{STATUS[st].l}</b><span className="small muted">{items.length}</span></div>
                  {items.length ? <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 240px), 1fr))', gap: 8 }}>{(st === 'done' ? items.slice(0, 12) : items).map(t => <TaskCard key={t.id} t={t} onOpen={x => { setOpen(null); openTask(x); }} />)}</div> : <span className="small muted">—</span>}
                </div>
              );
            })}
          </div>
        </Modal>
      )}
      {modals}
    </main>
  );
}
