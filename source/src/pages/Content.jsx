import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useData } from '../store';
import { Tabs, CON_TABS } from '../tabs';
import { Ico, Avatar, EditBtn, EditModal, Empty, Ic, Pill, useEditor } from '../ui';
import { tint } from './Audiences';

const Head = ({ right }) => <div className="head"><h1>Контент</h1><div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>{right}<Tabs items={CON_TABS} /></div></div>;

const STAGE_SCHEMA = [
  { key: 'name', label: 'Этап', req: true, half: true }, { key: 'format', label: 'Формат', half: true },
  { key: 'task', label: 'Цель этапа' }, { key: 'metric', label: 'Метрика' },
  { key: 'color', label: 'Цвет', type: 'color' }, { key: 'icon', label: 'Иконка', type: 'icon' }
];

export function Matrix() {
  const { data } = useData();
  const [sp, setSp] = useSearchParams();
  const cellEd = useEditor('matrix');
  const stEd = useEditor('stages');
  const { segments: segs, stages, matrix } = data;
  const sel = sp.get('cell') || (segs[0] && stages[0] ? segs[0].id + '-' + stages[0].id : '');
  const [sid, stid] = [sel.split('-')[0], sel.split('-').slice(1).join('-')];
  const cell = (s, st) => matrix.find(m => m.seg === s.id && m.stage === st.id);
  const s = segs.find(x => x.id === sid), st = stages.find(x => x.id === stid);
  const cur = s && st && (cell(s, st) || { id: s.id + '-' + st.id, seg: s.id, stage: st.id, hook: '', ex: '' });
  const widths = stages.map((_, i) => 100 - i * (42 / Math.max(stages.length - 1, 1)));
  return (
    <main className="page">
      <Head />
      <section className="card pad">
        <div className="sec-title"><h2>Воронка AIDA</h2></div>
        <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          {stages.map((x, i) => (
            <button key={x.id} onClick={() => stEd.open(x)} title="Изменить этап" className="stage" style={{ '--w': widths[i] + '%', background: x.color, color: '#fff', border: 0, borderRadius: 18, padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', cursor: 'pointer', textAlign: 'left' }}>
              <span className="ic" style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(255,255,255,.2)' }}><img src={`img/icons/${x.icon}.svg`} alt="" /></span>
              <b style={{ fontSize: 18, minWidth: 100 }}>{x.name}</b>
              <span style={{ fontSize: 14, flex: 1, minWidth: 160 }}>{x.task}</span>
              <Pill bg="rgba(0,0,0,.28)" fg="#fff">{x.metric}</Pill>
            </button>
          ))}
        </div>
        <p className="note" style={{ marginTop: 10 }}>Нажмите на этап, чтобы изменить его цель, метрику или формат.</p>
      </section>

      <section className="row-flex">
        <div className="card" style={{ flex: '999 1 680px', minWidth: 0, overflowX: 'auto', padding: 8 }}>
          <div style={{ minWidth: `calc(var(--mx-l) + ${stages.length * 130}px)` }}>
            <div style={{ display: 'grid', gridTemplateColumns: `var(--mx-l) repeat(${stages.length}, minmax(124px, 1fr))`, alignItems: 'center' }}>
              <span className="small muted" style={{ fontWeight: 700, padding: 10 }}>Сегмент и этап</span>
              {stages.map(x => <span key={x.id} style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'center', padding: 10, fontWeight: 700, fontSize: 14 }}><Ic name={x.icon} color={x.color} size={26} radius={8} />{x.name}</span>)}
            </div>
            {segs.map(sg => (
              <div key={sg.id} style={{ display: 'grid', gridTemplateColumns: `var(--mx-l) repeat(${stages.length}, minmax(124px, 1fr))`, gap: 6, padding: '4px 0' }}>
                <Link to={'/audiences/' + sg.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '0 8px' }}><Avatar seg={sg} size={34} /><b style={{ fontSize: 13.5, lineHeight: 1.2 }}>{sg.name}</b></Link>
                {stages.map(x => {
                  const c = cell(sg, x), on = sg.id === sid && x.id === stid;
                  return (
                    <button key={x.id} onClick={() => setSp({ cell: sg.id + '-' + x.id })} style={{ textAlign: 'left', background: sg.tint || tint(sg.color), color: '#101828', border: `2px solid ${on ? 'var(--pri)' : 'transparent'}`, borderRadius: 14, padding: '10px 12px', cursor: 'pointer', minHeight: 58 }}>
                      <b style={{ fontSize: 13, display: 'block', overflowWrap: 'break-word' }}>{(c?.hook || '—').replace('Соцдоказательство', 'Соцдока\u00adзательство')}</b><span style={{ fontSize: 12, color: '#475467' }}>{x.format}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        {cur && (
          <aside className="card" style={{ flex: '1 1 300px', padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><Pill bg={s.tint || tint(s.color)} fg="#101828">{s.name}</Pill><Pill bg={st.color} fg="#fff">{st.name}</Pill></div>
            <div style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.25 }}>{cur.ex ? '«' + cur.ex + '»' : <span className="muted">Пример ещё не придуман</span>}</div>
            {[['Цель этапа', st.task, 'compass'], ['Формат', st.format, 'film'], ['Тип хука', cur.hook, 'zap'], ['Оффер', s.offer, 'tag']].map(([k, v, i]) => (
              <div key={k} style={{ background: 'var(--chip)', borderRadius: 14, padding: '10px 12px', display: 'flex', gap: 12, alignItems: 'center' }}><Ic name={i} size={34} invertOnDark /><div><div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--mute)' }}>{k}</div><b style={{ fontSize: 14 }}>{v || '—'}</b></div></div>
            ))}
            <div style={{ display: 'flex', gap: 8, marginTop: 'auto', flexWrap: 'wrap' }}>
              <EditBtn onClick={() => cellEd.open(cur)} label="Изменить клетку" />
              <Link to={'/content/brief?seg=' + s.id + '&stage=' + st.id + (cur.hook ? '&hook=' + encodeURIComponent(cur.hook) : '')} className="btn" style={{ flex: 1 }}>Собрать бриф</Link>
            </div>
          </aside>
        )}
      </section>
      {cellEd.item && <EditModal title={`${s?.name} × ${st?.name}`} value={cellEd.item} onSave={cellEd.save} onClose={cellEd.close}
        schema={[{ key: 'hook', label: 'Тип хука', type: 'select', options: ['', ...data.hooks.map(h => h.name), 'Польза'] }, { key: 'ex', label: 'Пример ролика / поста', type: 'textarea', rows: 3 }]} />}
      {stEd.item && <EditModal title={'Этап: ' + stEd.item.name} value={stEd.item} schema={STAGE_SCHEMA} onSave={stEd.save} onClose={stEd.close} />}
    </main>
  );
}

const HOOK_SCHEMA = [
  { key: 'name', label: 'Тип хука', req: true, half: true }, { key: 'when', label: 'Когда использовать', half: true },
  { key: 'formula', label: 'Формула', ph: 'Когда [ситуация]…' }, { key: 'ex', label: 'Пример', req: true },
  { key: 'segs', label: 'Для каких сегментов', type: 'segs' },
  { key: 'color', label: 'Цвет', type: 'color' }, { key: 'icon', label: 'Иконка', type: 'icon' }
];

export function Hooks() {
  const { data } = useData();
  const ed = useEditor('hooks');
  const rEd = useEditor('rules');
  const segOf = id => data.segments.find(s => s.id === id);
  return (
    <main className="page">
      <Head right={<button className="btn" onClick={() => ed.open({ name: '', segs: [], color: '#2E90FA', icon: 'zap' })}>+ Хук</button>} />
      <section className="card" style={{ padding: '14px 18px', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <b style={{ marginRight: 6 }}>Что у нас работает:</b>
        {data.rules.map(r => <button key={r.id} onClick={() => rEd.open(r)} className="pill" style={{ border: 0, cursor: 'pointer', background: r.bad ? '#FEE4E2' : 'var(--chip)', color: r.bad ? '#912018' : 'var(--sub)', fontSize: 12.5 }}>{r.t}</button>)}
        <button className="btn ghost sm" onClick={() => rEd.open({ t: '', bad: false })}>+ Правило</button>
      </section>
      <section className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))' }}>
        {data.hooks.map(h => (
          <article key={h.id} className="card pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <Ic name={h.icon} color={h.color} size={48} />
              <div style={{ flex: 1 }}><b style={{ fontSize: 19 }}>{h.name}</b><div className="small muted">{h.when}</div></div>
              <button className="x" aria-label={'Изменить хук ' + h.name} onClick={() => ed.open(h)} style={{ fontSize: 15 }}><Ico n="edit" size={16} /></button>
            </div>
            {h.formula && <code style={{ background: 'var(--chip)', borderRadius: 12, padding: '10px 12px', fontWeight: 700, fontSize: 13.5 }}>{h.formula}</code>}
            <b style={{ fontSize: 16 }}>«{h.ex}»</b>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 'auto' }}>
              <span className="small muted">для:</span>
              {(h.segs || []).map(segOf).filter(Boolean).map(s => <Link key={s.id} to={'/audiences/' + s.id} title={s.name}><Avatar seg={s} size={30} /></Link>)}
            </div>
          </article>
        ))}
        {!data.hooks.length && <Empty>Хуков пока нет</Empty>}
      </section>
      {ed.item && <EditModal title={ed.item.id ? 'Хук: ' + ed.item.name : 'Новый хук'} value={ed.item} schema={HOOK_SCHEMA} onSave={ed.save} onDelete={ed.del} onClose={ed.close} />}
      {rEd.item && <EditModal title={rEd.item.id ? 'Правило' : 'Новое правило'} value={rEd.item} onSave={rEd.save} onDelete={rEd.del} onClose={rEd.close}
        schema={[{ key: 't', label: 'Правило', req: true }, { key: 'bad', label: 'Тип', type: 'bool', check: 'Это запрет (покажется красным)' }]} />}
    </main>
  );
}
