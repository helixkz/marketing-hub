import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { personOf, useData } from '../store';
import { Tabs, CON_TABS } from '../tabs';
import { EditModal, Empty, Pill, useEditor } from '../ui';
import { fmtDate, plural, safeUrl } from '../tasklib';
import { LinkedTasks, PersonPic } from './Tasks';

export const STAGES = [['Идея', '#98A2B3'], ['Сценарий', '#7A5AF8'], ['Съёмка', '#EE46BC'], ['Монтаж', '#F79009'], ['Готово', '#2E90FA'], ['Опубликовано', '#12B76A']];
export const CHANNELS = ['Instagram', 'TikTok', 'Facebook', 'YouTube', 'Telegram', 'WhatsApp', 'Сайт', 'Другое'];
const FORMATS = ['Reels / видео', 'Карусель', 'Пост', 'Сторис', 'Статика'];
const colorOf = s => (STAGES.find(x => x[0] === s) || STAGES[0])[1];
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

export const planSchema = data => [
  { key: 'title', label: 'О чём публикация', req: true, ph: 'Reels: почему устаю, хотя сплю 8 часов' },
  { key: 'date', label: 'Дата выхода', type: 'date', half: true },
  { key: 'status', label: 'Этап', type: 'select', options: STAGES.map(s => s[0]), half: true },
  { key: 'channel', label: 'Канал', type: 'select', options: CHANNELS, half: true },
  { key: 'format', label: 'Формат', type: 'select', options: FORMATS, half: true },
  { key: 'seg', label: 'Сегмент', type: 'select', options: [['', 'Не выбран'], ...data.segments.map(s => [s.id, s.name])], half: true },
  { key: 'offer', label: 'Оффер', type: 'select', options: [['', 'Без оффера'], ...data.offers.map(o => [o.id, o.t])], half: true },
  { key: 'who', label: 'Кто делает', type: 'select', options: [['', 'Не назначен'], ...data.profiles.map(p => [p.id, p.name])], half: true },
  { key: 'link', label: 'Ссылка на публикацию или исходники', half: true, ph: 'https://…' },
  { key: 'note', label: 'Сценарий, текст, заметки', type: 'textarea', rows: 6 }
];
export const newPost = (extra = {}) => ({ title: '', date: '', status: 'Идея', channel: 'Instagram', format: FORMATS[0], seg: '', offer: '', who: '', link: '', note: '', ...extra });

