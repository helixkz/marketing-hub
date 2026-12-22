import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { personOf, useData } from '../store';
import { Tabs, TASK_TABS } from '../tabs';
import { Empty, Ico, Modal, Pill } from '../ui';
import { CommentBox, Rich, mentioned } from '../comments';
import { REPEAT, byDone, newId, nextDue, LINKS, PRIORITY, STATUS, STATUS_ORDER, assigneesOf, hasAssignee, linkOf, byUrgency, colorOf, dueLabel, fmtDate, initials, isOverdue } from '../tasklib';

export function PersonPic({ p, size = 28 }) {
  return p?.avatar
    ? <img loading="lazy" decoding="async" src={p.avatar} alt="" style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', flex: 'none', background: 'var(--chip)' }} />
    : <span style={{ width: size, height: size, borderRadius: '50%', background: colorOf(p?.id), color: '#fff', fontWeight: 700, fontSize: size * 0.4, display: 'grid', placeItems: 'center', flex: 'none' }}>{initials(p?.name)}</span>;
}

export function Person({ p, size = 28, name = true, sub }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
      <PersonPic p={p} size={size} />
      {name && <span style={{ minWidth: 0 }}><b style={{ fontSize: 14, display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p?.name || 'Не назначено'}</b>{sub && <span className="small muted">{p?.role}</span>}</span>}
    </span>
  );
}

// Несколько исполнителей: стопка аватарок + подпись («Имя» или «Имя +2»)
export function People({ ids, size = 26, names = true, max = 4 }) {
  const { data } = useData();
  const ps = ids.map(id => personOf(data, id)).filter(Boolean);
  if (!ps.length) return <Person p={null} size={size} />;
  if (ps.length === 1) return <Person p={ps[0]} size={size} name={names} />;
  const shown = ps.slice(0, max), rest = ps.length - shown.length;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0 }} title={ps.map(p => p.name).join(', ')}>
      <span style={{ display: 'inline-flex', flex: 'none' }}>
        {shown.map((p, i) => <span key={p.id} style={{ marginLeft: i ? -size * 0.3 : 0, borderRadius: '50%', boxShadow: '0 0 0 2px var(--card)', display: 'inline-flex' }}><PersonPic p={p} size={size} /></span>)}
        {rest > 0 && <span style={{ marginLeft: -size * 0.3, width: size, height: size, borderRadius: '50%', background: 'var(--chip)', color: 'var(--sub)', fontWeight: 700, fontSize: size * 0.38, display: 'grid', placeItems: 'center', boxShadow: '0 0 0 2px var(--card)' }}>+{rest}</span>}
      </span>
      {names && <b style={{ fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{ps[0].name.split(' ')[0]} +{ps.length - 1}</b>}
    </span>
  );
}

export const StatusPill = ({ s }) => { const m = STATUS[s] || STATUS.todo; return <Pill bg={m.bg} fg={m.fg} dot={m.dot}>{m.l}</Pill>; };

