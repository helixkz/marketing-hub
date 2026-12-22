import { useEffect, useState } from 'react';
import { ROLES, SHARED, useData } from '../store';
import { Pill } from '../ui';
import { stats } from './Analytics';
import { PersonPic } from './Tasks';
import { hasAssignee } from '../tasklib';
import { hasDataImg } from '../imgstore';

// Квадратная аватарка 256×256, обрезка по центру
function shrinkSquare(file, size = 256) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => {
      const im = new Image();
      im.onload = () => {
        const k = Math.min(im.width, im.height);
        const c = document.createElement('canvas'); c.width = c.height = size;
        c.getContext('2d').drawImage(im, (im.width - k) / 2, (im.height - k) / 2, k, k, 0, 0, size, size);
        res(c.toDataURL('image/jpeg', 0.85));
      };
      im.onerror = rej; im.src = r.result;
    };
    r.onerror = rej; r.readAsDataURL(file);
  });
}

const BOT = () => ((window.HUB_CONFIG || {}).telegramBot || '').replace(/^@/, '').trim();
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');

function TelegramCard({ me, saveProfile }) {
  const bot = BOT();
  return (
    <section className="card pad" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <h2 style={{ fontSize: 19, fontWeight: 700 }}>Уведомления в Telegram</h2>
      {me.tgChat ? (
        <>
          <div><Pill bg="#DCFAE6" fg="#05603A">Подключено</Pill></div>
          <p className="muted" style={{ lineHeight: 1.55 }}>Бот пришлёт сообщение, когда вам поставили задачу, когда завтра срок или задача просрочена, когда вернули на доработку или приняли. По понедельникам в 9:00 приходит сводка на неделю.</p>
          <button className="btn ghost sm" style={{ alignSelf: 'flex-start' }} onClick={() => saveProfile({ tgChat: '', tgCode: '' })}>Отключить</button>
        </>
      ) : !bot ? (
        <p className="muted" style={{ lineHeight: 1.55 }}>Бот ещё не подключён: администратор должен вписать имя бота в <b>telegramBot</b> в config.js.</p>
      ) : me.tgCode ? (
        <>
          <p className="muted" style={{ lineHeight: 1.55 }}>Откройте бота и нажмите <b>Start</b> (или «Запустить»). Страница сама покажет, что всё подключилось.</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <a className="btn" href={`https://t.me/${bot}?start=${me.tgCode}`} target="_blank" rel="noreferrer">Открыть бота в Telegram</a>
            <button className="btn ghost" onClick={() => saveProfile({ tgCode: '' })}>Отмена</button>
          </div>
        </>
      ) : (
        <>
          <p className="muted" style={{ lineHeight: 1.55 }}>Получайте в Telegram сообщения о новых задачах и сроках, чтобы ничего не пропускать. Подключение занимает 10 секунд.</p>
          <button className="btn" style={{ alignSelf: 'flex-start' }} onClick={() => saveProfile({ tgCode: newCode() })}>Подключить Telegram</button>
        </>
      )}
    </section>
  );
}

function ImagesCard({ data, migrateImages, flash }) {
  const [busy, setBusy] = useState(false);
  const embedded = Object.values(data).flat().filter(x => x && typeof x === 'object' && !Array.isArray(x) && x.id !== undefined && hasDataImg(x)).length;
  return (
    <section className="card pad" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <h2 style={{ fontSize: 19, fontWeight: 700 }}>Картинки в хранилище</h2>
      {embedded === 0 ? <div><Pill bg="#DCFAE6" fg="#05603A">Все картинки в хранилище</Pill></div> : (
        <>
          <p className="muted" style={{ lineHeight: 1.55 }}>Картинок, лежащих внутри базы: записей {embedded}. Они увеличивают трафик при каждом входе. Перенос в хранилище делается один раз и безопасен: картинка просто получает ссылку.</p>
          <button className="btn" style={{ alignSelf: 'flex-start' }} disabled={busy} onClick={async () => { setBusy(true); const r = await migrateImages(); setBusy(false); flash(r.error ? 'Не получилось: ' + r.error + '. Выполнили supabase-storage.sql? (README, раздел 8)' : 'Перенесено записей: ' + r.moved); }}>{busy ? 'Переношу…' : 'Перенести в хранилище'}</button>
        </>
      )}
    </section>
  );
}

