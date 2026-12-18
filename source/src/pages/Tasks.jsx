import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { personOf, useData } from '../store';
import { Tabs, TASK_TABS } from '../tabs';
import { Empty, Modal, Pill } from '../ui';
import { PRIORITY, STATUS, STATUS_ORDER, byUrgency, colorOf, dueLabel, fmtDate, initials, isOverdue } from '../tasklib';

export function Person({ p, size = 28, name = true, sub }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
      <span style={{ width: size, height: size, borderRadius: '50%', background: colorOf(p?.id), color: '#fff', fontWeight: 800, fontSize: size * 0.4, display: 'grid', placeItems: 'center', flex: 'none' }}>{initials(p?.name)}</span>
      {name && <span style={{ minWidth: 0 }}><b style={{ fontSize: 14, display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p?.name || 'Не назначено'}</b>{sub && <span className="small muted">{p?.role}</span>}</span>}
    </span>
  );
}

export const StatusPill = ({ s }) => { const m = STATUS[s] || STATUS.todo; return <Pill bg={m.bg} fg={m.fg} dot={m.dot}>{m.l}</Pill>; };

export function TaskCard({ t, onOpen, compact }) {
  const { data } = useData();
  const who = personOf(data, t.assignee);
  const late = isOverdue(t);
  return (
    <button onClick={() => onOpen(t)} className="card lift" style={{ padding: 14, textAlign: 'left', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 10, width: '100%', borderColor: late ? '#F04438' : 'var(--line)' }}>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        {compact && <StatusPill s={t.status} />}
        {t.priority === 'Срочно' && <Pill bg="#FEE4E2" fg="#912018">Срочно</Pill>}
        {(t.returns || 0) > 0 && t.status !== 'done' && <Pill bg="#FCE7F6" fg="#851651">Возвращена</Pill>}
      </div>
      <b style={{ fontSize: 15, lineHeight: 1.3 }}>{t.title}</b>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <Person p={who} size={26} />
        <span style={{ display: 'flex', gap: 10, alignItems: 'center', flex: 'none' }}>
          {(t.comments || []).filter(c => c.kind !== 'log').length > 0 && <span className="small muted">💬 {(t.comments || []).filter(c => c.kind !== 'log').length}</span>}
          {t.due && <span className="small" style={{ fontWeight: 700, color: late ? '#D92D20' : 'var(--mute)' }}>{dueLabel(t)}</span>}
        </span>
      </div>
    </button>
  );
}

// Форма новой задачи / правки
export function TaskForm({ task, onClose }) {
  const { data, me, save, remove, isAdmin } = useData();
  const [v, setV] = useState(() => ({ title: '', desc: '', assignee: '', due: '', priority: 'Обычный', ...task }));
  const [del, setDel] = useState(false);
  const set = k => e => setV(o => ({ ...o, [k]: e.target.value }));
  const ok = v.title.trim() && v.assignee;
  const submit = async e => {
    e.preventDefault(); if (!ok) return;
    const now = new Date().toISOString();
    const base = v.id ? v : { ...v, author: me.id, status: 'todo', createdAt: now, comments: [{ by: me.id, at: now, text: 'создал(а) задачу', kind: 'log' }], returns: 0 };
    await save('tasks', { ...base, title: v.title.trim(), desc: v.desc.trim() });
    onClose();
  };
  const people = data.profiles.slice().sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  return (
    <Modal title={v.id ? 'Изменить задачу' : 'Новая задача'} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <div className="fields">
          <div className="field"><label className="lbl" htmlFor="t-title">Что сделать *</label><input id="t-title" value={v.title} onChange={set('title')} placeholder="Например: 3 креатива на анемию для Reels" autoFocus /></div>
          <div className="field"><label className="lbl">Исполнитель *</label>
            <div className="chips">{people.map(p => <button type="button" key={p.id} className={'chip' + (v.assignee === p.id ? ' on' : '')} style={v.assignee === p.id ? { background: colorOf(p.id), borderColor: colorOf(p.id), color: '#fff' } : null} onClick={() => setV(o => ({ ...o, assignee: p.id }))}>{p.id === me.id ? 'Я' : p.name}<span style={{ opacity: .7, fontWeight: 600 }}> · {p.role}</span></button>)}</div>
            {people.length < 2 && <div className="hint">Коллеги появятся в списке, когда зарегистрируются на сайте.</div>}
          </div>
          <div className="field half"><label className="lbl" htmlFor="t-due">Срок</label><input id="t-due" type="date" value={v.due} onChange={set('due')} /></div>
          <div className="field half"><label className="lbl" htmlFor="t-pr">Приоритет</label><select id="t-pr" value={v.priority} onChange={set('priority')}>{PRIORITY.map(p => <option key={p}>{p}</option>)}</select></div>
          <div className="field"><label className="lbl" htmlFor="t-desc">Подробности</label><textarea id="t-desc" rows={5} value={v.desc} onChange={set('desc')} placeholder="Что именно нужно, ссылки, примеры, требования" /></div>
        </div>
        <div className="form-foot">
          {v.id && (v.author === me.id || isAdmin) && (del
            ? <span className="del-confirm">Удалить задачу? <button type="button" className="btn danger sm" onClick={async () => { await remove('tasks', v.id); onClose(); }}>Да</button><button type="button" className="btn ghost sm" onClick={() => setDel(false)}>Нет</button></span>
            : <button type="button" className="btn ghost danger-text" onClick={() => setDel(true)}>Удалить</button>)}
          <span style={{ flex: 1 }} />
          <button type="button" className="btn ghost" onClick={onClose}>Отмена</button>
          <button className="btn" disabled={!ok}>{v.id ? 'Сохранить' : 'Поставить задачу'}</button>
        </div>
      </form>
    </Modal>
  );
}