// Все действия с задачей в одном месте: ими пользуются карточка, доска и окно задачи
export function useTaskOps() {
  const { me, isAdmin, save, flash } = useData();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  // одно нажатие — одно действие
  const act = async fn => { if (lock.current) return null; lock.current = true; setBusy(true); try { return await fn(); } finally { lock.current = false; setBusy(false); } };
  const log = (t, extra, msg, kind = 'log', note, more) => {
    const now = new Date().toISOString();
    const c = [...(t.comments || []), { by: me.id, at: now, text: msg, kind, ...more }];
    if (note) c.push({ by: me.id, at: now, text: note, kind: 'comment' });
    return save('tasks', { ...t, ...extra, comments: c }, { quiet: true, base: t });
  };
  const take = t => act(() => log(t, { status: 'progress', startedAt: new Date().toISOString() }, 'взял(а) в работу'));
  const submit = (t, note) => act(() => log(t, { status: 'review', doneAt: new Date().toISOString() }, 'сдал(а) на проверку', 'log', note));
  const reopen = t => act(() => log(t, { status: 'progress', acceptedAt: '', doneAt: '' }, 'открыл(а) задачу заново'));
  const accept = t => act(async () => {
    const again = t.repeat && !t.nextId ? newId('ta') : '';
    const now = new Date().toISOString();
    const r = await log(t, { status: 'done', acceptedAt: now, ...(again && { nextId: again }) }, 'принял(а) работу');
    if (!r || !again) return r;
    const { id: _i, order: _o, startedAt: _s, doneAt: _d, acceptedAt: _a, nextId: _n, ...rest } = t;
    const due = nextDue(t.due, t.repeat);
    const n = await save('tasks', { ...rest, id: again, status: 'todo', due, returns: 0, createdAt: now, checklist: (t.checklist || []).map(c => ({ ...c, done: false })), comments: [{ by: me.id, at: now, text: 'повтор: задача создана автоматически', kind: 'log' }] }, { quiet: true });
    if (n) flash('Принято. Следующая такая задача создана, срок ' + fmtDate(due));
    return r;
  });
  // следующий шаг для этого человека — кнопка прямо на карточке
  const next = t => {
    const mine = hasAssignee(t, me.id);
    if (mine && t.status === 'todo') return { l: 'Взять в работу', run: () => take(t).then(r => r && flash('Задача в работе')) };
    if (mine && t.status === 'progress') return { l: 'Сдать', run: () => submit(t).then(r => r && flash('Сдано на проверку')) };
    if (isAdmin && t.status === 'review') return { l: 'Принять', run: () => accept(t).then(r => r && !t.repeat && flash('Работа принята')) };
    return null;
  };
  // перетаскивание между колонками подчиняется тем же правилам
  const move = (t, to, openTask) => {
    const mine = hasAssignee(t, me.id), from = t.status;
    if (from === to) return;
    if (from === 'todo' && to === 'progress') return mine ? take(t) : flash('Взять задачу в работу может только исполнитель');
    if ((from === 'todo' || from === 'progress') && to === 'review') return mine ? submit(t) : flash('Сдать задачу может только исполнитель');
    if (from === 'review' && to === 'done') return isAdmin ? accept(t) : flash('Принимает работу директор по маркетингу');
    if (from === 'review' && to === 'progress') { if (!isAdmin) return flash('Вернуть на доработку может директор по маркетингу'); openTask(t, true); return; }
    if (from === 'done' && to === 'progress') return isAdmin ? reopen(t) : flash('Открыть заново может директор по маркетингу');
    flash('Так нельзя: порядок — новая, в работе, на проверке, выполнено');
  };
  return { busy, act, log, take, submit, accept, reopen, next, move };
}

