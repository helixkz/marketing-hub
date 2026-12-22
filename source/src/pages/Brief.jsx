import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useData } from '../store';
import { Tabs, CON_TABS } from '../tabs';
import { Avatar, EditModal, Empty } from '../ui';
import { useTaskModals } from './Tasks';
import { newPost, planSchema } from './Plan';

// Собирает ТЗ из того, что уже есть в базе: ничего не выдумывает, пустые поля пропускает
function build({ seg, offer, hook, stage, cell, format, extra, rules }) {
  const L = [], add = (h, ...xs) => { const v = xs.flat().filter(Boolean); if (v.length) L.push(h, ...v, ''); };
  const li = xs => (xs || []).filter(Boolean).map(x => '• ' + x);
  add('ФОРМАТ', [format, stage && 'этап «' + stage.name + '»: ' + (stage.task || '').toLowerCase()].filter(Boolean).join(', '));
  add('ДЛЯ КОГО', seg.full + (seg.age ? ', ' + seg.age + ' лет' : ''), seg.want && 'Хочет: ' + seg.want, seg.fear && 'Боится: ' + seg.fear, seg.trust && 'Доверяет: ' + seg.trust, !seg.conf && 'Сегмент пока гипотеза, интервью не подтверждён.');
  add('БОЛИ', li((seg.pains || []).slice(0, 4).map(p => p.t)));
  if (hook) add('ХУК: ' + hook.name.toUpperCase(), hook.formula && 'Формула: ' + hook.formula, 'Пример: «' + (cell?.ex && cell.hook === hook.name ? cell.ex : hook.ex) + '»');
  else if (cell?.ex) add('ПРИМЕР ИЗ МАТРИЦЫ', '«' + cell.ex + '»');
  if (offer) add('ОФФЕР', offer.t + ' — ' + offer.price + (offer.old ? ' (вместо ' + offer.old + ')' : ''), offer.until && 'Действует до ' + offer.until, offer.note);
  add('ВОЗРАЖЕНИЯ', li((seg.objections || []).slice(0, 4).map(o => '«' + o.q + '» → ' + o.a)));
  add('ГДЕ ПОКАЗЫВАЕМ', seg.ch);
  add('ОБЯЗАТЕЛЬНО', li(rules.filter(r => !r.bad).map(r => r.t)));
  add('НЕЛЬЗЯ', li(rules.filter(r => r.bad).map(r => r.t)));
  add('ДОПОЛНИТЕЛЬНО', extra.trim());
  if (stage?.metric) add('КАК ПОЙМЁМ, ЧТО СРАБОТАЛО', stage.metric);
  return L.join('\n').trim();
}

