import { useEffect, useState } from 'react';
import { safeUrl } from '../tasklib';
import { useSearchParams } from 'react-router-dom';
import { useData } from '../store';
import { Tabs, CON_TABS } from '../tabs';
import { Ico, EditBtn, EditModal, Empty, Ic, Pill, useEditor } from '../ui';
import CreativeReport from './CreativeReport';
import ImportAds from './ImportAds';
import { LinkedTasks } from './Tasks';

const SCHEMA = [
  { key: 'name', label: 'Название креатива', req: true },
  { key: 'topic', label: 'Тема', half: true, ph: 'Почки, Анемия, Печень…' },
  { key: 'format', label: 'Формат', type: 'select', options: ['Статика', 'Видео', 'Карусель', 'Сторис'], half: true },
  { key: 'spend', label: 'Расход, $', type: 'number', half: true, req: true },
  { key: 'conv', label: 'Переписки', type: 'number', half: true, req: true },
  { key: 'ctr', label: 'CTR', half: true, ph: '2.87%' },
  { key: 'link', label: 'Ссылка на креатив', half: true, ph: 'https://fb.me/…' },
  { key: 'img', label: 'Картинка', type: 'image', max: 1000 },
  { key: 'note', label: 'Заметка', type: 'textarea', rows: 2 }
];
const TOPIC_STYLE = { 'Почки': ['shield', '#12B76A'], 'Анемия': ['drop', '#F04438'], 'Печень': ['flask', '#EE46BC'], 'Чекапы и скидки': ['percent', '#7A5AF8'] };
const EXTRA = ['#2E90FA', '#F79009', '#06AED4', '#9E77ED'];
const money = n => '$' + (Number(n) || 0).toFixed(2);
const RULES = [
  { n: 1, t: 'Одна понятная тема', d: 'Орган или проблема в заголовке: почки, анемия, печень. Человек сразу понимает, про что предложение.', ex: '«Здоровье почек»', icon: 'eye', c: '#2E90FA' },
  { n: 2, t: 'Состав на креативе', d: 'Видно, за что платишь. Вопросов меньше, переписки теплее.', ex: 'Креатинин, мочевина, K/Na/Cl', icon: 'list', c: '#7A5AF8' },
  { n: 3, t: 'Цена крупно и выгода', d: 'Зачёркнутая старая цена и яркая плашка с новой. Низкий порог — писать не страшно.', ex: '5 570 ₸ → 3 990 ₸', icon: 'tag', c: '#12B76A' },
  { n: 4, t: 'Срок акции', d: 'Дата окончания подталкивает написать сейчас, а не потом.', ex: 'Действует до 31.12', icon: 'calendar', c: '#F79009' },
  { n: 5, t: 'Яркий объект', d: 'Эмоция и насыщенный цвет выделяются среди серых медицинских постов.', ex: 'Грустная 3D-почка', icon: 'zap', c: '#EE46BC' },
  { n: '+', t: 'В видео — живой человек', d: 'Знакомое лицо и простая подача вызывают доверие.', ex: 'Aisulu — $1.05', icon: 'users', c: '#06AED4', green: true }
];
const MARKS = [{ n: 1, x: 50, y: 16 }, { n: 2, x: 22, y: 29 }, { n: 3, x: 66, y: 40 }, { n: 4, x: 22, y: 40 }, { n: 5, x: 72, y: 72 }];

