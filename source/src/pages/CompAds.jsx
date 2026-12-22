import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useData } from '../store';
import { COMP_TABS, Tabs } from '../tabs';
import { EditModal, Empty, Ico, Modal, Pill, useEditor } from '../ui';
import { daysLeft, plural, safeUrl } from '../tasklib';
import { LinkedTasks } from './Tasks';

// Страницы конкурентов в Библиотеке рекламы Meta: по ним видно, что крутят прямо сейчас
const PAGES = { gemotest: '109406738657928', invitro: '714012561799935', invivo: '278903885587644', kdl: '964891436715064' };
const library = c => (PAGES[c.id] ? 'https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=KZ&view_all_page_id=' + PAGES[c.id]
  : 'https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=KZ&search_type=keyword_unordered&q=' + encodeURIComponent(c.name));
const pics = a => [a.img, ...(a.more || [])].filter(Boolean);

const schema = comps => [
  { key: 'title', label: 'Что рекламируют', req: true, ph: 'Обследование печени за 15 660 ₸' },
  { key: 'comp', label: 'Конкурент', type: 'select', options: comps.map(c => [c.id, c.name]), half: true },
  { key: 'format', label: 'Формат', type: 'select', options: ['Статика', 'Карусель', 'Видео'], half: true },
  { key: 'start', label: 'Крутят с', half: true, ph: '18.12.2026' },
  { key: 'until', label: 'Акция до', half: true, ph: '31.12.2026' },
  { key: 'img', label: 'Картинка', type: 'image', max: 900, hint: 'Скриншот объявления' },
  { key: 'offer', label: 'Суть предложения', type: 'textarea', rows: 3 },
  { key: 'prices', label: 'Цены', type: 'rows', cols: [{ key: 't', label: 'Что', flex: 2 }, { key: 'price', label: 'Цена' }, { key: 'old', label: 'Старая' }] },
  { key: 'how', label: 'Приём', type: 'textarea', rows: 2, hint: 'Чем цепляет: образ, подача, призыв' },
  { key: 'us', label: 'Что взять нам', type: 'textarea', rows: 2 },
  { key: 'link', label: 'Ссылка на объявление', ph: 'https://…' },
  { key: 'checked', label: 'Когда проверяли', half: true, ph: '22.12.2026' }
];

const Till = ({ a }) => {
  const d = daysLeft(a.until);
  if (d == null) return null;
  return d < 0 ? <Pill>закончилась {a.until}</Pill> : <Pill bg="#FFF4D1" fg="#5C3D00">до {a.until}</Pill>;
};

function View({ a, comp, onClose, onEdit }) {
  const list = pics(a);
  const [i, setI] = useState(0);
  const go = n => setI(x => (x + n + list.length) % list.length);
  useEffect(() => { const k = e => { if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return; if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); }; document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k); }, []); // eslint-disable-line
  return (
    <Modal title={comp?.name || 'Реклама'} onClose={onClose} wide>
      <div className="ad-v">
        {list.length > 0 && <div className="ad-pic">
          <img src={list[i]} alt={`${comp?.name || ''}: ${a.title}, ${i + 1} из ${list.length}`} />
          {list.length > 1 && <div className="ad-nav"><button type="button" className="round" aria-label="Предыдущая карточка" onClick={() => go(-1)}>‹</button><span>{i + 1} из {list.length}</span><button type="button" className="round" aria-label="Следующая карточка" onClick={() => go(1)}>›</button></div>}
        </div>}
        <div className="ad-t">
          <h3>{a.title}</h3>
          <div className="chips"><Pill>{a.format}</Pill>{a.start && <Pill>крутят с {a.start}</Pill>}<Till a={a} />{a.copies > 1 && <Pill>{a.copies} {plural(a.copies, 'объявление', 'объявления', 'объявлений')}</Pill>}</div>
          {a.offer && <p>{a.offer}</p>}
          {a.prices?.length > 0 && <table className="ad-p"><tbody>{a.prices.map((p, j) => <tr key={j}><td>{p.t}</td><td>{p.old && <s>{p.old}</s>} <b>{p.price}</b></td></tr>)}</tbody></table>}
          {a.how && <div><b>Приём</b><p>{a.how}</p></div>}
          {a.us && <div className="ad-us"><b>Что взять нам</b><p>{a.us}</p></div>}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {safeUrl(a.link) && <a className="btn ghost sm" href={safeUrl(a.link)} target="_blank" rel="noreferrer"><Ico n="open" size={16} />{a.video ? 'Смотреть видео в библиотеке' : 'Открыть в библиотеке'}</a>}
            <button type="button" className="btn ghost sm" onClick={onEdit}><Ico n="edit" size={16} />Изменить</button>
          </div>
          {a.checked && <span className="small muted">Проверено {a.checked}</span>}
        </div>
      </div>
      <LinkedTasks type="ad" id={a.id} title={a.title} preset={{ title: 'Наш ответ: ' + a.title, desc: [`Реклама конкурента: ${comp?.name || ''}, ${a.title}`, a.how && 'Приём: ' + a.how, a.us && 'Что взять нам: ' + a.us].filter(Boolean).join('\n') }} />
    </Modal>
  );
}