export function TaskCard({ t, onOpen, compact, drag }) {
  const { data } = useData();
  const { next, busy } = useTaskOps();
  const late = isOverdue(t), step = next(t);
  const lk = linkOf(data, t), says = (t.comments || []).filter(c => c.kind !== 'log').length, list = t.checklist || [];
  const today = !late && dueLabel(t) === 'срок сегодня';
  const tags = compact || t.priority === 'Срочно' || ((t.returns || 0) > 0 && t.status !== 'done') || lk || (t.repeat && t.status !== 'done');
  return (
    <div role="button" tabIndex={0} className={'task' + (late ? ' late' : '') + (t.status === 'done' ? ' done' : '')} onClick={() => onOpen(t)} onKeyDown={e => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onOpen(t); } }}
      draggable={!!drag} onDragStart={drag && (e => { e.dataTransfer.setData('text/task', t.id); e.dataTransfer.effectAllowed = 'move'; })}>
      {tags && <div className="task-tags">
        {compact && <StatusPill s={t.status} />}
        {t.priority === 'Срочно' && <Pill bg="#FEE4E2" fg="#912018">Срочно</Pill>}
        {(t.returns || 0) > 0 && t.status !== 'done' && <Pill bg="#FEF0C7" fg="#93370D">Возвращена</Pill>}
        {lk && <Pill>{lk.l}</Pill>}
        {t.repeat && t.status !== 'done' && <span className="muted" title={REPEAT[t.repeat]}><Ico n="repeat" size={15} /></span>}
      </div>}
      <b className="task-t">{t.title}</b>
      {list.length > 0 && <span className="task-bar" title={'Чек-лист: ' + list.filter(c => c.done).length + ' из ' + list.length}><i style={{ width: list.filter(c => c.done).length / list.length * 100 + '%' }} /></span>}
      <div className="task-f">
        <People ids={assigneesOf(t)} size={26} names={!compact || assigneesOf(t).length < 2} />
        <span className="task-m">
          {says > 0 && <span title="Комментарии"><Ico n="chat" size={15} />{says}</span>}
          {t.due && <span className={'due' + (late ? ' late' : today ? ' today' : '')}>{dueLabel(t)}</span>}
        </span>
      </div>
      {step && <button className="task-go" disabled={busy} onClick={e => { e.stopPropagation(); step.run(); }}>{step.l}</button>}
    </div>
  );
}

