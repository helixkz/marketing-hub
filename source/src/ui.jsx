import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useData } from './store';

export const ICONS = ['alert', 'arrow', 'baby', 'bulb', 'calendar', 'camera', 'car', 'card', 'chat', 'click', 'clock', 'columns', 'compass', 'drop', 'eye', 'film', 'flask', 'frown', 'gift', 'heart', 'help', 'home', 'list', 'moon', 'percent', 'phone', 'pin', 'plus', 'radar', 'search', 'shield', 'smile', 'star', 'steth', 'tag', 'thumb', 'trend', 'users', 'wallet', 'zap'];
const ICON_RU = { alert: 'внимание', arrow: 'стрелка', baby: 'ребёнок', bulb: 'лампочка', calendar: 'календарь', camera: 'камера', car: 'машина', card: 'карта', chat: 'чат', click: 'клик', clock: 'часы', columns: 'колонки', compass: 'компас', drop: 'капля', eye: 'глаз', film: 'видео', flask: 'колба', frown: 'грусть', gift: 'подарок', heart: 'сердце', help: 'вопрос', home: 'дом', list: 'список', moon: 'луна', percent: 'процент', phone: 'телефон', pin: 'метка', plus: 'плюс', radar: 'радар', search: 'поиск', shield: 'щит', smile: 'улыбка', star: 'звезда', steth: 'врач', tag: 'ценник', thumb: 'палец вверх', trend: 'рост', users: 'люди', wallet: 'кошелёк', zap: 'молния' };
export const COLORS = ['#12B76A', '#2E90FA', '#F79009', '#9E77ED', '#06AED4', '#F04438', '#EE46BC', '#7A5AF8', '#475467'];
export const iconUrl = n => `img/icons/${ICONS.includes(n) ? n : 'star'}.svg`;

// Одноцветная иконка цветом текста
export const Ico = ({ n, size }) => <i className="nv-ic" style={{ '--ic': `url(img/icons/${n}.svg)`, ...(size && { width: size, height: size }) }} aria-hidden="true" />;

// Цветная плитка с белой иконкой
export function Ic({ name, color = '#475467', size = 44, radius, invertOnDark }) {
  return (
    <span className={'ic' + (invertOnDark ? ' ic-on' : '')} style={{ width: size, height: size, background: invertOnDark ? undefined : color, borderRadius: radius ?? Math.round(size * 0.3) }}>
      <i className="nv-ic" style={{ '--ic': `url(${iconUrl(name)})` }} />
    </span>
  );
}

export const Pill = ({ bg = 'var(--chip)', fg = 'var(--sub)', dot, children, style }) => (
  <span className="pill" style={{ background: bg, color: fg, ...style }}>{dot && <span className="dot" style={{ background: dot }} />}{children}</span>
);

export const Avatar = ({ seg, size = 44, ring = 2 }) => (
  <span className="ava" style={{ width: size, height: size, boxShadow: `0 0 0 ${ring}px ${seg?.color || '#98A2B3'}` }}>
    {seg?.img ? <img loading="lazy" decoding="async" src={seg.img} alt="" /> : <b>{(seg?.name || '?')[0]}</b>}
  </span>
);

export const Empty = ({ children }) => <div className="empty">{children}</div>;

export const fmtT = n => (Number(n) || 0).toLocaleString('ru-RU').replace(/,/g, ' ').replace(/\u00a0/g, ' ') + ' ₸';

export function SectionTitle({ icon, children, right }) {
  return (
    <div className="sec-title">
      <Ic name={icon} size={40} invertOnDark />
      <h2>{children}</h2>
      {right && <div style={{ marginLeft: 'auto' }}>{right}</div>}
    </div>
  );
}

export function EditBtn({ onClick, label = 'Изменить', small }) {
  return <button className={'btn ghost' + (small ? ' sm' : '')} onClick={onClick}><Ico n="edit" size={16} />{label}</button>;
}

