// Функция Supabase «update-creatives».
// Раз в месяц (по расписанию из supabase-cron.sql) берёт из Meta Ads статистику объявлений
// за прошлый месяц и сохраняет 10 лучших и 10 худших креативов по цене переписки.
//
// Секреты (Supabase → Edge Functions → Secrets):
//   META_TOKEN        — токен доступа Meta с правом ads_read (лучше токен системного пользователя)
//   META_ACCOUNT_IDS  — ID рекламных кабинетов через запятую, например 641257568444861
//   META_RESULT       — необязательно: какой результат считать (по умолчанию переписки в мессенджерах)
//   META_API_VERSION  — необязательно, по умолчанию v23.0
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Max-Age': '86400'
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const MIN_SPEND_BEST = 10;   // $ — лучшими считаем только объявления с расходом от $10 и от 5 переписок
const MIN_CONV_BEST = 5;
const MIN_SPEND_WORST = 15;  // $ — худшими: расход от $15
const TOP = 10;

const pad = (n: number) => String(n).padStart(2, '0');
function monthRange(m?: string) {
  let y: number, mo: number;
  if (m && /^\d{4}-\d{2}$/.test(m)) { y = Number(m.slice(0, 4)); mo = Number(m.slice(5)); }
  else { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 1); y = d.getUTCFullYear(); mo = d.getUTCMonth() + 1; }
  const last = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  return { id: `${y}-${pad(mo)}`, since: `${y}-${pad(mo)}-01`, until: `${y}-${pad(mo)}-${pad(last)}` };
}

async function graph(path: string, params: Record<string, string>, token: string, ver: string) {
  const u = new URL(`https://graph.facebook.com/${ver}/${path}`);
  Object.entries(params).forEach(([k, v]) => u.searchParams.set(k, v));
  u.searchParams.set('access_token', token);
  const r = await fetch(u);
  const b = await r.json();
  if (b.error) throw new Error('Meta: ' + b.error.message);
  return b;
}

