import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { SEED } from './seed';

// Где лежат данные:
// — если в config.js заданы ключи Supabase, всё хранится в общей базе и видно всей команде;
// — иначе демо-режим: данные хранятся только в этом браузере (localStorage).
const cfg = window.HUB_CONFIG || {};
export const SHARED = !!(cfg.supabaseUrl && cfg.supabaseKey);
let sb = null, CFG_ERROR = '';
try { if (SHARED) sb = createClient(String(cfg.supabaseUrl).trim(), String(cfg.supabaseKey).trim()); }
catch (e) { CFG_ERROR = 'Ошибка в config.js: ' + e.message + '. Проверьте адрес Supabase — он должен начинаться с https://'; }
const TABLE = 'records';
const LS = 'helix-hub-data-v1';
const COLLECTIONS = Object.keys(SEED);

const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0) || String(a.id).localeCompare(String(b.id));
const group = rows => {
  const out = Object.fromEntries(COLLECTIONS.map(c => [c, []]));
  const seeded = new Set();
  rows.forEach(r => {
    if (r.collection === '_meta') seeded.add(r.id);
    else if (out[r.collection]) out[r.collection].push({ ...r.data, id: r.id });
  });
  COLLECTIONS.forEach(c => out[c].sort(byOrder));
  return { data: out, seeded };
};

function readLocal() {
  try { return JSON.parse(localStorage.getItem(LS)) || null; } catch { return null; }
}
function writeLocal(state) {
  try { localStorage.setItem(LS, JSON.stringify(state)); } catch { /* переполнено — игнорируем */ }
}

const Ctx = createContext(null);

export function DataProvider({ children }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const dataRef = useRef(null);
  dataRef.current = data;

  const flash = useCallback(msg => { setToast(msg); clearTimeout(flash.t); flash.t = setTimeout(() => setToast(''), 2600); }, []);

  // Первая загрузка
  useEffect(() => {
    let alive = true;
    (async () => {
      if (!SHARED) {
        const local = readLocal() || {};
        const out = {};
        COLLECTIONS.forEach(c => { out[c] = (local[c] || SEED[c].map(x => ({ ...x }))).slice().sort(byOrder); });
        writeLocal(out);
        if (alive) setData(out);
        return;
      }
      try {
        if (CFG_ERROR) throw new Error(CFG_ERROR);
        const { data: rows, error: e } = await sb.from(TABLE).select('collection,id,data');
        if (e) throw e;
        const { data: out, seeded } = group(rows);
        // Коллекции, которых ещё нет в базе, заполняем исходными данными (один раз)
        const toSeed = COLLECTIONS.filter(c => !seeded.has(c));
        if (toSeed.length) {
          const ins = [];
          toSeed.forEach(c => {
            SEED[c].forEach(x => { const { id, ...rest } = x; ins.push({ collection: c, id, data: rest }); });
            ins.push({ collection: '_meta', id: c, data: { seeded: new Date().toISOString() } });
            if (!out[c].length) out[c] = SEED[c].map(x => ({ ...x })).sort(byOrder);
          });
          const { error: e2 } = await sb.from(TABLE).upsert(ins, { onConflict: 'collection,id', ignoreDuplicates: true });
          if (e2) throw e2;
        }
        if (alive) setData(out);
      } catch (e) {
        console.error(e);
        if (alive) setError('Не удалось подключиться к общей базе: ' + (e.message || e) + '. Проверьте ключи в config.js и что таблица создана (см. README).');
      }
    })();
    return () => { alive = false; };
  }, []);

  // Живые обновления: правки коллег появляются без перезагрузки
  useEffect(() => {
    if (!sb) return;
    const ch = sb.channel('records-live').on('postgres_changes', { event: '*', schema: 'public', table: TABLE }, p => {
      const row = p.new && p.new.collection ? p.new : p.old;
      if (!row || !COLLECTIONS.includes(row.collection)) return;
      setData(d => {
        if (!d) return d;
        const list = d[row.collection].filter(x => x.id !== row.id);
        if (p.eventType !== 'DELETE') list.push({ ...p.new.data, id: p.new.id });
        return { ...d, [row.collection]: list.sort(byOrder) };
      });
    }).subscribe();
    return () => { sb.removeChannel(ch); };
  }, []);

  const apply = useCallback((col, fn) => {
    setData(d => {
      const next = { ...d, [col]: fn(d[col]).slice().sort(byOrder) };
      if (!SHARED) writeLocal(next);
      return next;
    });
  }, []);

  const save = useCallback(async (col, item) => {
    const list = dataRef.current?.[col] || [];
    const id = item.id || (col.slice(0, 2) + Date.now().toString(36) + Math.random().toString(36).slice(2, 5));
    const order = item.order ?? (Math.max(0, ...list.map(x => x.order || 0)) + 1);
    const full = { ...item, id, order };
    apply(col, l => [...l.filter(x => x.id !== id), full]);
    if (SHARED) {
      const { id: _i, ...rest } = full;
      const { error: e } = await sb.from(TABLE).upsert({ collection: col, id, data: rest, updated_at: new Date().toISOString() });
      if (e) { flash('Не сохранилось: ' + e.message); return null; }
    }
    flash('Сохранено');
    return full;
  }, [apply, flash]);

  const remove = useCallback(async (col, id) => {
    apply(col, l => l.filter(x => x.id !== id));
    if (SHARED) {
      const { error: e } = await sb.from(TABLE).delete().eq('collection', col).eq('id', id);
      if (e) { flash('Не удалилось: ' + e.message); return; }
    }
    flash('Удалено');
  }, [apply, flash]);

  const resetDemo = useCallback(() => { localStorage.removeItem(LS); location.reload(); }, []);

  const value = useMemo(() => ({ data, save, remove, error, toast, flash, resetDemo }), [data, save, remove, error, toast, flash, resetDemo]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useData = () => useContext(Ctx);
