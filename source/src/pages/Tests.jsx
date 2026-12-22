import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useData } from '../store';
import { Tabs, CON_TABS } from '../tabs';
import { EditModal, Empty, Pill, useEditor } from '../ui';
import { fmtDate } from '../tasklib';
import { LinkedTasks } from './Tasks';

const ST = { 'План': ['#F2F4F7', '#344054', '#98A2B3'], 'Идёт': ['#D1E9FF', '#194185', '#2E90FA'], 'Сработало': ['#DCFAE6', '#05603A', '#12B76A'], 'Не сработало': ['#FEE4E2', '#912018', '#F04438'] };
const blank = { title: '', status: 'План', seg: '', offer: '', creative: '', metric: 'Цена переписки', target: '', start: '', end: '', result: '', conclusion: '' };

export default function Tests() {
  const { data } = useData();
  const ed = useEditor('tests');
  const [sp, setSp] = useSearchParams();
  const [f, setF] = useState('');
  useEffect(() => {
    if (sp.get('new')) ed.open({ ...blank });
    else if (sp.get('x')) { const x = data.tests.find(t => t.id === sp.get('x')); if (x) ed.open(x); } else return;
    setSp({}, { replace: true });
  }, [sp]); // eslint-disable-line
  const opt = (l, xs, n) => [['', l], ...xs.map(x => [x.id, x[n]])];
  const schema = [
    { key: 'title', label: 'Гипотеза', req: true, type: 'textarea', rows: 2, ph: 'Видео с живым человеком даст переписку дешевле, чем статика' },
    { key: 'status', label: 'Статус', type: 'select', options: Object.keys(ST), half: true },
    { key: 'seg', label: 'Сегмент', type: 'select', options: opt('Не выбран', data.segments, 'name'), half: true },
    { key: 'offer', label: 'Оффер', type: 'select', options: opt('Не выбран', data.offers, 't'), half: true },
    { key: 'creative', label: 'Креатив', type: 'select', options: opt('Не выбран', data.creatives, 'name'), half: true },
    { key: 'metric', label: 'По чему судим', half: true, ph: 'Цена переписки' },
    { key: 'target', label: 'Порог успеха', half: true, ph: 'дешевле $1.20' },
    { key: 'start', label: 'Начало', type: 'date', half: true }, { key: 'end', label: 'Конец', type: 'date', half: true },
    { key: 'result', label: 'Результат в цифрах', type: 'textarea', rows: 2, ph: '$1.05 за переписку, 110 переписок, расход $116' },
    { key: 'conclusion', label: 'Вывод: что делаем дальше', type: 'textarea', rows: 2 }
  ];
  const order = ['Идёт', 'План', 'Сработало', 'Не сработало'];
  const list = data.tests.filter(t => !f || t.status === f).sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || (b.order || 0) - (a.order || 0));
  return (
    <main className="page">
      <div className="head"><h1>Контент</h1><div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}><button className="btn" onClick={() => ed.open({ ...blank })}>+ Тест</button><Tabs items={CON_TABS} /></div></div>
      <p style={{ color: 'var(--sub)' }}>Что проверяем, чем закончилось и какой вывод. Итоги видны и в карточке сегмента.</p>
      {data.tests.length > 0 && <div className="scroll-x">
        <button className={'filter' + (!f ? ' on' : '')} onClick={() => setF('')}>Все · {data.tests.length}</button>
        {order.map(k => <button key={k} className={'filter' + (f === k ? ' on' : '')} onClick={() => setF(k)}>{k} · {data.tests.filter(t => t.status === k).length}</button>)}
      </div>}
      <section className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 330px), 1fr))' }}>
        {list.map(t => {
          const [bg, fg, dot] = ST[t.status] || ST['План'];
          const seg = data.segments.find(s => s.id === t.seg), off = data.offers.find(o => o.id === t.offer), cr = data.creatives.find(c => c.id === t.creative);
          return (
            <button key={t.id} className="card lift pad" onClick={() => ed.open(t)} style={{ textAlign: 'left', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Pill bg={bg} fg={fg} dot={dot}>{t.status}</Pill>{(t.start || t.end) && <span className="small muted" style={{ marginLeft: 'auto' }}>{fmtDate(t.start)}{t.end ? ' – ' + fmtDate(t.end) : ''}</span>}</span>
              <b style={{ fontSize: 17, lineHeight: 1.35 }}>{t.title}</b>
              {(t.metric || t.target) && <span className="small" style={{ color: 'var(--sub)' }}>{t.metric}{t.target ? ': ' + t.target : ''}</span>}
              {t.result && <span style={{ background: 'var(--chip)', borderRadius: 12, padding: '10px 12px', fontWeight: 700 }}>{t.result}</span>}
              {t.conclusion && <span className="small"><b>Вывод:</b> {t.conclusion}</span>}
              <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 'auto' }}>{seg && <Pill dot={seg.color}>{seg.name}</Pill>}{off && <Pill>{off.t}</Pill>}{cr && <Pill style={{ whiteSpace: 'normal' }}>{cr.name}</Pill>}</span>
            </button>
          );
        })}
      </section>
      {!list.length && <Empty>{data.tests.length ? 'В этом статусе тестов нет' : <>Тестов пока нет. Запишите первую гипотезу: например, про сегмент со статусом «Гипотеза».<br /><button className="btn" style={{ marginTop: 14 }} onClick={() => ed.open({ ...blank })}>+ Тест</button></>}</Empty>}
      {ed.item && <EditModal title={ed.item.id ? 'Тест' : 'Новый тест'} value={ed.item} schema={schema} onSave={ed.save} onDelete={ed.del} onClose={ed.close} extra={ed.item.id ? <LinkedTasks type="test" id={ed.item.id} title={ed.item.title} /> : null} />}
    </main>
  );
}