// Резервная копия: весь хаб одним файлом. В бесплатном Supabase автоматических копий нет
function BackupCard({ data, restore, flash }) {
  const [busy, setBusy] = useState(false);
  const save = () => {
    const cols = Object.fromEntries(Object.entries(data).filter(([k, v]) => !k.startsWith('_') && Array.isArray(v)).map(([k, v]) => [k, k === 'profiles' ? v.map(({ tgChat, tgCode, ...p }) => p) : v]));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'helix-hub', at: new Date().toISOString(), data: cols })], { type: 'application/json' }));
    a.download = 'helix-hub-' + new Date().toISOString().slice(0, 10) + '.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  const load = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    if (!confirm('Восстановить записи из файла «' + f.name + '»? Записи с теми же номерами вернутся к состоянию из копии.')) return;
    setBusy(true);
    let r; try { r = await restore(JSON.parse(await f.text())); } catch { r = { error: 'файл не читается' }; }
    setBusy(false); flash(r.error ? 'Не получилось: ' + r.error : 'Восстановлено записей: ' + r.n);
  };
  return (
    <section className="card pad" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <h2 style={{ fontSize: 19, fontWeight: 700 }}>Резервная копия</h2>
      <p className="muted" style={{ lineHeight: 1.55 }}>Скачивайте раз в неделю или перед большими правками. В файле все разделы хаба: задачи, идеи, аудитории, офферы, креативы. Картинки из хранилища сохраняются ссылками.</p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button className="btn" onClick={save}>Скачать копию</button><label className="btn ghost" style={{ cursor: 'pointer' }}>{busy ? 'Восстанавливаю…' : 'Восстановить из файла'}<input type="file" accept=".json,application/json" hidden disabled={busy} onChange={load} /></label></div>
    </section>
  );
}

const ACCENTS = [['', 'Зелёный Helix', '#00B868'], ['blue', 'Синий', '#2C46E3'], ['violet', 'Фиолетовый', '#7336D6'], ['teal', 'Бирюзовый', '#0A7389'], ['graphite', 'Графит', '#2B3147']];
function LookCard() {
  const [a, setA] = useState(() => localStorage.getItem('hub-accent') || '');
  const set = k => { setA(k); localStorage.setItem('hub-accent', k); if (k) document.documentElement.dataset.accent = k; else delete document.documentElement.dataset.accent; };
  return (
    <section className="card pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h2 style={{ fontSize: 19, fontWeight: 700 }}>Цвет хаба</h2>
      <div className="accents" role="radiogroup" aria-label="Цвет хаба">{ACCENTS.map(([k, l, c]) => <button key={k} role="radio" aria-checked={a === k} className={a === k ? 'on' : ''} onClick={() => set(k)}><i style={{ background: c }} />{l}</button>)}</div>
      <p className="hint">Меняется только у вас, на этом устройстве.</p>
    </section>
  );
}

function InstallCard() {
  const [ev, setEv] = useState(() => window.__installPrompt || null);
  const [done, setDone] = useState(() => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true);
  useEffect(() => { const h = () => setEv(window.__installPrompt); window.addEventListener('hub-install-ready', h); return () => window.removeEventListener('hub-install-ready', h); }, []);
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return (
    <section className="card pad" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <h2 style={{ fontSize: 19, fontWeight: 700 }}>Установить как приложение</h2>
      {done ? <div><Pill bg="#DCFAE6" fg="#05603A">Уже установлено</Pill></div> : ev ? (
        <>
          <p className="muted" style={{ lineHeight: 1.55 }}>Иконка появится на рабочем столе или в списке приложений, хаб откроется в один клик, без адресной строки.</p>
          <button className="btn" style={{ alignSelf: 'flex-start' }} onClick={async () => { ev.prompt(); const r = await ev.userChoice; window.__installPrompt = null; setEv(null); if (r.outcome === 'accepted') setDone(true); }}>Установить</button>
        </>
      ) : ios ? (
        <p className="muted" style={{ lineHeight: 1.55 }}>На iPhone откройте сайт в Safari, нажмите «Поделиться» и выберите «На экран Домой».</p>
      ) : (
        <p className="muted" style={{ lineHeight: 1.55 }}>В Chrome или Edge: меню браузера (три точки) → «Установить приложение» или значок установки справа в адресной строке. На Android — «Добавить на главный экран». Работает на сайте по https (GitHub Pages).</p>
      )}
    </section>
  );
}

