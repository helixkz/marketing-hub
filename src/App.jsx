import { useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { SHARED, useData } from './store';
import Home from './pages/Home';
import { Brainmap, Segments, Compare, Profile } from './pages/Audiences';
import { Matrix, Hooks } from './pages/Content';
import Creatives from './pages/Creatives';
import Competitors from './pages/Competitors';
import Offers from './pages/Offers';
import Ideas from './pages/Ideas';

const NAV = [
  ['/', 'Главная', p => p === '/'],
  ['/audiences/map', 'Аудитории', p => p.startsWith('/audiences')],
  ['/content/matrix', 'Контент', p => p.startsWith('/content')],
  ['/competitors', 'Конкуренты', p => p.startsWith('/competitors')],
  ['/offers', 'Офферы', p => p.startsWith('/offers')],
  ['/ideas', 'Идеи', p => p.startsWith('/ideas')]
];

function Gate({ children }) {
  const pass = (window.HUB_CONFIG || {}).teamPassword;
  const [ok, setOk] = useState(() => !pass || localStorage.getItem('hub-pass') === pass);
  const [v, setV] = useState('');
  const [err, setErr] = useState(false);
  if (ok) return children;
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20 }}>
      <form className="card pad" style={{ width: 380, display: 'flex', flexDirection: 'column', gap: 14 }} onSubmit={e => { e.preventDefault(); if (v === pass) { localStorage.setItem('hub-pass', v); setOk(true); } else setErr(true); }}>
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
  const { data, error, toast, resetDemo } = useData();
  const [dark, setDark] = useState(() => localStorage.getItem('hub-theme') === 'dark');
  const { pathname } = useLocation();
  useEffect(() => { document.documentElement.classList.toggle('dark', dark); localStorage.setItem('hub-theme', dark ? 'dark' : 'light'); }, [dark]);
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  return (
    <Gate>
      <header className="top">
        <div className="top-in">
          <NavLink to="/" className="logo" aria-label="Helix — на главную"><img src="img/logo.png" alt="" /></NavLink>
          <span className="brand">Маркетинг-хаб</span>
          <nav className="nav" aria-label="Разделы">
            {NAV.map(([to, label, act]) => <NavLink key={to} to={to} className={() => (act(pathname) ? 'active' : '')}>{label}</NavLink>)}
          </nav>
          {!SHARED && <span className="mode" style={{ background: '#FEF0C7', color: '#93370D' }} title="Данные хранятся только в этом браузере. Подключите общую базу — см. README">Демо-режим</span>}
          <button className="round" aria-label="Сменить тему" onClick={() => setDark(d => !d)}><img src="img/icons/moon.svg" alt="" /></button>
        </div>
      </header>
      {error && <div className="banner"><div style={{ background: '#FEE4E2', color: '#912018' }}>{error}</div></div>}
      {!SHARED && pathname === '/' && (
        <div className="banner"><div style={{ background: 'var(--card)', border: '1px solid var(--line)', color: 'var(--sub)' }}>
          Демо-режим: правки сохраняются только в этом браузере. Чтобы данные видела вся команда, подключите общую базу — инструкция в README. <button className="btn ghost sm" style={{ marginLeft: 8 }} onClick={() => { if (confirm('Вернуть исходные данные? Ваши правки в этом браузере пропадут.')) resetDemo(); }}>Сбросить демо-данные</button>
        </div></div>
      )}
      {!data ? (
        !error && <main className="page"><div className="empty">Загружаю данные…</div></main>
      ) : (
        <Routes>
          <Route path="/" element={<Home />} />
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
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </Gate>
  );
}

