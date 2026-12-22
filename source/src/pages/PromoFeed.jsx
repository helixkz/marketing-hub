import { useState } from 'react';
import { SHARED, callFunction, useData } from '../store';
import { Ico, EditModal, Empty } from '../ui';
import { safeUrl } from '../tasklib';

// Лента акций, которую раз в месяц собирает функция update-promos (см. README)
export default function PromoFeed({ only, title = 'Акции на сайтах', compact }) {
  const { data, flash, isAdmin, save, remove } = useData();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState({});
  const [src, setSrc] = useState(null);
  const sources = data.sources.filter(s => !only || only.includes(s.id));
  const feed = id => data.promoFeed.find(f => f.id === id);
  const last = data.promoFeed.map(f => f.fetchedAt).filter(Boolean).sort().pop();
  const run = async () => {
    setBusy(true);
    const { data: r, error } = await callFunction('update-promos');
    setBusy(false);
    flash(error ? 'Не получилось: ' + error : `Готово: обновлено ${r?.updated ?? 0} из ${r?.total ?? 0} источников`);
  };
  return (
    <section className="card pad">
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <h2 style={{ fontSize: 20, fontWeight: 700 }}>{title}</h2>
        <span className="small muted">{last ? 'обновлено ' + new Date(last).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }) : 'ещё не обновлялось'} · автоматически раз в месяц</span>
        <span style={{ marginLeft: 'auto', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {SHARED && <button className="btn ghost sm" disabled={busy} onClick={run}>{busy ? 'Собираю…' : '↻ Обновить сейчас'}</button>}
          {!compact && isAdmin && <button className="btn ghost sm" onClick={() => setSrc({ name: '', url: '', comp: '' })}>+ Источник</button>}
        </span>
      </div>
      {!SHARED && <p className="small muted" style={{ marginTop: 8 }}>Автообновление заработает после подключения общей базы и функции update-promos (README).</p>}
      <div className="grid" style={{ marginTop: 14, gridTemplateColumns: compact ? '1fr' : 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))', gap: 12 }}>
        {sources.map(s => {
          const f = feed(s.id) || {};
          const items = f.items || [], added = new Set(f.added || []);
          const show = open[s.id] ? items : items.slice(0, compact ? 6 : 5);
          return (
            <div key={s.id} style={{ background: 'var(--chip)', borderRadius: 16, padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <b>{s.name}</b>
                {added.size > 0 && <span className="pill" style={{ background: '#DCFAE6', color: '#05603A' }}>+{added.size} новых</span>}
                <a href={safeUrl(s.url)} target="_blank" rel="noreferrer" className="small muted" style={{ marginLeft: 'auto' }}>сайт ↗</a>
                {isAdmin && !compact && <button className="x" style={{ width: 28, height: 28, fontSize: 13 }} aria-label={'Изменить источник ' + s.name} onClick={() => setSrc(s)}><Ico n="edit" size={16} /></button>}
              </div>
              {f.error && <div className="small" style={{ color: '#B42318' }}>{f.error}</div>}
              {items.length ? (
                <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13.5 }}>
                  {show.map((t, i) => <li key={i} style={added.has(t) ? { fontWeight: 700, color: 'var(--ink)' } : { color: 'var(--sub)' }}>{added.has(t) && <span style={{ color: '#079455' }}>новое · </span>}{t}</li>)}
                </ul>
              ) : !f.error && <span className="small muted">Пока нет данных</span>}
              {items.length > show.length && <button className="btn ghost sm" style={{ alignSelf: 'flex-start' }} onClick={() => setOpen(o => ({ ...o, [s.id]: true }))}>Показать все {items.length}</button>}
              {(f.removed || []).length > 0 && <details className="small muted"><summary>Пропало с сайта: {f.removed.length}</summary><ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>{f.removed.map((t, i) => <li key={i}><s>{t}</s></li>)}</ul></details>}
            </div>
          );
        })}
        {!sources.length && <Empty>Нет источников</Empty>}
      </div>
      {!compact && <p className="note" style={{ marginTop: 10 }}>Робот собирает со страниц строки про акции, скидки и цены. Это сырые данные: проверьте их, прежде чем переносить в офферы или разбор конкурентов.</p>}
      {src && <EditModal title={src.id ? 'Источник: ' + src.name : 'Новый источник'} value={src} onClose={() => setSrc(null)}
        onSave={(v, base) => save('sources', { ...v, url: safeUrl(v.url) }, { base: v.id ? base : undefined })} onDelete={src.id ? () => remove('sources', src.id) : null} schema={[{ key: 'name', label: 'Название', req: true }, { key: 'url', label: 'Страница с акциями', req: true, ph: 'https://…' }, { key: 'comp', label: 'Конкурент', type: 'select', options: [['', 'Helix (это мы)'], ...data.competitors.map(c => [c.id, c.name])] }]} />}
    </section>
  );
}
