// Връзка с данните: Supabase (акаунти, синхронизация, споделяне) или само това устройство.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js?v=2612011548';
import { uid } from './model.js?v=2612011548';

export const cloud = !!(SUPABASE_URL && SUPABASE_ANON_KEY && window.supabase);
export const sb = cloud ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } }) : null;

// ---------- Локален режим ----------
const LS = {
  get(k, def) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch { return def; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};

function errMsg(e) {
  const m = (e && (e.message || e.error_description || e.msg)) || String(e);
  if (/Invalid login credentials/i.test(m)) return 'Грешен имейл или парола.';
  if (/already registered|already exists/i.test(m)) return 'Има акаунт с този имейл. Влез с паролата си.';
  if (/Password should be at least/i.test(m)) return 'Паролата трябва да е поне 6 знака.';
  if (/Email not confirmed/i.test(m)) return 'Потвърди имейла си от писмото, което получи.';
  if (/rate limit/i.test(m)) return 'Твърде много опити. Опитай пак след малко.';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Няма връзка с интернет.';
  return m;
}
const chk = ({ data, error }) => { if (error) throw new Error(errMsg(error)); return data; };

// ---------- Акаунт ----------
export async function getUser() {
  if (!cloud) return { id: 'local', email: '', local: true };
  const { data } = await sb.auth.getSession();
  return data.session ? data.session.user : null;
}
export function onAuth(cb) { if (cloud) sb.auth.onAuthStateChange((_e, s) => cb(s ? s.user : null)); }
export async function signIn(email, password) { chk(await sb.auth.signInWithPassword({ email, password })); }
export async function signUp(email, password, name) {
  const d = chk(await sb.auth.signUp({ email, password, options: { data: { name }, emailRedirectTo: location.origin + location.pathname } }));
  return !d.session; // true = трябва потвърждение по имейл
}
export async function resetPassword(email) { chk(await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname + '#/new-password' })); }
export async function savePrefs(prefs) { if (!cloud) return; chk(await sb.auth.updateUser({ data: prefs })); }
export async function setPassword(password) { chk(await sb.auth.updateUser({ password })); }
export async function signOut() { if (cloud) await sb.auth.signOut(); }

// Защо базата отказа запис: изтекла сесия, липсващи права или изтрит проект
async function whyDenied(pid, what) {
  const { data } = await sb.auth.getSession();
  if (!data.session) return 'Излязъл си от акаунта. Влез отново, промените ти са пазени на това устройство.';
  const { data: u, error: ue } = await sb.auth.getUser();
  if (ue || !u || !u.user) return 'Сесията изтече. Презареди страницата и влез отново.';
  const { data: l } = await sb.rpc('list_my_projects');
  const m = (l || []).find((p) => p.id === pid);
  if (!m) return 'Този проект вече не е твой или е изтрит.';
  if (m.role !== 'owner' && m.role !== 'editor' && !(what === 'да коментираш' && m.role === 'commenter')) return `Нямаш права ${what} в този проект.`;
  return `Базата отказа (роля ${m.role}). Пусни отново файла supabase/fix-policies.sql в Supabase → SQL Editor.`;
}

// ---------- Проекти ----------
export async function listProjects() {
  if (!cloud) return LS.get('rp.list', []).map((p) => ({ ...p, role: 'owner' }));
  return chk(await sb.rpc('list_my_projects'));
}

export async function createProject(doc) {
  if (!cloud) {
    const id = uid();
    const list = LS.get('rp.list', []);
    list.unshift({ id, name: doc.name, updated_at: new Date().toISOString() });
    LS.set('rp.list', list); LS.set('rp.p.' + id, doc);
    return id;
  }
  const d = chk(await sb.from('projects').insert({ name: doc.name, data: doc }).select('id').single());
  return d.id;
}

