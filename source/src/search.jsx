import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useData } from './store';
import { Ic } from './ui';
import { STATUS } from './tasklib';

export const openSearch = () => window.dispatchEvent(new Event('hub-search'));

const text = x => (Array.isArray(x) ? x.map(text).join(' ') : x && typeof x === 'object' ? Object.values(x).map(text).join(' ') : String(x ?? ''));
const norm = s => s.toLowerCase().replace(/ё/g, 'е');

const ACTIONS = [
  ['Новая задача', 'plus', '#155EEF', '/tasks?new=1'], ['Предложить идею', 'bulb', '#F79009', '/ideas?new=1'],
  ['Собрать бриф', 'list', '#7A5AF8', '/content/brief'], ['Добавить публикацию в план', 'calendar', '#06AED4', '/content/plan?new=1'],
  ['Добавить креатив', 'film', '#EE46BC', '/content/creatives?new=1'], ['Добавить оффер', 'tag', '#12B76A', '/offers?new=1']
].map(([t, icon, c, to]) => ({ t, k: 'Действие', icon, c, to }));

// Все записи хаба одним списком: что показать, куда вести и по какому тексту искать
function index(d) {
  const out = [], add = (t, k, icon, c, to, ...src) => out.push({ t, k, icon, c, to, s: norm(text([t, ...src])) });
  d.tasks.forEach(x => add(x.title, 'Задача · ' + (STATUS[x.status]?.l || ''), 'list', STATUS[x.status]?.dot, '/tasks?t=' + x.id, x.desc, (x.checklist || []).map(c => c.t)));
  d.ideas.forEach(x => add(x.title, 'Идея · ' + x.author, 'bulb', '#F79009', '/ideas?i=' + x.id, x.desc, x.author));
  d.segments.forEach(x => add(x.full, 'Аудитория', 'users', x.color, '/audiences/' + x.id, x.name, x.want, x.fear, (x.pains || []).map(p => p.t), x.ch, x.offer, x.objections));
  d.offers.forEach(x => add(x.t + ' — ' + x.price, 'Оффер', x.icon, x.color, '/offers?o=' + x.id, x.type, x.note));
  d.creatives.forEach(x => add(x.name, 'Креатив', 'star', '#EE46BC', '/content/creatives?c=' + x.id, x.topic, x.note));
  d.plan.forEach(x => add(x.title, 'Публикация · ' + (x.channel || ''), 'calendar', '#06AED4', '/content/plan?p=' + x.id, x.note));
  d.tests.forEach(x => add(x.title, 'Тест · ' + x.status, 'flask', '#7A5AF8', '/content/tests?x=' + x.id, x.result, x.conclusion));
  d.hooks.forEach(x => add('Хук «' + x.name + '»: ' + x.ex, 'Хук', x.icon, x.color, '/content/hooks', x.formula, x.when));
  d.matrix.filter(x => x.ex).forEach(x => add(x.ex, 'Матрица контента', 'film', '#2E90FA', '/content/matrix?cell=' + x.id, x.hook));
  d.compAds.forEach(x => add(x.title, 'Реклама конкурента', 'radar', '#F79009', '/competitors/ads?a=' + x.id, x.offer, x.how, x.us, x.prices, d.competitors.find(c => c.id === x.comp)?.name));
  d.competitors.forEach(x => add(x.name, 'Конкурент', 'radar', x.color, '/competitors?c=' + x.id, x.who, x.offers, x.strong, x.weak, x.chance));
  return out;
}

export default function Search() {
  const { data } = useData();
  const nav = useNavigate();
  const [on, setOn] = useState(false);
  const [q, setQ] = useState('');
  const [cur, setCur] = useState(0);
  const list = useRef(null);
  useEffect(() => {
    const open = () => { setQ(''); setCur(0); setOn(true); };
    const k = e => {
      // Ctrl+K и Cmd+K работают и в русской раскладке
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK' && !document.querySelector('.modal')) { e.preventDefault(); open(); }
      else if (e.key === 'Escape') setOn(false);
    };
    window.addEventListener('hub-search', open); document.addEventListener('keydown', k);
    return () => { window.removeEventListener('hub-search', open); document.removeEventListener('keydown', k); };
  }, []);
  const all = useMemo(() => (on ? index(data) : []), [on, data]);
  const words = norm(q.trim()).split(/\s+/).filter(Boolean);
  const res = words.length ? [...all, ...ACTIONS.map(a => ({ ...a, s: norm(a.t) }))].filter(x => words.every(w => x.s.includes(w)))
    .sort((a, b) => words.every(w => norm(b.t).includes(w)) - words.every(w => norm(a.t).includes(w))).slice(0, 40) : ACTIONS;
  useEffect(() => { list.current?.children[cur]?.scrollIntoView({ block: 'nearest' }); }, [cur]);
  if (!on) return null;
  const go = r => { setOn(false); nav(r.to); };
  const keys = e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setCur(c => Math.min(res.length - 1, c + 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setCur(c => Math.max(0, c - 1)); }
    if (e.key === 'Enter' && res[cur]) { e.preventDefault(); go(res[cur]); }
  };
  return (
    <div className="find-bg" onMouseDown={e => e.target === e.currentTarget && setOn(false)}>
      <div className="find" role="dialog" aria-modal="true" aria-label="Поиск по хабу">
        <div className="find-in"><Ic name="search" size={34} radius={17} invertOnDark />
          <input autoFocus aria-label="Поиск" placeholder="Задача, боль, хук, оффер, конкурент…" value={q} onChange={e => { setQ(e.target.value); setCur(0); }} onKeyDown={keys} />
          <button className="x" aria-label="Закрыть поиск" onClick={() => setOn(false)}>×</button></div>
        <div className="find-list" ref={list}>
          {res.map((r, i) => (
            <button key={i} className={i === cur ? 'on' : ''} onMouseMove={() => i !== cur && setCur(i)} onClick={() => go(r)}>
              <Ic name={r.icon} color={r.c} size={34} /><span><b>{r.t}</b><small>{r.k}</small></span>
            </button>
          ))}
          {!res.length && <div className="muted" style={{ padding: 20, fontWeight: 700 }}>Ничего не нашлось. Попробуйте другое слово.</div>}
        </div>
      </div>
    </div>
  );
}