export default function CompAds() {
  const { data } = useData();
  const ed = useEditor('compAds');
  const [sp, setSp] = useSearchParams();
  const [f, setF] = useState(sp.get('c') || '');
  const [q, setQ] = useState('');
  const comp = id => data.competitors.find(c => c.id === id);
  const open = data.compAds.find(a => a.id === sp.get('a'));
  const list = data.compAds.filter(a => !f || a.comp === f).slice().sort((a, b) => (a.order || 0) - (b.order || 0));
  const need = q.trim().toLowerCase().replace(/ё/g, 'е');
  const prices = list.flatMap(a => (a.prices || []).map(p => ({ ...p, a }))).filter(p => !need || p.t.toLowerCase().replace(/ё/g, 'е').includes(need));
  const last = data.compAds.map(a => a.checked).filter(Boolean).sort((a, b) => a.split('.').reverse().join('').localeCompare(b.split('.').reverse().join(''))).pop();
  return (
    <main className="page">
      <div className="head"><h1>Конкуренты</h1><div><button className="btn" onClick={() => ed.open({ title: '', comp: f || data.competitors[0]?.id || '', format: 'Статика', prices: [], checked: new Date().toLocaleDateString('ru-RU') })}>+ Реклама</button><Tabs items={COMP_TABS} /></div></div>
      <p style={{ color: 'var(--sub)' }}>Что конкуренты крутят в Instagram и Facebook в Казахстане.{last && ` Собрано ${last} из Библиотеки рекламы Meta.`}</p>
      <div className="scroll-x">
        <button className={'filter' + (!f ? ' on' : '')} onClick={() => setF('')}>Все <b>{data.compAds.length}</b></button>
        {data.competitors.map(c => <button key={c.id} className={'filter' + (f === c.id ? ' on' : '')} onClick={() => setF(f === c.id ? '' : c.id)}>{c.name} <b>{data.compAds.filter(a => a.comp === c.id).length}</b></button>)}
      </div>
      <section className="ads">
        {list.map(a => (
          <button key={a.id} className="card lift ad" onClick={() => setSp({ a: a.id })}>
            <span className="ad-c">{a.img ? <img loading="lazy" decoding="async" src={a.img} alt="" /> : <span className="muted">нет картинки</span>}{(pics(a).length > 1 || a.video) && <span className="ad-n">{a.video ? 'есть видео' : pics(a).length + ' ' + plural(pics(a).length, 'карточка', 'карточки', 'карточек')}</span>}</span>
            <span className="ad-b"><span className="small muted">{comp(a.comp)?.name}</span><b>{a.title}</b><span style={{ marginTop: 'auto' }}><Till a={a} /></span></span>
          </button>
        ))}
      </section>
      {!list.length && <Empty>{f ? <>По этому конкуренту реклама не найдена.<br /><a className="btn ghost sm" style={{ marginTop: 12 }} href={library(comp(f))} target="_blank" rel="noreferrer"><Ico n="open" size={16} />Проверить в библиотеке</a></> : 'Рекламы пока нет. Добавьте первую: скриншот, цена и приём.'}</Empty>}

      {list.some(a => a.prices?.length) && <section className="card pad">
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }} className="tasks-f"><h2 style={{ fontSize: 20, fontWeight: 700, marginRight: 'auto' }}>Цены из рекламы</h2><input type="search" aria-label="Найти в ценах" placeholder="Гормоны, печень…" value={q} onChange={e => setQ(e.target.value)} /></div>
        <table className="ad-p" style={{ marginTop: 10 }}><tbody>{prices.map((p, i) => <tr key={i} onClick={() => setSp({ a: p.a.id })} style={{ cursor: 'pointer' }}><td>{p.t}<div className="small muted">{comp(p.a.comp)?.name}</div></td><td>{p.old && <s>{p.old}</s>} <b>{p.price}</b></td></tr>)}</tbody></table>
        {!prices.length && <p className="muted" style={{ padding: '14px 0' }}>С таким словом цен нет.</p>}
        <p className="note" style={{ marginTop: 10 }}>Составы комплексов разные, поэтому сравнивайте не только цену, но и число показателей. Забор крови у Гемотеста и Invivo оплачивается отдельно.</p>
      </section>}

      <section className="card pad">
        <h2 style={{ fontSize: 20, fontWeight: 700 }}>Посмотреть, что крутят сейчас</h2>
        <p className="small muted" style={{ marginTop: 4 }}>Откроется Библиотека рекламы Meta. Вход не нужен.</p>
        <div className="chips" style={{ marginTop: 12 }}>{data.competitors.map(c => <a key={c.id} className="btn ghost sm" href={library(c)} target="_blank" rel="noreferrer"><Ico n="open" size={16} />{c.name}</a>)}</div>
      </section>
      {open && !ed.item && <View key={open.id} a={open} comp={comp(open.comp)} onClose={() => setSp({}, { replace: true })} onEdit={() => ed.open(open)} />}
      {ed.item && <EditModal wide title={ed.item.id ? 'Реклама конкурента' : 'Новая реклама'} value={ed.item} schema={schema(data.competitors)} onSave={ed.save} onDelete={ed.del} onClose={ed.close} />}
    </main>
  );
}