export default function Creatives() {
  const { data, save } = useData();
  const [perEd, setPerEd] = useState(false);
  const [imp, setImp] = useState(false);
  const ed = useEditor('creatives');
  const fEd = useEditor('fails');
  const [sp, setSp] = useSearchParams();
  useEffect(() => { if (sp.get('new')) { ed.open({ name: '', format: 'Статика', spend: '', conv: '', topic: '' }); setSp({}, { replace: true }); } }, [sp]); // eslint-disable-line
  const period = data.settings.find(s => s.id === 'creatives')?.period || '';
  const rows = data.creatives.filter(c => Number(c.conv) > 0).map(c => ({ ...c, cpa: Number(c.spend) / Number(c.conv) })).sort((a, b) => a.cpa - b.cpa);
  const noConv = data.creatives.filter(c => !(Number(c.conv) > 0));
  const sel = rows.find(r => r.id === sp.get('c')) || noConv.find(r => r.id === sp.get('c')) || rows[0];
  const max = Math.max(...rows.map(r => r.cpa), 0.01);
  const sp$ = rows.reduce((a, r) => a + Number(r.spend), 0), cv = rows.reduce((a, r) => a + Number(r.conv), 0);
  const bestCtr = rows.slice().sort((a, b) => parseFloat(b.ctr || 0) - parseFloat(a.ctr || 0))[0];
  const rankOf = id => rows.findIndex(r => r.id === id) + 1;
  const kpis = rows.length ? [
    { v: money(rows[0].cpa), l: `лучшая цена — №1 «${rows[0].name.split(' — ')[0]}»`, icon: 'star', c: '#12B76A' },
    { v: money(sp$ / cv), l: `средняя цена, ${rows.length} креативов`, icon: 'chat', c: '#2E90FA' },
    { v: cv.toLocaleString('ru-RU'), l: 'переписок всего', icon: 'users', c: '#7A5AF8' },
    { v: '$' + Math.round(sp$).toLocaleString('ru-RU'), l: 'расход всего', icon: 'wallet', c: '#F79009' },
    bestCtr && { v: bestCtr.ctr, l: `лучший CTR — №${rankOf(bestCtr.id)} «${bestCtr.name.split(' — ')[0]}»`, icon: 'click', c: '#EE46BC' }
  ].filter(Boolean) : [];
  const topicNames = [...new Set(rows.map(r => r.topic || 'Без темы'))];
  const topics = topicNames.map((t, i) => {
    const s = rows.filter(r => (r.topic || 'Без темы') === t);
    const a = s.reduce((x, r) => x + Number(r.spend), 0), b = s.reduce((x, r) => x + Number(r.conv), 0);
    const [icon, c] = TOPIC_STYLE[t] || ['star', EXTRA[i % EXTRA.length]];
    return { t, icon, c, cpa: a / b, n: s.length, conv: b };
  }).sort((a, b) => a.cpa - b.cpa);
  const tMax = Math.max(...topics.map(t => t.cpa), 0.01);
  const rc = n => (n <= 3 ? '#079455' : '#475467');

  return (
    <main className="page">
      <div className="head"><h1>Контент</h1><Tabs items={CON_TABS} /></div>
      {data.creativeReports.length > 0 && <CreativeReport />}
      <section className="card" style={{ padding: '26px 28px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }}>
          <div><h2 style={{ fontSize: 28, fontWeight: 700 }}>Лучшие креативы</h2><p style={{ marginTop: 6, color: 'var(--sub)' }}>Рейтинг по цене переписки · {period} <button className="btn ghost sm" style={{ marginLeft: 6 }} aria-label="Изменить период" onClick={() => setPerEd(true)}><Ico n="edit" size={16} /></button></p></div>
          <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button className="btn ghost" onClick={() => setImp(true)}>Загрузить из Ads Manager</button><button className="btn" onClick={() => ed.open({ name: '', format: 'Статика', spend: '', conv: '', topic: '' })}>+ Креатив</button></span>
        </div>
        <div className="grid" style={{ marginTop: 20, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))', gap: 12 }}>
          {kpis.map(k => <div key={k.l} style={{ background: 'var(--chip)', borderRadius: 18, padding: '16px 18px', display: 'flex', gap: 14, alignItems: 'center' }}><Ic name={k.icon} size={44} invertOnDark /><div><div style={{ fontSize: 26, fontWeight: 700, lineHeight: 1.1 }}>{k.v}</div><div className="small muted" style={{ fontWeight: 600 }}>{k.l}</div></div></div>)}
        </div>
      </section>

      <section className="row-flex">
        <div className="card" style={{ flex: '999 1 640px', minWidth: 0, padding: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, alignItems: 'baseline' }}><h2 style={{ fontSize: 22, fontWeight: 700 }}>Рейтинг: цена переписки</h2><span className="small muted">Короче полоса — дешевле. Нажмите на строку</span></div>
          <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {rows.map((r, i) => {
              const n = i + 1, on = sel && r.id === sel.id;
              return (
                <button key={r.id} onClick={() => setSp({ c: r.id })} style={{ display: 'grid', gridTemplateColumns: '34px 44px minmax(0,1fr) 70px', gap: 12, alignItems: 'center', padding: '8px 10px', borderRadius: 16, border: `2px solid ${on ? 'var(--acc)' : 'transparent'}`, background: on ? 'var(--chip)' : 'transparent', cursor: 'pointer', textAlign: 'left' }}>
                  <span style={{ width: 30, height: 30, borderRadius: '50%', background: rc(n), color: '#fff', fontWeight: 700, fontSize: 13, display: 'grid', placeItems: 'center' }}>{n}</span>
                  <span style={{ width: 44, height: 56, borderRadius: 8, overflow: 'hidden', background: '#D0D5DD', display: 'grid', placeItems: 'center', fontSize: 10, color: '#344054', fontWeight: 700 }}>{r.img ? <img loading="lazy" decoding="async" src={r.img} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : 'нет фото'}</span>
                  <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <b style={{ fontSize: 14.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.name}</b>
                    <span style={{ height: 12, background: 'var(--chip)', borderRadius: 6, overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: Math.round(r.cpa / max * 100) + '%', background: n === 1 ? '#12B76A' : n <= 3 ? '#32D583' : '#98A2B3', borderRadius: 6 }} /></span>
                  </span>
                  <b style={{ textAlign: 'right', fontSize: 17 }}>{money(r.cpa)}</b>
                </button>
              );
            })}
            {!rows.length && <Empty>Добавьте креативы с расходом и числом переписок</Empty>}
            {noConv.length > 0 && <p className="note">Без переписок, не в рейтинге: {noConv.map(c => <button key={c.id} className="btn ghost sm" style={{ margin: 2 }} onClick={() => setSp({ c: c.id })}>{c.name}</button>)}</p>}
          </div>
        </div>
        {sel && (
          <aside className="card" style={{ flex: '1 1 360px', padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{rankOf(sel.id) > 0 ? <Pill bg={rc(rankOf(sel.id))} fg="#fff">№ {rankOf(sel.id)}</Pill> : <Pill>Вне рейтинга</Pill>}{sel.topic && <Pill>{sel.topic}</Pill>}<Pill>{sel.format}</Pill></div>
            <b style={{ fontSize: 21, lineHeight: 1.25 }}>{sel.name}</b>
            <div style={{ borderRadius: 18, overflow: 'hidden', background: '#E4E7EC', height: 420, display: 'grid', placeItems: 'center' }}>
              {sel.img ? <img loading="lazy" decoding="async" src={sel.img} alt={sel.name} style={{ maxHeight: 420, objectFit: 'contain' }} /> : safeUrl(sel.link) ? <a href={safeUrl(sel.link)} target="_blank" rel="noreferrer" style={{ fontWeight: 700, color: '#344054', textAlign: 'center', padding: 20 }}>Картинки нет.<br />Открыть креатив ↗</a> : <span style={{ color: '#344054', fontWeight: 700 }}>Нет картинки</span>}
            </div>
            <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {[['Цена переписки', sel.cpa == null ? '—' : money(sel.cpa)], ['Переписки', sel.conv || 0], ['Расход', '$' + (sel.spend || 0)], ['CTR', sel.ctr || '—']].map(([k, v]) => <div key={k} style={{ background: 'var(--chip)', borderRadius: 14, padding: '10px 12px' }}><div className="small muted" style={{ fontWeight: 700 }}>{k}</div><b style={{ fontSize: 18 }}>{v}</b></div>)}
            </div>
            {sel.note && <p className="small muted">{sel.note}</p>}
            <LinkedTasks type="creative" id={sel.id} title={sel.name} />
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><EditBtn onClick={() => ed.open(sel)} />{safeUrl(sel.link) && <a className="btn ghost" href={safeUrl(sel.link)} target="_blank" rel="noreferrer">Открыть в Meta ↗</a>}</div>
          </aside>
        )}
      </section>

      {topics.length > 0 && (
        <section className="card pad">
          <h2 style={{ fontSize: 22, fontWeight: 700 }}>Какие темы дают дешёвые переписки</h2>
          <div className="grid" style={{ marginTop: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: 12 }}>
            {topics.map(t => (
              <div key={t.t} style={{ background: 'var(--chip)', borderRadius: 18, padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}><Ic name={t.icon} color={t.c} size={38} /><div><b>{t.t}</b><div className="small muted">{t.n} шт. · {t.conv} переписок</div></div></div>
                <div><b style={{ fontSize: 26 }}>{money(t.cpa)}</b><span className="small muted"> / переписка</span></div>
                <span style={{ height: 8, background: 'var(--card)', borderRadius: 4, overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: Math.round(t.cpa / tMax * 100) + '%', background: t.c }} /></span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="row-flex" style={{ alignItems: 'stretch' }}>
        <div className="card pad" style={{ flex: '1 1 300px', maxWidth: 380 }}>
          <h2 style={{ fontSize: 20, fontWeight: 700 }}>Из чего состоит победитель</h2>
          <div style={{ position: 'relative', marginTop: 14, borderRadius: 16, overflow: 'hidden' }}>
            <img src="img/cr/c1.jpg" alt="Креатив «Здоровье почек»" style={{ display: 'block', width: '100%' }} />
            {MARKS.map(m => <span key={m.n} style={{ position: 'absolute', left: m.x + '%', top: m.y + '%', transform: 'translate(-50%,-50%)', width: 30, height: 30, borderRadius: '50%', background: '#101828', color: '#fff', fontWeight: 700, fontSize: 14, display: 'grid', placeItems: 'center', boxShadow: '0 0 0 3px #fff' }}>{m.n}</span>)}
          </div>
        </div>
        <div className="grid" style={{ flex: '999 1 520px', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: 12, alignContent: 'start' }}>
          {RULES.map(r => (
            <div key={r.t} className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><span style={{ width: 28, height: 28, borderRadius: '50%', background: r.green ? '#079455' : 'var(--on)', color: r.green ? '#fff' : 'var(--onT)', fontWeight: 700, display: 'grid', placeItems: 'center', fontSize: 13 }}>{r.n}</span><Ic name={r.icon} color={r.c} size={34} /><b>{r.t}</b></div>
              <p className="small" style={{ color: 'var(--sub)' }}>{r.d}</p>
              <Pill style={{ alignSelf: 'flex-start' }}>{r.ex}</Pill>
            </div>
          ))}
        </div>
      </section>

      <section style={{ background: '#FEE4E2', color: '#101828', borderRadius: 24, padding: 24 }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}><Ic name="alert" color="#D92D20" size={44} /><h2 style={{ fontSize: 22, fontWeight: 700 }}>Что не сработало</h2><button className="btn sm" style={{ marginLeft: 'auto', background: '#fff', color: '#101828' }} onClick={() => fEd.open({ cost: '', t: '', d: '' })}>+ Добавить</button></div>
        <div className="grid" style={{ marginTop: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: 12 }}>
          {data.fails.map(f => (
            <button key={f.id} onClick={() => fEd.open(f)} style={{ background: '#fff', border: 0, borderRadius: 18, padding: 16, textAlign: 'left', cursor: 'pointer', color: '#101828' }}>
              <div style={{ fontSize: 26, fontWeight: 700 }}>{f.cost}</div><b style={{ display: 'block', marginTop: 4 }}>{f.t}</b><div style={{ fontSize: 13.5, color: '#475467', marginTop: 4 }}>{f.d}</div>
            </button>
          ))}
        </div>
      </section>
      {!data.creativeReports.length && <CreativeReport />}
      <p className="note">Цена переписки = расход ÷ переписки, считается сама. Рейтинг обновляется при каждом изменении.</p>

      {imp && <ImportAds onClose={() => setImp(false)} />}
      {perEd && <EditModal title="Период рейтинга" value={{ id: 'creatives', period }} onClose={() => setPerEd(false)} onSave={(v, base) => save('settings', v, { base })} schema={[{ key: 'period', label: 'Откуда данные и за какой период', req: true }]} />}
      {ed.item && <EditModal title={ed.item.id ? 'Креатив' : 'Новый креатив'} value={ed.item} schema={SCHEMA} onSave={ed.save} onDelete={ed.del} onClose={ed.close} />}
      {fEd.item && <EditModal title="Что не сработало" value={fEd.item} onSave={fEd.save} onDelete={fEd.del} onClose={fEd.close}
        schema={[{ key: 'cost', label: 'Цена переписки', ph: '$4–20', half: true }, { key: 't', label: 'Что именно', req: true, half: true }, { key: 'd', label: 'Примеры и пояснение', type: 'textarea', rows: 3 }]} />}
    </main>
  );
}
