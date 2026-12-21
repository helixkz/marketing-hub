import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { SEED, SEED_VERSION, SEED_ADD } from './seed';
import { dataUrlToBlob, externalize, hasDataImg } from './imgstore';

// Где лежат данные:
// — если в config.js заданы ключи Supabase, всё хранится в общей базе, вход по почте и паролю;
// — иначе демо-режим: данные и «аккаунты» хранятся только в этом браузере (localStorage).
const cfg = window.HUB_CONFIG || {};
export const SHARED = !!(cfg.supabaseUrl && cfg.supabaseKey);
const ADMIN_EMAILS = (cfg.adminEmails || []).map(e => String(e).trim().toLowerCase()).filter(Boolean);
export const ROLES = ['Директор по маркетингу', 'Таргетолог', 'Дизайнер', 'Видеограф', 'Другое'];
const DIRECTOR = ROLES[0];

// Оставляем только адрес проекта: https://<id>.supabase.co (без /rest/v1/ и прочих хвостов)
function cleanUrl(raw) {
  const u = new URL(String(raw).trim());
  const m = u.hostname === 'supabase.com' && u.pathname.match(/project\/([a-z0-9]+)/i);
  return m ? `https://${m[1]}.supabase.co` : u.origin;
}
let sb = null, CFG_ERROR = '';
try { if (SHARED) sb = createClient(cleanUrl(cfg.supabaseUrl), String(cfg.supabaseKey).trim().replace(/\s+/g, '')); }
catch (e) { CFG_ERROR = 'Ошибка в config.js: ' + e.message + '. Проверьте адрес Supabase — он должен начинаться с https://'; }
export const supabase = sb;

// Вызов функции Supabase с понятным текстом ошибки
export async function callFunction(name, body = {}) {
  const { data, error } = await sb.functions.invoke(name, { body });
  if (!error) return { data };
  let detail = error.message;
  try {
    const res = error.context;
    if (res && typeof res.status === 'number') {
      const txt = await res.text();
      let msg = txt;
      try { const j = JSON.parse(txt); msg = j.error || j.message || j.msg || txt; } catch { /* не JSON */ }
      detail = res.status === 401 ? 'код 401 — в Supabase у функции включена проверка Verify JWT with legacy secret, её нужно выключить (вкладка Details)'
        : res.status === 404 ? 'код 404 — функция «' + name + '» не найдена, проверьте её имя в Edge Functions'
        : 'код ' + res.status + (msg ? ': ' + String(msg).slice(0, 300) : '');
    }
  } catch { /* оставляем общее сообщение */ }
  return { error: detail };
}

const TABLE = 'records';
const BUCKET = 'hub-images';
const upCache = new Map();   // одна и та же картинка не загружается дважды
// Загружает картинку (data:-строку) в Storage и возвращает публичную ссылку
async function uploadDataUrl(url) {
  if (upCache.has(url)) return upCache.get(url);
  const { type, bytes, ext } = dataUrlToBlob(url);
  const path = `${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}.${ext}`;
  const { error } = await sb.storage.from(BUCKET).upload(path, bytes, { contentType: type, cacheControl: '31536000', upsert: false });
  if (error) throw error;
  const link = sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  upCache.set(url, link);
  return link;
}
const LS = 'helix-hub-data-v1';
const LS_USER = 'hub-local-user';
const COLLECTIONS = Object.keys(SEED);
const ver = c => SEED_VERSION[c] || 1;

const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0) || String(a.id).localeCompare(String(b.id));
const group = rows => {
  const out = Object.fromEntries(COLLECTIONS.map(c => [c, []]));
  const meta = {};
  rows.forEach(r => {
    if (r.collection === '_meta') meta[r.id] = r.data || {};
    else if (out[r.collection]) out[r.collection].push({ ...r.data, id: r.id });
  });
  COLLECTIONS.forEach(c => out[c].sort(byOrder));
  return { data: out, meta };
};
const readLocal = () => { try { return JSON.parse(localStorage.getItem(LS)) || null; } catch { return null; } };
const writeLocal = s => { try { localStorage.setItem(LS, JSON.stringify(s)); } catch { /* переполнено */ } };
const AUTH_RU = m => ({
  'Invalid login credentials': 'Неверная почта или пароль',
  'Email not confirmed': 'Почта не подтверждена — откройте письмо от Supabase и нажмите ссылку',
  'User already registered': 'Такая почта уже зарегистрирована — войдите',
  'Password should be at least 6 characters.': 'Пароль должен быть не короче 6 символов'
}[m] || m);