// Форма новой задачи / правки
export function TaskForm({ task, onClose, onSaved }) {
  const { data, me, save, remove, isAdmin } = useData();
  const [v, setV] = useState(() => ({ title: '', desc: '', due: '', priority: 'Обычный', repeat: '', ...task, assignees: assigneesOf(task), link: task?.link || null }));
  const [list, setList] = useState(() => (task?.checklist || []).map(c => c.t).join('\n'));
  const [orig] = useState(task); // какой задача была при открытии формы
  const [first] = useState(() => JSON.stringify([v, list]));
  const [del, setDel] = useState(false);
  const [busy, setBusy] = useState(false);
  // id новой задачи создаём заранее: повторное нажатие перезапишет ту же задачу, а не создаст вторую
  const [draftId] = useState(() => newId('ta'));
  const set = k => e => setV(o => ({ ...o, [k]: e.target.value }));
  const ok = v.title.trim() && v.assignees.length && (!v.link || v.link.id);
  const toggle = id => setV(o => ({ ...o, assignees: o.assignees.includes(id) ? o.assignees.filter(x => x !== id) : [...o.assignees, id] }));
  const submit = async e => {
    e.preventDefault(); if (!ok || busy) return;
    setBusy(true);
    const now = new Date().toISOString();
    const base = v.id ? v : { ...v, id: draftId, author: me.id, status: 'todo', createdAt: now, comments: [{ by: me.id, at: now, text: 'создал(а) задачу', kind: 'log' }], returns: 0 };
    const old = task?.checklist || [];
    const checklist = list.split('\n').map(s => s.trim()).filter(Boolean).map(t => ({ t, done: !!old.find(c => c.t === t)?.done }));
    const r = await save('tasks', { ...base, assignee: v.assignees[0], title: v.title.trim(), desc: (v.desc || '').trim(), link: v.link || null, checklist }, { base: v.id ? orig : undefined });
    setBusy(false);
    if (r) { onSaved?.(r); onClose(); }
  };
  const people = data.profiles.slice().sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  return (
    <Modal title={v.id ? 'Изменить задачу' : 'Новая задача'} onClose={onClose} dirty={JSON.stringify([v, list]) !== first}>
      <form className="form" onSubmit={submit}>
        <div className="fields">
          <div className="field"><label className="lbl" htmlFor="t-title">Что сделать *</label><input id="t-title" value={v.title} onChange={set('title')} placeholder="Например: 3 креатива на анемию для Reels" autoFocus /></div>
          <div className="field"><label className="lbl">Исполнители * <span className="muted" style={{ fontWeight: 600 }}>— можно выбрать нескольких</span></label>
            <div className="chips">{people.map(p => { const on = v.assignees.includes(p.id); return (
              <button type="button" key={p.id} aria-pressed={on} className={'chip' + (on ? ' on' : '')} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, paddingLeft: 6, ...(on ? { background: colorOf(p.id), borderColor: colorOf(p.id), color: '#fff' } : null) }} onClick={() => toggle(p.id)}>
                <span style={{ display: 'inline-flex', borderRadius: '50%', boxShadow: on ? '0 0 0 2px rgba(255,255,255,.9)' : 'none' }}><PersonPic p={p} size={24} /></span>{p.id === me.id ? 'Я' : p.name}<span style={{ opacity: .7, fontWeight: 600 }}> · {p.role}</span>{on && <span aria-hidden="true">✓</span>}
              </button>); })}</div>
            {people.length < 2 && <div className="hint">Коллеги появятся в списке, когда зарегистрируются на сайте.</div>}
          </div>
          <div className="field"><label className="lbl" htmlFor="t-lt">Связать с <span className="muted" style={{ fontWeight: 600 }}>— необязательно</span></label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <select id="t-lt" style={{ flex: '0 1 160px' }} value={v.link?.type || ''} onChange={e => setV(o => ({ ...o, link: e.target.value ? { type: e.target.value, id: '', title: '' } : null }))}>
                <option value="">Без привязки</option>{Object.entries(LINKS).map(([k, m]) => <option key={k} value={k}>{m.l}</option>)}
              </select>
              {v.link?.type && <select aria-label="Что именно" style={{ flex: '1 1 200px', minWidth: 0 }} value={v.link.id} onChange={e => { const m = LINKS[v.link.type]; const it = data[m.collection].find(x => x.id === e.target.value); setV(o => ({ ...o, link: { type: o.link.type, id: e.target.value, title: it ? m.title(it) : '' } })); }}>
                <option value="">Выберите…</option>{data[LINKS[v.link.type].collection].map(x => <option key={x.id} value={x.id}>{LINKS[v.link.type].title(x)}</option>)}
              </select>}
            </div>
          </div>
          <div className="field half"><label className="lbl" htmlFor="t-due">Срок</label><input id="t-due" type="date" value={v.due} onChange={set('due')} /></div>
          <div className="field half"><label className="lbl" htmlFor="t-pr">Приоритет</label><select id="t-pr" value={v.priority} onChange={set('priority')}>{PRIORITY.map(p => <option key={p}>{p}</option>)}</select></div>
          <div className="field"><label className="lbl" htmlFor="t-desc">Подробности</label><textarea id="t-desc" rows={5} value={v.desc} onChange={set('desc')} placeholder="Что именно нужно, ссылки, примеры, требования" /></div>
          <div className="field half"><label className="lbl" htmlFor="t-cl">Чек-лист</label><textarea id="t-cl" rows={3} value={list} onChange={e => setList(e.target.value)} placeholder="Каждый шаг с новой строки" /></div>
          <div className="field half"><label className="lbl" htmlFor="t-rep">Повтор</label><select id="t-rep" value={v.repeat || ''} onChange={set('repeat')}>{Object.entries(REPEAT).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select><div className="hint">Когда задачу примут, следующая появится сама.</div></div>
        </div>
        <div className="form-foot">
          {v.id && (v.author === me.id || isAdmin) && (del
            ? <span className="del-confirm">Удалить задачу? <button type="button" className="btn danger sm" onClick={async () => { if (await remove('tasks', v.id) !== false) onClose(); }}>Да</button><button type="button" className="btn ghost sm" onClick={() => setDel(false)}>Нет</button></span>
            : <button type="button" className="btn ghost danger-text" onClick={() => setDel(true)}>Удалить</button>)}
          <span style={{ flex: 1 }} />
          <button type="button" className="btn ghost" onClick={onClose}>Отмена</button>
          <button className="btn" disabled={!ok || busy}>{busy ? 'Сохраняю…' : v.id ? 'Сохранить' : 'Поставить задачу'}</button>
        </div>
      </form>
    </Modal>
  );
}

