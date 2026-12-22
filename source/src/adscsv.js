// Разбор выгрузки из Meta Ads Manager (Экспорт → CSV), русской и английской
export function parseCsv(text) {
  const s = text.replace(/^\uFEFF/, ''), first = s.split(/\r?\n/)[0];
  const sep = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows = []; let row = [], v = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { v += '"'; i++; } else q = false; } else v += c; }
    else if (c === '"') q = true;
    else if (c === sep) { row.push(v); v = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(v); v = ''; if (row.some(x => x.trim())) rows.push(row); row = []; }
    else v += c;
  }
  row.push(v); if (row.some(x => x.trim())) rows.push(row);
  return rows;
}
export function num(x) {
  let s = String(x ?? '').replace(/[\s\u00a0\u202f$₸%]/g, '');
  if (!s || s === '-' || s === '—') return 0;
  if (s.includes(',') && s.includes('.')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (s.includes(',')) s = /^\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
  const n = Number(s); return Number.isFinite(n) ? n : 0;
}
const COL = {
  name: [/^(название объявления|имя объявления|ad name)$/i],
  adId: [/^(идентификатор объявления|id объявления|ad id)$/i],
  spend: [/^(сумма затрат|потраченная сумма|расход|amount spent)/i],
  // сначала точный столбец с переписками, и только потом общий «Результаты»
  conv: [/^(?!.*(цена|стоимость|cost)).*(начат\S* переписк|переписк\S* начат|messaging conversations started)/i, /^(результаты?|results?)$/i],
  ctr: [/^ctr \((все|all)\)/i, /^ctr/i],
  imp: [/^(показы|impressions)$/i], start: [/^(начало отч|дата начала отч|reporting starts)/i], end: [/^(окончание отч|дата окончания отч|конец отч|reporting ends)/i], camp: [/^(название кампании|campaign name)$/i]
};
export function parseAds(text) {
  const rows = parseCsv(text), head = (rows[0] || []).map(h => h.trim()), ix = {};
  Object.entries(COL).forEach(([k, res]) => { ix[k] = -1; for (const re of res) { const i = head.findIndex(h => re.test(h)); if (i >= 0) { ix[k] = i; break; } } });
  if (ix.name < 0) return { error: 'В файле нет столбца «Название объявления». В Ads Manager откройте вкладку «Объявления» и экспортируйте её.' };
  if (ix.spend < 0 || ix.conv < 0) return { error: 'Не хватает столбца «' + (ix.spend < 0 ? 'Сумма затрат' : 'Результаты') + '». Добавьте его в Ads Manager и выгрузите файл ещё раз.' };
  const cur = (head[ix.spend].match(/\(([A-Z]{3})\)/) || [])[1] || '';
  const map = new Map(), at = (r, k) => (ix[k] >= 0 ? String(r[ix[k]] ?? '').trim() : ''), starts = [], ends = [];
  rows.slice(1).forEach(r => {
    const name = at(r, 'name'); if (!name) return; // строка итогов — без названия
    if (at(r, 'start')) starts.push(at(r, 'start')); if (at(r, 'end')) ends.push(at(r, 'end'));
    const adId = at(r, 'adId').replace(/\D/g, ''), k = adId || name, o = map.get(k) || { name, adId, camp: at(r, 'camp'), spend: 0, conv: 0, imp: 0, clicks: 0, ctr1: 0, n: 0 };
    const imp = num(at(r, 'imp')), ctr = num(at(r, 'ctr'));
    o.spend += num(at(r, 'spend')); o.conv += num(at(r, 'conv')); o.imp += imp; o.clicks += imp * ctr / 100; o.ctr1 = ctr; o.n++;
    map.set(k, o);
  });
  const ads = [...map.values()].filter(o => o.spend > 0).map(o => {
    const ctr = o.n === 1 ? o.ctr1 : o.imp ? o.clicks / o.imp * 100 : 0;
    return { name: o.name, adId: o.adId, camp: o.camp, spend: Math.round(o.spend * 100) / 100, conv: Math.round(o.conv), ctr: ctr ? ctr.toFixed(2) + '%' : '' };
  }).sort((a, b) => b.spend - a.spend);
  const f = d => { const m = d.match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}.${m[2]}.${m[1]}` : d; };
  return { ads, cur, convCol: head[ix.conv], from: starts.length ? f(starts.sort()[0]) : '', to: ends.length ? f(ends.sort().pop()) : '' };
}
