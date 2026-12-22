import { useState } from 'react';
import { LINK_ERROR, ROLES, SHARED, useData } from '../store';

const Shell = ({ title, sub, children }) => (
  <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 16 }}>
    <div className="card" style={{ width: '100%', maxWidth: 420, padding: 28, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <span className="logo" style={{ alignSelf: 'flex-start' }}><img src="img/logo.png" alt="Helix" /></span>
      <div><h1 style={{ fontSize: 26, fontWeight: 700 }}>{title}</h1>{sub && <p className="muted" style={{ marginTop: 4 }}>{sub}</p>}</div>
      {children}
    </div>
  </div>
);
const Err = ({ t }) => t ? <div style={{ background: '#FEE4E2', color: '#912018', borderRadius: 12, padding: '10px 12px', fontWeight: 600, fontSize: 14 }}>{t}</div> : null;
const Ok = ({ t }) => t ? <div style={{ background: '#DCFAE6', color: '#05603A', borderRadius: 12, padding: '10px 12px', fontWeight: 600, fontSize: 14 }}>{t}</div> : null;
const F = ({ id, label, ...p }) => <div className="field"><label className="lbl" htmlFor={id}>{label}</label><input id={id} {...p} /></div>;

export function NewPassword() {
  const { auth } = useData();
  const [p, setP] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  return (
    <Shell title="Новый пароль" sub="Придумайте новый пароль для входа">
      <form className="form" style={{ display: 'flex', flexDirection: 'column', gap: 14 }} onSubmit={async e => { e.preventDefault(); setBusy(true); setErr(await auth.updatePassword(p)); setBusy(false); }}>
        <F id="np" label="Новый пароль (от 6 символов)" type="password" value={p} onChange={e => setP(e.target.value)} autoFocus />
        <Err t={err} />
        <button className="btn" disabled={busy || p.length < 6}>Сохранить пароль</button>
      </form>
    </Shell>
  );
}

export default function Auth() {
  const { auth, data } = useData();
  const [mode, setMode] = useState('in');
  const [f, setF] = useState({ email: '', password: '', name: '', role: ROLES[1] });
  const [err, setErr] = useState(LINK_ERROR); const [ok, setOk] = useState(''); const [busy, setBusy] = useState(false);
  const set = k => e => { setF(o => ({ ...o, [k]: e.target.value })); setErr(''); };

  if (!SHARED) {
    const people = data?.profiles || [];
    return (
      <Shell title="Маркетинг-хаб" sub="Демо-режим: вход без пароля, данные только в этом браузере">
        {people.length > 0 && <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span className="lbl">Войти как</span>
          {people.map(p => <button key={p.id} className="btn ghost" style={{ justifyContent: 'flex-start' }} onClick={() => auth.localSignIn(p.id)}>{p.name} · <span className="muted" style={{ fontWeight: 600 }}>{p.role}</span></button>)}
        </div>}
        <form className="form" style={{ display: 'flex', flexDirection: 'column', gap: 14 }} onSubmit={e => { e.preventDefault(); if (f.name.trim()) auth.localSignUp(f.name, f.role); }}>
          <span className="lbl" style={{ marginBottom: -8 }}>{people.length ? 'Или новый участник' : 'Кто вы?'}</span>
          <F id="dn" label="Имя" value={f.name} onChange={set('name')} placeholder="Айсултан" />
          <div className="field"><label className="lbl" htmlFor="dr">Роль</label><select id="dr" value={f.role} onChange={set('role')}>{ROLES.map(r => <option key={r}>{r}</option>)}</select></div>
          <button className="btn" disabled={!f.name.trim() || !data}>Войти</button>
        </form>
      </Shell>
    );
  }

  const submit = async e => {
    e.preventDefault(); setBusy(true); setErr(''); setOk('');
    if (mode === 'in') setErr(await auth.signIn(f.email, f.password));
    else if (mode === 'up') {
      const r = await auth.signUp(f.email, f.password, f.name, f.role);
      if (r.error) setErr(r.error);
      else if (r.confirm) { setOk('Готово! Мы отправили письмо на ' + f.email + ' — откройте его и нажмите ссылку, потом войдите.'); setMode('in'); }
    } else {
      const m = await auth.resetPassword(f.email);
      if (m) setErr(m); else setOk('Письмо со ссылкой для смены пароля отправлено на ' + f.email);
    }
    setBusy(false);
  };
  const can = f.email.includes('@') && (mode === 'reset' || f.password.length >= 6) && (mode !== 'up' || f.name.trim());
  return (
    <Shell title={mode === 'up' ? 'Регистрация' : mode === 'reset' ? 'Восстановить пароль' : 'Вход'} sub="Маркетинг-хаб Helix">
      {mode !== 'reset' && <div className="tabs" style={{ gap: 6 }}>
        <button type="button" className={'filter' + (mode === 'in' ? ' on' : '')} style={{ background: mode === 'in' ? undefined : 'var(--chip)' }} onClick={() => { setMode('in'); setErr(''); }}>Вход</button>
        <button type="button" className={'filter' + (mode === 'up' ? ' on' : '')} style={{ background: mode === 'up' ? undefined : 'var(--chip)' }} onClick={() => { setMode('up'); setErr(''); setOk(''); }}>Регистрация</button>
      </div>}
      <form className="form" style={{ display: 'flex', flexDirection: 'column', gap: 14 }} onSubmit={submit}>
        {mode === 'up' && <>
          <F id="n" label="Имя" value={f.name} onChange={set('name')} placeholder="Как вас видят коллеги" autoComplete="name" />
          <div className="field"><label className="lbl" htmlFor="r">Роль в команде</label><select id="r" value={f.role} onChange={set('role')}>{ROLES.map(r => <option key={r}>{r}</option>)}</select></div>
        </>}
        <F id="e" label="Почта" type="email" value={f.email} onChange={set('email')} autoComplete="email" />
        {mode !== 'reset' && <F id="p" label={mode === 'up' ? 'Пароль (от 6 символов)' : 'Пароль'} type="password" value={f.password} onChange={set('password')} autoComplete={mode === 'up' ? 'new-password' : 'current-password'} />}
        <Err t={err} /><Ok t={ok} />
        <button className="btn" disabled={busy || !can} style={{ minHeight: 48 }}>{busy ? 'Подождите…' : mode === 'up' ? 'Создать кабинет' : mode === 'reset' ? 'Отправить ссылку' : 'Войти'}</button>
      </form>
      {mode === 'in' && <button className="btn ghost sm" style={{ border: 0, alignSelf: 'center' }} onClick={() => { setMode('reset'); setErr(''); setOk(''); }}>Забыли пароль?</button>}
      {mode === 'reset' && <button className="btn ghost sm" style={{ border: 0, alignSelf: 'center' }} onClick={() => setMode('in')}>← Назад ко входу</button>}
    </Shell>
  );
}