// Добавки к уже работающей базе: новая запись появляется один раз, правки команды не затрагиваются.
// Возвращает строки для записи в базу; out меняется на месте.
function additions(out, done) {
  const rows = [], keys = [];
  SEED_ADD.forEach(a => {
    if (done(a.key)) return;
    keys.push(a.key);
    (a.add || []).forEach(([c, id]) => {
      if (out[c].some(x => x.id === id)) return;
      const it = SEED[c].find(x => x.id === id); if (!it) return;
      out[c] = [...out[c], { ...it }].sort(byOrder);
      const { id: _i, ...rest } = it; rows.push({ collection: c, id, data: rest });
    });
    (a.tagOffers || []).forEach(([oid, seg]) => {
      const o = out.offers.find(x => x.id === oid);
      if (!o || (o.segs || []).includes(seg)) return;
      const next = { ...o, segs: [...(o.segs || []), seg] };
      out.offers = out.offers.map(x => (x.id === oid ? next : x));
      const { id: _i, ...rest } = next; rows.push({ collection: 'offers', id: oid, data: rest });
    });
  });
  return { rows, keys };
}

const Ctx = createContext(null);

export function DataProvider({ children }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(CFG_ERROR);
  const [toast, setToast] = useState('');
  const [authUser, setAuthUser] = useState(undefined); // undefined — ещё проверяем, null — не вошёл
  const [recovery, setRecovery] = useState(false);
  const dataRef = useRef(null);
  dataRef.current = data;

  const flash = useCallback(msg => { setToast(msg); clearTimeout(flash.t); flash.t = setTimeout(() => setToast(''), Math.min(12000, 2600 + String(msg).length * 50)); }, []);

  // ——— Вход ———
  useEffect(() => {
    if (!SHARED) { setAuthUser(localStorage.getItem(LS_USER) ? { id: localStorage.getItem(LS_USER), local: true } : null); return; }
    if (!sb) { setAuthUser(null); return; }
    sb.auth.getSession().then(({ data: d }) => setAuthUser(d.session?.user || null));
    const { data: sub } = sb.auth.onAuthStateChange((ev, session) => {
      if (ev === 'PASSWORD_RECOVERY') setRecovery(true);
      setAuthUser(session?.user || null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);
  const uid = authUser?.id || null;

  // ——— Загрузка данных ———
  useEffect(() => {
    let alive = true;
    if (!SHARED) {
      const local = readLocal() || {};
      const v = local._v || {};
      const out = { _v: { ...v } };
      COLLECTIONS.forEach(c => {
        const fresh = !local[c] || (v[c] || 1) < ver(c);
        out[c] = (fresh ? SEED[c].map(x => ({ ...x })) : local[c]).slice().sort(byOrder);
        out._v[c] = ver(c);
      });
      if (local.profiles) out.profiles = local.profiles; // демо-аккаунты не сбрасываем
      const added = { ...(local._add || {}) };
      const ad = additions(out, k => added[k]);
      ad.keys.forEach(k => { added[k] = true; });
      out._add = added;
      writeLocal(out);
      setData(out);
      return;
    }
    if (!uid || !sb) { setData(null); return; }
    (async () => {
      try {
        const { data: rows, error: e } = await sb.from(TABLE).select('collection,id,data');
        if (e) throw e;
        const { data: out, meta } = group(rows);
        const ins = [], upd = [];
        COLLECTIONS.forEach(c => {
          const m = meta[c];
          const rowsOf = () => SEED[c].map(x => { const { id, ...rest } = x; return { collection: c, id, data: rest }; });
          if (!m) {
            ins.push(...rowsOf());
            if (!out[c].length) out[c] = SEED[c].map(x => ({ ...x })).sort(byOrder);
            upd.push({ collection: '_meta', id: c, data: { seeded: new Date().toISOString(), v: ver(c) } });
          } else if ((m.v || 1) < ver(c)) {
            // данные обновились в новой версии сайта — перезаписываем эти записи
            upd.push(...rowsOf(), { collection: '_meta', id: c, data: { ...m, v: ver(c), upgraded: new Date().toISOString() } });
            const seedIds = new Set(SEED[c].map(x => x.id));
            out[c] = [...out[c].filter(x => !seedIds.has(x.id)), ...SEED[c].map(x => ({ ...x }))].sort(byOrder);
          }
        });
        const ad = additions(out, k => meta['add-' + k]);
        ad.rows.forEach(r => (r.collection === 'offers' ? upd : ins).push(r));
        ad.keys.forEach(k => upd.push({ collection: '_meta', id: 'add-' + k, data: { added: new Date().toISOString() } }));
        if (ins.length) { const { error: e2 } = await sb.from(TABLE).upsert(ins, { onConflict: 'collection,id', ignoreDuplicates: true }); if (e2) throw e2; }
        if (upd.length) { const { error: e3 } = await sb.from(TABLE).upsert(upd, { onConflict: 'collection,id' }); if (e3) throw e3; }
        if (alive) { setData(out); setError(''); }
      } catch (e) {
        console.error(e);
        if (alive) setError('Не удалось подключиться к общей базе: ' + (e.message || e) + '. Проверьте ключи в config.js и что код из supabase.sql выполнен (см. README).');
      }
    })();
    return () => { alive = false; };
  }, [uid]);

  // ——— Живые обновления: правки коллег появляются без перезагрузки ———
  useEffect(() => {
    if (!sb || !uid) return;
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
  }, [uid]);

  const apply = useCallback((col, fn) => {
    setData(d => {
      const next = { ...d, [col]: fn(d[col]).slice().sort(byOrder) };
      if (!SHARED) writeLocal(next);
      return next;
    });
  }, []);

  const save = useCallback(async (col, item, { quiet } = {}) => {
    const list = dataRef.current?.[col] || [];
    const id = item.id || (col.slice(0, 2) + Date.now().toString(36) + Math.random().toString(36).slice(2, 5));
    const order = item.order ?? (Math.max(0, ...list.map(x => x.order || 0)) + 1);
    const full = { ...item, id, order };
    apply(col, l => [...l.filter(x => x.id !== id), full]);
    let out = full;
    if (SHARED) {
      let { id: _i, ...rest } = full;
      // картинки уходят в хранилище, в базе остаются только ссылки
      if (hasDataImg(rest)) {
        let failed = null;
        rest = await externalize(rest, uploadDataUrl, e => { failed = e; });
        if (failed) flash('Картинка осталась внутри базы: хранилище не настроено или недоступно (' + (failed.message || failed) + '). Инструкция — README, раздел 8.');
        else { out = { ...rest, id }; apply(col, l => l.map(x => (x.id === id ? out : x))); }
      }
      const { error: e } = await sb.from(TABLE).upsert({ collection: col, id, data: rest, updated_at: new Date().toISOString() });
      if (e) { flash('Не сохранилось: ' + e.message); return null; }
    }
    if (!quiet) flash('Сохранено');
    return out;
  }, [apply, flash]);

  // Перенос уже загруженных картинок из базы в хранилище (для директора). Возвращает { moved, left, error }
  const migrateImages = useCallback(async () => {
    if (!SHARED || !sb) return { moved: 0, left: 0 };
    let moved = 0, left = 0, error = '';
    for (const col of COLLECTIONS) {
      for (const item of dataRef.current?.[col] || []) {
        const { id, ...rest } = item;
        if (!hasDataImg(rest)) continue;
        let failed = null;
        const next = await externalize(rest, uploadDataUrl, e => { failed = e; });
        if (failed) { error = failed.message || String(failed); left++; break; }
        const { error: e } = await sb.from(TABLE).upsert({ collection: col, id, data: next, updated_at: new Date().toISOString() });
        if (e) { error = e.message; left++; break; }
        apply(col, l => l.map(x => (x.id === id ? { ...next, id } : x)));
        moved++;
      }
      if (error) break;
    }
    if (!error) COLLECTIONS.forEach(c => (dataRef.current?.[c] || []).forEach(({ id, ...r }) => { if (hasDataImg(r)) left++; }));
    return { moved, left, error };
  }, [apply]);

  const remove = useCallback(async (col, id) => {
    apply(col, l => l.filter(x => x.id !== id));
    if (SHARED) {
      const { error: e } = await sb.from(TABLE).delete().eq('collection', col).eq('id', id);
      if (e) { flash('Не удалилось: ' + e.message); return; }
    }
    flash('Удалено');
  }, [apply, flash]);

  // ——— Профиль текущего пользователя ———
  const me = useMemo(() => {
    if (!authUser || !data) return null;
    const p = data.profiles.find(x => x.id === authUser.id);
    const md = authUser.user_metadata || {};
    return { id: authUser.id, email: authUser.email || p?.email || '', name: p?.name || md.name || (authUser.email || '').split('@')[0] || 'Без имени', role: p?.role || md.role || 'Другое', ...p };
  }, [authUser, data]);

  // У нового пользователя создаём запись профиля, чтобы его видели коллеги
  useEffect(() => {
    if (!me || !data || data.profiles.some(p => p.id === me.id)) return;
    save('profiles', { id: me.id, name: me.name, role: me.role, email: me.email, joined: new Date().toISOString() }, { quiet: true });
  }, [me, data, save]);

  const isAdmin = !!me && (SHARED && ADMIN_EMAILS.length ? ADMIN_EMAILS.includes((me.email || '').toLowerCase()) : me.role === DIRECTOR);

  // Директор при входе один раз переносит старые встроенные картинки в хранилище (молча; если хранилище не настроено — ничего не меняется)
  const migrated = useRef(false);
  useEffect(() => {
    if (!SHARED || !isAdmin || !data || migrated.current) return;
    if (!COLLECTIONS.some(c => data[c].some(({ id, ...r }) => hasDataImg(r)))) return;
    migrated.current = true;
    migrateImages().then(r => { if (r.moved) flash('Картинки перенесены в хранилище: ' + r.moved + ' зап.'); else if (r.error) console.warn('Перенос картинок:', r.error); });
  }, [isAdmin, data, migrateImages, flash]);

  const auth = useMemo(() => ({
    async signIn(email, password) {
      const { error: e } = await sb.auth.signInWithPassword({ email: email.trim(), password });
      return e ? AUTH_RU(e.message) : '';
    },
    async signUp(email, password, name, role) {
      const { data: d, error: e } = await sb.auth.signUp({ email: email.trim(), password, options: { data: { name: name.trim(), role }, emailRedirectTo: location.origin + location.pathname } });
      if (e) return { error: AUTH_RU(e.message) };
      if (d.user && d.user.identities && d.user.identities.length === 0) return { error: AUTH_RU('User already registered') };
      return { confirm: !d.session };
    },
    async resetPassword(email) {
      const { error: e } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin + location.pathname });
      return e ? AUTH_RU(e.message) : '';
    },
    async updatePassword(password) {
      const { error: e } = await sb.auth.updateUser({ password });
      if (!e) setRecovery(false);
      return e ? AUTH_RU(e.message) : '';
    },
    async signOut() {
      if (SHARED) await sb.auth.signOut();
      else { localStorage.removeItem(LS_USER); setAuthUser(null); }
    },
    // демо-режим: «вход» без пароля
    localSignIn(id) { localStorage.setItem(LS_USER, id); setAuthUser({ id, local: true }); },
    async localSignUp(name, role) {
      const p = await save('profiles', { name: name.trim(), role, email: '', joined: new Date().toISOString() }, { quiet: true });
      localStorage.setItem(LS_USER, p.id); setAuthUser({ id: p.id, local: true });
    }
  }), [save]);

  const resetDemo = useCallback(() => { localStorage.removeItem(LS); localStorage.removeItem(LS_USER); location.reload(); }, []);

  const value = useMemo(() => ({ data, save, remove, migrateImages, error, toast, flash, resetDemo, authUser, me, isAdmin, auth, recovery, adminConfigured: ADMIN_EMAILS.length > 0 }),
    [data, save, remove, migrateImages, error, toast, flash, resetDemo, authUser, me, isAdmin, auth, recovery]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useData = () => useContext(Ctx);
export const personOf = (data, id) => data.profiles.find(p => p.id === id);
