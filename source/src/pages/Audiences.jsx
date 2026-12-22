import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useData } from '../store';
import { Tabs, AUD_TABS } from '../tabs';
import { Ico, Avatar, EditBtn, EditModal, Empty, Ic, Pill, SectionTitle, useEditor } from '../ui';

export const tint = (hex, k = 0.1) => {
  const h = (hex || '#98A2B3').replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h.slice(0, 6), 16);
  const m = c => Math.round(255 - (255 - c) * k).toString(16).padStart(2, '0');
  return '#' + m(n >> 16 & 255) + m(n >> 8 & 255) + m(n & 255);
};
const status = s => (s.conf ? { t: 'Подтверждён интервью', bg: '#DCFAE6', fg: '#085D3A' } : { t: 'Гипотеза', bg: '#FEF0C7', fg: '#93370D' });

export function segSchema(hooks) {
  return [
    { key: 'name', label: 'Короткое имя', req: true, half: true, ph: 'Мамы' },
    { key: 'full', label: 'Полное название', req: true, half: true },
    { key: 'age', label: 'Возраст', half: true, ph: '28–42' },
    { key: 'conf', label: 'Статус', type: 'bool', check: 'Подтверждён интервью', half: true },
    { key: 'color', label: 'Цвет сегмента', type: 'color' },
    { key: 'img', label: 'Фото (3D-модель)', type: 'image' },
    { key: 'sec-Кто это', type: 'sec', label: 'Кто это' },
    { key: 'quote', label: 'Цитата — чего хочет своими словами', type: 'textarea', rows: 2 },
    { key: 'persona', label: 'Собирательный образ', ph: 'Айгерим, 33 года, Алматы · собирательный образ' },
    { key: 'want', label: 'Хочет', half: true },
    { key: 'fear', label: 'Боится', half: true },
    { key: 'trust', label: 'Доверяет', half: true },
    { key: 'sec-Как рекламируем', type: 'sec', label: 'Как рекламируем' },
    { key: 'ch', label: 'Где искать (коротко)', half: true, ph: 'Instagram, TikTok' },
    { key: 'hook', label: 'Тип хука', type: 'select', options: ['', ...hooks.map(h => h.name)], half: true },
    { key: 'offer', label: 'Главный оффер', half: true },
    { key: 'sec-Боли, факты и путь', type: 'sec', label: 'Боли, факты и путь' },
    { key: 'pains', label: 'Боли', type: 'rows', cols: [{ key: 'icon', label: 'Иконка', type: 'icon' }, { key: 't', label: 'Боль' }] },
    { key: 'facts', label: 'Факты', type: 'rows', cols: [{ key: 'icon', label: 'Иконка', type: 'icon' }, { key: 'v', label: 'Значение' }, { key: 'k', label: 'Подпись' }] },
    { key: 'path', label: 'Путь клиента', type: 'rows', hint: 'Галочка «Helix» — шаг, где мы выигрываем', cols: [{ key: 'icon', label: 'Иконка', type: 'icon' }, { key: 't', label: 'Шаг' }, { key: 'd', label: 'Что происходит', flex: 2 }, { key: 'win', label: 'Helix', type: 'bool' }] },
    { key: 'objections', label: 'Возражения → ответ', type: 'rows', cols: [{ key: 'q', label: 'Возражение' }, { key: 'a', label: 'Наш ответ', flex: 2 }] },
    { key: 'channels', label: 'Где найти (подробно)', type: 'rows', cols: [{ key: 'icon', label: 'Иконка', type: 'icon' }, { key: 'name', label: 'Канал' }, { key: 'role', label: 'Зачем', flex: 2 }, { key: 'color', label: 'Цвет', type: 'color' }] },
    { key: 'sec-Пример хука', type: 'sec', label: 'Пример хука' },
    { key: 'hookTitle', label: 'Хук, который работает — заголовок' },
    { key: 'hookStory', label: 'Хук — сюжет', type: 'textarea', rows: 2 },
    { key: 'hookTags', label: 'Хук — метки через запятую', ph: 'Reels 15–20 с, Призыв: WhatsApp' }
  ];
}

