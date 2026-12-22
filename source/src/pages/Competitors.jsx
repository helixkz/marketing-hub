import { useEffect, useState } from 'react';
import PromoFeed from './PromoFeed';
import { Link, useSearchParams } from 'react-router-dom';
import { COMP_TABS, Tabs } from '../tabs';
import { safeUrl } from '../tasklib';
import { useData } from '../store';
import { EditBtn, EditModal, Empty, Ic, Pill, fmtT, useEditor } from '../ui';

const SCHEMA = [
  { key: 'name', label: 'Название', req: true, half: true },
  { key: 'type', label: 'Тип', type: 'select', options: ['Лаборатория', 'Клиника', 'Другое'], half: true },
  { key: 'logo', label: 'Логотип', type: 'image', max: 500 },
  { key: 'who', label: 'Кто они (одной строкой)' },
  { key: 'sec-Как себя продают', type: 'sec', label: 'Как себя продают' },
  { key: 'positioning', label: 'Позиционирование', type: 'textarea', rows: 3, hint: 'Как они себя продают и на чём делают акцент' },
  { key: 'facts', label: 'Цифры и факты', type: 'rows', cols: [{ key: 'v', label: 'Цифра' }, { key: 'k', label: 'Что значит', flex: 2 }] },
  { key: 'points', label: 'Точки', half: true, ph: '20+ отделений в Алматы' },
  { key: 'visit', label: 'Выезд на дом', half: true },
  { key: 'site', label: 'Сайт', ph: 'https://…' },
  { key: 'color', label: 'Цвет', type: 'color' },
  { key: 'sec-Предложение', type: 'sec', label: 'Предложение' },
  { key: 'offers', label: 'Офферы и цены', type: 'lines' },
  { key: 'loyalty', label: 'Программа лояльности', type: 'lines' },
  { key: 'services', label: 'Услуги и сервисы', type: 'lines' },
  { key: 'sec-Наши выводы', type: 'sec', label: 'Наши выводы' },
  { key: 'strong', label: 'Сильные стороны', type: 'lines' },
  { key: 'weak', label: 'Слабые стороны', type: 'lines' },
  { key: 'chance', label: 'Наша возможность', type: 'lines' },
  { key: 'segments', label: 'Сегменты', type: 'lines' },
  { key: 'channels', label: 'Каналы', type: 'lines' }
];
const BLOCKS = [['offers', 'Офферы и цены', 'tag', '#7A5AF8', '#EBE9FE'], ['loyalty', 'Лояльность', 'card', '#6941C6', '#F4EBFF'], ['services', 'Услуги и сервисы', 'steth', '#0E7090', '#CFF9FE'], ['strong', 'Сильные', 'thumb', '#079455', '#DCFAE6'], ['weak', 'Слабые', 'alert', '#D92D20', '#FEE4E2'], ['chance', 'Наша возможность', 'zap', '#DC6803', '#FEF0C7'], ['segments', 'Сегменты', 'compass', '#1570EF', '#D1E9FF'], ['channels', 'Каналы', 'camera', '#C11574', '#FCE7F6']];
const host = u => (u || '').replace(/^https?:\/\//, '').replace(/\/$/, '');

const Logo = ({ src, name, h = 40 }) => (
  <span style={{ background: '#fff', borderRadius: 12, border: '1px solid #E4E7EC', height: h + 22, display: 'grid', placeItems: 'center', padding: '0 12px' }}>
    {src ? <img loading="lazy" decoding="async" src={src} alt={name} style={{ maxHeight: h, maxWidth: '100%', objectFit: 'contain' }} /> : <b style={{ color: '#101828' }}>{name}</b>}
  </span>
);

export default function Competitors() {
  const { data } = useData();
  const ed = useEditor('competitors');
  const pEd = useEditor('prices');
  const vEd = useEditor('visits');
  const [sp, setSp] = useSearchParams();
  const comps = data.competitors;
  const cur = comps.find(c => c.id === sp.get('c')) || comps[0];
  const [tid, setTid] = useState(data.prices[0]?.id);
  const t = data.prices.find(p => p.id === tid) || data.prices[0];
  const max = t ? Math.max(...(t.rows || []).map(r => Number(r.price) + Number(r.draw || 0)), 1) : 1;

  return (
    <main className="page">
      <div className="head"><h1>Конкуренты</h1><div><button className="btn" onClick={() => ed.open({ name: '', type: 'Лаборатория', color: '#475467', offers: [], strong: [], weak: [], chance: [], segments: [], channels: [] })}>+ Добавить</button><Tabs items={COMP_TABS} /></div></div>

      <section className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 170px), 1fr))', gap: 12 }}>
        {comps.map(c => (
          <button key={c.id} className="card lift" onClick={() => setSp({ c: c.id })} style={{ padding: 14, textAlign: 'left', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 10, border: `2px solid ${cur?.id === c.id ? 'var(--acc)' : 'var(--line)'}` }}>
            <Logo src={c.logo} name={c.name} />
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}><b style={{ fontSize: 16 }}>{c.name}</b><Pill>{c.type}</Pill></div>
            {c.points && <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}><Ic name="pin" color={c.color} size={26} radius={8} />{c.points}</div>}
            {c.visit && <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}><Ic name="car" color={c.color} size={26} radius={8} />{c.visit}</div>}
          </button>
        ))}
      </section>

      <section className="row-flex" style={{ alignItems: 'stretch' }}>
        <div className="card pad" style={{ flex: '999 1 560px', minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <h2 style={{ fontSize: 20, fontWeight: 700 }}>Цена анализа: кто дешевле</h2>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {data.prices.map(p => <button key={p.id} className={'filter' + (p.id === t?.id ? ' on' : '')} style={{ height: 34, fontSize: 13, background: p.id === t?.id ? undefined : 'var(--chip)' }} onClick={() => setTid(p.id)}>{p.label}</button>)}
              <button className="btn ghost sm" onClick={() => pEd.open({ label: '', rows: [{ name: 'Helix', price: 0, draw: 0 }], missing: '' })}>+ Анализ</button>
            </div>
          </div>
          {t ? (
            <>
              <div style={{ marginTop: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
                {t.rows.map((r, i) => {
                  const helix = /helix/i.test(r.name);
                  return (
                    <div key={i} style={{ display: 'grid', gridTemplateColumns: 'minmax(70px, 110px) 1fr auto', gap: 12, alignItems: 'center' }}>
                      <b style={{ fontSize: 14 }}>{r.name}</b>
                      <span style={{ height: 24, background: 'var(--chip)', borderRadius: 6, display: 'flex', overflow: 'hidden' }}>
                        <span style={{ width: Math.round(r.price / max * 100) + '%', background: helix ? '#12B76A' : '#98A2B3' }} />
                        <span style={{ width: Math.round((r.draw || 0) / max * 100) + '%', background: '#D0D5DD' }} />
                      </span>
                      <span style={{ textAlign: 'right' }}><b>{fmtT(r.price)}</b><div style={{ fontSize: 11.5, color: 'var(--mute)' }}>{r.draw ? '+ ' + fmtT(r.draw) + ' забор' : helix ? 'забор — уточнить' : 'забор не указан'}</div></span>
                    </div>
                  );
                })}
              </div>
              <div style={{ marginTop: 14, display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center', fontSize: 12.5, color: 'var(--mute)' }}>
                <span><span className="dot" style={{ background: '#12B76A' }} /> Helix</span><span><span className="dot" style={{ background: '#98A2B3' }} /> анализ у конкурента</span><span><span className="dot" style={{ background: '#D0D5DD' }} /> забор крови, платится отдельно</span><span>{t.missing}</span>
                <span style={{ marginLeft: 'auto' }}><EditBtn small onClick={() => pEd.open(t)} label="Цены" /></span>
              </div>
            </>
          ) : <Empty>Добавьте анализ для сравнения цен</Empty>}
        </div>
        <div className="card pad" style={{ flex: '1 1 300px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><h2 style={{ fontSize: 20, fontWeight: 700 }}>Выезд на дом</h2><button className="btn ghost sm" onClick={() => vEd.open({ name: '', price: '', cond: '' })}>+</button></div>
          <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {data.visits.map(v => (
              <button key={v.id} onClick={() => vEd.open(v)} style={{ display: 'flex', gap: 12, alignItems: 'center', background: v.ours ? '#DCFAE6' : 'var(--chip)', color: v.ours ? '#101828' : 'var(--ink)', borderRadius: 14, padding: '10px 12px', border: 0, textAlign: 'left', cursor: 'pointer' }}>
                <span style={{ width: 90, flex: 'none' }}><Logo src={v.logo} name={v.name} h={20} /></span>
                <span><b>{v.price}</b><div className="small" style={{ opacity: .75 }}>{v.cond}</div></span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {cur && (
        <section className="card pad">
          <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ width: 150 }}><Logo src={cur.logo} name={cur.name} /></span>
            <div style={{ flex: 1, minWidth: 200 }}><h2 style={{ fontSize: 24, fontWeight: 700 }}>{cur.name}</h2><div className="muted">{cur.who}</div></div>
            {safeUrl(cur.site) && <a href={safeUrl(cur.site)} target="_blank" rel="noreferrer" className="small" style={{ fontWeight: 700 }}>{host(cur.site)} ↗</a>}
            {data.compAds.some(a => a.comp === cur.id) && <Link className="btn ghost" to={'/competitors/ads?c=' + cur.id}>Их реклама</Link>}
            <EditBtn onClick={() => ed.open(cur)} />
          </div>
          {cur.positioning && <div style={{ marginTop: 16, background: 'var(--on)', color: 'var(--onT)', borderRadius: 18, padding: '16px 18px' }}><div className="small" style={{ fontWeight: 700, opacity: .7 }}>Позиционирование</div><div style={{ fontSize: 17, fontWeight: 700, marginTop: 4, lineHeight: 1.4 }}>{cur.positioning}</div></div>}
          {cur.facts?.length > 0 && <div className="grid" style={{ marginTop: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))', gap: 10 }}>{cur.facts.map((f, i) => <div key={i} style={{ background: 'var(--chip)', borderRadius: 14, padding: '12px 14px' }}><div style={{ fontSize: 20, fontWeight: 700, color: cur.color }}>{f.v}</div><div className="small muted">{f.k}</div></div>)}</div>}
          <div className="grid" style={{ marginTop: 12, gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 240px), 1fr))', gap: 12 }}>
            {BLOCKS.map(([k, title, icon, c, bg]) => (
              <div key={k} style={{ background: bg, color: '#101828', borderRadius: 18, padding: 16 }}>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}><Ic name={icon} color={c} size={32} radius={10} /><b>{title}</b></div>
                <ul style={{ margin: '10px 0 0', paddingLeft: 18, fontSize: 13.5, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {(cur[k] || []).length ? cur[k].map((x, i) => <li key={i}>{x}</li>) : <li style={{ color: '#667085' }}>Не заполнено</li>}
                </ul>
              </div>
            ))}
          </div>
          <p className="note" style={{ marginTop: 12 }}>Цифры — из открытых источников: сайты, 2ГИС, СМИ, данные на декабрь 2026. Сильные, слабые и возможности — наши выводы, не исследования. В рекламе конкурентов не называем.</p>
        </section>
      )}
      {cur && data.sources.some(s => s.comp === cur.id) && <PromoFeed only={data.sources.filter(s => s.comp === cur.id).map(s => s.id)} title={'Акции на сайте: ' + cur.name} compact />}

      {ed.item && <EditModal wide title={ed.item.id ? 'Конкурент: ' + ed.item.name : 'Новый конкурент'} value={ed.item} schema={SCHEMA}
        onSave={async (v, base) => { const r = await ed.save(v, base); if (r) setSp({ c: r.id }); return r; }} onDelete={ed.del && (async () => { const ok = await ed.del(); if (ok !== false) setSp({}); return ok; })} onClose={ed.close} />}
      {pEd.item && <EditModal title={pEd.item.id ? 'Цены: ' + pEd.item.label : 'Новый анализ'} value={pEd.item} onSave={async (v, base) => { const r = await pEd.save(v, base); if (r) setTid(r.id); return r; }} onDelete={pEd.del} onClose={pEd.close}
        schema={[{ key: 'label', label: 'Анализ', req: true }, { key: 'rows', label: 'Цены', type: 'rows', hint: 'Забор — доплата за взятие крови, если её берут отдельно', cols: [{ key: 'name', label: 'Где', flex: 2 }, { key: 'price', label: 'Цена ₸', type: 'number' }, { key: 'draw', label: 'Забор ₸', type: 'number' }] }, { key: 'missing', label: 'У кого нет данных' }]} />}
      {vEd.item && <EditModal title="Выезд на дом" value={vEd.item} onSave={vEd.save} onDelete={vEd.del} onClose={vEd.close}
        schema={[{ key: 'name', label: 'Кто', req: true, half: true }, { key: 'price', label: 'Цена', half: true }, { key: 'cond', label: 'Условия' }, { key: 'logo', label: 'Логотип', type: 'image', max: 400 }, { key: 'ours', label: 'Это мы', type: 'bool', check: 'Выделить зелёным (Helix)' }]} />}
    </main>
  );
}
