import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import PromoFeed from './PromoFeed';
import { useData } from '../store';
import { daysLeft, plural } from '../tasklib';
import { Avatar, EditModal, Empty, Ic, Pill, useEditor } from '../ui';
import { LinkedTasks } from './Tasks';

export const TYPES = { 'Акция': ['#FEE4E2', '#912018'], 'Лояльность': ['#EBE9FE', '#4A1FB8'], 'Услуга': ['#D1E9FF', '#194185'], 'Комплекс': ['#F2F4F7', '#344054'] };
const SCHEMA = [
  { key: 't', label: 'Название', req: true },
  { key: 'price', label: 'Цена', half: true, req: true, ph: '9 000 ₸' },
  { key: 'old', label: 'Старая цена (зачёркнутая)', half: true, ph: '12 390 ₸' },
  { key: 'type', label: 'Тип', type: 'select', options: Object.keys(TYPES), half: true },
  { key: 'until', label: 'Действует до', half: true, ph: '31.12.2026', hint: 'За 2 недели до конца хаб напомнит на главной' },
  { key: 'segs', label: 'Для каких сегментов', type: 'segs' },
  { key: 'note', label: 'Заметка', type: 'textarea', rows: 2, ph: 'Условия, источник, что уточнить' },
  { key: 'color', label: 'Цвет', type: 'color' }, { key: 'icon', label: 'Иконка', type: 'icon' }
];

export default function Offers() {
  const { data } = useData();
  const ed = useEditor('offers');
  const [f, setF] = useState('all');
  const [ty, setTy] = useState('');
  const all = data.offers;
  const list = all.filter(o => (f === 'all' || (o.segs || []).includes(f)) && (!ty || o.type === ty));
  const segOf = id => data.segments.find(s => s.id === id);
  const [sp, setSp] = useSearchParams();
  useEffect(() => { if (sp.get('new')) { ed.open({ t: '', price: '', old: '', type: 'Акция', segs: [], color: '#12B76A', icon: 'tag' }); setSp({}, { replace: true }); } const o = sp.get('o') && all.find(x => x.id === sp.get('o')); if (o) { ed.open(o); setSp({}, { replace: true }); } }, [sp]); // eslint-disable-line
  return (
    <main className="page">
      <div className="head">
        <div><h1>Офферы</h1><p>Только то, что есть у Helix: акции, программа лояльности, выезд и комплексы</p></div>
        <button className="btn" onClick={() => ed.open({ t: '', price: '', old: '', type: 'Акция', segs: [], color: '#12B76A', icon: 'tag' })}>+ Оффер</button>
      </div>
      <div className="scroll-x">
        <button className={'filter' + (f === 'all' ? ' on' : '')} onClick={() => setF('all')}>Все · {all.length}</button>
        {data.segments.map(s => <button key={s.id} className={'filter' + (f === s.id ? ' on' : '')} onClick={() => setF(s.id)}><Avatar seg={s} size={26} ring={0} />{s.name}</button>)}
      </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          {Object.keys(TYPES).map(k => <button key={k} className="pill" onClick={() => setTy(ty === k ? '' : k)} style={{ border: ty === k ? '2px solid var(--ink)' : '2px solid transparent', background: TYPES[k][0], color: TYPES[k][1], cursor: 'pointer' }}>{k} · {all.filter(o => o.type === k).length}</button>)}
      </div>
      <section className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 230px), 1fr))' }}>
        {list.map(o => {
          const [bg, fg] = TYPES[o.type] || TYPES['Комплекс'];
          return (
            <button key={o.id} className="card lift" onClick={() => ed.open(o)} style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12, textAlign: 'left', cursor: 'pointer' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><Ic name={o.icon} color={o.color} size={44} /><Pill bg={bg} fg={fg}>{o.type}</Pill></div>
              <b style={{ fontSize: 16, lineHeight: 1.3 }}>{o.t}</b>
              <div style={{ display: 'flex', gap: 10, alignItems: 'baseline', flexWrap: 'wrap' }}><span style={{ fontSize: 28, fontWeight: 700 }}>{o.price}</span>{o.old && <s className="muted small">{o.old}</s>}</div>
              {o.until && (() => { const d = daysLeft(o.until); return d != null && d < 0 ? <Pill bg="#FEE4E2" fg="#912018" style={{ alignSelf: 'flex-start' }}>Закончилась {o.until}</Pill> : d != null && d <= 14 ? <Pill bg="#FFF4D1" fg="#5C3D00" style={{ alignSelf: 'flex-start' }}>{d === 0 ? 'Последний день' : `Осталось ${d} ${plural(d, 'день', 'дня', 'дней')}`}</Pill> : <span className="small muted">до {o.until}</span>; })()}
              {o.note && <span className="small muted">{o.note}</span>}
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 'auto' }}>{(o.segs || []).map(segOf).filter(Boolean).map(s => <Pill key={s.id} dot={s.color}>{s.name}</Pill>)}</div>
            </button>
          );
        })}
        {!list.length && <Empty>Нет офферов с такими фильтрами</Empty>}
      </section>
      <PromoFeed title="Акции на сайтах: Helix и конкуренты" />
      <p className="note">Нажмите на карточку, чтобы изменить или удалить оффер. Сюда добавляем только реальные предложения Helix — идеи новых акций идут в раздел «Идеи».</p>
      {ed.item && <EditModal title={ed.item.id ? 'Оффер' : 'Новый оффер'} value={ed.item} schema={SCHEMA} onSave={ed.save} onDelete={ed.del} onClose={ed.close} extra={ed.item.id ? <LinkedTasks type="offer" id={ed.item.id} title={ed.item.t} /> : null} />}
    </main>
  );
}
