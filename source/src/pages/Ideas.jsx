import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useData } from '../store';
import { EditModal, Empty, Ico, Pill } from '../ui';
import { newId } from '../tasklib';
import { LinkedTasks, PersonPic } from './Tasks';

const ST = {
  wait: { l: 'Ожидает решения', bg: '#FFFAEB', ink: '#93370D', dot: '#F79009' },
  yes: { l: 'Согласовано', bg: '#ECFDF3', ink: '#05603A', dot: '#12B76A' },
  no: { l: 'Отказано', bg: '#FEF3F2', ink: '#912018', dot: '#F04438' }
};
const CAT = { 'Оффер': 1, 'Реклама': 1, 'Контент': 1, 'Другое': 1 };
const today = () => new Date().toLocaleDateString('ru-RU');

function Card({ i, focus }) {
  const { data, save, remove, me, isAdmin, flash } = useData();
  const [open, setOpen] = useState(!!focus);
  const [busy, setBusy] = useState(false);
  const el = useRef(null);
  useEffect(() => { if (focus) { setOpen(true); el.current?.scrollIntoView({ block: 'center' }); } }, [focus]);
  const [rej, setRej] = useState(false);
  const [reason, setReason] = useState('');
  const [edit, setEdit] = useState(false);
  const s = ST[i.status] || ST.wait;
  const author = data.profiles.find(p => p.id === i.authorId) || data.profiles.find(p => p.name === i.author) || { id: i.author, name: i.author };
  const long = (i.desc || '').length > 180 || (i.desc || '').split('\n').length > 2;
  const decide = async (status, why = '') => {
    if (busy) return false;
    setBusy(true);
    try { return await decideNow(status, why); } finally { setBusy(false); }
  };
  const decideNow = async (status, why) => {
    const r = await save('ideas', { ...i, status, reason: why, decidedBy: status === 'wait' ? '' : me.name, decidedAt: status === 'wait' ? '' : today(), decidedOn: status === 'wait' ? '' : new Date().toISOString(), deciderId: me.id }, { base: i });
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
    return !!r;
  };
  const canEdit = isAdmin || i.authorId === me.id || (!i.authorId && i.author === me.name);
  return (
    <article ref={el} className="card" style={{ padding: '22px 24px', ...(focus && { borderColor: 'var(--ink)' }), display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        <Pill bg={s.bg} fg={s.ink} dot={s.dot}>{s.l}</Pill><Pill>{i.cat}</Pill>
        <span className="small muted" style={{ marginLeft: 'auto', fontWeight: 600 }}>{i.date}</span>
      </div>
      <div>
        <h2 style={{ fontSize: 20, fontWeight: 700, lineHeight: 1.3 }}>{i.title}</h2>
        <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}><PersonPic p={author} size={26} /><b>{i.author}</b></div>
      </div>
      {i.desc && <div><p className={'idea-d' + (open ? '' : ' cut')}>{i.desc}</p>{long && <button className="link" aria-expanded={open} onClick={() => setOpen(o => !o)}>{open ? 'Свернуть' : 'Читать полностью'}</button>}</div>}
      {i.status === 'no' && <div style={{ background: '#FEF3F2', color: '#912018', borderRadius: 14, padding: '12px 16px' }}><b>Причина отказа:</b> {i.reason}{i.decidedBy && <span style={{ opacity: .75 }}> — {i.decidedBy}, {i.decidedAt}</span>}</div>}
      {i.status === 'yes' && <div style={{ background: '#ECFDF3', color: '#05603A', borderRadius: 14, padding: '12px 16px', fontWeight: 700 }}>Согласовано — можно брать в работу{i.decidedBy && <span style={{ fontWeight: 500 }}> · {i.decidedBy}, {i.decidedAt}</span>}</div>}
      {(i.status === 'yes' || data.tasks.some(t => t.link?.type === 'idea' && t.link.id === i.id)) && <LinkedTasks type="idea" id={i.id} title={i.title} />}
      {rej && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} className="field">
          <label className="lbl" htmlFor={'r' + i.id}>Причина отказа</label>
          <textarea id={'r' + i.id} rows={3} value={reason} onChange={e => setReason(e.target.value)} placeholder="Почему не подходит — автор увидит это" autoFocus />
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn danger" disabled={!reason.trim() || busy} onClick={async () => { if (await decide('no', reason.trim())) { setRej(false); setReason(''); } }}>Подтвердить отказ</button>
            <button className="btn ghost" onClick={() => setRej(false)}>Отмена</button>
          </div>
        </div>
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', borderTop: '1px solid var(--line)', paddingTop: 14 }}>
        {canEdit && <button className="btn ghost sm" onClick={() => setEdit(true)}><Ico n="edit" size={16} />Изменить</button>}
        {i.status === 'wait' && !isAdmin && <span className="small muted" style={{ marginLeft: 'auto', fontWeight: 700 }}>Решение принимает директор по маркетингу</span>}
        {i.status === 'wait' && isAdmin && !rej && <>
          <span className="decide" style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}><button className="btn danger-out" onClick={() => setRej(true)}>Отказать</button>
          <button className="btn" disabled={busy} onClick={() => decide('yes')}>Согласовать</button></span>
        </>}
        {i.status !== 'wait' && isAdmin && <button className="btn ghost" style={{ marginLeft: 'auto', border: 0 }} disabled={busy} onClick={() => decide('wait')}>Вернуть на рассмотрение</button>}
      </div>
      {edit && <EditModal title="Идея" value={i} onClose={() => setEdit(false)} onSave={(v, base) => save('ideas', v, { base })} onDelete={() => remove('ideas', i.id)}
        schema={[{ key: 'author', label: 'Автор', req: true, half: true }, { key: 'cat', label: 'Тема', type: 'select', options: Object.keys(CAT), half: true }, { key: 'title', label: 'Заголовок', req: true }, { key: 'desc', label: 'Подробное описание', type: 'textarea', rows: 7, req: true }]} />}
    </article>
  );
}

