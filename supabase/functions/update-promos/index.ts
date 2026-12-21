// Функция Supabase «update-promos».
// Раз в месяц (по расписанию из supabase-cron.sql) обходит страницы из раздела «Источники»
// и складывает строки про акции, скидки и цены в коллекцию promoFeed — их видно в хабе.
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Max-Age': '86400'
};
const PROMO = /(₸|тг\b|тенге|%|скидк|акци|выгод|бесплатн|бонус|кешб|кэшб|подар|спеццен|суперцен|чек-?ап|комплекс|распродаж|дешевле|вместо)/i;
const JUNK = /(cookie|куки|©|политик|конфиденц|вакан|оферт|лиценз|войти|регистрац|корзин|whatsapp|telegram|instagram|facebook|^\+?\d[\d\s()‒-]{7,}$)/i;

export function pageLines(html: string): string[] {
  let s = html
    .replace(/<(script|style|noscript|svg|head|template)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|a|section|article|td|tr|button|span|strong|b)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&laquo;/g, '«').replace(/&raquo;/g, '»')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&[a-z]+;/gi, ' ');
  return s.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

export function extractPromos(html: string): string[] {
  const lines = pageLines(html);
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    let l = lines[i];
    if (l.length < 4 || l.length > 200 || JUNK.test(l) || !PROMO.test(l)) continue;
    // короткая строка с ценой («от 1 190 ₸») — приклеиваем к заголовку перед ней
    const prevL = i > 0 ? lines[i - 1] : '';
    if (l.length < 28 && /\d/.test(l) && /(₸|тг|тенге|%)/i.test(l) && prevL.length >= 6 && prevL.length < 120 && !JUNK.test(prevL) && !/\d\s*(₸|тг|тенге|%)/i.test(prevL)) {
      if (out[out.length - 1] === prevL) out.pop();
      l = prevL + ' — ' + l;
    }
    if (l.length < 8) continue;
    if (!out.includes(l) && !out.some(o => o.includes(l))) out.push(l);
    if (out.length >= 60) break;
  }
  return out;
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: { ...CORS, 'Access-Control-Allow-Headers': req.headers.get('access-control-request-headers') || '*' } });
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: rows, error } = await db.from('records').select('id,data,collection').in('collection', ['sources', 'promoFeed']);
  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: { ...CORS, 'Content-Type': 'application/json' } });
  const list: any[] = rows || [];
  const sources = list.filter(r => r.collection === 'sources');
  const prevOf = (id: string) => list.find(r => r.collection === 'promoFeed' && r.id === id)?.data || {};
  const now = new Date();
  let updated = 0;
  for (const s of sources) {
    const src = s.data as { name: string; url: string; comp?: string };
    const prev = prevOf(s.id) as Record<string, any>;
    const rec: Record<string, any> = { name: src.name, url: src.url, comp: src.comp || '', fetchedAt: now.toISOString() };
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 25000);
      const res = await fetch(src.url, { signal: ctl.signal, headers: { 'User-Agent': 'Mozilla/5.0 (HelixMarketingHub; monthly promo check)', 'Accept-Language': 'ru-RU,ru;q=0.9' } });
      clearTimeout(t);
      if (!res.ok) throw new Error('сайт ответил ' + res.status);
      const items = extractPromos(await res.text());
      if (!items.length) throw new Error('на странице не нашлось акций — возможно, сайт загружает их скриптом или адрес устарел');
      // «новое» считаем относительно снимка прошлого месяца
      const ageDays = prev.fetchedAt ? (now.getTime() - new Date(prev.fetchedAt).getTime()) / 864e5 : 999;
      const baseline: string[] = ageDays > 20 ? (prev.items || []) : (prev.baseline || []);
      rec.items = items;
      rec.baseline = baseline;
      rec.added = baseline.length ? items.filter(x => !baseline.includes(x)) : [];
      rec.removed = baseline.filter(x => !items.includes(x)).slice(0, 30);
      rec.error = '';
    } catch (e) {
      // данные прошлого раза не теряем
      Object.assign(rec, { items: prev.items || [], baseline: prev.baseline || [], added: prev.added || [], removed: prev.removed || [], fetchedAt: prev.fetchedAt || now.toISOString(), error: 'Не удалось обновить: ' + ((e as Error).name === 'AbortError' ? 'сайт не ответил за 25 с' : (e as Error).message), triedAt: now.toISOString() });
    }
    await db.from('records').upsert({ collection: 'promoFeed', id: s.id, data: rec, updated_at: now.toISOString() });
    if (!rec.error) updated++;
  }
  return new Response(JSON.stringify({ updated, total: sources.length }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
});
