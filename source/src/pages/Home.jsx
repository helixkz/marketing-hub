import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../store';
import { Avatar, Ic, useOutside } from '../ui';

export default function Home() {
  const { data } = useData();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useOutside(box, () => setOpen(false));
  const { segments, matrix, competitors, offers, ideas } = data;

  const tiles = [
    { n: segments.length, label: 'Аудитории', sub: `сегментов · ${segments.filter(s => s.conf).length} подтверждён`, icon: 'users', c: '#12B76A', to: '/audiences/segments' },
    { n: matrix.length, label: 'Контент', sub: `клеток матрицы: ${segments.length} сегментов × ${data.stages.length} этапа`, icon: 'film', c: '#2E90FA', to: '/content/matrix' },
    { n: competitors.length, label: 'Конкуренты', sub: 'лабораторий и клиник с ценами', icon: 'radar', c: '#F79009', to: '/competitors' },
    { n: offers.length, label: 'Офферы', sub: `реальных предложений · ${offers.filter(o => o.type === 'Акция').length} акций`, icon: 'tag', c: '#9E77ED', to: '/offers' },
    { n: ideas.filter(i => i.status === 'wait').length, label: 'Идеи', sub: `ждут решения · всего ${ideas.length}`, icon: 'bulb', c: '#EE46BC', to: '/ideas' }
  ];

  // Поиск по всем разделам
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (s.length < 2) return [];
    const has = (...xs) => xs.flat(3).filter(Boolean).map(x => (typeof x === 'object' ? Object.values(x).join(' ') : String(x))).join(' ').toLowerCase().includes(s);
    const out = [];
    segments.forEach(x => has(x.name, x.full, x.want, x.fear, x.pains, x.ch, x.offer, x.objections) && out.push({ t: x.full, k: 'Аудитория', icon: 'users', c: x.color, to: '/audiences/' + x.id }));
    data.hooks.forEach(x => has(x.name, x.formula, x.ex, x.when) && out.push({ t: 'Хук «' + x.name + '»: ' + x.ex, k: 'Хук', icon: x.icon, c: x.color, to: '/content/hooks' }));
    matrix.forEach(x => has(x.ex, x.hook) && out.push({ t: x.ex, k: 'Матрица контента', icon: 'film', c: '#2E90FA', to: '/content/matrix?cell=' + x.id }));
    offers.forEach(x => has(x.t, x.price, x.type, x.note) && out.push({ t: x.t + ' — ' + x.price, k: 'Оффер', icon: x.icon, c: x.color, to: '/offers' }));
    competitors.forEach(x => has(x.name, x.who, x.offers, x.strong, x.weak, x.chance) && out.push({ t: x.name, k: 'Конкурент', icon: 'radar', c: x.color, to: '/competitors?c=' + x.id }));
    data.creatives.forEach(x => has(x.name, x.topic) && out.push({ t: x.name, k: 'Креатив', icon: 'star', c: '#12B76A', to: '/content/creatives?c=' + x.id }));
    ideas.forEach(x => has(x.title, x.desc, x.author) && out.push({ t: x.title, k: 'Идея · ' + x.author, icon: 'bulb', c: '#F79009', to: '/ideas' }));
    return out.slice(0, 30);
  }, [q, data]);

  return (
    <main className="page" style={{ gap: 28, paddingTop: 40 }}>
      <section className="hero" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16 }}>
        <div>
          <h1>Наш маркетинг в одном месте</h1>
          <p style={{ marginTop: 10, fontSize: 17, color: 'var(--sub)' }}>Аудитории, контент, конкуренты и офферы Helix</p>
        </div>
        <div className="search" ref={box}>
          <label className="box">
            <Ic name="search" size={30} radius={15} invertOnDark />
            <input aria-label="Поиск" placeholder="Боль, хук, оффер, конкурент…" value={q} onChange={e => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} />
          </label>
          {open && q.trim().length >= 2 && (
            <div className="results">
              {results.length ? results.map((r, i) => (
                <Link key={i} to={r.to}><Ic name={r.icon} color={r.c} size={34} /><span style={{ minWidth: 0 }}><b style={{ display: 'block', fontSize: 14 }}>{r.t}</b><span className="small muted">{r.k}</span></span></Link>
              )) : <div className="muted" style={{ padding: 14, fontWeight: 700 }}>Ничего не нашлось</div>}
            </div>
          )}
        </div>
      </section>

      <section className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
        {tiles.map(t => (
          <Link key={t.label} to={t.to} className="card lift tile">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Ic name={t.icon} color={t.c} size={56} radius={18} />
              <span className="ic" style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--chip)' }}><img src="img/icons/arrow.svg" alt="" style={{ filter: 'invert(.5)' }} /></span>
            </div>
            <div>
              <div className="n">{t.n}</div>
              <div style={{ marginTop: 8, fontSize: 19, fontWeight: 800 }}>{t.label}</div>
              <div style={{ marginTop: 4, fontSize: 14, color: 'var(--mute)' }}>{t.sub}</div>
            </div>
          </Link>
        ))}
      </section>

      <section className="card" style={{ padding: '24px 28px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <h2 style={{ fontSize: 22, fontWeight: 800 }}>Сегменты</h2>
          <div style={{ display: 'flex', gap: 14, fontSize: 13, color: 'var(--mute)', fontWeight: 600 }}>
            <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}><span className="dot" style={{ background: '#12B76A', width: 10, height: 10 }} />подтверждён</span>
            <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}><span className="dot" style={{ background: '#F79009', width: 10, height: 10 }} />гипотеза</span>
          </div>
        </div>
        <div className="grid" style={{ marginTop: 20, gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))' }}>
          {segments.map(s => (
            <Link key={s.id} to={'/audiences/' + s.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, textAlign: 'center' }}>
              <Avatar seg={s} size={128} ring={4} />
              <span style={{ fontWeight: 800, fontSize: 15, lineHeight: 1.25 }}>{s.name}</span>
              <span className="pill" style={{ background: 'var(--chip)', color: 'var(--sub)' }}><span className="dot" style={{ background: s.conf ? '#12B76A' : '#F79009' }} />{s.age} лет</span>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
