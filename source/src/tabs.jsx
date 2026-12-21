import { NavLink } from 'react-router-dom';

export function Tabs({ items }) {
  return <nav className="tabs">{items.map(([to, label]) => <NavLink key={to} to={to} end>{label}</NavLink>)}</nav>;
}
export const AUD_TABS = [['/audiences/map', 'Брейнмап'], ['/audiences/segments', 'Сегменты'], ['/audiences/compare', 'Сравнение']];
export const CON_TABS = [['/content/matrix', 'Матрица и воронка'], ['/content/hooks', 'Хуки'], ['/content/creatives', 'Лучшие креативы']];
export const TASK_TABS = [['/tasks', 'Доска'], ['/tasks/calendar', 'Календарь'], ['/tasks/analytics', 'Аналитика']];
