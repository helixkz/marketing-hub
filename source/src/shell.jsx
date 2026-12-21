import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { PersonPic } from './pages/Tasks';

// Все разделы в одном месте: боковое меню (компьютер) и нижняя панель (телефон) строятся из этого списка
const ALL = {
  home: ['/', 'Главная', 'home', p => p === '/'],
  tasks: ['/tasks', 'Задачи', 'list', p => p.startsWith('/tasks')],
  team: ['/team', 'Команда', 'users', p => p.startsWith('/team')],
  aud: ['/audiences/map', 'Аудитории', 'smile', p => p.startsWith('/audiences')],
  content: ['/content/matrix', 'Контент', 'film', p => p.startsWith('/content')],
  comp: ['/competitors', 'Конкуренты', 'radar', p => p.startsWith('/competitors')],
  offers: ['/offers', 'Офферы', 'tag', p => p.startsWith('/offers')],
  ideas: ['/ideas', 'Идеи', 'bulb', p => p.startsWith('/ideas')],
  me: ['/me', 'Мой кабинет', 'star', p => p.startsWith('/me')]
};
const SIDE = (isAdmin) => [
  ['Работа', ['home', 'tasks', ...(isAdmin ? ['team'] : []), 'ideas']],
  ['База знаний', ['aud', 'content', 'comp', 'offers']]
];
const TABS = ['home', 'tasks', 'aud', 'ideas'];
const MORE = isAdmin => ['content', 'comp', 'offers', ...(isAdmin ? ['team'] : []), 'me'];

export const Ico = ({ n }) => <i className="nv-ic" style={{ '--ic': `url(img/icons/${n}.svg)` }} aria-hidden="true" />;
const Badge = ({ n }) => (n > 0 ? <span className="badge">{n}</span> : null);

export function Shell({ me, isAdmin, badges, demo, dark, setDark, children }) {
  const { pathname } = useLocation();
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [pathname]);
  useEffect(() => {
    if (!more) return;
    const k = e => e.key === 'Escape' && setMore(false);
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [more]);

  const item = (k, cls) => {
    const [to, label, ic, act] = ALL[k];
    return (
      <NavLink key={k} to={to} className={() => (cls + (act(pathname) ? ' active' : ''))} aria-current={act(pathname) ? 'page' : undefined}>
        <span className="nv-i"><Ico n={ic} /></span>
        <span className="nv-l">{label}</span>
        <Badge n={badges[k]} />
      </NavLink>
    );
  };
  const moreActive = MORE(isAdmin).some(k => ALL[k][3](pathname));
  const moreBadge = (badges.team || 0) + (badges.me || 0);

  return (
    <div className="shell">
      {/* компьютер: боковое меню */}
      <aside className="side" aria-label="Навигация">
        <NavLink to="/" className="logo" aria-label="Helix — на главную"><img src="img/logo.png" alt="" /></NavLink>
        <nav className="side-nav">
          {SIDE(isAdmin).map(([title, keys]) => (
            <div key={title} className="side-grp">
              <div className="side-t">{title}</div>
              {keys.map(k => item(k, 'nv'))}
            </div>
          ))}
        </nav>
        <div className="side-foot">
          {demo && <span className="mode" style={{ background: '#FEF0C7', color: '#93370D' }} title="Данные хранятся только в этом браузере">Демо-режим</span>}
          <NavLink to="/me" className={'side-me' + (pathname.startsWith('/me') ? ' active' : '')} aria-label="Личный кабинет">
            <span className="me"><PersonPic p={me} size={40} />{badges.me > 0 && <i className="badge" style={{ position: 'absolute', top: -4, right: -4 }}>{badges.me}</i>}</span>
            <span className="side-who"><b>{me.name}</b><small>{me.role}</small></span>
          </NavLink>
          <button className="nv" onClick={() => setDark(d => !d)} aria-label="Сменить тему">
            <span className="nv-i"><Ico n={dark ? 'sun' : 'moon'} /></span><span className="nv-l">{dark ? 'Светлая тема' : 'Тёмная тема'}</span>
          </button>
        </div>
      </aside>

      {/* телефон: верхняя полоска */}
      <header className="appbar">
        <NavLink to="/" className="logo" aria-label="Helix — на главную"><img src="img/logo.png" alt="" /></NavLink>
        <div className="appbar-r">
          {demo && <span className="mode" style={{ background: '#FEF0C7', color: '#93370D' }}>Демо</span>}
          <button className="icon-btn" aria-label="Сменить тему" onClick={() => setDark(d => !d)}><Ico n={dark ? 'sun' : 'moon'} /></button>
          <NavLink to="/me" className="me" aria-label="Личный кабинет"><PersonPic p={me} size={36} />{badges.me > 0 && <i className="badge" style={{ position: 'absolute', top: -5, right: -5 }}>{badges.me}</i>}</NavLink>
        </div>
      </header>

      <div className="main-col">{children}</div>

      {/* телефон: нижняя панель */}
      <nav className="tabbar" aria-label="Разделы">
        {TABS.map(k => item(k, 'tb'))}
        <button className={'tb' + (moreActive || more ? ' active' : '')} onClick={() => setMore(v => !v)} aria-expanded={more} aria-haspopup="dialog">
          <span className="nv-i"><Ico n="columns" /></span><span className="nv-l">Ещё</span>
          <Badge n={moreBadge} />
        </button>
      </nav>

      {more && (
        <div className="sheet-bg" onClick={() => setMore(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Другие разделы" onClick={e => e.stopPropagation()}>
            <div className="sheet-grip" />
            <div className="sheet-grid">
              {MORE(isAdmin).map(k => {
                const [to, label, ic, act] = ALL[k];
                return (
                  <NavLink key={k} to={to} className={() => 'sheet-it' + (act(pathname) ? ' active' : '')}>
                    <span className="sheet-ic"><Ico n={ic} /></span>
                    <span>{label}</span>
                    <Badge n={badges[k]} />
                  </NavLink>
                );
              })}
            </div>
            <button className="btn ghost" style={{ width: '100%' }} onClick={() => { setDark(d => !d); }}>{dark ? 'Светлая тема' : 'Тёмная тема'}</button>
          </div>
        </div>
      )}
    </div>
  );
}
