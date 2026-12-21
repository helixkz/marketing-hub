import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useData } from '../store';
import { EditModal, Empty, Ic, Pill } from '../ui';
import { LinkedTasks } from './Tasks';

const ST = {
  wait: { l: 'Ожидает решения', bg: '#FFFAEB', ink: '#93370D', dot: '#F79009' },
  yes: { l: 'Согласовано', bg: '#ECFDF3', ink: '#05603A', dot: '#12B76A' },
  no: { l: 'Отказано', bg: '#FEF3F2', ink: '#912018', dot: '#F04438' }
};
const CAT = { 'Оффер': ['tag', '#12B76A'], 'Реклама': ['pin', '#2E90FA'], 'Контент': ['film', '#EE46BC'], 'Другое': ['bulb', '#F79009'] };
const today = () => new Date().toLocaleDateString('ru-RU');

function Card({ i }) {
  const { data, save, remove, me, isAdmin, flash } = useData();
  const [open, setOpen] = useState(false);
  const [rej, setRej] = useState(false);
  const [reason, setReason] = useState('');
  const [edit, setEdit] = useState(false);
  const s = ST[i.status] || ST.wait;
  const [icon, cc] = CAT[i.cat] || CAT['Другое'];
  const decide = async (status, why = '') => {
    const r = await save('ideas', { ...i, status, reason: why, decidedBy: me.name, decidedAt: status === 'wait' ? '' : today() });
    // Согласовали идею — автоматически создаём задачу на её реализацию (один раз), исполнитель — автор идеи
    if (r && status === 'yes' && !data.tasks.some(t => t.link?.type === 'idea' && t.link.id === i.id)) {
      const author = data.profiles.find(p => p.id === i.authorId) || data.profiles.find(p => p.name === i.author);
      const to = author?.id || me.id, now = new Date().toISOString();
      await save('tasks', {
        id: 'ta' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        title: 'Реализовать идею: ' + i.title, desc: i.desc || '', author: me.id, assignee: to, assignees: [to], status: 'todo', priority: 'Обычный', due: '',
        createdAt: now, comments: [{ by: me.id, at: now, text: 'создал(а) задачу при согласовании идеи', kind: 'log' }], returns: 0, link: { type: 'idea', id: i.id, title: i.title }
      }, { quiet: true });
      flash('Идея согласована. Создана задача для ' + (author?.name || me.name) + ': срок и детали можно поправить на вкладке «Задачи»');
    }
  };
  const canEdit = isAdmin || i.authorId === me.id || (!i.authorId && i.author === me.name);
  return (
    <article className="card" style={{ padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        <Pill bg={s.bg} fg={s.ink} dot={s.dot}>{s.l}</Pill><Pill>{i.cat}</Pill>
        <span className="small muted" style={{ marginLeft: 'auto', fontWeight: 600 }}>{i.date}</span>
      </div>
      <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
        <Ic name={icon} color={cc} size={48} />
        <div style={{ minWidth: 0 }}>
          <h2 style={{ fontSize: 21, fontWeight: 800, lineHeight: 1.3 }}>{i.title}</h2>
          <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, color: 'var(--sub)' }}>
            <span style={{ width: 28, height: 28, borderRadius: '50%', background: '#155EEF', color: '#fff', fontWeight: 800, fontSize: 13, display: 'grid', placeItems: 'center' }}>{(i.author || '?').trim()[0]?.toUpperCase()}</span>
            <span><b style={{ color: 'var(--ink)' }}>{i.author}</b> · автор идеи</span>
          </div>
        </div>
      </div>
      {open && <div style={{ background: 'var(--chip)', borderRadius: 16, padding: '16px 18px', lineHeight: 1.6, whiteSpace: 'pre-line' }}>{i.desc}</div>}
      {i.status === 'no' && <div style={{ background: '#FEF3F2', color: '#912018', borderRadius: 14, padding: '12px 16px' }}><b>Причина отказа:</b> {i.reason}{i.decidedBy && <span style={{ opacity: .75 }}> — {i.decidedBy}, {i.decidedAt}</span>}</div>}
      {i.status === 'yes' && <div style={{ background: '#ECFDF3', color: '#05603A', borderRadius: 14, padding: '12px 16px', fontWeight: 700 }}>Согласовано — можно брать в работу{i.decidedBy && <span style={{ fontWeight: 500 }}> · {i.decidedBy}, {i.decidedAt}</span>}</div>}
      {(i.status === 'yes' || data.tasks.some(t => t.link?.type === 'idea' && t.link.id === i.id)) && <LinkedTasks type="idea" id={i.id} title={i.title} />}
      {rej && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} className="field">
          <label className="lbl" htmlFor={'r' + i.id}>Причина отказа</label>
          <textarea id={'r' + i.id} rows={3} value={reason} onChange={e => setReason(e.target.value)} placeholder="Почему не подходит — автор увидит это" autoFocus />
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn danger" disabled={!reason.trim()} onClick={async () => { await decide('no', reason.trim()); setRej(false); setReason(''); }}>Подтвердить отказ</button>
            <button className="btn ghost" onClick={() => setRej(false)}>Отмена</button>
          </div>
        </div>
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', borderTop: '1px solid var(--line)', paddingTop: 14 }}>
        <button className="btn ghost" aria-expanded={open} onClick={() => setOpen(o => !o)}>{open ? 'Скрыть ▴' : 'Подробнее ▾'}</button>
        {canEdit && <button className="btn ghost" aria-label="Изменить идею" onClick={() => setEdit(true)}>✎</button>}
        {i.status === 'wait' && !isAdmin && <span className="small muted" style={{ marginLeft: 'auto', fontWeight: 700 }}>Решение принимает директор по маркетингу</span>}
        {i.status === 'wait' && isAdmin && !rej && <>
          <span className="small muted" style={{ marginLeft: 'auto', fontWeight: 700 }}>Решение:</span>
          <button className="btn green" onClick={() => decide('yes')}>Согласовать</button>
          <button className="btn danger-out" onClick={() => setRej(true)}>Отказать</button>
        </>}
        {i.status !== 'wait' && isAdmin && <button className="btn ghost" style={{ marginLeft: 'auto', border: 0 }} onClick={() => decide('wait')}>Вернуть на рассмотрение</button>}
      </div>
      {edit && <EditModal title="Идея" value={i} onClose={() => setEdit(false)} onSave={v => save('ideas', v)} onDelete={() => remove('ideas', i.id)}
        schema={[{ key: 'author', label: 'Автор', req: true, half: true }, { key: 'cat', label: 'Тема', type: 'select', options: Object.keys(CAT), half: true }, { key: 'title', label: 'Заголовок', req: true }, { key: 'desc', label: 'Подробное описание', type: 'textarea', rows: 7, req: true }]} />}
    </article>
  );
}

