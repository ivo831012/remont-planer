// Общи UI неща: иконки, малки компоненти, toast.
import { html, useState, useEffect, useRef } from '../vendor/preact-htm.js';

const P = (d, extra = '') => html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" ...${extra ? { style: extra } : {}}><path d=${d} /></svg>`;
export const I = {
  logo: () => html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M4 11h7v9"/></svg>`,
  upload: () => P('M12 16V4m0 0L7 9m5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3'),
  refresh: () => P('M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6'),
  share: () => html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4"/></svg>`,
  plus: () => P('M12 5v14M5 12h14'),
  x: () => P('M6 6l12 12M18 6 6 18'),
  back: () => P('M15 5l-7 7 7 7'),
  cube: () => P('M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Zm0 0v0M4 7.5l8 4.5 8-4.5M12 12v9'),
  plan: () => html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3.5" y="3.5" width="17" height="17" rx="1.5"/><path d="M3.5 11h8v9.5M11.5 3.5V7"/></svg>`,
  list: () => P('M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01'),
  more: () => html`<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>`,
  bell: () => P('M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16Zm4 4a2 2 0 0 0 4 0'),
  ext: () => P('M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5'),
  down: () => P('M12 4v12m0 0-5-5m5 5 5-5M4 20h16'),
  rot: () => P('M4 12a8 8 0 1 0 2.3-5.7M4 5v5h5'),
  trash: () => P('M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3'),
  copy: () => P('M8 8h11v12H8zM5 16V4h11'),
  info: () => html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg>`,
  check: () => P('M5 12.5 10 17 19 7'),
  user: () => html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>`,
  out: () => P('M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3'),
  sofa: () => P('M4 11V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3M3 11h18v6H3zM5 17v2M19 17v2'),
  bolt: () => P('M13 3 5 14h6l-1 7 8-11h-6l1-7Z'),
  cam: () => html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>`,
  link: () => P('M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1'),
  sun: () => P('M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z'),
  moon: () => P('M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z'),
  edit: () => P('M4 20h4L19 9l-4-4L4 16v4Z'),
  door: () => P('M5 21V4h10v17M15 6l4 1v14M12 12h.01M3 21h18'),
  win: () => html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="4" y="4" width="16" height="16" rx="1"/><path d="M12 4v16M4 12h16"/></svg>`,
  zin: () => P('M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm9 16-4-4M8 11h6M11 8v6'),
  zout: () => P('M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm9 16-4-4M8 11h6'),
  fit: () => P('M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'),
};

let toastTimer, setToastExt;
export function toast(msg, ms = 2800) { if (setToastExt) { setToastExt(msg); clearTimeout(toastTimer); toastTimer = setTimeout(() => setToastExt(null), ms); } }
export function Toast() {
  const [m, setM] = useState(null);
  useEffect(() => { setToastExt = setM; }, []);
  return m ? html`<div class="toast" role="status">${m}</div>` : null;
}

export function Modal({ title, onClose, wide, children, footer }) {
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return html`<div class="modal-bg" onMouseDown=${(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div class=${'modal' + (wide ? ' wide' : '')} role="dialog" aria-modal="true" aria-label=${title}>
      <div class="modal-h"><h2>${title}</h2><button class="btn ghost icon sm" onClick=${onClose} aria-label="Затвори">${I.x()}</button></div>
      ${children}
      ${footer ? html`<div class="modal-f">${footer}</div>` : null}
    </div></div>`;
}

// Поле за число, което не скача по време на писане
export function NumIn({ value, onChange, step = 1, min, suf, cls = 'in', disabled, ...rest }) {
  const [v, setV] = useState(value ?? '');
  const focused = useRef(false);
  useEffect(() => { if (!focused.current) setV(value ?? ''); }, [value]);
  const commit = (s) => { const n = s === '' ? 0 : Number(String(s).replace(',', '.')); if (isFinite(n)) onChange(min != null ? Math.max(min, n) : n); };
  const inp = html`<input class=${cls} inputmode="decimal" value=${v} disabled=${disabled} ...${rest}
    onFocus=${(e) => { focused.current = true; e.target.select(); }}
    onInput=${(e) => { setV(e.target.value); commit(e.target.value); }}
    onBlur=${() => { focused.current = false; setV(value ?? ''); }} />`;
  return suf ? html`<div class="in-suf">${inp}<i>${suf}</i></div>` : inp;
}

export function TextIn({ value, onChange, cls = 'in', ...rest }) {
  const [v, setV] = useState(value ?? '');
  const focused = useRef(false);
  useEffect(() => { if (!focused.current) setV(value ?? ''); }, [value]);
  return html`<input class=${cls} value=${v} ...${rest}
    onFocus=${() => { focused.current = true; }}
    onInput=${(e) => { setV(e.target.value); onChange(e.target.value); }}
    onBlur=${() => { focused.current = false; }} />`;
}

export function Donut({ parts, size = 64 }) {
  const total = parts.reduce((s, p) => s + p.v, 0) || 1;
  const R = 26, C = 2 * Math.PI * R;
  let acc = 0;
  return html`<svg class="donut" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r=${R} fill="none" stroke="var(--sf2)" stroke-width="10"/>
    ${parts.filter((p) => p.v > 0).map((p) => { const len = (p.v / total) * C; const el = html`<circle cx="32" cy="32" r=${R} fill="none" stroke=${p.c} stroke-width="10" stroke-dasharray=${`${Math.max(0, len - 1.5)} ${C}`} stroke-dashoffset=${-acc} transform="rotate(-90 32 32)"/>`; acc += len; return el; })}
  </svg>`;
}