// Карточка задачи: действия, комментарии, история
export function TaskView({ id, onClose, back }) {
  const { data, me, isAdmin, save, flash } = useData();
  const ops = useTaskOps(), sending = ops.busy, act = ops.act;
  const t = data.tasks.find(x => x.id === id);
  const [text, setText] = useState('');
  const [returning, setReturning] = useState(!!back);
  const [edit, setEdit] = useState(false);
  const [dup, setDup] = useState(false);
  const nav = useNavigate();
  if (!t) return null;
  if (edit) return <TaskForm task={t} onClose={() => setEdit(false)} />;
  if (dup) return <TaskForm task={{ title: t.title, desc: t.desc, priority: t.priority, repeat: t.repeat || '', assignees: assigneesOf(t), link: t.link || null, checklist: (t.checklist || []).map(c => ({ t: c.t })) }} onClose={() => setDup(false)} onSaved={onClose} />;
  const ids = assigneesOf(t), author = personOf(data, t.author);
  const mine = ids.includes(me.id);
  const log = (...a) => ops.log(t, ...a);
  // текст стираем только после успешного сохранения
  const comment = ({ img }) => act(async () => { const s = text.trim(), to = mentioned(s, data.profiles).filter(x => x !== me.id); const r = await log({}, s, 'comment', undefined, { ...(to.length && { to }), ...(img && { img }) }); if (r) setText(''); return r; });
  const tick = i => act(() => save('tasks', { ...t, checklist: t.checklist.map((c, j) => (j === i ? { ...c, done: !c.done } : c)) }, { quiet: true, base: t }));
  const copy = () => navigator.clipboard.writeText(location.href.split('#')[0] + '#/tasks?t=' + t.id).then(() => flash('Ссылка на задачу скопирована'), () => flash('Браузер не дал скопировать ссылку'));
  const actions = [];
  if (mine && t.status === 'todo') actions.push(<button key="a" className="btn" disabled={sending} onClick={() => ops.take(t)}>Взять в работу</button>);
  if (mine && (t.status === 'todo' || t.status === 'progress')) actions.push(<button key="b" className={'btn' + (t.status === 'todo' ? ' ghost' : '')} disabled={sending} onClick={() => ops.submit(t, text.trim() || undefined).then(r => r && setText(''))}>Сдать на проверку</button>);
  if (isAdmin && t.status === 'review') {
    actions.push(<button key="c" className="btn" disabled={sending} onClick={() => ops.accept(t)}>Принять</button>);
    actions.push(<button key="d" className="btn danger-out" onClick={() => setReturning(true)}>Вернуть на доработку</button>);
  }
  if (isAdmin && t.status === 'done') actions.push(<button key="e" className="btn ghost" disabled={sending} onClick={() => ops.reopen(t)}>Открыть заново</button>);
  const canEdit = t.author === me.id || isAdmin;
  return (
    <Modal title="Задача" onClose={onClose} wide dirty={!!text.trim()}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <StatusPill s={t.status} />
          {t.priority === 'Срочно' && <Pill bg="#FEE4E2" fg="#912018">Срочно</Pill>}
          {t.due && <Pill bg={isOverdue(t) ? '#FEE4E2' : 'var(--chip)'} fg={isOverdue(t) ? '#912018' : 'var(--sub)'}>{dueLabel(t)}</Pill>}
          {t.repeat && <Pill><Ico n="repeat" size={14} />{REPEAT[t.repeat]}</Pill>}
          <span style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}><button className="btn ghost sm" onClick={copy}>Ссылка</button><button className="btn ghost sm" onClick={() => setDup(true)}>Дублировать</button>{canEdit && <button className="btn ghost sm" onClick={() => setEdit(true)}><Ico n="edit" size={16} />Изменить</button>}</span>
        </div>
        <h2 style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.25 }}>{t.title}</h2>
        {(() => { const lk = linkOf(data, t); return lk && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="small muted" style={{ fontWeight: 700 }}>Связано:</span>
            {lk.to ? <button className="btn ghost sm" onClick={() => { onClose(); nav(lk.to); }}>{lk.l}: {lk.title}</button> : <Pill>{lk.l}: {lk.title} (удалено)</Pill>}
          </div>); })()}
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: 10 }}>
          <div style={{ background: 'var(--chip)', borderRadius: 14, padding: '10px 12px' }}><div className="small muted" style={{ fontWeight: 700, marginBottom: 6 }}>{ids.length > 1 ? 'Исполнители' : 'Исполнитель'}</div><div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{ids.map(id => <Person key={id} p={personOf(data, id)} sub />)}{!ids.length && <Person p={null} />}</div></div>
          <div style={{ background: 'var(--chip)', borderRadius: 14, padding: '10px 12px' }}><div className="small muted" style={{ fontWeight: 700, marginBottom: 6 }}>Поставил(а) {fmtDate(t.createdAt)}</div><Person p={author} sub /></div>
        </div>
        {t.desc && <div style={{ whiteSpace: 'pre-line', lineHeight: 1.6, overflowWrap: 'anywhere' }}><Rich text={t.desc} /></div>}
        {t.checklist?.length > 0 && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}><b>Чек-лист</b><span className="small muted">{t.checklist.filter(c => c.done).length} из {t.checklist.length}</span></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>{t.checklist.map((c, i) => (
              <label key={i} className="check" style={{ fontWeight: 600, padding: '6px 0', cursor: mine || canEdit ? 'pointer' : 'default' }}><input type="checkbox" checked={!!c.done} disabled={sending || !(mine || canEdit)} onChange={() => tick(i)} /><span style={c.done ? { textDecoration: 'line-through', color: 'var(--mute)' } : null}>{c.t}</span></label>
            ))}</div>
          </div>
        )}
        {t.status === 'review' && !isAdmin && <div style={{ background: '#FEF0C7', color: '#93370D', borderRadius: 12, padding: '10px 14px', fontWeight: 600 }}>Ждёт проверки директора по маркетингу</div>}
        {returning && (
          <div className="field" style={{ background: '#FEF3F2', borderRadius: 16, padding: 14 }}>
            <label className="lbl" htmlFor="ret" style={{ color: '#912018' }}>Что доработать</label>
            <textarea id="ret" rows={3} value={text} onChange={e => setText(e.target.value)} placeholder="Исполнитель увидит этот комментарий" autoFocus />
            <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
              <button className="btn danger" disabled={!text.trim() || sending} onClick={() => act(async () => { if (await log({ status: 'progress', returns: (t.returns || 0) + 1, doneAt: '' }, text.trim(), 'return')) { setText(''); setReturning(false); } })}>Вернуть</button>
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
                    <div className="small" style={{ fontWeight: 700 }}>{p?.name || '—'} <span style={{ fontWeight: 500, opacity: .7 }}>· {fmtDate(c.at)}{c.kind === 'return' ? ' · вернул(а) на доработку' : ''}</span></div>
                    {c.text && <div style={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}><Rich text={c.text} /></div>}
                    {c.img && <a className="cimg" href={c.img} target="_blank" rel="noreferrer" onClick={e => { if (c.img.startsWith('data:')) { e.preventDefault(); const w = window.open(); if (w) { w.document.title = 'Картинка'; const im = w.document.createElement('img'); im.src = c.img; im.style.maxWidth = '100%'; w.document.body.append(im); } } }}><img loading="lazy" src={c.img} alt="Картинка к комментарию" /></a>}
                  </div>
                </div>
              );
            })}
          </div>
          {!returning && <CommentBox text={text} setText={setText} busy={sending} onSend={comment} />}
        </div>
      </div>
    </Modal>
  );
}