export default function Ideas() {
  const { data, save, me } = useData();
  const [sp] = useSearchParams();
  const [flt, setFlt] = useState('all');
  const [fm, setFm] = useState({ cat: 'Оффер', title: '', desc: '' });
  useEffect(() => { if (sp.get('new')) setTimeout(() => document.getElementById('f-title')?.focus(), 100); }, [sp]);
  const ideas = data.ideas;
  const cnt = k => ideas.filter(x => x.status === k).length;
  const F = [['all', 'Все идеи', ideas.length, 'bulb', '#475467'], ['wait', 'Ожидают решения', cnt('wait'), 'clock', '#F79009'], ['yes', 'Согласовано', cnt('yes'), 'thumb', '#12B76A'], ['no', 'Отказано', cnt('no'), 'alert', '#F04438']];
  // новые сверху
  const list = ideas.filter(x => flt === 'all' || x.status === flt).slice().sort((a, b) => (b.order || 0) - (a.order || 0));
  const [busy, setBusy] = useState(false);
  const [draftId, setDraftId] = useState(() => 'id' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
  const ok = fm.title.trim() && fm.desc.trim();
  const submit = async e => {
    e.preventDefault();
    if (!ok || busy) return;
    setBusy(true);
    await save('ideas', { id: draftId, cat: fm.cat, title: fm.title.trim(), author: me.name, authorId: me.id, date: today(), status: 'wait', reason: '', desc: fm.desc.trim() });
    setFm(f => ({ ...f, title: '', desc: '' }));
    setDraftId('id' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
    setBusy(false);
    setFlt('all');
  };
  const set = k => e => setFm(f => ({ ...f, [k]: e.target.value }));
  return (
    <main className="page">
      <div className="head">
        <div><h1>Идеи</h1><p>Предложения команды на согласование. Написать может каждый, видят все.</p></div>
        <a href="#new-idea" className="btn" onClick={e => { e.preventDefault(); document.getElementById('f-title')?.focus(); }}>+ Предложить идею</a>
      </div>
      <nav aria-label="Фильтр по статусу" className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: 12 }}>
        {F.map(([k, l, n, icon, c]) => (
          <button key={k} onClick={() => setFlt(k)} className="card" style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '16px 18px', border: `2px solid ${flt === k ? 'var(--ink)' : 'transparent'}`, cursor: 'pointer', textAlign: 'left' }}>
            <Ic name={icon} color={c} size={46} /><span><b style={{ display: 'block', fontSize: 28, lineHeight: 1.1 }}>{n}</b><span className="small" style={{ fontWeight: 700, color: 'var(--sub)' }}>{l}</span></span>
          </button>
        ))}
      </nav>
      <section className="row-flex">
        <div style={{ flex: '999 1 640px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
          {list.map(i => <Card key={i.id} i={i} />)}
          {!list.length && <Empty>В этом статусе пока нет идей</Empty>}
        </div>
        <form id="new-idea" className="card form sticky-form" onSubmit={submit} style={{ flex: '1 1 360px', padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}><Ic name="bulb" color="#F79009" size={44} /><h2 style={{ fontSize: 22, fontWeight: 800 }}>Новая идея</h2></div>
          <div className="small muted">Автор: <b style={{ color: 'var(--ink)' }}>{me.name}</b></div>
          <div className="field"><label className="lbl" htmlFor="f-cat">Тема</label><select id="f-cat" value={fm.cat} onChange={set('cat')}>{Object.keys(CAT).map(c => <option key={c}>{c}</option>)}</select></div>
          <div className="field"><label className="lbl" htmlFor="f-title">Заголовок</label><input id="f-title" value={fm.title} onChange={set('title')} placeholder="Коротко, в одну строку" /></div>
          <div className="field"><label className="lbl" htmlFor="f-desc">Подробное описание</label><textarea id="f-desc" rows={6} value={fm.desc} onChange={set('desc')} placeholder="Что предлагаете, зачем и как это сделать. Видно по кнопке «Подробнее»" /></div>
          <button className="btn" disabled={!ok || busy} style={{ minHeight: 50, fontSize: 16 }}>{busy ? 'Отправляю…' : 'Отправить на согласование'}</button>
          <p className="small muted">Новая идея появится вверху списка со статусом «Ожидает решения».</p>
        </form>
      </section>
    </main>
  );
}
