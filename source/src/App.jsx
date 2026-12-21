import { useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { SHARED, useData } from './store';
import Auth, { NewPassword } from './pages/Auth';
import Home from './pages/Home';
import Tasks from './pages/Tasks';
import Analytics from './pages/Analytics';
import Calendar from './pages/Calendar';
import Account from './pages/Account';
import { Brainmap, Segments, Compare, Profile } from './pages/Audiences';
import { Matrix, Hooks } from './pages/Content';
import Creatives from './pages/Creatives';
import Competitors from './pages/Competitors';
import Offers from './pages/Offers';
import Ideas from './pages/Ideas';
import Team from './pages/Team';
import { PersonPic } from './pages/Tasks';
import { hasAssignee } from './tasklib';

const NAV = [
  ['/', 'Главная', p => p === '/'],
  ['/tasks', 'Задачи', p => p.startsWith('/tasks')],
  ['/audiences/map', 'Аудитории', p => p.startsWith('/audiences')],
  ['/content/matrix', 'Контент', p => p.startsWith('/content')],
  ['/competitors', 'Конкуренты', p => p.startsWith('/competitors')],
  ['/offers', 'Офферы', p => p.startsWith('/offers')],
  ['/ideas', 'Идеи', p => p.startsWith('/ideas')]
];

// Простой пароль команды — только для демо-режима (в общей базе вход по почте)
function Gate({ children }) {
  const pass = (window.HUB_CONFIG || {}).teamPassword;
  const [ok, setOk] = useState(() => SHARED || !pass || localStorage.getItem('hub-pass') === pass);
  const [v, setV] = useState('');
  const [err, setErr] = useState(false);
  if (ok) return children;
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 16 }}>
      <form className="card pad" style={{ width: '100%', maxWidth: 380, display: 'flex', flexDirection: 'column', gap: 14 }} onSubmit={e => { e.preventDefault(); if (v === pass) { localStorage.setItem('hub-pass', v); setOk(true); } else setErr(true); }}>
        <span className="logo" style={{ alignSelf: 'flex-start' }}><img src="img/logo.png" alt="Helix" /></span>
        <h1 style={{ fontSize: 24, fontWeight: 800 }}>Маркетинг-хаб</h1>
        <div className="field"><label className="lbl" htmlFor="pw">Пароль команды</label><input id="pw" type="password" value={v} onChange={e => { setV(e.target.value); setErr(false); }} autoFocus /></div>
        {err && <div style={{ color: '#D92D20', fontWeight: 700 }}>Неверный пароль</div>}
        <button className="btn">Войти</button>
      </form>
    </div>
  );
}

export default function App() {
  const { data, error, toast, resetDemo, authUser, me, recovery, isAdmin } = useData();
  const [dark, setDark] = useState(() => localStorage.getItem('hub-theme') === 'dark');
  const { pathname } = useLocation();
  useEffect(() => { document.documentElement.classList.toggle('dark', dark); localStorage.setItem('hub-theme', dark ? 'dark' : 'light'); }, [dark]);
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  const reviewN = isAdmin && data ? data.tasks.filter(t => t.status === 'review').length + data.ideas.filter(i => i.status === 'wait').length : 0;
  const myOpen = me && data ? data.tasks.filter(t => hasAssignee(t, me.id) && (t.status === 'todo' || t.status === 'progress')).length : 0;

  const theme = <button className="round" aria-label="Сменить тему" onClick={() => setDark(d => !d)}><img src={dark ? 'img/icons/sun.svg' : 'img/icons/moon.svg'} alt="" /></button>;
  if (recovery) return <NewPassword />;
  if (authUser === undefined) return <div className="empty" style={{ margin: 60 }}>Загрузка…</div>;
  if (error && !data) return <main className="page"><div className="banner" style={{ padding: 0 }}><div style={{ background: '#FEE4E2', color: '#912018' }}>{error}</div></div></main>;
  if (!authUser || (SHARED && !me && data)) return <Gate><Auth /></Gate>;
  if (!data || !me) return <div className="empty" style={{ margin: 60 }}>Загружаю данные…</div>;

  return (
    <Gate>
      <header className="top">
        <div className="top-in">
          <NavLink to="/" className="logo" aria-label="Helix — на главную"><img src="img/logo.png" alt="" /></NavLink>
          <nav className="nav" aria-label="Разделы">
            {(isAdmin ? [...NAV.slice(0, 2), ['/team', 'Команда', p => p.startsWith('/team')], ...NAV.slice(2)] : NAV).map(([to, label, act]) => (
              <NavLink key={to} to={to} className={() => (act(pathname) ? 'active' : '')}>
                {label}
                {to === '/tasks' && myOpen > 0 && <span className="badge">{myOpen}</span>}
                {to === '/ideas' && isAdmin && data.ideas.some(i => i.status === 'wait') && <span className="badge">{data.ideas.filter(i => i.status === 'wait').length}</span>}
              </NavLink>
            ))}
          </nav>
          <div className="top-right">
            {!SHARED && <span className="mode" style={{ background: '#FEF0C7', color: '#93370D' }} title="Данные хранятся только в этом браузере">Демо</span>}
            {theme}
            <NavLink to="/me" className="me" aria-label="Личный кабинет" title={me.name + ' · ' + me.role}>
              <PersonPic p={me} size={44} />
              {reviewN > 0 && <i className="badge" style={{ position: 'absolute', top: -4, right: -4 }}>{reviewN}</i>}
            </NavLink>
          </div>
        </div>
      </header>
      {error && <div className="banner"><div style={{ background: '#FEE4E2', color: '#912018' }}>{error}</div></div>}
      {!SHARED && pathname === '/' && (
        <div className="banner"><div style={{ background: 'var(--card)', border: '1px solid var(--line)', color: 'var(--sub)' }}>
          Демо-режим: правки сохраняются только в этом браузере. Чтобы данные видела вся команда, подключите общую базу — инструкция в README. <button className="btn ghost sm" style={{ marginLeft: 8 }} onClick={() => { if (confirm('Вернуть исходные данные? Ваши правки в этом браузере пропадут.')) resetDemo(); }}>Сбросить демо</button>
        </div></div>
      )}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/tasks" element={<Tasks />} />
        <Route path="/tasks/analytics" element={<Analytics />} />
        <Route path="/tasks/calendar" element={<Calendar />} />
        <Route path="/me" element={<Account />} />
        <Route path="/team" element={<Team />} />
        <Route path="/audiences/map" element={<Brainmap />} />
        <Route path="/audiences/segments" element={<Segments />} />
        <Route path="/audiences/compare" element={<Compare />} />
        <Route path="/audiences/:id" element={<Profile />} />
        <Route path="/content/matrix" element={<Matrix />} />
        <Route path="/content/hooks" element={<Hooks />} />
        <Route path="/content/creatives" element={<Creatives />} />
        <Route path="/competitors" element={<Competitors />} />
        <Route path="/offers" element={<Offers />} />
        <Route path="/ideas" element={<Ideas />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {toast && <div className="toast" role="status">{toast}</div>}
    </Gate>
  );
}