export default function Brief() {
  const { data, me, save, flash } = useData();
  const [sp] = useSearchParams();
  const { newTask, modals } = useTaskModals();
  const first = sp.get('seg') || data.segments[0]?.id || '';
  const [v, setV] = useState(() => ({ seg: first, stage: sp.get('stage') || data.stages[0]?.id || '', hook: data.hooks.find(h => h.name === (sp.get('hook') || data.segments.find(s => s.id === first)?.hook))?.id || '', offer: data.offers.find(o => (o.segs || []).includes(first))?.id || '', format: '', extra: '' }));
  const [plan, setPlan] = useState(null);
  const seg = data.segments.find(s => s.id === v.seg), stage = data.stages.find(s => s.id === v.stage), hook = data.hooks.find(h => h.id === v.hook), offer = data.offers.find(o => o.id === v.offer);
  const cell = data.matrix.find(m => m.seg === v.seg && m.stage === v.stage);
  const auto = useMemo(() => (seg ? build({ seg, offer, hook, stage, cell, format: v.format || stage?.format, extra: v.extra, rules: data.rules }) : ''), [seg, offer, hook, stage, cell, v.format, v.extra, data.rules]);
  const [text, setText] = useState(auto);
  const [own, setOwn] = useState(false); // текст поправили руками
  useEffect(() => { if (!own) setText(auto); }, [auto, own]);
  if (!seg) return <main className="page"><div className="head"><h1>Контент</h1><Tabs items={CON_TABS} /></div><Empty>Сначала добавьте сегмент в разделе «Аудитории».</Empty></main>;
  const set = k => e => setV(o => ({ ...o, [k]: e.target.value }));
  const pickSeg = s => setV(o => ({ ...o, seg: s.id, hook: data.hooks.find(h => h.name === s.hook)?.id || '', offer: data.offers.find(x => (x.segs || []).includes(s.id))?.id || '' }));
  const good = data.offers.filter(o => (o.segs || []).includes(v.seg)), rest = data.offers.filter(o => !(o.segs || []).includes(v.seg));
  const title = (v.format || stage?.format || 'Креатив') + ': ' + seg.name + (offer ? ', ' + offer.t : '');
  return (
    <main className="page">
      <div className="head"><h1>Контент</h1><Tabs items={CON_TABS} /></div>
      <section className="row-flex">
        <div className="card pad form" style={{ flex: '1 1 340px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div><h2 style={{ fontSize: 22, fontWeight: 700 }}>Бриф за минуту</h2><p className="small muted" style={{ marginTop: 4 }}>Выберите, для кого и что рекламируем. ТЗ соберётся из базы хаба.</p></div>
          <div className="field"><span className="lbl">Сегмент</span><div className="chips">{data.segments.map(s => <button type="button" key={s.id} aria-pressed={s.id === v.seg} className="chip" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, paddingLeft: 6, ...(s.id === v.seg && { background: 'var(--soft)', color: 'var(--softT)', borderColor: 'var(--acc)' }) }} onClick={() => pickSeg(s)}><Avatar seg={s} size={26} ring={0} />{s.name}</button>)}</div></div>
          <div className="field"><label className="lbl" htmlFor="b-o">Оффер</label><select id="b-o" value={v.offer} onChange={set('offer')}><option value="">Без оффера</option>{good.length > 0 && <optgroup label="Подходят сегменту">{good.map(o => <option key={o.id} value={o.id}>{o.t} — {o.price}</option>)}</optgroup>}<optgroup label="Остальные">{rest.map(o => <option key={o.id} value={o.id}>{o.t} — {o.price}</option>)}</optgroup></select></div>
          <div className="field"><label className="lbl" htmlFor="b-s">Этап воронки</label><select id="b-s" value={v.stage} onChange={set('stage')}>{data.stages.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
          <div className="field"><label className="lbl" htmlFor="b-h">Хук</label><select id="b-h" value={v.hook} onChange={set('hook')}><option value="">Без хука</option>{data.hooks.map(h => <option key={h.id} value={h.id}>{h.name}</option>)}</select></div>
          <div className="field"><label className="lbl" htmlFor="b-f">Формат</label><input id="b-f" value={v.format} onChange={set('format')} placeholder={stage?.format || 'Reels 15 с'} /></div>
          <div className="field"><label className="lbl" htmlFor="b-e">Что добавить от себя</label><textarea id="b-e" rows={3} value={v.extra} onChange={set('extra')} placeholder="Референсы, размеры, кто в кадре" /></div>
        </div>
        <div className="card pad form" style={{ flex: '999 1 460px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}><h2 style={{ fontSize: 20, fontWeight: 700 }}>Готовое ТЗ</h2>{own && <button className="btn ghost sm" onClick={() => setOwn(false)}>Собрать заново</button>}<Link to={'/audiences/' + seg.id} className="small muted" style={{ marginLeft: 'auto', fontWeight: 700 }}>Карточка сегмента</Link></div>
          <div className="field"><textarea aria-label="Текст брифа" className="brief" value={text} rows={Math.min(34, text.split('\n').length + 2)} onChange={e => { setText(e.target.value); setOwn(true); }} /></div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn" onClick={() => newTask({ title, desc: text, ...(offer && { link: { type: 'offer', id: offer.id, title: offer.t } }) })}>Поставить задачу</button>
            <button className="btn ghost" onClick={() => setPlan(newPost({ title, note: text, seg: seg.id, offer: offer?.id || '', who: me.id }))}>В контент-план</button>
            <button className="btn ghost" onClick={() => navigator.clipboard.writeText(text).then(() => flash('Бриф скопирован'), () => flash('Браузер не дал скопировать: выделите текст вручную'))}>Скопировать</button>
          </div>
        </div>
      </section>
      {plan && <EditModal title="Новая публикация" value={plan} schema={planSchema(data)} onSave={x => save('plan', x)} onClose={() => setPlan(null)} />}
      {modals}
    </main>
  );
}
