import { useState } from 'react';
import { SHARED, supabase, useData } from '../store';
import { Empty, Pill } from '../ui';

const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const mLabel = id => { const [y, m] = id.split('-'); return MONTHS[Number(m) - 1] + ' ' + y; };
const money = n => (n == null ? '—' : '$' + Number(n).toFixed(2));
const prevMonth = () => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };

function Row({ a, n, good, month }) {
  const { save, data } = useData();
  const added = data.creatives.some(c => c.adId === a.adId);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '28px 52px minmax(0,1fr) auto', gap: 10, alignItems: 'center', padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
      <span style={{ width: 26, height: 26, borderRadius: '50%', background: good ? '#079455' : '#D92D20', color: '#fff', fontWeight: 800, fontSize: 12, display: 'grid', placeItems: 'center' }}>{n}</span>
      <span style={{ width: 52, height: 52, borderRadius: 10, overflow: 'hidden', background: '#D0D5DD', display: 'grid', placeItems: 'center', fontSize: 10, color: '#344054' }}>{a.img ? <img src={a.img} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : 'нет'}</span>
      <span style={{ minWidth: 0 }}>
        <b style={{ display: 'block', fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={a.name}>{a.name}</b>
        <span className="small muted">{a.conv} переп. · ${a.spend} · CTR {a.ctr || '—'}</span>
        {!added && <button className="btn ghost sm" style={{ marginLeft: 8, minHeight: 26, padding: '0 8px', fontSize: 12 }} onClick={() => save('creatives', { adId: a.adId, name: a.name, topic: '', format: 'Статика', spend: a.spend, conv: a.conv, ctr: a.ctr, img: a.img?.startsWith('data:') ? a.img : '', link: '', note: 'Из автоотчёта Meta за ' + mLabel(month) + (a.campaign ? ' · кампания «' + a.campaign + '»' : '') })}>+ в рейтинг</button>}
      </span>
      <b style={{ fontSize: 17, color: good ? '#079455' : '#D92D20', textAlign: 'right' }}>{a.cpa == null ? 'нет переп.' : money(a.cpa)}</b>
    </div>
  );
}

// Автоотчёт: лучшие и худшие креативы месяца из Meta Ads (функция update-creatives)
export default function CreativeReport() {
  const { data, flash } = useData();
  const reports = data.creativeReports.slice().sort((a, b) => (b.month || b.id).localeCompare(a.month || a.id));
  const [sel, setSel] = useState('');
  const [busy, setBusy] = useState(false);
  const [m, setM] = useState(prevMonth());
  const r = reports.find(x => x.id === sel) || reports[0];
  const run = async () => {
    setBusy(true);
    const { data: res, error } = await supabase.functions.invoke('update-creatives', { body: { month: m } });
    setBusy(false);
    if (error || res?.error) flash('Не получилось: ' + (res?.error || error.message) + '. Функция update-creatives загружена? (README)');
    else { flash(`Готово: ${mLabel(res.month)}, объявлений ${res.ads}`); setSel(res.month); }
  };
  return (
    <section className="card pad">
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <div><h2 style={{ fontSize: 22, fontWeight: 800 }}>Автоотчёт из Meta Ads</h2><p className="small muted">Лучшие и худшие креативы прошлого месяца по цене переписки · обновляется сам 1-го числа</p></div>
        <span style={{ marginLeft: 'auto', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          {reports.length > 0 && <select aria-label="Месяц отчёта" value={r?.id} onChange={e => setSel(e.target.value)} style={{ height: 40, borderRadius: 999, border: '1px solid var(--line)', background: 'var(--card)', padding: '0 14px', fontWeight: 700 }}>{reports.map(x => <option key={x.id} value={x.id}>{mLabel(x.id)}</option>)}</select>}
          {SHARED && <><input type="month" aria-label="Собрать за месяц" value={m} onChange={e => setM(e.target.value)} style={{ height: 40, borderRadius: 12, border: '1px solid var(--line)', background: 'var(--card)', padding: '0 10px' }} /><button className="btn ghost sm" disabled={busy} onClick={run}>{busy ? 'Собираю…' : '↻ Собрать'}</button></>}
        </span>
      </div>
      {!r ? (
        <Empty>{SHARED ? 'Отчётов пока нет. Подключите функцию update-creatives (README) и нажмите «Собрать».' : 'Автоотчёт заработает после подключения общей базы и функции update-creatives (README).'}</Empty>
      ) : (
        <>
          {r.error && <div style={{ marginTop: 12, background: '#FEE4E2', color: '#912018', borderRadius: 12, padding: '10px 14px', fontWeight: 600 }}>{r.error}</div>}
          {r.totals && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
            <Pill>{mLabel(r.id)}</Pill><Pill>{r.totals.ads} объявлений</Pill><Pill>расход ${r.totals.spend}</Pill><Pill>{r.totals.conv} переписок</Pill><Pill bg="#D1E9FF" fg="#194185">средняя цена {money(r.totals.cpa)}</Pill>
          </div>}
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 380px), 1fr))', gap: 20, marginTop: 14 }}>
            <div><b style={{ color: '#079455' }}>▲ 10 лучших</b><div className="small muted">расход от ${r.rules?.MIN_SPEND_BEST ?? 10} и от {r.rules?.MIN_CONV_BEST ?? 5} переписок</div>
              {r.best?.length ? r.best.map((a, i) => <Row key={a.adId} a={a} n={i + 1} good month={r.id} />) : <p className="muted small" style={{ marginTop: 10 }}>Нет объявлений, прошедших порог</p>}</div>
            <div><b style={{ color: '#D92D20' }}>▼ 10 худших</b><div className="small muted">расход от ${r.rules?.MIN_SPEND_WORST ?? 15}, самая дорогая переписка или ни одной</div>
              {r.worst?.length ? r.worst.map((a, i) => <Row key={a.adId} a={a} n={i + 1} month={r.id} />) : <p className="muted small" style={{ marginTop: 10 }}>Нет данных</p>}</div>
          </div>
          <p className="note" style={{ marginTop: 10 }}>Собрано {r.fetchedAt ? new Date(r.fetchedAt).toLocaleDateString('ru-RU') : '—'}. «+ в рейтинг» переносит креатив в ручной разбор ниже — там можно указать тему и формат.</p>
        </>
      )}
    </section>
  );
}
