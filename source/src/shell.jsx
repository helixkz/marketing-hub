import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { PersonPic } from './pages/Tasks';
import Search, { openSearch } from './search';
import { Ico } from './ui';
import { useData } from './store';
import { ago, eventsFor, seenAt } from './events';

// Все разделы в одном месте: боковое меню (компьютер) и нижняя панель (телефон) строятся из этого списка
const ALL = {
  home: ['/', 'Главная', 'home', p => p === '/'],
  tasks: ['/tasks', 'Задачи', 'list', p => p.startsWith('/tasks')],
  team: ['/team', 'Команда', 'users', p => p.startsWith('/team')],
  aud: ['/audiences/map', 'Аудитории', 'smile', p => p.startsWith('/audiences')],
  plan: ['/content/plan', 'Контент-план', 'calendar', p => p.startsWith('/content/plan')],
  content: ['/content/matrix', 'Контент', 'film', p => p.startsWith('/content') && !p.startsWith('/content/plan')],
  comp: ['/competitors', 'Конкуренты', 'radar', p => p.startsWith('/competitors')],
  offers: ['/offers', 'Офферы', 'tag', p => p.startsWith('/offers')],
  ideas: ['/ideas', 'Идеи', 'bulb', p => p.startsWith('/ideas')],
  me: ['/me', 'Мой кабинет', 'star', p => p.startsWith('/me')]
};
const SIDE = (isAdmin) => [
  ['Работа', ['home', 'tasks', 'plan', 'ideas', ...(isAdmin ? ['team'] : [])]],
  ['База знаний', ['aud', 'content', 'comp', 'offers']]
];
const MORE = isAdmin => ['plan', 'aud', 'content', 'comp', 'offers', ...(isAdmin ? ['team'] : []), 'me'];

// Всё, что можно завести в хабе, в одном окне
const NEW = [
  ['Задача', 'Исполнитель, срок, чек-лист', 'list', '/tasks?new=1'],
  ['Идея', 'Уйдёт директору на согласование', 'bulb', '/ideas?new=1'],
  ['Публикация', 'Дата и канал в контент-плане', 'calendar', '/content/plan?new=1'],
  ['Бриф', 'Готовое ТЗ из базы хаба', 'film', '/content/brief'],
  ['Креатив', 'Расход и переписки для рейтинга', 'star', '/content/creatives?new=1'],
  ['Оффер', 'Акция или услуга Helix', 'tag', '/offers?new=1']
];
const Badge = ({ n }) => (n > 0 ? <span className="badge">{n}</span> : null);

export function Shell({ me, isAdmin, badges, demo, dark, setDark, children }) {
  const { pathname } = useLocation();
  const [more, setMore] = useState(''); // открытая шторка: «Ещё» или «Создать»
  const { search } = useLocation();
  const { data, save } = useData();
  const events = useMemo(() => eventsFor(data, me, isAdmin), [data, me, isAdmin]);
  const fresh = events.filter(e => e.at > seenAt(me)).length;
  const [was, setWas] = useState(''); // до какого момента было прочитано, когда открыли список
  const bell = () => {
    setWas(seenAt(me)); setMore('bell');
    const p = data.profiles.find(x => x.id === me.id);
    if (fresh && p) save('profiles', { ...p, seen: new Date().toISOString() }, { quiet: true, base: p });
  };
  const Bell = <button className="icon-btn bell" aria-label={'Уведомления' + (fresh ? ', новых: ' + fresh : '')} onClick={bell}><Ico n="bell" /><Badge n={fresh} /></button>;
  useEffect(() => setMore(''), [pathname, search]);
  useEffect(() => {
    if (!more) return;
    const k = e => e.key === 'Escape' && setMore('');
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

  return (
    <div className="shell">
      {/* компьютер: боковое меню */}
      <aside className="side" aria-label="Навигация">
        <div className="side-top"><NavLink to="/" className="logo" aria-label="Helix — на главную"><img src="img/logo.png" alt="" /></NavLink>{Bell}</div>
        <button className="btn side-new" onClick={() => setMore('new')}><Ico n="plus" size={18} />Создать</button>
        <button className="side-find" onClick={openSearch}><Ico n="search" /><span>Поиск</span><kbd>Ctrl K</kbd></button>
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
            <span className="me"><PersonPic p={me} size={40} /></span>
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
          <button className="icon-btn" aria-label="Поиск" onClick={openSearch}><Ico n="search" /></button>
          {Bell}
          <NavLink to="/me" className="me" aria-label="Личный кабинет"><PersonPic p={me} size={36} /></NavLink>
        </div>
      </header>

      <div className="main-col">{children}</div>

      {/* телефон: нижняя панель */}
      <nav className="tabbar" aria-label="Разделы">
        {item('home', 'tb')}{item('tasks', 'tb')}
        <button className="tb-new" aria-label="Создать" aria-haspopup="dialog" onClick={() => setMore('new')}><Ico n="plus" size={26} /></button>
        {item('ideas', 'tb')}
        <button className={'tb' + (moreActive || more === 'all' ? ' active' : '')} onClick={() => setMore(v => (v === 'all' ? '' : 'all'))} aria-expanded={more === 'all'} aria-haspopup="dialog">
          <span className="nv-i"><Ico n="columns" /></span><span className="nv-l">Ещё</span>
        </button>
      </nav>

      <Search />

      {more && (
        <div className="sheet-bg" onClick={() => setMore('')}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label={{ new: 'Создать', bell: 'Уведомления' }[more] || 'Другие разделы'} onClick={e => e.stopPropagation()}>
            <div className="sheet-grip" />
            {more === 'bell' ? (
              <>
                <h2 className="sheet-h">Уведомления</h2>
                {events.length ? <div className="ev">{events.map(e => (
                  <Link key={e.id} to={e.to} className={e.at > was ? 'new' : ''} onClick={() => setMore('')}><PersonPic p={data.profiles.find(p => p.id === e.by) || { id: e.who, name: e.who }} size={34} />
                    <span className="b"><b>{e.who}</b> {e.say}: <b style={{ fontWeight: 600 }}>{e.title}</b>{e.text && <small>{e.text}</small>}</span><time>{ago(e.at)}</time></Link>
                ))}</div> : <div className="empty">Пока тихо. Здесь появятся новые задачи, ответы и решения по вашим идеям.</div>}
              </>
            ) : more === 'new' ? (
              <>
                <h2 className="sheet-h">Создать</h2>
                <div className="new-list">
                  {NEW.map(([label, sub, ic, to], i) => <Link key={to} to={to} autoFocus={i === 0} onClick={() => setMore('')}><span className="sheet-ic"><Ico n={ic} /></span><span><b>{label}</b><small>{sub}</small></span></Link>)}
                </div>
              </>
            ) : (
              <>
                <div className="sheet-grid">
                  {MORE(isAdmin).map(k => {
                    const [to, label, ic, act] = ALL[k];
                    return <NavLink key={k} to={to} onClick={() => setMore('')} className={() => 'sheet-it' + (act(pathname) ? ' active' : '')}><span className="sheet-ic"><Ico n={ic} /></span><span>{label}</span><Badge n={badges[k]} /></NavLink>;
                  })}
                </div>
                <button className="btn ghost" style={{ width: '100%' }} onClick={() => setDark(d => !d)}><Ico n={dark ? 'sun' : 'moon'} size={18} />{dark ? 'Светлая тема' : 'Тёмная тема'}</button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