function SegEditor({ ed }) {
  const { data } = useData();
  const nav = useNavigate();
  if (!ed.item) return null;
  return <EditModal wide title={ed.item.id ? 'Сегмент: ' + ed.item.name : 'Новый сегмент'} schema={segSchema(data.hooks)} value={ed.item}
    onSave={async (v, base) => { const r = await ed.save({ ...v, tint: v.color === base.color && v.tint ? v.tint : tint(v.color) }, base); if (r && !ed.item.id) nav('/audiences/' + r.id); return r; }}
    onDelete={ed.del && (async () => { const ok = await ed.del(); if (ok !== false) nav('/audiences/segments'); return ok; })} onClose={ed.close} />;
}
const NEW_SEG = { name: '', full: '', age: '', color: '#2E90FA', conf: false, pains: [], facts: [], path: [], objections: [], channels: [] };

function Head({ right }) {
  return <div className="head"><h1>Аудитории</h1><div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>{right}<Tabs items={AUD_TABS} /></div></div>;
}

// ——— Брейнмап ———
export function Brainmap() {
  const { data } = useData();
  const [fit, setFit] = useState(1);
  const [small, setSmall] = useState(false); // телефон: только сегменты по кругу, без мелких подписей
  const boxRef = (el) => { if (el && !el._ro) { el._ro = new ResizeObserver(() => { const s = el.clientWidth < 620; setSmall(s); setFit(Math.min(1, (el.clientWidth - 8) / (s ? 640 : 1000))); }); el._ro.observe(el); } };
  const segs = data.segments;
  const [sel, setSel] = useState(segs[0]?.id);
  const [rot, setRot] = useState(0);
  const [zoom, setZoom] = useState(1);
  const W = small ? 640 : 1000, H = small ? 660 : 850, cx = W / 2, cy = small ? 320 : 410, R1 = small ? 235 : 240, R2 = 136;
  const rad = d => d * Math.PI / 180;
  const L = (x1, y1, x2, y2, c, h) => ({ left: x1, top: y1 - h / 2, height: h, width: Math.hypot(x2 - x1, y2 - y1), transform: `rotate(${Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI}deg)`, background: c });
  const lines = [], subs = [], nodes = [];
  segs.forEach((s, i) => {
    const a = -90 + rot + i * 360 / Math.max(segs.length, 1), x = cx + R1 * Math.cos(rad(a)), y = cy + R1 * Math.sin(rad(a));
    lines.push(L(cx, cy, x, y, s.color, 4));
    const items = [{ label: s.want, icon: 'heart' }, { label: s.pains?.[0]?.t, icon: s.pains?.[0]?.icon || 'frown' }, { label: s.ch, icon: 'chat' }].filter(x => x.label && !small);
    items.forEach((it, j) => {
      const d = (j - (items.length - 1) / 2) * 50;
      const sx = x + R2 * Math.cos(rad(a + d)), sy = y + R2 * Math.sin(rad(a + d));
      lines.push(L(x, y, sx, sy, s.color + '66', 2));
      subs.push({ x: sx, y: sy, c: s.color, ...it });
    });
    nodes.push({ s, x, y });
  });
  const c = segs.find(s => s.id === sel) || segs[0];
  const st = c && status(c);
  return (
    <main className="page">
      <Head />
      <div className="row-flex" style={{ alignItems: 'stretch' }}>
        <section ref={boxRef} className="card" style={{ flex: '999 1 720px', minWidth: 0, position: 'relative', overflowX: zoom > 1 ? 'auto' : 'hidden', overflowY: 'hidden', height: H * fit * zoom + (small ? 56 : 8), paddingTop: small ? 48 : 0 }}>
          <div style={{ position: 'absolute', top: 16, right: 16, display: 'flex', gap: 6, zIndex: 2 }}>
            <button className="btn ghost sm" style={{ background: 'var(--card)' }} onClick={() => setRot(r => r + 360 / Math.max(segs.length, 1))}><Ico n="repeat" size={16} />Повернуть</button>
            <button className="x" style={{ background: 'var(--card)', border: '1px solid var(--line)', width: 40, height: 40 }} aria-label="Приблизить" onClick={() => setZoom(z => Math.min(1.4, z + 0.1))}>+</button>
            <button className="x" style={{ background: 'var(--card)', border: '1px solid var(--line)', width: 40, height: 40 }} aria-label="Отдалить" onClick={() => setZoom(z => Math.max(0.6, z - 0.1))}>−</button>
          </div>
          <div className={'map' + (small ? ' small' : '')} style={{ width: W, height: H, transform: `scale(${zoom * fit})`, transformOrigin: '0 0', marginBottom: -H * (1 - zoom * fit), marginLeft: Math.max(0, (1 - zoom) * W * fit / 2), marginRight: -W * (1 - zoom * fit) }}>
            {lines.map((l, i) => <div key={i} className="line" style={{ ...l, transition: 'all .5s' }} />)}
            <div style={{ position: 'absolute', left: cx - 70, top: cy - 70, width: 140, height: 140, borderRadius: '50%', background: 'var(--on)', display: 'grid', placeItems: 'center', boxShadow: '0 0 0 12px var(--chip)' }}>
              <span className="logo"><img src="img/logo.png" alt="Helix" style={{ height: 22 }} /></span>
            </div>
            {subs.map((n, i) => (
              <div key={i} className="sub" style={{ left: n.x, top: n.y, transition: 'all .5s' }}>
                <Ic name={n.icon} color={n.c} size={44} radius={22} /><span className="t">{n.label}</span>
              </div>
            ))}
            {nodes.map(({ s, x, y }) => (
              <button key={s.id} className="node" style={{ left: x, top: y, transition: 'all .5s' }} onClick={() => setSel(s.id)} aria-label={s.full}>
                <Avatar seg={s} size={104} ring={s.id === c?.id ? 6 : 3} />
                <b>{s.name}</b>
              </button>
            ))}
          </div>
        </section>
        {c && (
          <aside className="card" style={{ flex: '1 1 320px', padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
              <Avatar seg={c} size={72} ring={3} />
              <div><div style={{ fontSize: 19, fontWeight: 700, lineHeight: 1.2 }}>{c.full}</div>{c.age && <div className="muted" style={{ marginTop: 4 }}>{c.age} лет</div>}</div>
            </div>
            <Pill bg={st.bg} fg={st.fg} style={{ alignSelf: 'flex-start' }}>{st.t}</Pill>
            <div style={{ background: 'var(--chip)', borderRadius: 16, padding: '14px 16px', display: 'flex', gap: 12, alignItems: 'center' }}>
              <Ic name="heart" color={c.color} size={40} /><div><div className="small muted" style={{ fontWeight: 700 }}>Хочет</div><div style={{ fontWeight: 700 }}>{c.want || '—'}</div></div>
            </div>
            <div className="small muted" style={{ fontWeight: 700 }}>Боли</div>
            {(c.pains || []).slice(0, 4).map((p, i) => <div key={i} style={{ display: 'flex', gap: 12, alignItems: 'center' }}><Ic name={p.icon} color={c.color} size={36} radius={12} /><b>{p.t}</b></div>)}
            <Link to={'/audiences/' + c.id} className="btn" style={{ marginTop: 'auto', minHeight: 48 }}>Открыть сегмент</Link>
          </aside>
        )}
      </div>
      <p className="note">Клик по сегменту открывает его карточку. Вокруг каждого — что он хочет, главная боль и где его искать.</p>
    </main>
  );
}

// ——— Сегменты ———
export function Segments() {
  const { data } = useData();
  const ed = useEditor('segments');
  const [f, setF] = useState('all');
  const all = data.segments;
  const list = f === 'ok' ? all.filter(s => s.conf) : f === 'hyp' ? all.filter(s => !s.conf) : all;
  const F = [['all', 'Все · ' + all.length], ['ok', 'Подтверждённые · ' + all.filter(s => s.conf).length], ['hyp', 'Гипотезы · ' + all.filter(s => !s.conf).length]];
  return (
    <main className="page">
      <Head />
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{F.map(([id, l]) => <button key={id} className={'filter' + (f === id ? ' on' : '')} onClick={() => setF(id)}>{l}</button>)}</div>
      <section className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 340px), 1fr))', gap: 18 }}>
        {list.map(s => {
          const st = status(s);
          return (
            <Link key={s.id} to={'/audiences/' + s.id} className="card lift seg-card" style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
              <div className="seg-photo" style={{ position: 'relative', height: 300, background: '#E9EDF2' }}>
                {s.img && <img loading="lazy" decoding="async" src={s.img} alt={s.full} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 14%' }} />}
                <Pill bg={st.bg} fg={st.fg} style={{ position: 'absolute', top: 14, left: 14 }}>{s.conf ? 'Подтверждён' : 'Гипотеза'}</Pill>
                <span style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 6, background: s.color }} />
              </div>
              <div className="seg-body" style={{ padding: '20px 22px 22px', display: 'flex', flexDirection: 'column', gap: 14, flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}><span className="seg-name" style={{ fontSize: 21, fontWeight: 700, lineHeight: 1.2 }}>{s.full}</span><span className="muted" style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{s.age}</span></div>
                <div className="grid seg-pains" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
                  {(s.pains || []).slice(0, 3).map((p, i) => (
                    <div key={i} style={{ background: 'var(--chip)', borderRadius: 16, padding: '12px 10px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, textAlign: 'center' }}>
                      <Ic name={p.icon} color={s.color} size={40} /><span style={{ fontSize: 12.5, fontWeight: 700, lineHeight: 1.25 }}>{p.t}</span>
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 'auto', fontSize: 14 }}><span className="muted">Хочет: <b style={{ color: 'var(--ink)' }}>{s.want || '—'}</b></span><b>→</b></div>
              </div>
            </Link>
          );
        })}
        <button className="seg-new" onClick={() => ed.open({ ...NEW_SEG })} style={{ border: '2px dashed var(--line)', borderRadius: 24, minHeight: 420, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, background: 'transparent', cursor: 'pointer' }}>
          <Ic name="plus" size={64} radius={32} invertOnDark />
          <span style={{ fontWeight: 700, fontSize: 17 }}>Новый сегмент</span>
        </button>
      </section>
      <SegEditor ed={ed} />
    </main>
  );
}

// ——— Сравнение ———
export function Compare() {
  const { data } = useData();
  const segs = data.segments;
  const R = (label, icon, f, colored) => ({ label, icon, f, colored });
  const rows = [
    R('Возраст', 'calendar', s => s.age ? s.age + ' лет' : '—'),
    R('Хочет', 'heart', s => s.want, true),
    R('Главная боль', 'frown', s => s.fear || s.pains?.[0]?.t),
    R('Где искать', 'pin', s => s.ch),
    R('Тип хука', 'zap', s => s.hook, true),
    R('Оффер', 'tag', s => s.offer),
    R('Статус', 'shield', s => (s.conf ? 'Подтверждён' : 'Гипотеза'))
  ];
  const cols = `var(--cmp-l) repeat(${segs.length}, minmax(var(--cmp-c), 1fr))`;
  return (
    <main className="page">
      <Head />
      <section className="card" style={{ overflowX: 'auto' }}>
        <div className="cmp" style={{ minWidth: `calc(var(--cmp-l) + ${segs.length} * var(--cmp-c))` }}>
          <div style={{ display: 'grid', gridTemplateColumns: cols, borderBottom: '1px solid var(--line)' }}>
            <div />
            {segs.map(s => (
              <Link key={s.id} to={'/audiences/' + s.id} style={{ padding: '14px 8px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, textAlign: 'center' }}>
                <Avatar seg={s} size={60} ring={3} /><b style={{ fontSize: 14 }}>{s.name}</b>
              </Link>
            ))}
          </div>
          {rows.map(r => (
            <div key={r.label} style={{ display: 'grid', gridTemplateColumns: cols, borderBottom: '1px solid var(--line)' }}>
              <div className="cmp-h"><Ic name={r.icon} size={30} radius={10} invertOnDark /><b style={{ fontSize: 14 }}>{r.label}</b></div>
              {segs.map(s => (
                <div key={s.id} style={{ padding: 10, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
                  <span style={{ fontSize: 14, fontWeight: r.colored ? 700 : 500, ...(r.colored ? { background: s.tint || tint(s.color), color: '#101828', borderRadius: 12, padding: '6px 10px' } : {}) }}>{r.f(s) || '—'}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>
      <p className="note">Подтверждено интервью только у сегментов со статусом «Подтверждён». У остальных — гипотезы, их проверят тест рекламы и CustDev.</p>
    </main>
  );
}

// ——— Профиль сегмента ———
export function Profile() {
  const { id } = useParams();
  const { data } = useData();
  const ed = useEditor('segments');
  const s = data.segments.find(x => x.id === id);
  if (!s) return <main className="page"><Empty>Сегмент не найден. <Link to="/audiences/segments" style={{ textDecoration: 'underline' }}>Все сегменты</Link></Empty></main>;
  const st = status(s);
  const offers = data.offers.filter(o => (o.segs || []).includes(s.id));
  const core = [['Хочет', s.want, 'heart', '#12B76A', '#DCFAE6'], ['Боится', s.fear, 'alert', '#F04438', '#FEE4E2'], ['Доверяет', s.trust, 'steth', '#2E90FA', '#D1E9FF']].filter(x => x[1]);
  const tests = data.tests.filter(t => t.seg === s.id && (t.status === 'Сработало' || t.status === 'Не сработало'));
  const fill = <Empty>Пока не заполнено. <button className="btn ghost sm" onClick={() => ed.open(s)}>Заполнить</button></Empty>;
  return (
    <main className="page">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <Link to="/audiences/segments" className="muted" style={{ fontWeight: 700 }}>← Все сегменты</Link>
        <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><Link className="btn" to={'/content/brief?seg=' + s.id}>Собрать бриф</Link><EditBtn onClick={() => ed.open(s)} label="Изменить сегмент" /></span>
      </div>
      <section className="row-flex" style={{ alignItems: 'stretch' }}>
        <div className="prof-photo" style={{ flex: '1 1 280px', maxWidth: 360, borderRadius: 24, overflow: 'hidden', background: s.tint || tint(s.color), minHeight: 380, position: 'relative' }}>
          {s.img && <img loading="lazy" decoding="async" src={s.img} alt={s.persona || s.full} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 10%', position: 'absolute', inset: 0 }} />}
        </div>
        <div style={{ flex: '999 1 520px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card pad" style={{ padding: 28 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><Pill bg={st.bg} fg={st.fg}>{st.t}</Pill>{s.main && <Pill>Основной сегмент</Pill>}{s.age && <Pill>{s.age} лет</Pill>}</div>
            <h1 style={{ fontSize: 'clamp(26px, 3.4vw, 36px)', fontWeight: 800, letterSpacing: '-.02em', marginTop: 14, lineHeight: 1.15 }}>{s.full}</h1>
            {s.quote && <p style={{ marginTop: 10, fontSize: 18, color: 'var(--sub)' }}>«{s.quote}»</p>}
            {s.persona && <p className="small muted" style={{ marginTop: 8 }}>{s.persona}</p>}
          </div>
          {s.facts?.length > 0 && (
            <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))', gap: 12 }}>
              {s.facts.map((f, i) => <div key={i} className="card" style={{ padding: 18 }}><Ic name={f.icon} color={s.color} size={36} /><div style={{ fontSize: 20, fontWeight: 700, marginTop: 12 }}>{f.v}</div><div className="small muted">{f.k}</div></div>)}
            </div>
          )}
        </div>
      </section>

      {core.length > 0 && (
        <section className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: 12 }}>
          {core.map(([k, v, icon, c, bg]) => (
            <div key={k} style={{ background: bg, color: '#101828', borderRadius: 20, padding: '18px 20px', display: 'flex', gap: 14, alignItems: 'center' }}>
              <Ic name={icon} color={c} size={48} /><div><div className="small" style={{ fontWeight: 700, color: '#475467' }}>{k}</div><div style={{ fontSize: 18, fontWeight: 700 }}>{v}</div></div>
            </div>
          ))}
        </section>
      )}

      <section className="card pad">
        <SectionTitle icon="frown">Боли</SectionTitle>
        <div className="grid" style={{ marginTop: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))', gap: 10 }}>
          {(s.pains || []).map((p, i) => <div key={i} style={{ background: 'var(--chip)', borderRadius: 16, padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}><Ic name={p.icon} color="#F04438" size={40} /><b>{p.t}</b></div>)}
        </div>
        {!s.pains?.length && fill}
      </section>

      <section className="card pad">
        <SectionTitle icon="compass">Путь клиента</SectionTitle>
        {s.path?.length ? (
          <>
            <ol style={{ listStyle: 'none', margin: '18px 0 0', padding: 0, display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, 120px), 1fr))`, gap: 10 }}>
              {s.path.map((p, i) => (
                <li key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, textAlign: 'center' }}>
                  <Ic name={p.icon} color={p.win ? '#12B76A' : '#98A2B3'} size={52} radius={26} />
                  <span className="small muted" style={{ fontWeight: 700 }}>Шаг {i + 1}</span><b>{p.t}</b><span className="small muted">{p.d}</span>
                </li>
              ))}
            </ol>
            <p className="note" style={{ marginTop: 14 }}>Зелёные шаги — где Helix выигрывает.</p>
          </>
        ) : fill}
      </section>

      <section className="row-flex" style={{ alignItems: 'stretch' }}>
        <div className="card pad" style={{ flex: '999 1 520px' }}>
          <SectionTitle icon="help">Возражения → ответ</SectionTitle>
          {s.objections?.length ? (
            <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {s.objections.map((o, i) => (
                <div key={i} className="obj">
                  <span style={{ background: '#FEE4E2', color: '#912018', borderRadius: 12, padding: '10px 12px', fontWeight: 700, fontSize: 14 }}>«{o.q}»</span>
                  <Ic name="arrow" size={28} radius={14} invertOnDark />
                  <span style={{ background: '#DCFAE6', color: '#05603A', borderRadius: 12, padding: '10px 12px', fontWeight: 700, fontSize: 14 }}>{o.a}</span>
                </div>
              ))}
            </div>
          ) : fill}
        </div>
        <div className="card pad" style={{ flex: '1 1 320px' }}>
          <SectionTitle icon="pin">Где найти</SectionTitle>
          {s.channels?.length ? (
            <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {s.channels.map((c, i) => (
                <div key={i} style={{ display: 'flex', gap: 12, alignItems: 'center', background: 'var(--chip)', borderRadius: 14, padding: '10px 12px' }}>
                  <b className="muted" style={{ width: 18 }}>{i + 1}</b><Ic name={c.icon} color={c.color} size={36} /><div><b>{c.name}</b><div className="small muted">{c.role}</div></div>
                </div>
              ))}
            </div>
          ) : s.ch ? <p style={{ marginTop: 14, fontWeight: 700 }}>{s.ch}</p> : fill}
        </div>
      </section>

      <section className="row-flex" style={{ alignItems: 'stretch' }}>
        <div style={{ flex: '1 1 420px', background: 'var(--deep)', color: '#fff', borderRadius: 18, padding: 26, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}><Ic name="zap" color="#12B76A" size={40} /><b style={{ fontSize: 19 }}>Хук, который работает</b></div>
          {s.hook && <Pill bg="#067647" fg="#fff" style={{ alignSelf: 'flex-start' }}>Тип: {s.hook.toLowerCase()}</Pill>}
          {s.hookTitle ? <>
            <div style={{ fontSize: 26, fontWeight: 700, lineHeight: 1.2 }}>«{s.hookTitle}»</div>
            {s.hookStory && <div style={{ color: '#D0D5DD' }}>{s.hookStory}</div>}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 'auto' }}>{(s.hookTags || '').split(',').map(t => t.trim()).filter(Boolean).map(t => <Pill key={t} bg="#344054" fg="#fff">{t}</Pill>)}</div>
          </> : <div style={{ color: '#D0D5DD' }}>Пока не заполнено — <button className="btn sm" style={{ background: '#fff', color: '#101828' }} onClick={() => ed.open(s)}>добавить</button></div>}
        </div>
        <div className="card pad" style={{ flex: '1 1 420px' }}>
          <SectionTitle icon="tag" right={<Link to="/offers" className="small muted" style={{ fontWeight: 700 }}>Все офферы</Link>}>Что предложить</SectionTitle>
          {offers.length ? (
            <div className="grid" style={{ marginTop: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 170px), 1fr))', gap: 10 }}>
              {offers.map(o => <Link key={o.id} to={'/offers?o=' + o.id} style={{ background: 'var(--chip)', borderRadius: 16, padding: 14, display: 'flex', gap: 12, alignItems: 'center' }}><Ic name={o.icon} color={o.color} size={40} /><div><b style={{ fontSize: 14, lineHeight: 1.25, display: 'block' }}>{o.t}</b><span style={{ fontWeight: 700 }}>{o.price}</span></div></Link>)}
            </div>
          ) : <Empty>Нет офферов для этого сегмента. Отметьте сегмент в карточке оффера.</Empty>}
        </div>
      </section>
      {tests.length > 0 && (
        <section className="card pad">
          <SectionTitle icon="flask" right={<Link to="/content/tests" className="small muted" style={{ fontWeight: 700 }}>Все тесты</Link>}>Что показали тесты</SectionTitle>
          <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {tests.map(t => <Link key={t.id} to={'/content/tests?x=' + t.id} style={{ background: 'var(--chip)', borderRadius: 14, padding: '12px 14px' }}><b>{t.status === 'Сработало' ? '✓ ' : '✕ '}{t.title}</b>{(t.conclusion || t.result) && <div className="small muted">{t.conclusion || t.result}</div>}</Link>)}
          </div>
        </section>
      )}
      <SegEditor ed={ed} />
    </main>
  );
}
