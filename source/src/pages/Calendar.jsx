import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useData } from '../store';
import { Tabs, TASK_TABS } from '../tabs';
import { STATUS, byUrgency, hasAssignee, isOverdue } from '../tasklib';
import { TaskCard, useTaskModals } from './Tasks';

const WD = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const key = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const parse = k => new Date(k + 'T12:00:00');

export default function Calendar() {
  const { data, me } = useData();
  const { openTask, newTask, modals } = useTaskModals();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const todayK = key(new Date());
  const from = /^\d{4}-\d{2}-\d{2}$/.test(sp.get('d') || '') ? sp.get('d') : todayK; // день, выбранный на главной
  const [cur, setCur] = useState(() => { const d = parse(from); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [scope, setScope] = useState('mine');
  const [sel, setSel] = useState(from);

  const tasks = useMemo(() => data.tasks.filter(t => scope === 'all' || hasAssignee(t, me.id)), [data.tasks, scope, me.id]);
  const byDay = useMemo(() => {
    const m = {};
    tasks.filter(t => t.due).forEach(t => { (m[t.due] = m[t.due] || []).push(t); });
    Object.values(m).forEach(l => l.sort(byUrgency));
    return m;
  }, [tasks]);
  const posts = useMemo(() => { const m = {}; data.plan.filter(p => p.date && (scope === 'all' || !p.who || p.who === me.id)).forEach(p => { (m[p.date] = m[p.date] || []).push(p); }); return m; }, [data.plan, scope, me.id]);
  const undated = tasks.filter(t => !t.due && t.status !== 'done').sort(byUrgency);

  // сетка: с понедельника недели, где начинается месяц, до воскресенья недели, где он заканчивается
  const days = useMemo(() => {
    const first = new Date(cur.getFullYear(), cur.getMonth(), 1);
    const start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7));
    const last = new Date(cur.getFullYear(), cur.getMonth() + 1, 0);
    const weeks = Math.ceil((((first.getDay() + 6) % 7) + last.getDate()) / 7);
    return Array.from({ length: weeks * 7 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  }, [cur]);
  const shift = n => setCur(c => new Date(c.getFullYear(), c.getMonth() + n, 1));
  const goToday = () => { const d = new Date(); setCur(new Date(d.getFullYear(), d.getMonth(), 1)); setSel(todayK); };
  const selList = byDay[sel] || [];
  const selDate = parse(sel);
  const selTitle0 = selDate.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
  const selTitle = selTitle0[0].toUpperCase() + selTitle0.slice(1);
  const monthCount = tasks.filter(t => t.due && t.due.startsWith(key(cur).slice(0, 7))).length;

  return (
    <main className="page">
      <div className="head">
        <div><h1>Календарь</h1><p>Сроки задач и публикации. Нажмите на день, чтобы увидеть подробности.</p></div>
        <Tabs items={TASK_TABS} />
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <button className="round" style={{ width: 40, height: 40 }} aria-label="Предыдущий месяц" onClick={() => shift(-1)}><b style={{ color: 'var(--onT)', fontSize: 18 }}>‹</b></button>
        <h2 style={{ fontSize: 22, fontWeight: 700, minWidth: 190, textAlign: 'center', textTransform: 'capitalize' }}>{MONTHS[cur.getMonth()]} {cur.getFullYear()}</h2>
        <button className="round" style={{ width: 40, height: 40 }} aria-label="Следующий месяц" onClick={() => shift(1)}><b style={{ color: 'var(--onT)', fontSize: 18 }}>›</b></button>
        <button className="btn ghost sm" onClick={goToday}>Сегодня</button>
        <span style={{ flex: 1 }} />
        <button className={'filter' + (scope === 'mine' ? ' on' : '')} onClick={() => setScope('mine')}>Мои</button>
        <button className={'filter' + (scope === 'all' ? ' on' : '')} onClick={() => setScope('all')}>Все</button>
      </div>
      <section className="card" style={{ padding: 12 }}>
        <div className="cal" role="grid" aria-label={'Календарь, ' + MONTHS[cur.getMonth()]}>
          {WD.map(w => <div key={w} className="cal-h">{w}</div>)}
          {days.map(d => {
            const k = key(d), list = byDay[k] || [], pub = posts[k] || [], out = d.getMonth() !== cur.getMonth(), we = d.getDay() === 0 || d.getDay() === 6;
            return (
              <div key={k} role="gridcell" tabIndex={0} aria-label={d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }) + ', задач: ' + list.length + ', публикаций: ' + pub.length}
                className={'cal-d' + (out ? ' out' : '') + (we ? ' we' : '') + (k === todayK ? ' today' : '') + (k === sel ? ' sel' : '')}
                onClick={() => setSel(k)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSel(k); } }}>
                <span className="n">{d.getDate()}</span>
                <span className="cal-list">
                  {list.slice(0, 3).map(t => (
                    <button type="button" key={t.id} className="cal-chip" title={t.title} onClick={e => { e.stopPropagation(); openTask(t); }} style={isOverdue(t) ? { background: '#FEE4E2', color: '#912018' } : t.status === 'done' ? { opacity: .55 } : null}>
                      <i style={{ background: isOverdue(t) ? '#F04438' : STATUS[t.status]?.dot }} /><span className="t" style={t.status === 'done' ? { textDecoration: 'line-through' } : null}>{t.title}</span>
                    </button>
                  ))}
                  {pub.slice(0, 2).map(p => <button type="button" key={p.id} className="cal-chip pub" title={'Публикация: ' + p.title} onClick={e => { e.stopPropagation(); nav('/content/plan?p=' + p.id); }}><i /><span className="t">{p.title}</span></button>)}
                  {list.length + pub.length > Math.min(3, list.length) + Math.min(2, pub.length) && <span className="cal-more">+{list.length + pub.length - Math.min(3, list.length) - Math.min(2, pub.length)}</span>}
                </span>
              </div>
            );
          })}
        </div>
      </section>
      <div className="small muted" style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        {Object.values(STATUS).map(s => <span key={s.l} style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><i className="dot" style={{ background: s.dot }} />{s.l}</span>)}
        <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><i className="dot" style={{ background: '#F04438' }} />Просрочено</span>
        <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><i className="dot ring" />Публикация</span>
        <span style={{ marginLeft: 'auto' }}>В этом месяце со сроком: {monthCount}</span>
      </div>

      <section className="card pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <h2 style={{ fontSize: 20, fontWeight: 700 }}>{selTitle}</h2>
          <span className="muted small" style={{ fontWeight: 700 }}>{[selList.length && 'задач: ' + selList.length, (posts[sel] || []).length && 'публикаций: ' + posts[sel].length].filter(Boolean).join(', ') || 'свободно'}</span>
          <button className="btn sm" style={{ marginLeft: 'auto' }} onClick={() => newTask({ due: sel })}>+ Задача на этот день</button>
        </div>
        {selList.length > 0 && <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 260px), 1fr))', gap: 10 }}>
          {selList.map(t => <TaskCard key={t.id} t={t} onOpen={openTask} compact />)}
        </div>}
        {(posts[sel] || []).map(p => <Link key={p.id} to={'/content/plan?p=' + p.id} className="day-pub"><i className="dot ring" /><b>{p.title}</b><span className="small muted">{p.channel}, {p.status.toLowerCase()}</span></Link>)}
      </section>

      {undated.length > 0 && (
        <section className="card pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 style={{ fontSize: 18, fontWeight: 700 }}>Без срока · {undated.length}</h2>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 260px), 1fr))', gap: 10 }}>
            {undated.slice(0, 9).map(t => <TaskCard key={t.id} t={t} onOpen={openTask} compact />)}
          </div>
          {undated.length > 9 && <span className="small muted">…и ещё {undated.length - 9}. Все — на вкладке «Доска».</span>}
        </section>
      )}
      {modals}
    </main>
  );
}