// Картинка креатива кладётся в хранилище hub-images (ссылка в отчёте вместо тяжёлой data:-строки).
// Если хранилище не настроено, картинка до 160 КБ вшивается в отчёт, как раньше.
async function keepImage(db: any, url: string, key: string) {
  try {
    const r = await fetch(url);
    if (!r.ok) return '';
    const type = r.headers.get('content-type') || 'image/jpeg';
    const buf = new Uint8Array(await r.arrayBuffer());
    const ext = type.split('/')[1]?.replace('jpeg', 'jpg').replace(/[^a-z0-9]/g, '') || 'jpg';
    const path = `reports/${key}.${ext}`;
    const { error } = await db.storage.from('hub-images').upload(path, buf, { contentType: type, cacheControl: '31536000', upsert: true });
    if (!error) return db.storage.from('hub-images').getPublicUrl(path).data.publicUrl;
    if (buf.length > 160000) return url; // слишком большая — оставляем ссылку Meta
    let s = '';
    for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return `data:${type};base64,` + btoa(s);
  } catch { return ''; }
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: { ...CORS, 'Access-Control-Allow-Headers': req.headers.get('access-control-request-headers') || '*' } });
  const token = Deno.env.get('META_TOKEN');
  const accounts = (Deno.env.get('META_ACCOUNT_IDS') || '').split(',').map(s => s.trim().replace(/^act_/, '')).filter(Boolean);
  const ver = Deno.env.get('META_API_VERSION') || 'v23.0';
  const resultType = Deno.env.get('META_RESULT') || 'onsite_conversion.messaging_conversation_started_7d';
  if (!token || !accounts.length) return json({ error: 'Не заданы секреты META_TOKEN и META_ACCOUNT_IDS (README, шаг «Автоотчёт по креативам»)' }, 400);

  let body: { month?: string } = {};
  try { body = await req.json(); } catch { /* пусто */ }
  const range = monthRange(body.month);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  try {
    // 1. Статистика по объявлениям за месяц
    const rows: any[] = [];
    for (const acc of accounts) {
      let page: any = await graph(`act_${acc}/insights`, {
        level: 'ad', time_range: JSON.stringify({ since: range.since, until: range.until }),
        fields: 'ad_id,ad_name,campaign_name,spend,ctr,impressions,actions', limit: '500'
      }, token, ver);
      for (let guard = 0; guard < 20; guard++) {
        rows.push(...(page.data || []).map((r: any) => ({ ...r, account: acc })));
        if (!page.paging?.next) break;
        const r = await fetch(page.paging.next); page = await r.json();
        if (page.error) throw new Error('Meta: ' + page.error.message);
      }
    }
    const ads = rows.map(r => {
      const conv = Number((r.actions || []).find((a: any) => a.action_type === resultType)?.value || 0);
      const spend = Number(r.spend || 0);
      return { adId: r.ad_id, name: r.ad_name, campaign: r.campaign_name, account: r.account, spend: Math.round(spend * 100) / 100, conv, ctr: r.ctr ? Number(r.ctr).toFixed(2) + '%' : '', cpa: conv ? Math.round(spend / conv * 100) / 100 : null };
    }).filter(a => a.spend > 0);

    // 2. Лучшие и худшие
    const best = ads.filter(a => a.cpa != null && a.spend >= MIN_SPEND_BEST && a.conv >= MIN_CONV_BEST).sort((a, b) => a.cpa! - b.cpa!).slice(0, TOP);
    const bestIds = new Set(best.map(a => a.adId));
    const worst = ads.filter(a => a.spend >= MIN_SPEND_WORST && !bestIds.has(a.adId))
      .sort((a, b) => (b.cpa ?? Infinity) - (a.cpa ?? Infinity) || b.spend - a.spend).slice(0, TOP);

    // 3. Картинки креативов
    const ids = [...best, ...worst].map(a => a.adId);
    const thumbs: Record<string, string> = {};
    for (let i = 0; i < ids.length; i += 25) {
      const b = await graph('', { ids: ids.slice(i, i + 25).join(','), fields: 'creative{thumbnail_url,image_url}', thumbnail_width: '400', thumbnail_height: '400' }, token, ver);
      for (const [id, v] of Object.entries<any>(b)) thumbs[id] = v.creative?.image_url || v.creative?.thumbnail_url || '';
    }
    for (const a of [...best, ...worst] as any[]) a.img = thumbs[a.adId] ? await keepImage(db, thumbs[a.adId], range.id + '/' + a.adId) : '';

    const spend = ads.reduce((s, a) => s + a.spend, 0), conv = ads.reduce((s, a) => s + a.conv, 0);
    const rec = {
      month: range.id, since: range.since, until: range.until, fetchedAt: new Date().toISOString(),
      totals: { ads: ads.length, spend: Math.round(spend), conv, cpa: conv ? Math.round(spend / conv * 100) / 100 : null },
      rules: { MIN_SPEND_BEST, MIN_CONV_BEST, MIN_SPEND_WORST }, best, worst, error: ''
    };
    await db.from('records').upsert({ collection: 'creativeReports', id: range.id, data: rec, updated_at: rec.fetchedAt });
    return json({ month: range.id, ads: ads.length, best: best.length, worst: worst.length });
  } catch (e) {
    const msg = (e as Error).message;
    // прошлый удачный отчёт за этот месяц не затираем — только добавляем текст ошибки
    const { data: prev } = await db.from('records').select('data').eq('collection', 'creativeReports').eq('id', range.id).maybeSingle();
    const base = prev?.data || { month: range.id, since: range.since, until: range.until, best: [], worst: [] };
    await db.from('records').upsert({ collection: 'creativeReports', id: range.id, data: { ...base, error: msg, triedAt: new Date().toISOString() } });
    return json({ error: msg }, 500);
  }
});
