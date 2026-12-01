// Проверява цените по линковете на всички проекти веднъж на ~ден и записва промените в price_alerts.
// Вика се всеки час от pg_cron (виж supabase/price-watch.sql), с таен ключ в заглавката x-cron-token.
// Supabase → Edge Functions → Deploy a new function → Via Editor → име: check-prices → постави този код → Deploy.
// След това в Details изключи „Verify JWT with legacy secret“ → Save (ключът x-cron-token пази функцията).
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const DUE_H = 20;          // проект се проверява, ако не е проверяван от толкова часа
const BUDGET_MS = 110_000; // колко време има едно извикване (лимитът е 150 сек)
const PARALLEL = 4;

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } });

function decode(s: string) {
  return s.replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).trim();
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

// Същото четене на цена като във fetch-product
async function priceOf(url: string): Promise<number | null> {
  let u: URL;
  try { u = new URL(String(url).trim().replace(/&amp;/g, '&')); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || /^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(u.hostname)) return null;
  for (const k of [...u.searchParams.keys()]) if (/^(utm_|_gl|gclid|gbraid|wbraid|fbclid|msclkid|_ga)/i.test(k)) u.searchParams.delete(k);
  const r = await fetch(u.toString(), {
    redirect: 'follow',
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
      'Accept-Language': 'bg-BG,bg;q=0.9,en;q=0.8',
      Accept: 'text/html,application/xhtml+xml',
    },
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) return null;
  const html = (await r.text()).slice(0, 3_000_000);
  let price: number | null = null;
  for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const p = findProduct(JSON.parse(m[1].trim()));
      let offers = p && p.offers;
      if (Array.isArray(offers)) offers = offers[0];
      if (offers) price = price ?? toNum(offers.price ?? offers.lowPrice ?? offers.priceSpecification?.price);
    } catch { /* невалиден JSON */ }
  }
  price = price ?? toNum(meta(html, 'product:price:amount') || meta(html, 'og:price:amount') || meta(html, 'price'));
  if (price == null) {
    const m = html.match(/itemprop=["']price["'][^>]*content=["']([^"']+)["']/i) || html.match(/data-price=["']([\d.,]+)["']/i);
    if (m) price = toNum(m[1]);
  }
  return price;
}

// Избраният вариант на позицията (както eff() в приложението)
function eff(it: any) {
  if (Array.isArray(it.variants) && it.variants.length) {
    const v = it.variants[Math.min(it.vi || 0, it.variants.length - 1)];
    return { ...it, ...v, name: v.name || it.name };
  }
  return it;
}

Deno.serve(async (req) => {
  const t0 = Date.now();
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const { data: cfg } = await sb.from('price_watch_cfg').select('token').eq('id', 1).maybeSingle();
  if (!cfg || !cfg.token || req.headers.get('x-cron-token') !== cfg.token) return json({ error: 'forbidden' }, 403);

  const due = Date.now() - DUE_H * 3600e3;
  const { data: states } = await sb.from('price_watch_state').select('project_id,checked_at');
  const last = new Map<string, number>((states || []).map((s: any) => [s.project_id, Date.parse(s.checked_at)]));

  let checked = 0, alerts = 0, from = 0;
  while (Date.now() - t0 < BUDGET_MS) {
    const { data: rows, error } = await sb.from('projects').select('id, items:data->items, pc:data->priceCheck, hidden:data->pricesHidden')
      .order('updated_at', { ascending: false }).range(from, from + 199);
    if (error || !rows || !rows.length) break;
    from += rows.length;
    for (const p of rows as any[]) {
      if (Date.now() - t0 > BUDGET_MS) break;
      const seen = Math.max(last.get(p.id) || 0, p.pc && p.pc.at ? Date.parse(p.pc.at) || 0 : 0);
      if (seen > due || p.hidden) continue;
      const items = (Array.isArray(p.items) ? p.items : []).filter((i: any) => i && i.watch !== false && eff(i).url);
      if (!items.length) continue;

      // базата за сравнение: цената в проекта или последната още непоказана промяна
      const { data: pend } = await sb.from('price_alerts').select('item_id,new_price').eq('project_id', p.id).eq('applied', false).order('created_at');
      const base = new Map<string, number>();
      for (const it of items) base.set(it.id, Number(eff(it).price) || 0);
      for (const a of pend || []) base.set(a.item_id, Number(a.new_price));

      let ok = 0, failed = 0, k = 0;
      const out: any[] = [];
      const worker = async () => {
        while (k < items.length) {
          const it = items[k++], e = eff(it);
          try {
            const np = await priceOf(e.url);
            if (!np) { failed++; continue; }
            ok++;
            const old = base.get(it.id) || 0;
            if (old > 0 && Math.abs(np - old) >= 0.01) out.push({ project_id: p.id, item_id: it.id, name: String(e.name || '').slice(0, 200), url: e.url, old_price: old, new_price: np });
          } catch { failed++; }
        }
      };
      await Promise.all(Array.from({ length: PARALLEL }, worker));
      if (out.length) { await sb.from('price_alerts').insert(out); alerts += out.length; }
      await sb.from('price_watch_state').upsert({ project_id: p.id, checked_at: new Date().toISOString(), ok, failed });
      checked++;
    }
    if (rows.length < 200) break;
  }
  return json({ checked, alerts, ms: Date.now() - t0 });
});