// Блок «Задачи по этому объекту» для идеи, креатива или оффера + кнопка «+ Задача»
export function LinkedTasks({ type, id, title, preset }) {
  const { data } = useData();
  const { openTask, newTask, modals } = useTaskModals();
  const list = data.tasks.filter(t => t.link?.type === type && t.link.id === id).sort(byUrgency);
  return (
    <div style={{ borderTop: '1px solid var(--line)', paddingTop: 14, marginTop: 6, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <b>Задачи{list.length ? ' · ' + list.length : ''}</b>
        <button type="button" className="btn ghost sm" style={{ marginLeft: 'auto' }} onClick={() => newTask({ link: { type, id, title }, ...preset })}>+ Задача</button>
      </div>
      {list.map(t => (
        <button type="button" key={t.id} className="card lift" onClick={() => openTask(t)} style={{ padding: '8px 12px', display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left', cursor: 'pointer', width: '100%' }}>
          <StatusPill s={t.status} />
          <span style={{ flex: 1, minWidth: 0, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.title}</span>
          <People ids={assigneesOf(t)} size={22} names={false} />
        </button>
      ))}
      {!list.length && <span className="small muted">Пока нет задач. Нажмите «+ Задача», чтобы поставить исполнителя и срок.</span>}
      {modals}
    </div>
  );
}

export function useTaskModals() {
  const [open, setOpen] = useState(null);
  const [form, setForm] = useState(null);
  return {
    openTask: (t, back) => setOpen({ id: t.id, back: back === true }), newTask: (preset = {}) => setForm(preset),
    modals: <>{open && <TaskView key={open.id} id={open.id} back={open.back} onClose={() => setOpen(null)} />}{form && <TaskForm task={form} onClose={() => setForm(null)} />}</>
  };
}

export default function Tasks() {
  const { data, me, isAdmin, flash } = useData();
  const [sp, setSp] = useSearchParams();
  const view = sp.get('v') || 'mine';
  const [who, setWho] = useState(sp.get('who') || '');
  const { openTask, newTask, modals } = useTaskModals();
  // ссылки «Новая задача» с главной и из меню установленного приложения открывают форму сразу
  useEffect(() => { if (sp.get('new')) { newTask(); setSp({ v: sp.get('v') || 'mine' }, { replace: true }); } }, [sp.get('new')]); // eslint-disable-line
  // ссылка на конкретную задачу: из поиска, из Telegram или от коллеги
  useEffect(() => { const id = sp.get('t'); if (!id) return; const t = data.tasks.find(x => x.id === id); if (t) openTask(t); else flash('Эта задача удалена или ещё не загрузилась'); setSp({ v: sp.get('v') || 'mine' }, { replace: true }); }, [sp.get('t')]); // eslint-disable-line
  const [more, setMore] = useState(8);
  const ops = useTaskOps();
  const [over, setOver] = useState('');
  const views = [['mine', 'Мои'], ['given', 'Поставил(а) я'], ['all', 'Все задачи']];
  if (isAdmin) views.push(['review', 'На проверке · ' + data.tasks.filter(t => t.status === 'review').length]);
  const list = useMemo(() => data.tasks.filter(t =>
    view === 'mine' ? hasAssignee(t, me.id) : view === 'given' ? t.author === me.id : view === 'review' ? t.status === 'review' : !who || hasAssignee(t, who)
  ).sort(byUrgency), [data.tasks, view, who, me.id]);
  const [q, setQ] = useState(''), [hot, setHot] = useState(''); // быстрые фильтры доски
  const need = q.trim().toLowerCase();
  const shown = list.filter(t => (!need || (t.title + ' ' + (t.desc || '')).toLowerCase().includes(need)) && (!hot || (hot === 'late' ? isOverdue(t) : t.priority === 'Срочно' && t.status !== 'done')));
  const cols = view === 'review' ? ['review'] : STATUS_ORDER;
  const colOf = s => { const l = shown.filter(t => t.status === s); return s === 'done' ? l.sort(byDone) : l; };
  // на телефоне видна одна колонка: выбранная или первая, где есть задачи
  const [pick, setPick] = useState('');
  const col = cols.includes(pick) ? pick : cols.find(s => shown.some(t => t.status === s)) || cols[0];
  return (
    <main className="page">
      <div className="head">
        <h1>Задачи</h1>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}><button className="btn" onClick={() => newTask()}>+ Новая задача</button><Tabs items={TASK_TABS} /></div>
      </div>
      <div className="scroll-x">
        {views.map(([k, l]) => <button key={k} className={'filter' + (view === k ? ' on' : '')} onClick={() => { setSp({ v: k }); setPick(''); }}>{l}</button>)}
      </div>
      <div className="scroll-x tasks-f">
        <input type="search" aria-label="Найти задачу" placeholder="Найти задачу" value={q} onChange={e => setQ(e.target.value)} />
        <button className={'filter' + (hot === 'hot' ? ' on' : '')} aria-pressed={hot === 'hot'} onClick={() => setHot(h => (h === 'hot' ? '' : 'hot'))}>Срочные</button>
        <button className={'filter' + (hot === 'late' ? ' on' : '')} aria-pressed={hot === 'late'} onClick={() => setHot(h => (h === 'late' ? '' : 'late'))}>Просроченные</button>
        {view === 'all' && <select aria-label="Исполнитель" value={who} onChange={e => setWho(e.target.value)}>
          <option value="">Все исполнители</option>{data.profiles.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>}
        {(need || hot) && <span className="small muted">найдено {shown.length}</span>}
      </div>
      {cols.length > 1 && <div className="col-tabs" role="tablist" aria-label="Статус">{cols.map(s => (
        <button key={s} role="tab" aria-selected={col === s} className={col === s ? 'on' : ''} onClick={() => setPick(s)}><span className="dot" style={{ background: STATUS[s].dot }} />{STATUS[s].l}<b>{shown.filter(t => t.status === s).length}</b></button>
      ))}</div>}
      <section className="board" style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(min(100%, 260px), 1fr))` }}>
        {cols.map(s => {
          const items = colOf(s);
          const m = STATUS[s];
          return (
            <div key={s} className={'col' + (s === col ? ' cur' : '') + (over === s ? ' over' : '')}
              onDragOver={e => { if (e.dataTransfer.types.includes('text/task')) { e.preventDefault(); if (over !== s) setOver(s); } }} onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(''); }}
              onDrop={e => { e.preventDefault(); setOver(''); const t = data.tasks.find(x => x.id === e.dataTransfer.getData('text/task')); if (t) ops.move(t, s, openTask); }}>
              <div className="col-h" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 4px 10px' }}><span className="dot" style={{ background: m.dot, width: 10, height: 10 }} /><b>{m.l}</b><span className="muted small" style={{ fontWeight: 700 }}>{items.length}</span></div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {(s === 'done' ? items.slice(0, more) : items).map(t => <TaskCard key={t.id} t={t} onOpen={openTask} drag />)}
                {s === 'done' && items.length > more && <button className="btn ghost sm" onClick={() => setMore(n => n + 20)}>Показать ещё {Math.min(20, items.length - more)}</button>}
                {!items.length && <div className="col-empty">{{ todo: 'Новых задач нет', progress: 'В работе ничего нет', review: 'На проверке пусто', done: 'Пока ничего не принято' }[s]}</div>}
              </div>
            </div>
          );
        })}
      </section>
      {!data.tasks.length && <Empty>Задач пока нет. Нажмите «Новая задача», выберите исполнителя и срок.</Empty>}
      <p className="note"><span className="drag-hint">Карточки можно перетаскивать между колонками. </span>Исполнитель сдаёт работу на проверку, принимает или возвращает её директор по маркетингу.</p>
      {modals}
    </main>
  );
}