// Карточка задачи: действия, комментарии, история
export function TaskView({ id, onClose }) {
  const { data, me, isAdmin, save } = useData();
  const t = data.tasks.find(x => x.id === id);
  const [text, setText] = useState('');
  const [returning, setReturning] = useState(false);
  const [edit, setEdit] = useState(false);
  if (!t) return null;
  if (edit) return <TaskForm task={t} onClose={() => setEdit(false)} />;
  const who = personOf(data, t.assignee), author = personOf(data, t.author);
  const mine = t.assignee === me.id;
  const log = (extra, msg, kind = 'log', note) => {
    const now = new Date().toISOString();
    const c = [...(t.comments || []), { by: me.id, at: now, text: msg, kind }];
    if (note) c.push({ by: me.id, at: now, text: note, kind: 'comment' });
    return save('tasks', { ...t, ...extra, comments: c }, { quiet: true });
  };
  const comment = async () => { if (!text.trim()) return; await log({}, text.trim(), 'comment'); setText(''); };
  const actions = [];
  if (mine && t.status === 'todo') actions.push(<button key="a" className="btn" onClick={() => log({ status: 'progress', startedAt: new Date().toISOString() }, 'взял(а) в работу')}>Взять в работу</button>);
  if (mine && (t.status === 'todo' || t.status === 'progress')) actions.push(<button key="b" className="btn green" onClick={() => log({ status: 'review', doneAt: new Date().toISOString() }, 'отметил(а) выполненной — на проверке', 'log', text.trim() || undefined).then(() => setText(''))}>Выполнено → на проверку</button>);
  if (isAdmin && t.status === 'review') {
    actions.push(<button key="c" className="btn green" onClick={() => log({ status: 'done', acceptedAt: new Date().toISOString() }, 'приняла работу')}>Принять</button>);
    actions.push(<button key="d" className="btn danger-out" onClick={() => setReturning(true)}>Вернуть на доработку</button>);
  }
  if (isAdmin && t.status === 'done') actions.push(<button key="e" className="btn ghost" onClick={() => log({ status: 'progress', acceptedAt: '' }, 'открыла задачу заново')}>Открыть заново</button>);
  const canEdit = t.author === me.id || isAdmin;
  return (
    <Modal title="Задача" onClose={onClose} wide>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <StatusPill s={t.status} />
          {t.priority === 'Срочно' && <Pill bg="#FEE4E2" fg="#912018">Срочно</Pill>}
          {t.due && <Pill bg={isOverdue(t) ? '#FEE4E2' : 'var(--chip)'} fg={isOverdue(t) ? '#912018' : 'var(--sub)'}>{dueLabel(t)}</Pill>}
          {canEdit && <button className="btn ghost sm" style={{ marginLeft: 'auto' }} onClick={() => setEdit(true)}>✎ Изменить</button>}
        </div>
        <h2 style={{ fontSize: 24, fontWeight: 800, lineHeight: 1.25 }}>{t.title}</h2>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: 10 }}>
          <div style={{ background: 'var(--chip)', borderRadius: 14, padding: '10px 12px' }}><div className="small muted" style={{ fontWeight: 700, marginBottom: 6 }}>ИСПОЛНИТЕЛЬ</div><Person p={who} sub /></div>
          <div style={{ background: 'var(--chip)', borderRadius: 14, padding: '10px 12px' }}><div className="small muted" style={{ fontWeight: 700, marginBottom: 6 }}>ПОСТАВИЛ(А) · {fmtDate(t.createdAt)}</div><Person p={author} sub /></div>
        </div>
        {t.desc && <div style={{ whiteSpace: 'pre-line', lineHeight: 1.6 }}>{t.desc}</div>}
        {t.status === 'review' && !isAdmin && <div style={{ background: '#FEF0C7', color: '#93370D', borderRadius: 12, padding: '10px 14px', fontWeight: 600 }}>Ждёт проверки директора по маркетингу</div>}
        {returning && (
          <div className="field" style={{ background: '#FEF3F2', borderRadius: 16, padding: 14 }}>
            <label className="lbl" htmlFor="ret" style={{ color: '#912018' }}>Что доработать</label>
            <textarea id="ret" rows={3} value={text} onChange={e => setText(e.target.value)} placeholder="Исполнитель увидит этот комментарий" autoFocus />
            <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
              <button className="btn danger" disabled={!text.trim()} onClick={async () => { await log({ status: 'progress', returns: (t.returns || 0) + 1, doneAt: '' }, text.trim(), 'return'); setText(''); setReturning(false); }}>Вернуть</button>
              <button className="btn ghost" onClick={() => setReturning(false)}>Отмена</button>
            </div>
          </div>
        )}
        {actions.length > 0 && !returning && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{actions}</div>}

        <div style={{ borderTop: '1px solid var(--line)', paddingTop: 14 }}>
          <b>Комментарии и история</b>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
            {(t.comments || []).map((c, i) => {
              const p = personOf(data, c.by);
              if (c.kind === 'log') return <div key={i} className="small muted" style={{ display: 'flex', gap: 6, alignItems: 'center' }}><span className="dot" style={{ background: 'var(--line)' }} /><b>{p?.name || '—'}</b> {c.text} · {fmtDate(c.at)} {new Date(c.at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</div>;
              return (
                <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                  <Person p={p} size={30} name={false} />
                  <div style={{ background: c.kind === 'return' ? '#FEF3F2' : 'var(--chip)', color: c.kind === 'return' ? '#912018' : 'var(--ink)', borderRadius: 14, padding: '8px 12px', flex: 1, minWidth: 0 }}>
                    <div className="small" style={{ fontWeight: 800 }}>{p?.name || '—'} <span style={{ fontWeight: 500, opacity: .7 }}>· {fmtDate(c.at)}{c.kind === 'return' ? ' · вернула на доработку' : ''}</span></div>
                    <div style={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{c.text}</div>
                  </div>
                </div>
              );
            })}
          </div>
          {!returning && <div className="field" style={{ marginTop: 12, display: 'flex', gap: 8, alignItems: 'flex-end' }}>
            <textarea aria-label="Комментарий" rows={2} value={text} onChange={e => setText(e.target.value)} placeholder="Написать комментарий…" style={{ flex: 1 }} />
            <button className="btn" disabled={!text.trim()} onClick={comment}>Отправить</button>
          </div>}
        </div>
      </div>
    </Modal>
  );
}

export function useTaskModals() {
  const [open, setOpen] = useState(null);
  const [form, setForm] = useState(null);
  return {
    openTask: t => setOpen(t.id), newTask: (preset = {}) => setForm(preset),
    modals: <>{open && <TaskView id={open} onClose={() => setOpen(null)} />}{form && <TaskForm task={form} onClose={() => setForm(null)} />}</>
  };
}

export default function Tasks() {
  const { data, me, isAdmin } = useData();
  const [sp, setSp] = useSearchParams();
  const view = sp.get('v') || 'mine';
  const [who, setWho] = useState('');
  const { openTask, newTask, modals } = useTaskModals();
  const views = [['mine', 'Мои'], ['given', 'Поставил(а) я'], ['all', 'Все задачи']];
  if (isAdmin) views.push(['review', 'На проверке · ' + data.tasks.filter(t => t.status === 'review').length]);
  const list = useMemo(() => data.tasks.filter(t =>
    (view === 'mine' ? t.assignee === me.id : view === 'given' ? t.author === me.id : view === 'review' ? t.status === 'review' : true) && (!who || t.assignee === who)
  ).sort(byUrgency), [data.tasks, view, who, me.id]);
  const cols = view === 'review' ? ['review'] : STATUS_ORDER;
  return (
    <main className="page">
      <div className="head">
        <h1>Задачи</h1>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}><button className="btn" onClick={() => newTask()}>+ Новая задача</button><Tabs items={TASK_TABS} /></div>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {views.map(([k, l]) => <button key={k} className={'filter' + (view === k ? ' on' : '')} onClick={() => setSp({ v: k })}>{l}</button>)}
        {view === 'all' && <select aria-label="Исполнитель" value={who} onChange={e => setWho(e.target.value)} style={{ height: 40, borderRadius: 999, border: '1px solid var(--line)', background: 'var(--card)', padding: '0 14px', fontWeight: 700 }}>
          <option value="">Все исполнители</option>{data.profiles.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>}
      </div>
      <section className="board" style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(min(100%, 260px), 1fr))` }}>
        {cols.map(s => {
          const items = list.filter(t => t.status === s);
          const m = STATUS[s];
          return (
            <div key={s} className="col">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 4px 10px' }}><span className="dot" style={{ background: m.dot, width: 10, height: 10 }} /><b>{m.l}</b><span className="muted small" style={{ fontWeight: 700 }}>{items.length}</span></div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {(s === 'done' ? items.slice(0, 20) : items).map(t => <TaskCard key={t.id} t={t} onOpen={openTask} />)}
                {!items.length && <div className="muted small" style={{ padding: 16, textAlign: 'center', border: '2px dashed var(--line)', borderRadius: 16 }}>Пусто</div>}
              </div>
            </div>
          );
        })}
      </section>
      {!data.tasks.length && <Empty>Задач пока нет. Нажмите «Новая задача», выберите исполнителя и срок.</Empty>}
      <p className="note">Исполнитель отмечает задачу выполненной — она уходит на проверку. Принять или вернуть на доработку может только директор по маркетингу.</p>
      {modals}
    </main>
  );
}