// незаписани промени от отказан запис (пазят се на устройството)
export function takeUnsaved(id) { try { const v = localStorage.getItem('rp.unsaved.' + id); return v ? JSON.parse(v) : null; } catch { return null; } }
export async function loadProject(id, hidePrices) {
  if (!cloud) { const doc = LS.get('rp.p.' + id, null); if (!doc) throw new Error('Проектът не е намерен.'); return { doc, updated_at: null }; }
  if (hidePrices) { const d = chk(await sb.rpc('get_project_view', { pid: id })); return { doc: d, updated_at: null }; }
  const d = chk(await sb.from('projects').select('data,updated_at').eq('id', id).single());
  return { doc: d.data, updated_at: d.updated_at };
}

export async function saveProject(id, doc) {
  if (!cloud) {
    if (!LS.set('rp.p.' + id, doc)) throw new Error('Няма място в браузъра (снимките заемат много). Свържи акаунт в облака.');
    const list = LS.get('rp.list', []); const e = list.find((p) => p.id === id);
    if (e) { e.name = doc.name; e.updated_at = new Date().toISOString(); LS.set('rp.list', list); }
    return null;
  }
  const d = chk(await sb.from('projects').update({ name: doc.name, data: doc }).eq('id', id).select('updated_at'));
  if (!d || !d.length) { try { localStorage.setItem('rp.unsaved.' + id, JSON.stringify(doc)); } catch {} throw new Error(await whyDenied(id, 'да променяш')); }
  try { localStorage.removeItem('rp.unsaved.' + id); } catch {}
  return d[0].updated_at;
}

export async function deleteProject(id) {
  if (!cloud) { LS.set('rp.list', LS.get('rp.list', []).filter((p) => p.id !== id)); LS.del('rp.p.' + id); return; }
  chk(await sb.from('projects').delete().eq('id', id));
}
export async function leaveProject(id) { chk(await sb.rpc('leave_project', { pid: id })); }

export function subscribeProject(id, onChange) {
  if (!cloud) return () => {};
  const ch = sb.channel('p-' + id)
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'projects', filter: 'id=eq.' + id }, (p) => onChange(p.new))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'comments', filter: 'project_id=eq.' + id }, () => onChange(null, 'comments'))
    .subscribe();
  return () => sb.removeChannel(ch);
}

// ---------- Споделяне ----------
export async function createLink(pid, role, hide_prices) {
  return chk(await sb.from('share_links').insert({ project_id: pid, role, hide_prices }).select('token').single()).token;
}
export async function listLinks(pid) { return chk(await sb.from('share_links').select('*').eq('project_id', pid).eq('revoked', false).order('created_at')); }
export async function revokeLink(token) { chk(await sb.from('share_links').update({ revoked: true }).eq('token', token)); }
export async function listMembers(pid) { return chk(await sb.from('project_members').select('*').eq('project_id', pid).order('joined_at')); }
export async function updateMember(pid, user_id, patch) { chk(await sb.from('project_members').update(patch).eq('project_id', pid).eq('user_id', user_id)); }
export async function removeMember(pid, user_id) { chk(await sb.from('project_members').delete().eq('project_id', pid).eq('user_id', user_id)); }
// линк само за разглеждане, без акаунт (supabase/view-links.sql)
const missingView = (e) => (/view_links|get_public_view|schema cache|does not exist/i.test(e.message || '') ? new Error('Линковете за разглеждане още не са включени. Пусни supabase/view-links.sql в Supabase.') : e);
export async function createViewLink(pid, hide_prices) {
  try { return chk(await sb.from('view_links').insert({ project_id: pid, hide_prices }).select('token').single()).token; } catch (e) { throw missingView(e); }
}
export async function listViewLinks(pid) { try { return chk(await sb.from('view_links').select('*').eq('project_id', pid).eq('revoked', false).order('created_at')); } catch (e) { throw missingView(e); } }
export async function revokeViewLink(token) { chk(await sb.from('view_links').update({ revoked: true }).eq('token', token)); }
export async function getPublicView(tok) {
  if (!cloud) throw new Error('Линкът работи само с облака (Supabase).');
  try { return chk(await sb.rpc('get_public_view', { tok })); } catch (e) { throw missingView(e); }
}
export async function acceptShare(token) { return chk(await sb.rpc('accept_share', { tok: token })); }