// ——— Модальное окно ———
// Окна могут открываться поверх друг друга: Esc закрывает только верхнее, прокрутка возвращается после последнего.
// dirty — есть несохранённые изменения, тогда перед закрытием переспросим.
const stack = [];
export function Modal({ title, onClose, children, wide, dirty }) {
  const box = useRef(null);
  const backTo = useRef(document.activeElement); // куда вернуть фокус после закрытия
  const close = () => { if (!dirty || confirm('Закрыть без сохранения? Введённое пропадёт.')) onClose(); };
  const ref = useRef(close); ref.current = close;
  useEffect(() => {
    const me = {}, back = backTo.current;
    stack.push(me);
    document.body.style.overflow = 'hidden';
    if (!box.current.contains(document.activeElement)) box.current.focus();
    const k = e => {
      if (stack[stack.length - 1] !== me) return;
      if (e.key === 'Escape') { e.preventDefault(); ref.current(); }
      if (e.key === 'Tab') { // фокус не уходит под окно
        const f = [...box.current.querySelectorAll('a[href],button:not(:disabled),input:not([hidden]),select,textarea')].filter(x => x.offsetParent);
        const a = document.activeElement;
        if (f.length && (e.shiftKey ? a === f[0] || a === box.current : a === f[f.length - 1])) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
      }
    };
    document.addEventListener('keydown', k);
    return () => { document.removeEventListener('keydown', k); stack.splice(stack.indexOf(me), 1); if (!stack.length) document.body.style.overflow = ''; back?.focus?.({ preventScroll: true }); };
  }, []);
  return createPortal(
    <div className="modal-bg" onMouseDown={e => e.target === e.currentTarget && close()}>
      <div ref={box} tabIndex={-1} className={'modal' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head"><h2>{title}</h2><button type="button" className="x" aria-label="Закрыть" onClick={close}>×</button></div>
        {children}
      </div>
    </div>, document.body);
}

// Уменьшаем картинку перед сохранением в базу
export function shrink(file, max = 900) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => {
      const im = new Image();
      im.onload = () => {
        const k = Math.min(1, max / Math.max(im.width, im.height));
        const c = document.createElement('canvas');
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        res(file.type === 'image/png' ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.85));
      };
      im.onerror = rej; im.src = r.result;
    };
    r.onerror = rej; r.readAsDataURL(file);
  });
}