export default function Account() {
  const { me, isAdmin, save, auth, data, flash, migrateImages, restore } = useData();
  const [v, setV] = useState({ name: me.name, role: me.role });
  const [pw, setPw] = useState('');
  const s = stats(data.tasks.filter(t => hasAssignee(t, me.id)));
  // сохраняем только изменённые поля, чтобы не затереть привязку Telegram, которую записывает бот
  const cur = data.profiles.find(p => p.id === me.id);
  const saveProfile = patch => save('profiles', { ...cur, id: me.id, email: me.email, name: me.name, role: me.role, ...patch }, { base: cur });
  return (
    <main className="page" style={{ maxWidth: 760 }}>
      <div className="head"><h1>Личный кабинет</h1></div>
      <section className="card pad" style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <PersonPic p={me} size={88} />
          <div style={{ display: 'flex', gap: 6 }}>
            <label className="btn ghost sm" style={{ cursor: 'pointer' }}>{me.avatar ? 'Сменить фото' : 'Загрузить фото'}<input type="file" accept="image/*" hidden onChange={async e => { const f = e.target.files[0]; if (!f) return; e.target.value = ''; try { await saveProfile({ avatar: await shrinkSquare(f) }); } catch { flash('Не удалось открыть фото. Подойдут JPG, PNG или WebP.'); } }} /></label>
            {me.avatar && <button className="btn ghost sm" onClick={() => saveProfile({ avatar: '' })} aria-label="Убрать фото">×</button>}
          </div>
        </div>
        <div style={{ flex: 1, minWidth: 200 }}>
          <div style={{ fontSize: 22, fontWeight: 700 }}>{me.name}</div>
          <div className="muted">{me.role}{me.email ? ' · ' + me.email : ''}</div>
        </div>
        {isAdmin && <Pill bg="#DCFAE6" fg="#05603A">Администратор</Pill>}
      </section>
      <section className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))', gap: 12 }}>
        {[['Выполнено', s.done], ['В работе', s.open], ['Просрочено', s.overdue], ['В срок', s.onTime == null ? '—' : Math.round(s.onTime * 100) + '%']].map(([l, n]) => (
          <div key={l} className="card" style={{ padding: 16 }}><div style={{ fontSize: 28, fontWeight: 700 }}>{n}</div><div className="small muted" style={{ fontWeight: 700 }}>{l}</div></div>
        ))}
      </section>
      {SHARED && <TelegramCard me={data.profiles.find(p => p.id === me.id) || me} saveProfile={saveProfile} />}
      <LookCard />
      <InstallCard />
      {SHARED && isAdmin && <ImagesCard data={data} migrateImages={migrateImages} flash={flash} />}
      {isAdmin && <BackupCard data={data} restore={restore} flash={flash} />}
      <form className="card pad form" onSubmit={async e => { e.preventDefault(); await saveProfile({ name: v.name.trim(), role: v.role }); }}>
        <h2 style={{ fontSize: 19, fontWeight: 700, marginBottom: 14 }}>Профиль</h2>
        <div className="fields">
          <div className="field half"><label className="lbl" htmlFor="a-n">Имя</label><input id="a-n" value={v.name} onChange={e => setV(o => ({ ...o, name: e.target.value }))} /></div>
          <div className="field half"><label className="lbl" htmlFor="a-r">Роль</label><select id="a-r" value={v.role} onChange={e => setV(o => ({ ...o, role: e.target.value }))}>{ROLES.map(r => <option key={r}>{r}</option>)}</select></div>
        </div>
        {SHARED && <p className="hint" style={{ marginTop: 8 }}>Права администратора даёт не роль, а почта, вписанная в config.js.</p>}
        <button className="btn" style={{ marginTop: 14 }} disabled={!v.name.trim()}>Сохранить</button>
      </form>
      {SHARED && (
        <form className="card pad form" onSubmit={async e => { e.preventDefault(); const m = await auth.updatePassword(pw); flash(m || 'Пароль изменён'); if (!m) setPw(''); }}>
          <h2 style={{ fontSize: 19, fontWeight: 700, marginBottom: 14 }}>Сменить пароль</h2>
          <div className="field"><label className="lbl" htmlFor="a-p">Новый пароль (от 6 символов)</label><input id="a-p" type="password" autoComplete="new-password" value={pw} onChange={e => setPw(e.target.value)} /></div>
          <button className="btn" style={{ marginTop: 14 }} disabled={pw.length < 6}>Сменить пароль</button>
        </form>
      )}
      <button className="btn ghost danger-text" style={{ alignSelf: 'flex-start' }} onClick={auth.signOut}>Выйти</button>
    </main>
  );
}