// ---------- Коментари ----------
export async function listComments(pid) {
  if (!cloud) return LS.get('rp.c.' + pid, []);
  return chk(await sb.from('comments').select('*').eq('project_id', pid).order('created_at'));
}
export async function addComment(pid, item_id, body, author_name) {
  if (!cloud) { const l = LS.get('rp.c.' + pid, []); l.push({ id: uid(), item_id, body, author_name: 'Аз', created_at: new Date().toISOString(), mine: true }); LS.set('rp.c.' + pid, l); return; }
  const { error } = await sb.from('comments').insert({ project_id: pid, item_id, body, author_name });
  if (error) throw new Error(/row-level security/i.test(error.message) ? await whyDenied(pid, 'да коментираш') : errMsg(error));
}
export async function deleteComment(pid, id) {
  if (!cloud) { LS.set('rp.c.' + pid, LS.get('rp.c.' + pid, []).filter((c) => c.id !== id)); return; }
  chk(await sb.from('comments').delete().eq('id', id));
}

// ---------- Снимки ----------
export async function resizeImage(file, max = 1600, q = 0.82) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((res) => c.toBlob(res, 'image/jpeg', q));
  } finally { URL.revokeObjectURL(url); }
}
const blobToDataUrl = (b) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(b); });

export async function uploadPhoto(pid, file) {
  const blob = await resizeImage(file, cloud ? 1600 : 900, cloud ? 0.82 : 0.7);
  if (!cloud) return { src: await blobToDataUrl(blob) };
  const path = `${pid}/${uid()}.jpg`;
  chk(await sb.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg' }));
  return { path };
}
const urlCache = {};
export async function photoUrl(ph) {
  if (ph.src) return ph.src;
  if (urlCache[ph.path] && urlCache[ph.path].exp > Date.now()) return urlCache[ph.path].url;
  const d = chk(await sb.storage.from('photos').createSignedUrl(ph.path, 3600));
  urlCache[ph.path] = { url: d.signedUrl, exp: Date.now() + 3000e3 };
  return d.signedUrl;
}
export async function deletePhoto(ph) { if (cloud && ph.path) await sb.storage.from('photos').remove([ph.path]); }

// ---------- Данни от линк към магазин ----------
export function cleanUrl(url) {
  try {
    const u = new URL(String(url).trim().replace(/&amp;/g, '&'));
    for (const k of [...u.searchParams.keys()]) if (/^(utm_|_gl|gclid|gbraid|wbraid|fbclid|msclkid|_ga)/i.test(k)) u.searchParams.delete(k);
    return u.toString();
  } catch { return String(url).trim(); }
}
export async function fetchProduct(url) {
  if (!cloud) throw new Error('Взимането на данни от линк работи след свързване на облака.');
  const { data, error } = await sb.functions.invoke('fetch-product', { body: { url: cleanUrl(url) } });
  if (error) {
    const st = error.context && error.context.status;
    if (st === 404) throw new Error('Взимането от линк още не е включено (функцията fetch-product в Supabase).');
    throw new Error('Не успях да прочета страницата. Въведи цената ръчно.');
  }
  if (data && data.error) throw new Error(data.error);
  return data; // { name, price, currency, image, store }
}

// ---------- Следене на цените в облака (supabase/price-watch.sql + функцията check-prices) ----------
// Взима непоказаните промени, открити докато приложението е затворено. Ако таблиците ги няма, връща празно.
export async function takePriceAlerts(pid) {
  if (!cloud) return { rows: [], at: null };
  const [a, s] = await Promise.all([
    sb.from('price_alerts').select('*').eq('project_id', pid).eq('applied', false).order('created_at'),
    sb.from('price_watch_state').select('checked_at').eq('project_id', pid).maybeSingle(),
  ]);
  return { rows: a.error ? [] : a.data || [], at: s.error || !s.data ? null : s.data.checked_at };
}
export async function markPriceAlerts(ids) {
  if (!cloud || !ids.length) return;
  await sb.from('price_alerts').update({ applied: true }).in('id', ids);
}

// ---------- Разчитане на схема с AI ----------
export async function analyzePlan(canvas) {
  if (!cloud) throw new Error('AI разчитането работи след свързване на облака.');
  const k = Math.min(1, 1568 / Math.max(canvas.width, canvas.height));
  const c = document.createElement('canvas'); c.width = Math.round(canvas.width * k); c.height = Math.round(canvas.height * k);
  const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(canvas, 0, 0, c.width, c.height);
  const image = c.toDataURL('image/jpeg', 0.9).split(',')[1];
  const { data, error } = await sb.functions.invoke('analyze-plan', { body: { image, media_type: 'image/jpeg' } });
  if (error) {
    const st = error.context && error.context.status;
    if (st === 404) throw new Error('AI разчитането още не е включено (функцията analyze-plan в Supabase).');
    throw new Error('AI разчитането не успя. Опитай пак или очертай стаите ръчно.');
  }
  if (data && data.error) throw new Error(data.error);
  return data;
}

// ---------- Оферти от майстори по линк ----------
// Заявката е отделен текст (не целия проект). Майсторът вижда само нея и праща оферта без акаунт.
const missingOffers = (e) => /offer_requests|get_offer_request|submit_offer|schema cache|does not exist/i.test(String(e && e.message || e))
  ? new Error('Офертите още не са включени в базата. Пусни файла supabase/offers.sql в Supabase → SQL Editor.') : e;
export async function createOfferRequest(pid, title, body) {
  if (!cloud) { const tok = uid() + uid(); const all = LS.get('rp.offreq', []); all.push({ token: tok, project_id: pid, title, body, revoked: false, created_at: new Date().toISOString() }); LS.set('rp.offreq', all); return tok; }
  try { const d = chk(await sb.from('offer_requests').insert({ project_id: pid, title, body }).select('token').single()); return d.token; } catch (e) { throw missingOffers(e); }
}
export async function listOfferRequests(pid) {
  if (!cloud) { const offs = LS.get('rp.offers', []); return LS.get('rp.offreq', []).filter((r) => r.project_id === pid && !r.revoked).map((r) => ({ ...r, offers: offs.filter((o) => o.token === r.token) })); }
  try {
    const rs = chk(await sb.from('offer_requests').select('*').eq('project_id', pid).eq('revoked', false).order('created_at', { ascending: false }));
    const os = rs.length ? chk(await sb.from('offers').select('*').eq('project_id', pid).order('price')) : [];
    return rs.map((r) => ({ ...r, offers: os.filter((o) => o.token === r.token) }));
  } catch (e) { throw missingOffers(e); }
}
export async function revokeOfferRequest(tok) {
  if (!cloud) { LS.set('rp.offreq', LS.get('rp.offreq', []).map((r) => (r.token === tok ? { ...r, revoked: true } : r))); return; }
  chk(await sb.from('offer_requests').update({ revoked: true }).eq('token', tok));
}
export async function deleteOffer(id) {
  if (!cloud) { LS.set('rp.offers', LS.get('rp.offers', []).filter((o) => o.id !== id)); return; }
  chk(await sb.from('offers').delete().eq('id', id));
}
export async function getOfferRequest(tok) {
  if (!cloud) { const r = LS.get('rp.offreq', []).find((x) => x.token === tok && !x.revoked); return r ? { title: r.title, body: r.body } : null; }
  try { return chk(await sb.rpc('get_offer_request', { tok })); } catch (e) { throw missingOffers(e); }
}
export async function submitOffer(tok, o) {
  if (!cloud) { const all = LS.get('rp.offers', []); all.push({ id: uid(), token: tok, ...o, created_at: new Date().toISOString() }); LS.set('rp.offers', all); return true; }
  return chk(await sb.rpc('submit_offer', { tok, p_name: o.name, p_phone: o.phone || '', p_trade: o.trade || '', p_price: Number(o.price) || 0, p_days: o.days === '' || o.days == null ? null : Math.round(Number(o.days)), p_start: o.start_date || null, p_note: o.note || '' }));
}
