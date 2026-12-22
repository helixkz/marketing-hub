import { useRef, useState } from 'react';
import { useData } from './store';
import { Ico, shrink } from './ui';
import { PersonPic } from './pages/Tasks';

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const byLen = ps => ps.filter(p => p.name).slice().sort((a, b) => b.name.length - a.name.length);
// Кого упомянули: @Имя целиком, как в профиле
export const mentioned = (text, people) => { let s = text; const ids = []; byLen(people).forEach(p => { const re = new RegExp('@' + esc(p.name) + '(?![\\p{L}\\d])', 'giu'); if (re.test(s)) { ids.push(p.id); s = s.replace(re, ' '); } }); return ids; };
const URL_RE = /(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)])/g;

// Текст комментария: упоминания выделены, ссылки нажимаются
export function Rich({ text }) {
  const { data } = useData();
  const names = byLen(data.profiles).map(p => esc(p.name));
  const re = names.length ? new RegExp('(@(?:' + names.join('|') + ')(?![\\p{L}\\d]))', 'giu') : null;
  return String(text || '').split(URL_RE).map((s, i) => (i % 2 ? <a key={i} className="link" href={s} target="_blank" rel="noreferrer">{s}</a>
    : re ? s.split(re).map((x, j) => (j % 2 ? <b key={i + '-' + j} className="at">{x}</b> : x)) : s));
}

export function CommentBox({ text, setText, busy, onSend }) {
  const { data, me, flash } = useData();
  const [img, setImg] = useState('');
  const [at, setAt] = useState(null); // { from, q } — пишут @имя
  const [cur, setCur] = useState(0);
  const ref = useRef(null);
  const list = at ? data.profiles.filter(p => p.id !== me.id && p.name && p.name.toLowerCase().includes(at.q.toLowerCase())).slice(0, 5) : [];
  const change = e => {
    const v = e.target.value, pos = e.target.selectionStart, m = v.slice(0, pos).match(/(?:^|\s)@([^\s@]*)$/);
    setText(v); setCur(0); setAt(m ? { from: pos - m[1].length - 1, q: m[1], end: pos } : null);
  };
  const pick = p => {
    const head = text.slice(0, at.from) + '@' + p.name + ' ';
    setText(head + text.slice(at.end)); setAt(null);
    setTimeout(() => { ref.current?.focus(); ref.current?.setSelectionRange(head.length, head.length); }, 0);
  };
  const addImg = async f => { if (!f) return; try { setImg(await shrink(f, 1400)); } catch { flash('Не удалось открыть картинку. Подойдут JPG, PNG или WebP.'); } };
  const ok = (text.trim() || img) && !busy;
  const send = async () => { if (ok && await onSend({ img })) setImg(''); };
  const keys = e => {
    if (list.length) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setCur(c => (c + 1) % list.length); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); setCur(c => (c + list.length - 1) % list.length); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); pick(list[cur]); return; }
      if (e.key === 'Escape') { e.nativeEvent.stopImmediatePropagation(); e.stopPropagation(); setAt(null); return; }
    }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); }
  };
  return (
    <div className="cbox field">
      {list.length > 0 && <div className="cbox-at" role="listbox" aria-label="Кого упомянуть">{list.map((p, i) => <button type="button" role="option" aria-selected={i === cur} key={p.id} className={i === cur ? 'on' : ''} onMouseDown={e => { e.preventDefault(); pick(p); }}><PersonPic p={p} size={26} /><b>{p.name}</b><span className="small muted">{p.role}</span></button>)}</div>}
      <textarea ref={ref} aria-label="Комментарий" rows={2} value={text} onChange={change} onKeyDown={keys} onBlur={() => setAt(null)} placeholder="Комментарий. @ — упомянуть коллегу"
        onPaste={e => { const f = [...e.clipboardData.files].find(x => x.type.startsWith('image/')); if (f) { e.preventDefault(); addImg(f); } }} />
      {img && <div className="cbox-img"><img src={img} alt="Прикреплённая картинка" /><button type="button" className="x" aria-label="Убрать картинку" onClick={() => setImg('')}>×</button></div>}
      <div className="cbox-f">
        <label className="btn ghost sm" style={{ cursor: 'pointer' }}><Ico n="clip" size={16} />Картинка<input type="file" accept="image/*" hidden onChange={e => { const f = e.target.files[0]; e.target.value = ''; addImg(f); }} /></label>
        <span className="small muted cbox-tip">Ctrl+V вставит скриншот, Ctrl+Enter отправит</span>
        <button type="button" className="btn sm" style={{ marginLeft: 'auto' }} disabled={!ok} onClick={send}>{busy ? 'Отправляю…' : 'Отправить'}</button>
      </div>
    </div>
  );
}
