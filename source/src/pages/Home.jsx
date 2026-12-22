import { useState } from 'react';
import { Link } from 'react-router-dom';
import { SHARED, useData } from '../store';
import { Avatar, Ico } from '../ui';
import { daysLeft, byUrgency, hasAssignee, isOverdue, plural } from '../tasklib';
import { TaskCard, useTaskModals } from './Tasks';
import { stats } from './Analytics';

const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const WD = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

// Неделя одним взглядом: сроки моих задач и публикации. Нажатие открывает день в календаре
function Week({ tasks, plan }) {
  const now = new Date(), today = ymd(now);
  const mon = new Date(now); mon.setDate(now.getDate() - (now.getDay() + 6) % 7);
  return (
    <div className="week">
      {WD.map((w, i) => {
        const d = new Date(mon); d.setDate(mon.getDate() + i);
        const k = ymd(d), ts = tasks.filter(t => t.due === k), ps = plan.filter(p => p.date === k), all = [...ts.map(t => ({ t: t.title, task: 1 })), ...ps.map(p => ({ t: p.title }))];
        const say = [ts.length && ts.length + ' ' + plural(ts.length, 'задача', 'задачи', 'задач'), ps.length && ps.length + ' ' + plural(ps.length, 'публикация', 'публикации', 'публикаций')].filter(Boolean).join(', ') || 'свободно';
        return (
          <Link key={k} to={'/tasks/calendar?d=' + k} className={'wd' + (k === today ? ' today' : '') + (k < today ? ' past' : '')} aria-label={d.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' }) + ': ' + say} title={all.map(x => x.t).join('\n') || 'Свободно'}>
            <span className="wd-h">{w}<b>{d.getDate()}</b></span>
            <span className="wd-l">{all.slice(0, 2).map((x, j) => <span key={j} className={x.task ? '' : 'pub'}>{x.t}</span>)}{all.length > 2 && <em>и ещё {all.length - 2}</em>}</span>
            <span className="wd-dots">{all.slice(0, 4).map((x, j) => <i key={j} className={x.task ? '' : 'pub'} />)}</span>
          </Link>
        );
      })}
    </div>
  );
}

// Первые шаги: подсказка исчезает, когда всё сделано или её закрыли
function Start({ me }) {
  const [hid, setHid] = useState(() => localStorage.getItem('hub-start') === '1');
  const bot = SHARED && (window.HUB_CONFIG || {}).telegramBot;
  const app = window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
  const steps = [['Поставьте фото, чтобы коллеги узнавали вас', !!me.avatar], ...(bot ? [['Подключите Telegram: туда придут задачи и сроки', !!me.tgChat]] : []), ['Установите хаб на телефон или компьютер', app]];
  if (hid || steps.every(s => s[1])) return null;
  return (
    <section className="card pad start">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><h2>Настройте хаб под себя</h2><button className="x" style={{ marginLeft: 'auto' }} aria-label="Скрыть подсказку" onClick={() => { localStorage.setItem('hub-start', '1'); setHid(true); }}>×</button></div>
      <ul>{steps.map(([l, ok]) => <li key={l} className={ok ? 'ok' : ''}><span>{ok && <Ico n="check" size={14} />}</span>{l}</li>)}</ul>
      <Link to="/me" className="btn ghost sm">Открыть кабинет</Link>
    </section>
  );
}

export default function Home() {
  const { data, me, isAdmin } = useData();
  const { openTask, newTask, modals } = useTaskModals();
  const { segments, offers } = data;
  const mine = data.tasks.filter(t => hasAssignee(t, me.id) && t.status !== 'done').sort(byUrgency);
  // сданное ждёт директора — в списке «делать сейчас» его нет
  const todo = mine.filter(t => t.status !== 'review'), sent = mine.length - todo.length, late = todo.filter(isOverdue).length;
  const toReview = isAdmin ? data.tasks.filter(t => t.status === 'review') : [];
  const ideasWait = isAdmin ? data.ideas.filter(i => i.status === 'wait') : [];
  const wait = toReview.length + ideasWait.length;
  const st = stats(data.tasks, new Date(Date.now() - 30 * 864e5));
  const teamLate = data.tasks.filter(isOverdue).length;
  const hour = new Date().getHours();
  const hi = hour < 5 ? 'Доброй ночи' : hour < 12 ? 'Доброе утро' : hour < 18 ? 'Добрый день' : 'Добрый вечер';
  const ends = offers.map(o => ({ o, d: daysLeft(o.until) })).filter(x => x.d != null && x.d <= 14 && x.d >= -7).sort((a, b) => a.d - b.d);
  const base = [
    [segments.length, 'Аудитории', 'smile', '/audiences/segments'], [data.hooks.length, 'Хуки', 'film', '/content/hooks'], [data.creatives.length, 'Креативы', 'star', '/content/creatives'],
    [offers.length, 'Офферы', 'tag', '/offers'], [data.competitors.length, 'Конкуренты', 'radar', '/competitors']
  ];
  return (
    <main className="page home">
      <section className="hero-d">
        <div className="hero-t">
          <h1>{hi}, {me.name.split(' ')[0]}</h1>
          <p>{todo.length ? <>К выполнению {todo.length} {plural(todo.length, 'задача', 'задачи', 'задач')}{late > 0 && <>, <b>{plural(late, 'просрочена', 'просрочены', 'просрочено')} {late}</b></>}.</> : 'Открытых задач нет.'}{sent > 0 && ` На проверке ${sent}.`}{wait > 0 && ` Ждут вашего решения: ${wait}.`}</p>
        </div>
        <Week tasks={todo} plan={data.plan.filter(p => p.status !== 'Опубликовано')} />
      </section>

      <div className="home-cols">
        <div className="home-main">
          <section>
            <div className="sec-h"><h2>Мои задачи</h2><Link to="/tasks" className="link">Вся доска</Link></div>
            {todo.length ? <div className="task-grid">{todo.slice(0, 6).map(t => <TaskCard key={t.id} t={t} onOpen={openTask} compact />)}</div>
              : <div className="empty">Все задачи сделаны.<br /><button className="btn ghost sm" style={{ marginTop: 12 }} onClick={() => newTask({ assignees: [me.id] })}>Поставить себе задачу</button></div>}
            {todo.length > 6 && <Link to="/tasks" className="btn ghost sm" style={{ marginTop: 12 }}>Ещё {todo.length - 6}</Link>}
          </section>
          {ends.length > 0 && <section className="ends"><b>Акции заканчиваются</b>{ends.slice(0, 4).map(({ o, d }) => <Link key={o.id} to={'/offers?o=' + o.id}><b style={{ fontWeight: 600 }}>{o.t}</b><span>{d < 0 ? 'закончилась' : d === 0 ? 'сегодня' : `${d} ${plural(d, 'день', 'дня', 'дней')}`}</span></Link>)}</section>}
          <Start me={me} />
          <section className="facts" aria-label="Показатели отдела">
            <Link to="/tasks/analytics"><b>{st.done}</b><span>принято за 30 дней</span></Link>
            <Link to="/tasks?v=all" className={teamLate ? 'bad' : ''}><b>{teamLate}</b><span>просрочено в команде</span></Link>
            <Link to="/tasks/analytics"><b>{st.onTime == null ? '—' : Math.round(st.onTime * 100) + '%'}</b><span>сдано в срок</span></Link>
          </section>
        </div>
        {isAdmin && (
          <aside className="home-side">
            <div className="sec-h"><h2>Ждут вашего решения</h2>{wait > 0 && <span className="badge">{wait}</span>}</div>
            {toReview.slice(0, 5).map(t => <TaskCard key={t.id} t={t} onOpen={openTask} />)}
            {toReview.length > 5 && <Link to="/tasks?v=review" className="btn ghost sm">Все на проверке: {toReview.length}</Link>}
            {ideasWait.length > 0 && <div className="wait-list">{ideasWait.slice(0, 4).map(i => <Link key={i.id} to={'/ideas?i=' + i.id}><Ico n="bulb" size={18} /><span><b>{i.title}</b><small>Идея, {i.author}</small></span></Link>)}</div>}
            {!wait && <div className="empty">Решать нечего: всё проверено.</div>}
          </aside>
        )}
      </div>

      <section>
        <div className="sec-h"><h2>База знаний</h2></div>
        <div className="base">{base.map(([n, l, ic, to]) => <Link key={l} to={to}><Ico n={ic} size={20} /><span>{l}</span><b>{n}</b></Link>)}</div>
        <div className="segs">
          {segments.map(s => <Link key={s.id} to={'/audiences/' + s.id} title={s.full}><Avatar seg={s} size={68} ring={3} /><b>{s.name}</b><small>{s.conf ? 'подтверждён' : 'гипотеза'}</small></Link>)}
        </div>
      </section>
      {modals}
    </main>
  );
}
