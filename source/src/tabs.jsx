import { useEffect, useRef } from 'react';
import { NavLink, useLocation } from 'react-router-dom';

export function Tabs({ items }) {
  const ref = useRef(null), { pathname } = useLocation();
  // на телефоне вкладки листаются вбок: активная всегда на виду
  useEffect(() => { const n = ref.current, a = n?.querySelector('.active'); if (a) n.scrollLeft = a.offsetLeft - (n.clientWidth - a.offsetWidth) / 2; }, [pathname]);
  return <nav className="tabs" ref={ref}>{items.map(([to, label]) => <NavLink key={to} to={to} end>{label}</NavLink>)}</nav>;
}
export const AUD_TABS = [['/audiences/map', 'Брейнмап'], ['/audiences/segments', 'Сегменты'], ['/audiences/compare', 'Сравнение']];
export const CON_TABS = [['/content/matrix', 'Матрица'], ['/content/plan', 'Контент-план'], ['/content/brief', 'Бриф'], ['/content/hooks', 'Хуки'], ['/content/creatives', 'Креативы'], ['/content/tests', 'Тесты']];
export const COMP_TABS = [['/competitors', 'Разбор'], ['/competitors/ads', 'Реклама']];
export const TASK_TABS = [['/tasks', 'Доска'], ['/tasks/calendar', 'Календарь'], ['/tasks/analytics', 'Аналитика']];
