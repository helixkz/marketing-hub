import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useData } from '../store';
import { Avatar, Ic, useOutside } from '../ui';
import { byUrgency, hasAssignee, isOverdue } from '../tasklib';
import { TaskCard, useTaskModals } from './Tasks';
import { stats } from './Analytics';

export default function Home() {
  const { data, me, isAdmin } = useData();
  const nav = useNavigate();
  const { openTask, newTask, modals } = useTaskModals();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useOutside(box, () => setOpen(false));
  const { segments, matrix, competitors, offers, ideas } = data;

  const tiles = [
    { n: segments.length, label: 'Аудитории', sub: `сегментов · ${segments.filter(s => s.conf).length} подтверждён`, icon: 'users', c: '#12B76A', to: '/audiences/segments' },
    { n: matrix.length, label: 'Контент', sub: `клеток матрицы: ${segments.length} сегментов × ${data.stages.length} этапа`, icon: 'film', c: '#2E90FA', to: '/content/matrix' },
    { n: competitors.length, label: 'Конкуренты', sub: 'лабораторий и клиник с ценами', icon: 'radar', c: '#F79009', to: '/competitors' },
    { n: offers.length, label: 'Офферы', sub: `реальных предложений · ${offers.filter(o => o.type === 'Акция').length} акций`, icon: 'tag', c: '#9E77ED', to: '/offers' },
    { n: data.creatives.length, label: 'Креативы', sub: 'в рейтинге по цене переписки', icon: 'star', c: '#EE46BC', to: '/content/creatives' }
  ];

  // Поиск по всем разделам
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (s.length < 2) return [];
    const has = (...xs) => xs.flat(3).filter(Boolean).map(x => (typeof x === 'object' ? Object.values(x).join(' ') : String(x))).join(' ').toLowerCase().includes(s);
    const out = [];
    segments.forEach(x => has(x.name, x.full, x.want, x.fear, x.pains, x.ch, x.offer, x.objections) && out.push({ t: x.full, k: 'Аудитория', icon: 'users', c: x.color, to: '/audiences/' + x.id }));
    data.hooks.forEach(x => has(x.name, x.formula, x.ex, x.when) && out.push({ t: 'Хук «' + x.name + '»: ' + x.ex, k: 'Хук', icon: x.icon, c: x.color, to: '/content/hooks' }));
    matrix.forEach(x => has(x.ex, x.hook) && out.push({ t: x.ex, k: 'Матрица контента', icon: 'film', c: '#2E90FA', to: '/content/matrix?cell=' + x.id }));
    offers.forEach(x => has(x.t, x.price, x.type, x.note) && out.push({ t: x.t + ' — ' + x.price, k: 'Оффер', icon: x.icon, c: x.color, to: '/offers' }));
    competitors.forEach(x => has(x.name, x.who, x.offers, x.strong, x.weak, x.chance) && out.push({ t: x.name, k: 'Конкурент', icon: 'radar', c: x.color, to: '/competitors?c=' + x.id }));
    data.creatives.forEach(x => has(x.name, x.topic) && out.push({ t: x.name, k: 'Креатив', icon: 'star', c: '#12B76A', to: '/content/creatives?c=' + x.id }));
    ideas.forEach(x => has(x.title, x.desc, x.author) && out.push({ t: x.title, k: 'Идея · ' + x.author, icon: 'bulb', c: '#F79009', to: '/ideas' }));
    return out.slice(0, 30);
  }, [q, data]);

  const mine = data.tasks.filter(t => hasAssignee(t, me.id) && t.status !== 'done').sort(byUrgency);
  const toReview = isAdmin ? data.tasks.filter(t => t.status === 'review') : [];
  const ideasWait = isAdmin ? data.ideas.filter(i => i.status === 'wait') : [];
  const st = stats(data.tasks, new Date(Date.now() - 30 * 864e5));
  const hour = new Date().getHours();
  const hi = hour < 12 ? 'Доброе утро' : hour < 18 ? 'Добрый день' : 'Добрый вечер';
  const quick = [
    ['Новая задача', 'plus', '#155EEF', () => newTask()],
    ['Предложить идею', 'bulb', '#F79009', () => nav('/ideas?new=1')],
    ['Добавить креатив', 'film', '#EE46BC', () => nav('/content/creatives?new=1')],
    ['Добавить оффер', 'tag', '#12B76A', () => nav('/offers?new=1')]
  ];
  const summary = [
    ['Мои открытые', mine.length, 'list', '#2E90FA', '/tasks'],
    ['Просрочено в команде', data.tasks.filter(isOverdue).length, 'alert', '#F04438', '/tasks?v=all'],
    ['Выполнено за 30 дней', st.done, 'thumb', '#12B76A', '/tasks/analytics'],
    ['Идей ждут решения', data.ideas.filter(i => i.status === 'wait').length, 'bulb', '#F79009', '/ideas']
  ];

  return (
    <main className="page" style={{ gap: 24 }}>
      <section style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: 'clamp(26px, 7vw, 36px)', fontWeight: 800, letterSpacing: '-.02em', lineHeight: 1.1 }}>{hi}, {me.name.split(' ')[0]}</h1>
          <p style={{ marginTop: 8, fontSize: 16, color: 'var(--sub)' }}>{mine.length ? `У вас ${mine.length} ${mine.length === 1 ? 'открытая задача' : mine.length < 5 ? 'открытые задачи' : 'открытых задач'}` : 'Открытых задач нет'}{isAdmin && toReview.length + ideasWait.length > 0 ? ` · ждут вашего решения: ${toReview.length + ideasWait.length}` : ''}</p>
        </div>
        <div className="quick">
          {quick.map(([l, icon, c, fn]) => <button key={l} className="card lift" onClick={fn}><Ic name={icon} color={c} size={36} radius={12} /><b>{l}</b></button>)}
        </div>
      </section>

      <section className="row-flex" style={{ alignItems: 'flex-start' }}>
        <div className="card pad" style={{ flex: '999 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}><h2 style={{ fontSize: 22, fontWeight: 800 }}>Мои задачи</h2><Link to="/tasks" className="small muted" style={{ fontWeight: 700 }}>Все задачи →</Link></div>
          {mine.length ? <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 260px), 1fr))', gap: 10 }}>{mine.slice(0, 6).map(t => <TaskCard key={t.id} t={t} onOpen={openTask} compact />)}</div>
            : <div className="empty" style={{ padding: 24 }}>Задач нет — можно взяться за идею или <button className="btn ghost sm" onClick={() => newTask()}>поставить задачу</button></div>}
          {mine.length > 6 && <Link to="/tasks" className="btn ghost" style={{ alignSelf: 'flex-start' }}>Ещё {mine.length - 6} →</Link>}
        </div>
        {isAdmin && (
          <div className="card pad" style={{ flex: '1 1 320px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h2 style={{ fontSize: 20, fontWeight: 800 }}>Ждут вашего решения</h2>
            {toReview.map(t => <TaskCard key={t.id} t={t} onOpen={openTask} />)}
            {ideasWait.slice(0, 4).map(i => <Link key={i.id} to="/ideas" className="card lift" style={{ padding: 14, display: 'flex', gap: 10, alignItems: 'center' }}><Ic name="bulb" color="#F79009" size={32} radius={10} /><span style={{ minWidth: 0 }}><b style={{ fontSize: 14, display: 'block' }}>{i.title}</b><span className="small muted">Идея · {i.author}</span></span></Link>)}
            {!toReview.length && !ideasWait.length && <div className="muted small">Всё проверено 👍</div>}
          </div>
        )}
      </section>

      <section className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
        {summary.map(([l, n, icon, c, to]) => (
          <Link key={l} to={to} className="card lift" style={{ padding: 16, display: 'flex', gap: 14, alignItems: 'center' }}>
            <Ic name={icon} color={c} size={44} /><div><div style={{ fontSize: 28, fontWeight: 800, lineHeight: 1 }}>{n}</div><div className="small muted" style={{ fontWeight: 700, marginTop: 4 }}>{l}</div></div>
          </Link>
        ))}
      </section>

      <section style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 16, marginTop: 8 }}>
        <h2 style={{ fontSize: 22, fontWeight: 800 }}>База знаний</h2>
        <div className="search" ref={box}>
          <label className="box">
            <Ic name="search" size={30} radius={15} invertOnDark />
            <input aria-label="Поиск" placeholder="Боль, хук, оффер, конкурент…" value={q} onChange={e => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} />
          </label>
          {open && q.trim().length >= 2 && (
            <div className="results">
              {results.length ? results.map((r, i) => (
                <Link key={i} to={r.to}><Ic name={r.icon} color={r.c} size={34} /><span style={{ minWidth: 0 }}><b style={{ display: 'block', fontSize: 14 }}>{r.t}</b><span className="small muted">{r.k}</span></span></Link>
              )) : <div className="muted" style={{ padding: 14, fontWeight: 700 }}>Ничего не нашлось</div>}
            </div>
          )}
        </div>
      </section>

      <section className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))' }}>
        {tiles.map(t => (
          <Link key={t.label} to={t.to} className="card lift tile">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Ic name={t.icon} color={t.c} size={56} radius={18} />
              <span className="ic" style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--chip)' }}><img src="img/icons/arrow.svg" alt="" style={{ filter: 'invert(.5)' }} /></span>
            </div>
            <div>
              <div className="n" style={{ fontSize: 40 }}>{t.n}</div>
              <div style={{ marginTop: 8, fontSize: 19, fontWeight: 800 }}>{t.label}</div>
              <div style={{ marginTop: 4, fontSize: 14, color: 'var(--mute)' }}>{t.sub}</div>
            </div>
          </Link>
        ))}
      </section>

      <section className="card" style={{ padding: '24px 28px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <h2 style={{ fontSize: 22, fontWeight: 800 }}>Сегменты</h2>
          <div style={{ display: 'flex', gap: 14, fontSize: 13, color: 'var(--mute)', fontWeight: 600 }}>
            <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}><span className="dot" style={{ background: '#12B76A', width: 10, height: 10 }} />подтверждён</span>
            <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}><span className="dot" style={{ background: '#F79009', width: 10, height: 10 }} />гипотеза</span>
          </div>
        </div>
        <div className="grid" style={{ marginTop: 20, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 130px), 1fr))' }}>
          {segments.map(s => (
            <Link key={s.id} to={'/audiences/' + s.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, textAlign: 'center' }}>
              <Avatar seg={s} size={96} ring={4} />
              <span style={{ fontWeight: 800, fontSize: 15, lineHeight: 1.25 }}>{s.name}</span>
              <span className="pill" style={{ background: 'var(--chip)', color: 'var(--sub)' }}><span className="dot" style={{ background: s.conf ? '#12B76A' : '#F79009' }} />{s.age} лет</span>
            </Link>
          ))}
        </div>
      </section>
      {modals}
    </main>
  );
}