function NewIdea({ onClose }) {
  const { save, me } = useData();
  const [draftId] = useState(() => newId('id')); // повторное нажатие не создаст вторую идею
  return <EditModal title="Новая идея" value={{ cat: 'Оффер', title: '', desc: '' }} action="Отправить на согласование" onClose={onClose}
    onSave={v => save('ideas', { id: draftId, cat: v.cat, title: v.title.trim(), author: me.name, authorId: me.id, date: today(), at: new Date().toISOString(), status: 'wait', reason: '', desc: v.desc.trim() })}
    schema={[{ key: 'title', label: 'Идея в одной строке', req: true }, { key: 'cat', label: 'Тема', type: 'select', options: Object.keys(CAT) }, { key: 'desc', label: 'Подробнее', type: 'textarea', rows: 6, req: true, ph: 'Что предлагаете, зачем и как это сделать' }]} />;
}

export default function Ideas() {
  const { data } = useData();
  const [sp, setSp] = useSearchParams();
  const [flt, setFlt] = useState('all');
  const [add, setAdd] = useState(false);
  useEffect(() => { if (sp.get('new')) { setAdd(true); setSp({}, { replace: true }); } if (sp.get('i')) setFlt('all'); }, [sp]); // eslint-disable-line
  const ideas = data.ideas;
  const cnt = k => ideas.filter(x => x.status === k).length;
  const F = [['all', 'Все', ideas.length], ['wait', 'Ждут решения', cnt('wait')], ['yes', 'Согласованы', cnt('yes')], ['no', 'Отклонены', cnt('no')]];
  // сначала те, что ждут решения, внутри — новые сверху
  const list = ideas.filter(x => flt === 'all' || x.status === flt).slice().sort((a, b) => (b.status === 'wait') - (a.status === 'wait') || (b.order || 0) - (a.order || 0));
  return (
    <main className="page">
      <div className="head">
        <div><h1>Идеи</h1><p>Предложить может каждый, решение принимает директор по маркетингу.</p></div>
        <button className="btn" onClick={() => setAdd(true)}>+ Идея</button>
      </div>
      <div className="scroll-x" role="group" aria-label="Фильтр по статусу">{F.map(([k, l, n]) => <button key={k} className={'filter' + (flt === k ? ' on' : '')} aria-pressed={flt === k} onClick={() => setFlt(k)}>{l} <b>{n}</b></button>)}</div>
      <section className="ideas">{list.map(i => <Card key={i.id} i={i} focus={sp.get('i') === i.id} />)}</section>
      {!list.length && <Empty>{ideas.length ? 'С таким статусом идей нет' : 'Идей пока нет. Предложите первую.'}</Empty>}
      {add && <NewIdea onClose={() => setAdd(false)} />}
    </main>
  );
}
