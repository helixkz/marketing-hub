import { useState } from 'react';
import { useData } from '../store';
import { Modal, Pill } from '../ui';
import { newId } from '../tasklib';
import { parseAds } from '../adscsv';

const norm = s => (s || '').trim().toLowerCase();

// Статистика из Ads Manager файлом: без токенов и настроек
export default function ImportAds({ onClose }) {
  const { data, save, flash } = useData();
  const [res, setRes] = useState(null);
  const [pick, setPick] = useState(new Set());
  const [busy, setBusy] = useState(0);
  const old = a => data.creatives.find(c => (a.adId && c.adId === a.adId) || norm(c.name) === norm(a.name));
  const load = async f => {
    if (!f) return;
    if (/\.xlsx?$/i.test(f.name)) { setRes({ error: 'Это файл Excel. При экспорте выберите формат CSV.' }); return; }
    const buf = new Uint8Array(await f.arrayBuffer());
    const r = parseAds(new TextDecoder(buf[0] === 0xff && buf[1] === 0xfe ? 'utf-16le' : 'utf-8').decode(buf));
    if (!r.error && !r.ads.length) r.error = 'В файле нет объявлений с расходом.';
    setRes(r); if (r.ads) setPick(new Set(r.ads.map((a, i) => (a.conv > 0 || old(a) ? i : -1)).filter(i => i >= 0)));
  };
  const run = async () => {
    const list = res.ads.filter((_, i) => pick.has(i)); let n = 0;
    for (const a of list) {
      setBusy(n + 1); const o = old(a);
      const stat = { spend: a.spend, conv: a.conv, ctr: a.ctr, ...(a.adId && { adId: a.adId }) };
      const ok = o ? await save('creatives', { ...o, ...stat }, { quiet: true, base: o }) : await save('creatives', { id: newId('cr'), name: a.name, topic: '', format: /видео|video|reels/i.test(a.name) ? 'Видео' : 'Статика', img: '', link: '', note: a.camp ? 'Кампания «' + a.camp + '»' : '', ...stat }, { quiet: true });
      if (!ok) { setBusy(0); return; }
      n++;
    }
    if (res.from && res.to) { const s = data.settings.find(x => x.id === 'creatives'); await save('settings', { ...s, id: 'creatives', period: `Ads Manager, ${res.from} — ${res.to}` }, { quiet: true, base: s }); }
    flash('Загружено креативов: ' + n); onClose();
  };
  const fresh = res?.ads ? res.ads.filter((a, i) => pick.has(i) && !old(a)).length : 0;
  return (
    <Modal title="Загрузить из Ads Manager" onClose={onClose} wide>
      {!res?.ads ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <ol className="steps"><li>В Ads Manager откройте вкладку «Объявления» и выберите период.</li><li>Нажмите «Отчёты» → «Экспорт данных таблицы» и выберите формат CSV.</li><li>Загрузите файл сюда. Перед сохранением вы увидите, что изменится.</li></ol>
          {res?.error && <div role="alert" style={{ background: '#FEE4E2', color: '#912018', borderRadius: 12, padding: '10px 14px', fontWeight: 600 }}>{res.error}</div>}
          <label className="btn" style={{ alignSelf: 'flex-start', cursor: 'pointer' }}>Выбрать файл CSV<input type="file" accept=".csv,text/csv" hidden onChange={e => { const f = e.target.files[0]; e.target.value = ''; load(f); }} /></label>
        </div>
      ) : (
        <>
          <p style={{ color: 'var(--sub)' }}>{res.from && `${res.from} — ${res.to}. `}Переписки взяты из столбца «{res.convCol}».{/результат|result/i.test(res.convCol) && ' Если у кампаний разные цели, снимите галочки с тех, где результат не переписка.'}</p>
          {res.cur && res.cur !== 'USD' && <div style={{ marginTop: 10, background: '#FEF0C7', color: '#7A2E0E', borderRadius: 12, padding: '10px 14px', fontWeight: 600 }}>Расход в файле в {res.cur}, а рейтинг ведётся в долларах. Цены переписки будут несравнимы.</div>}
          <div className="imp">
            {res.ads.map((a, i) => { const o = old(a); return (
              <label key={i}><input type="checkbox" checked={pick.has(i)} onChange={() => setPick(s => { const n = new Set(s); n.has(i) ? n.delete(i) : n.add(i); return n; })} />
                <span><b>{a.name}</b><small>{a.conv} переписок, расход {a.spend}{a.ctr && ', CTR ' + a.ctr}</small></span>
                {o ? <Pill>обновится</Pill> : <Pill bg="var(--soft)" fg="var(--softT)">новый</Pill>}
                <b className="imp-c">{a.conv ? '$' + (a.spend / a.conv).toFixed(2) : '—'}</b></label>); })}
          </div>
          <div className="form-foot"><button className="btn ghost" disabled={!!busy} onClick={() => setRes(null)}>Другой файл</button><span style={{ flex: 1 }} /><button className="btn" disabled={!pick.size || !!busy} onClick={run}>{busy ? `Сохраняю ${busy} из ${pick.size}…` : `Загрузить ${pick.size}` + (fresh ? `, новых ${fresh}` : '')}</button></div>
        </>
      )}
    </Modal>
  );
}