function Field({ f, value, set }) {
  const { data, flash } = useData();
  if (f.type === 'sec') return <h3 className="form-sec">{f.label}</h3>;
  const id = 'f-' + f.key;
  const v = value ?? (f.type === 'segs' || f.type === 'lines' || f.type === 'rows' ? [] : f.type === 'bool' ? false : '');
  let input;
  switch (f.type) {
    case 'textarea':
      input = <textarea id={id} rows={f.rows || 4} value={v} placeholder={f.ph} onChange={e => set(e.target.value)} />; break;
    case 'number':
      input = <input id={id} type="number" step="any" value={v} placeholder={f.ph} onChange={e => set(e.target.value === '' ? '' : Number(e.target.value))} />; break;
    case 'bool':
      input = <label className="check"><input id={id} type="checkbox" checked={!!v} onChange={e => set(e.target.checked)} /> {f.check || 'Да'}</label>; break;
    case 'select':
      input = <select id={id} value={v} onChange={e => set(e.target.value)}>{f.options.map(o => (Array.isArray(o) ? o : [o, o])).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>; break;
    case 'date':
      input = <input id={id} type="date" value={v} onChange={e => set(e.target.value)} />; break;
    case 'color':
      input = (
        <div className="swatches">
          {COLORS.map(c => <button type="button" key={c} aria-label={c} className={'sw' + (v === c ? ' on' : '')} style={{ background: c }} onClick={() => set(c)} />)}
          <input id={id} type="color" value={v || '#12B76A'} onChange={e => set(e.target.value.toUpperCase())} aria-label="Свой цвет" />
        </div>
      ); break;
    case 'icon':
      input = (
        <div className="icon-pick">
          {ICONS.filter(n => n !== 'moon').map(n => (
            <button type="button" key={n} title={ICON_RU[n]} aria-label={ICON_RU[n]} className={'ip' + (v === n ? ' on' : '')} onClick={() => set(n)}><Ic name={n} size={34} color={v === n ? '#101828' : '#98A2B3'} /></button>
          ))}
        </div>
      ); break;
    case 'segs':
      input = (
        <div className="chips">
          {data.segments.map(s => {
            const on = v.includes(s.id);
            return <button type="button" key={s.id} className={'chip' + (on ? ' on' : '')} style={on ? { background: s.color, borderColor: s.color, color: '#fff' } : null} onClick={() => set(on ? v.filter(x => x !== s.id) : [...v, s.id])}>{s.name}</button>;
          })}
        </div>
      ); break;
    case 'lines':
      input = <textarea id={id} rows={f.rows || 4} value={v.join('\n')} placeholder="Каждый пункт с новой строки" onChange={e => set(e.target.value.split('\n'))} onBlur={() => set(v.map(s => s.trim()).filter(Boolean))} />; break;
    case 'image':
      input = (
        <div className="img-field">
          {v ? <img src={v} alt="" /> : <span className="noimg">Нет картинки</span>}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <label className="btn ghost sm">Загрузить<input type="file" accept="image/*" hidden onChange={async e => { const file = e.target.files[0]; e.target.value = ''; if (!file) return; try { set(await shrink(file, f.max || 900)); } catch { flash('Не удалось открыть картинку. Подойдут JPG, PNG или WebP (фото HEIC с iPhone сначала сохраните как JPG).'); } }} /></label>
            {v && <button type="button" className="btn ghost sm" onClick={() => set('')}>Убрать</button>}
          </div>
        </div>
      ); break;
    case 'rows':
      input = <RowsField f={f} rows={v} set={set} />; break;
    default:
      input = <input id={id} value={v} placeholder={f.ph} onChange={e => set(e.target.value)} />;
  }
  return (
    <div className={'field' + (f.half ? ' half' : '')}>
      <label className="lbl" htmlFor={id}>{f.label}{f.req && ' *'}</label>
      {input}
      {f.hint && <div className="hint">{f.hint}</div>}
    </div>
  );
}

function RowsField({ f, rows, set }) {
  const upd = (i, k, val) => set(rows.map((r, j) => (j === i ? { ...r, [k]: val } : r)));
  return (
    <div className="rows">
      {rows.map((r, i) => (
        <div className="row" key={i}>
          {f.cols.map(c => c.type === 'icon' ? (
            <select key={c.key} aria-label={c.label} value={r[c.key] || ''} onChange={e => upd(i, c.key, e.target.value)} style={{ flex: '0 0 110px' }}>{ICONS.map(n => <option key={n} value={n}>{ICON_RU[n]}</option>)}</select>
          ) : c.type === 'bool' ? (
            <label key={c.key} className="check" style={{ flex: 'none' }}><input type="checkbox" checked={!!r[c.key]} onChange={e => upd(i, c.key, e.target.checked)} />{c.label}</label>
          ) : c.type === 'color' ? (
            <input key={c.key} type="color" aria-label={c.label} value={r[c.key] || '#2E90FA'} onChange={e => upd(i, c.key, e.target.value)} style={{ flex: '0 0 46px' }} />
          ) : (
            <input key={c.key} aria-label={c.label} placeholder={c.label} type={c.type === 'number' ? 'number' : 'text'} value={r[c.key] ?? ''} onChange={e => upd(i, c.key, c.type === 'number' ? Number(e.target.value) : e.target.value)} style={{ flex: c.flex || 1 }} />
          ))}
          <button type="button" className="x" aria-label="Удалить строку" onClick={() => set(rows.filter((_, j) => j !== i))}>×</button>
        </div>
      ))}
      <button type="button" className="btn ghost sm" onClick={() => set([...rows, Object.fromEntries(f.cols.map(c => [c.key, c.type === 'icon' ? 'star' : c.type === 'number' ? 0 : c.type === 'bool' ? false : '']))])}>+ Добавить строку</button>
    </div>
  );
}

// Универсальная форма редактирования записи
export function EditModal({ title, schema, value, onSave, onDelete, onClose, wide, extra, action = 'Сохранить' }) {
  const [v, setV] = useState(() => ({ ...value }));
  const [base] = useState(value); // какой запись была при открытии окна
  const [busy, setBusy] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const missing = schema.filter(f => f.req && !String(v[f.key] ?? '').trim());
  const submit = async e => {
    e.preventDefault();
    if (missing.length) return;
    setBusy(true);
    const clean = { ...v };
    schema.forEach(f => { if (f.type === 'lines') clean[f.key] = (clean[f.key] || []).map(s => s.trim()).filter(Boolean); });
    const r = await onSave(clean, base);
    setBusy(false);
    if (r !== null && r !== false) onClose(); // не сохранилось — окно остаётся, введённое не теряется
  };
  return (
    <Modal title={title} onClose={onClose} wide={wide} dirty={JSON.stringify(v) !== JSON.stringify(base)}>
      <form onSubmit={submit} className="form">
        <div className="fields">
          {schema.map(f => <Field key={f.key} f={f} value={v[f.key]} set={val => setV(o => ({ ...o, [f.key]: val }))} />)}
        </div>
        <div className="form-foot">
          {onDelete && (confirmDel
            ? <span className="del-confirm">Удалить насовсем? <button type="button" className="btn danger sm" onClick={async () => { if (await onDelete() !== false) onClose(); }}>Да, удалить</button><button type="button" className="btn ghost sm" onClick={() => setConfirmDel(false)}>Нет</button></span>
            : <button type="button" className="btn ghost danger-text" onClick={() => setConfirmDel(true)}>Удалить</button>)}
          <span style={{ flex: 1 }} />
          <button type="button" className="btn ghost" onClick={onClose}>Отмена</button>
          <button className="btn" disabled={busy || missing.length > 0}>{busy ? 'Сохраняю…' : action}</button>
        </div>
      </form>
      {extra}
    </Modal>
  );
}

// Хук: какая запись сейчас редактируется
export function useEditor(col) {
  const { save, remove } = useData();
  const [item, setItem] = useState(null);
  return {
    item,
    open: x => setItem(x),
    close: () => setItem(null),
    save: (v, base) => save(col, v, { base: v.id ? base : undefined }),
    del: item && item.id ? () => remove(col, item.id) : null
  };
}

export function useOutside(ref, fn) {
  useEffect(() => {
    const h = e => ref.current && !ref.current.contains(e.target) && fn();
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [ref, fn]);
}
export { useRef };
