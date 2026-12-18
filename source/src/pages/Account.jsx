import { useState } from 'react';
import { ROLES, SHARED, useData } from '../store';
import { Pill } from '../ui';
import { stats } from './Analytics';
import { Person } from './Tasks';

export default function Account() {
  const { me, isAdmin, save, auth, data, flash } = useData();
  const [v, setV] = useState({ name: me.name, role: me.role });
  const [pw, setPw] = useState('');
  const s = stats(data.tasks.filter(t => t.assignee === me.id));
  return (
    <main className="page" style={{ maxWidth: 760 }}>
      <div className="head"><h1>Личный кабинет</h1></div>
      <section className="card pad" style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
        <Person p={me} size={64} name={false} />
        <div style={{ flex: 1, minWidth: 200 }}>
          <div style={{ fontSize: 22, fontWeight: 800 }}>{me.name}</div>
          <div className="muted">{me.role}{me.email ? ' · ' + me.email : ''}</div>
        </div>
        {isAdmin && <Pill bg="#DCFAE6" fg="#05603A">Администратор</Pill>}
      </section>
      <section className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))', gap: 12 }}>
        {[['Выполнено', s.done], ['В работе', s.open], ['Просрочено', s.overdue], ['В срок', s.onTime == null ? '—' : Math.round(s.onTime * 100) + '%']].map(([l, n]) => (
          <div key={l} className="card" style={{ padding: 16 }}><div style={{ fontSize: 28, fontWeight: 800 }}>{n}</div><div className="small muted" style={{ fontWeight: 700 }}>{l}</div></div>
        ))}
      </section>
      <form className="card pad form" onSubmit={async e => { e.preventDefault(); await save('profiles', { ...data.profiles.find(p => p.id === me.id), id: me.id, email: me.email, name: v.name.trim(), role: v.role }); }}>
        <h2 style={{ fontSize: 19, fontWeight: 800, marginBottom: 14 }}>Профиль</h2>
        <div className="fields">
          <div className="field half"><label className="lbl" htmlFor="a-n">Имя</label><input id="a-n" value={v.name} onChange={e => setV(o => ({ ...o, name: e.target.value }))} /></div>
          <div className="field half"><label className="lbl" htmlFor="a-r">Роль</label><select id="a-r" value={v.role} onChange={e => setV(o => ({ ...o, role: e.target.value }))}>{ROLES.map(r => <option key={r}>{r}</option>)}</select></div>
        </div>
        {SHARED && <p className="hint" style={{ marginTop: 8 }}>Права администратора даёт не роль, а почта, вписанная в config.js.</p>}
        <button className="btn" style={{ marginTop: 14 }} disabled={!v.name.trim()}>Сохранить</button>
      </form>
      {SHARED && (
        <form className="card pad form" onSubmit={async e => { e.preventDefault(); const m = await auth.updatePassword(pw); flash(m || 'Пароль изменён'); if (!m) setPw(''); }}>
          <h2 style={{ fontSize: 19, fontWeight: 800, marginBottom: 14 }}>Сменить пароль</h2>
          <div className="field"><label className="lbl" htmlFor="a-p">Новый пароль (от 6 символов)</label><input id="a-p" type="password" autoComplete="new-password" value={pw} onChange={e => setPw(e.target.value)} /></div>
          <button className="btn" style={{ marginTop: 14 }} disabled={pw.length < 6}>Сменить пароль</button>
        </form>
      )}
      <button className="btn ghost danger-text" style={{ alignSelf: 'flex-start' }} onClick={auth.signOut}>Выйти</button>
    </main>
  );
}
