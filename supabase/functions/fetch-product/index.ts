// Чете страница на продукт в онлайн магазин и връща име, цена и снимка.
// Supabase → Edge Functions → Deploy a new function → Via Editor → име: fetch-product → постави този код → Deploy.

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

function decode(s: string) {
  return s.replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/\s+/g, ' ').trim();
}
function meta(html: string, key: string) {
  const re1 = new RegExp(`<meta[^>]+(?:property|name|itemprop)=["']${key}["'][^>]*content=["']([^"']*)["']`, 'i');
  const re2 = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name|itemprop)=["']${key}["']`, 'i');
  const m = html.match(re1) || html.match(re2);
  return m ? decode(m[1]) : '';
}
function toNum(v: unknown): number | null {
  if (v == null) return null;
  let s = String(v).replace(/[^\d.,]/g, '');
  if (!s) return null;
  if (s.includes(',') && s.includes('.')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (s.includes(',')) s = /,\d{1,2}$/.test(s) ? s.replace(',', '.') : s.replace(/,/g, '');
  const n = parseFloat(s);
  return isFinite(n) && n > 0 ? n : null;
}
function findProduct(node: any): any {
  if (!node || typeof node !== 'object') return null;
  if (Array.isArray(node)) { for (const n of node) { const r = findProduct(n); if (r) return r; } return null; }
  const t = node['@type'];
  if (t === 'Product' || (Array.isArray(t) && t.includes('Product'))) return node;
  if (node['@graph']) return findProduct(node['@graph']);
  return null;
}

// Размери от страницата (см): първо секцията „Размери на продукта“, после общ текст или „110x67 см“.
function dims(html: string) {
  const sec = html.search(/Размери на продукта|Product dimensions|Размери/i);
  const txt = decode((sec >= 0 ? html.slice(sec, sec + 4000) : html.slice(0, 400000)).replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' '));
  const num = (re: RegExp) => { const m = txt.match(re); return m ? Math.round(parseFloat(m[1].replace(',', '.')) * (/мм|mm/i.test(m[2] || '') ? 0.1 : /\bм\b|\bm\b/i.test(m[2] || '') ? 100 : 1)) : null; };
  const L = num(/(?:Дължина|Length)\s*:?\s*([\d.,]+)\s*(см|cm|мм|mm|м|m)?/i);
  const W = num(/(?:Ширина|Широчина|Width)\s*:?\s*([\d.,]+)\s*(см|cm|мм|mm|м|m)?/i);
  const D = num(/(?:Дълбочина|Depth)\s*:?\s*([\d.,]+)\s*(см|cm|мм|mm|м|m)?/i);
  const H = num(/(?:Височина|Height)\s*:?\s*([\d.,]+)\s*(см|cm|мм|mm|м|m)?/i);
  let w: number | null = null, d: number | null = null;
  if (D && W) { w = W; d = D; } else if (L && W) { w = Math.max(L, W); d = Math.min(L, W); } else if (W) w = W;
  if (!w) {
    const m = txt.match(/(\d{2,3})\s*[x×х]\s*(\d{2,3})(?:\s*[x×х]\s*(\d{2,3}))?\s*(см|cm)/i);
    if (m) { w = +m[1]; d = +m[2]; return { w, d, h: m[3] ? +m[3] : H }; }
  }
  return { w, d, h: H };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const { url } = await req.json();
    let u: URL;
    try { u = new URL(String(url).trim().replace(/&amp;/g, '&')); } catch { return json({ error: 'Невалиден линк.' }); }
    for (const k of [...u.searchParams.keys()]) if (/^(utm_|_gl|gclid|gbraid|wbraid|fbclid|msclkid|_ga)/i.test(k)) u.searchParams.delete(k);
    if (!/^https?:$/.test(u.protocol) || /^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(u.hostname)) return json({ error: 'Невалиден линк.' });

    const r = await fetch(u.toString(), {
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
        'Accept-Language': 'bg-BG,bg;q=0.9,en;q=0.8',
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: AbortSignal.timeout(12000),
    });
    if (r.status === 403 || r.status === 401 || r.status === 429) return json({ error: 'Магазинът блокира автоматичното четене.', blocked: true });
    if (!r.ok) return json({ error: `Магазинът не отговори (${r.status}). Въведи цената ръчно.` });
    const html = (await r.text()).slice(0, 3_000_000);

    let name = '', price: number | null = null, currency = '', image = '';
    for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
      try {
        const p = findProduct(JSON.parse(m[1].trim()));
        if (p) {
          name = name || decode(p.name || '');
          const img = Array.isArray(p.image) ? p.image[0] : p.image;
          image = image || (typeof img === 'string' ? img : img?.url || '');
          let offers = p.offers;
          if (Array.isArray(offers)) offers = offers[0];
          if (offers) {
            price = price ?? toNum(offers.price ?? offers.lowPrice ?? offers.priceSpecification?.price);
            currency = currency || offers.priceCurrency || '';
          }
        }
      } catch { /* невалиден JSON */ }
    }
    name = name || meta(html, 'og:title') || decode((html.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1] || '');
    image = image || meta(html, 'og:image');
    price = price ?? toNum(meta(html, 'product:price:amount') || meta(html, 'og:price:amount') || meta(html, 'price'));
    currency = currency || meta(html, 'product:price:currency') || meta(html, 'priceCurrency');
    if (price == null) {
      const m = html.match(/itemprop=["']price["'][^>]*content=["']([^"']+)["']/i) || html.match(/data-price=["']([\d.,]+)["']/i);
      if (m) price = toNum(m[1]);
    }
    if (image && image.startsWith('/')) image = u.origin + image;
    const store = (meta(html, 'og:site_name') || u.hostname.replace(/^www\./, '')).slice(0, 40);
    return json({ name: name.slice(0, 200), price, currency, image, store, ...dims(html), url: u.toString() });
  } catch (e) {
    return json({ error: 'Не успях да прочета страницата. Въведи цената ръчно.' });
  }
});
