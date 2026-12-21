// Картинки: вместо тяжёлых data:-строк внутри записей храним ссылки на файлы в Supabase Storage.
// Так база остаётся маленькой, а картинки грузятся по одной, лениво, и кэшируются браузером.

export const isDataImg = s => typeof s === 'string' && /^data:image\/(png|jpe?g|webp|gif);base64,/.test(s);

// Есть ли в записи встроенные картинки (быстрая проверка без обхода)
export const hasDataImg = v => { try { return JSON.stringify(v).includes('"data:image/'); } catch { return false; } };

// Обходит запись и заменяет встроенные картинки результатом upload(dataUrl) (ссылкой).
// Если upload выбросил ошибку — картинка остаётся как была, а ошибка попадает в onFail.
export async function externalize(value, upload, onFail = () => {}) {
  if (isDataImg(value)) { try { return await upload(value); } catch (e) { onFail(e); return value; } }
  if (Array.isArray(value)) { const out = []; for (const v of value) out.push(await externalize(v, upload, onFail)); return out; }
  if (value && typeof value === 'object') { const out = {}; for (const [k, v] of Object.entries(value)) out[k] = await externalize(v, upload, onFail); return out; }
  return value;
}

export function dataUrlToBlob(url) {
  const [head, b64] = url.split(',');
  const type = (head.match(/^data:([^;]+)/) || [])[1] || 'image/jpeg';
  const bin = atob(b64), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return { type, bytes: u8, ext: type.split('/')[1].replace('jpeg', 'jpg') };
}
