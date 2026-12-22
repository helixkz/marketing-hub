import { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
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
import Plan from './pages/Plan';
import CompAds from './pages/CompAds';
import Brief from './pages/Brief';
import Tests from './pages/Tests';
import { Shell } from './shell';
import { hasAssignee } from './tasklib';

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
        <h1 style={{ fontSize: 24, fontWeight: 700 }}>Маркетинг-хаб</h1>
        <div className="field"><label className="lbl" htmlFor="pw">Пароль команды</label><input id="pw" type="password" value={v} onChange={e => { setV(e.target.value); setErr(false); }} autoFocus /></div>
        {err && <div style={{ color: '#D92D20', fontWeight: 700 }}>Неверный пароль</div>}
        <button className="btn">Войти</button>
      </form>
    </div>
  );
}

const Loading = ({ text = 'Открываю хаб' }) => <div className="loading" role="status"><img src="img/logo.png" alt="Helix" /><i /><span>{text}</span></div>;

export default function App() {
  const { data, error, toast, resetDemo, authUser, me, recovery, isAdmin, retry, auth, hideToast } = useData();
  const [offline, setOffline] = useState(() => navigator.onLine === false);
  useEffect(() => { const f = () => setOffline(navigator.onLine === false); window.addEventListener('online', f); window.addEventListener('offline', f); return () => { window.removeEventListener('online', f); window.removeEventListener('offline', f); }; }, []);
  const [dark, setDark] = useState(() => localStorage.getItem('hub-theme') === 'dark');
  const { pathname } = useLocation();
  useEffect(() => { document.documentElement.classList.toggle('dark', dark); localStorage.setItem('hub-theme', dark ? 'dark' : 'light'); }, [dark]);
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  const reviewN = isAdmin && data ? data.tasks.filter(t => t.status === 'review').length : 0;
  const ideasN = isAdmin && data ? data.ideas.filter(i => i.status === 'wait').length : 0;
  const myOpen = me && data ? data.tasks.filter(t => hasAssignee(t, me.id) && (t.status === 'todo' || t.status === 'progress')).length : 0;

  if (recovery) return <NewPassword />;
  if (authUser === undefined) return <Loading />;
  if (error && !data) return <main className="page"><div className="banner" style={{ padding: 0 }}><div style={{ background: '#FEE4E2', color: '#912018' }}>{error}</div></div>{SHARED && <div style={{ display: 'flex', gap: 8 }}><button className="btn" onClick={retry}>Попробовать ещё раз</button>{authUser && <button className="btn ghost" onClick={auth.signOut}>Выйти</button>}</div>}</main>;
  if (!authUser || (SHARED && !me && data)) return <Gate><Auth /></Gate>;
  if (!data || !me) return <Loading text="Загружаю данные" />;

  return (
    <Gate>
      <Shell me={me} isAdmin={isAdmin} demo={!SHARED} dark={dark} setDark={setDark} badges={{ tasks: myOpen + reviewN, ideas: ideasN }}>
      {offline && SHARED && <div className="banner"><div style={{ background: '#FEF0C7', color: '#93370D' }}>Нет интернета. Смотреть можно, но правки не сохранятся, пока связь не вернётся.</div></div>}
      {error && <div className="banner"><div style={{ background: '#FEE4E2', color: '#912018' }}>{error}</div></div>}
      {!SHARED && pathname === '/' && (
        <div className="banner demo"><div style={{ background: 'var(--card)', border: '1px solid var(--line)', color: 'var(--sub)' }}>
          Демо-режим: правки видны только в этом браузере. Общая база для команды — README. <button className="btn ghost sm" style={{ marginLeft: 8 }} onClick={() => { if (confirm('Вернуть исходные данные? Ваши правки в этом браузере пропадут.')) resetDemo(); }}>Сбросить демо</button>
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
        <Route path="/audiences" element={<Navigate to="/audiences/map" replace />} />
        <Route path="/content" element={<Navigate to="/content/matrix" replace />} />
        <Route path="/content/plan" element={<Plan />} />
        <Route path="/content/brief" element={<Brief />} />
        <Route path="/content/tests" element={<Tests />} />
        <Route path="/content/hooks" element={<Hooks />} />
        <Route path="/content/creatives" element={<Creatives />} />
        <Route path="/competitors" element={<Competitors />} />
        <Route path="/competitors/ads" element={<CompAds />} />
        <Route path="/offers" element={<Offers />} />
        <Route path="/ideas" element={<Ideas />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Shell>
      {toast && <div className="toast" role="status"><span>{toast.msg}</span>{toast.action && <button onClick={() => { hideToast(); toast.action.run(); }}>{toast.action.label}</button>}</div>}
    </Gate>
  );
}
