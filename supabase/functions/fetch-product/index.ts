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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const { url } = await req.json();
    let u: URL;
    try { u = new URL(url); } catch { return json({ error: 'Невалиден линк.' }); }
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
    return json({ name: name.slice(0, 200), price, currency, image, store });
  } catch (e) {
    return json({ error: 'Не успях да прочета страницата. Въведи цената ръчно.' });
  }
});