export default function Plan() {
  const { data, me, save } = useData();
  const ed = useEditor('plan');
  const [sp, setSp] = useSearchParams();
  const [ch, setCh] = useState('');
  const [mine, setMine] = useState(false);
  const [old, setOld] = useState(false);
  useEffect(() => {
    if (sp.get('new')) ed.open(newPost({ who: me.id }));
    else if (sp.get('p')) { const x = data.plan.find(p => p.id === sp.get('p')); if (x) ed.open(x); } else return;
    setSp({}, { replace: true });
  }, [sp]); // eslint-disable-line
  const today = ymd(new Date());
  const all = data.plan.filter(p => (!ch || p.channel === ch) && (!mine || p.who === me.id));
  const live = all.filter(p => p.status !== 'Опубликовано'), done = all.filter(p => p.status === 'Опубликовано');
  const wk = d => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return ymd(x); };
  const nextWk = (() => { const x = new Date(wk(today) + 'T12:00:00'); x.setDate(x.getDate() + 7); return ymd(x); })();
  const by = f => live.filter(f).sort((a, b) => (a.date < b.date ? -1 : 1));
  const groups = [
    ['Дата прошла, не опубликовано', by(p => p.date && p.date < today), '#F04438'],
    ['Эта неделя', by(p => p.date && p.date >= today && wk(p.date) === wk(today))],
    ['Следующая неделя', by(p => p.date && wk(p.date) === nextWk)],
    ['Позже', by(p => p.date && wk(p.date) > nextWk)],
    ['Без даты', live.filter(p => !p.date)],
    ...(old ? [['Опубликовано', done.slice().sort((a, b) => ((a.date || '') < (b.date || '') ? 1 : -1))]] : [])
  ].filter(g => g[1].length);
  const used = CHANNELS.filter(c => data.plan.some(p => p.channel === c));
  return (
    <main className="page">
      <div className="head"><h1>Контент-план</h1><div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}><button className="btn" onClick={() => ed.open(newPost({ who: me.id }))}>+ Публикация</button><Tabs items={CON_TABS} /></div></div>
      {data.plan.length > 0 && <div className="scroll-x">
        <button className={'filter' + (!ch ? ' on' : '')} onClick={() => setCh('')}>Все каналы</button>
        {used.map(c => <button key={c} className={'filter' + (ch === c ? ' on' : '')} onClick={() => setCh(ch === c ? '' : c)}>{c}</button>)}
        <button className={'filter' + (mine ? ' on' : '')} aria-pressed={mine} onClick={() => setMine(v => !v)}>Только мои</button>
        <button className={'filter' + (old ? ' on' : '')} aria-pressed={old} onClick={() => setOld(v => !v)}>Опубликованные · {done.length}</button>
      </div>}
      {groups.map(([title, items, c]) => (
        <section key={title} className="card pad">
          <h2 style={{ fontSize: 19, fontWeight: 700, color: c }}>{title} <span className="small muted">{items.length} {plural(items.length, 'публикация', 'публикации', 'публикаций')}</span></h2>
          <div style={{ marginTop: 10 }}>
            {items.map(p => {
              const seg = data.segments.find(s => s.id === p.seg), off = data.offers.find(o => o.id === p.offer), who = p.who && personOf(data, p.who);
              return (
                <div key={p.id} className="plan-row">
                  <button className="plan-open" onClick={() => ed.open(p)}>
                    <b className="plan-d">{p.date ? fmtDate(p.date) : 'без даты'}</b>
                    <span style={{ minWidth: 0 }}><b style={{ display: 'block', lineHeight: 1.3 }}>{p.title}</b>
                      <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}><Pill>{p.channel}</Pill><Pill>{p.format}</Pill>{seg && <Pill dot={seg.color}>{seg.name}</Pill>}{off && <Pill>{off.t}</Pill>}</span></span>
                  </button>
                  <span className="plan-r">
                    {safeUrl(p.link) && <a href={safeUrl(p.link)} target="_blank" rel="noreferrer" className="small" style={{ fontWeight: 700 }}>открыть ↗</a>}
                    {who && <span title={who.name}><PersonPic p={who} size={30} /></span>}
                    <label className="stage-sel"><span className="dot" style={{ background: colorOf(p.status) }} /><select aria-label={'Этап: ' + p.title} value={p.status} onChange={e => save('plan', { ...p, status: e.target.value }, { base: p, quiet: true })}>{STAGES.map(s => <option key={s[0]}>{s[0]}</option>)}</select></label>
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      ))}
      {!groups.length && <Empty>{data.plan.length ? 'С такими фильтрами публикаций нет' : <>План пока пуст. Добавьте первую публикацию: дата, канал, сегмент и кто делает.<br /><button className="btn" style={{ marginTop: 14 }} onClick={() => ed.open(newPost({ who: me.id }))}>+ Публикация</button></>}</Empty>}
      {ed.item && <EditModal title={ed.item.id ? 'Публикация' : 'Новая публикация'} value={ed.item} schema={planSchema(data)} onSave={ed.save} onDelete={ed.del} onClose={ed.close}
        extra={ed.item.id ? <LinkedTasks type="plan" id={ed.item.id} title={ed.item.title} preset={{ title: ed.item.title, desc: ed.item.note || '', due: ed.item.date || '', assignees: ed.item.who ? [ed.item.who] : [] }} /> : null} />}
    </main>
  );
}
