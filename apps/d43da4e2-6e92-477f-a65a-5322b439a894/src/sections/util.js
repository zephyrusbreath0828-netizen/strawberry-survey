/* ============================================================
   util.js — icons, DOM helpers, formatting, sheets, toasts
   ============================================================ */
'use strict';

const ICON_PATHS = {
  sprout: '<path d="M12 21v-8"/><path d="M12 13c0-4 3-7 8-7 0 5-3 8-8 8Z"/><path d="M12 15C12 11.5 9.5 9 5 9c0 4.5 2.5 7 7 7Z"/>',
  home: '<path d="M3 10.5 12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/>',
  scan: '<path d="M4 9V5a1 1 0 0 1 1-1h4"/><path d="M20 9V5a1 1 0 0 0-1-1h-4"/><path d="M4 15v4a1 1 0 0 0 1 1h4"/><path d="M20 15v4a1 1 0 0 1-1 1h-4"/><path d="M3 12h18"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  chart: '<path d="M3 21h18"/><path d="M6 21V11"/><path d="M11 21V4"/><path d="M16 21v-6"/><path d="M21 21v-9"/>',
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
  upload: '<path d="M12 21V9"/><path d="m7 14 5-5 5 5"/><path d="M5 3h14"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/>',
  alert: '<path d="M10.3 3.9 1.9 18a2 2 0 0 0 1.7 3h16.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  x: '<path d="M6 6l12 12"/><path d="M18 6 6 18"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  chevronRight: '<path d="m9 6 6 6-6 6"/>',
  chevronLeft: '<path d="m15 6-6 6 6 6"/>',
  plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V8a1 1 0 0 0-1-1h-3Z"/><circle cx="12" cy="13" r="3.5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
  wifi: '<path d="M5 12.5a10 10 0 0 1 14 0"/><path d="M8.5 16a5.5 5.5 0 0 1 7 0"/><path d="M12 19.5h.01"/>',
  wifiOff: '<path d="m2 2 20 20"/><path d="M8.5 16a5.5 5.5 0 0 1 7 0"/><path d="M5 12.5a10 10 0 0 1 4-2.3"/><path d="M15.5 10.7A10 10 0 0 1 19 12.5"/><path d="M12 19.5h.01"/>',
  cloud: '<path d="M17.5 19H7a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 10.5a4.25 4.25 0 0 1-.5 8.5Z"/>',
  cloudCheck: '<path d="M17.5 19H7a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 10.5a4.25 4.25 0 0 1-.5 8.5Z"/><path d="m9 14 2 2 3.5-3.5"/>',
  clipboard: '<rect x="5" y="4" width="14" height="18" rx="2"/><path d="M9 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1"/><path d="M9 10h6M9 14h6M9 18h4"/>',
  arrowRight: '<path d="M4 12h16"/><path d="m14 6 6 6-6 6"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>',
  leaf: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 3 .5 12.5-6 16a6.8 6.8 0 0 1-2 2Z"/><path d="M2 21c0-3 1.9-5.4 5-6"/>',
  flower: '<circle cx="12" cy="12" r="3"/><path d="M12 9c0-2.5 1.5-5 4-5s2 3.5-1 5"/><path d="M12 9c0-2.5-1.5-5-4-5s-2 3.5 1 5"/><path d="M15 12c2.5 0 5 1.5 5 4s-3.5 2-5-1"/><path d="M9 12c-2.5 0-5 1.5-5 4s3.5 2 5-1"/><path d="M12 15c0 2.5-1.5 5-4 5s-2-3.5 1-5"/><path d="M12 15c0 2.5 1.5 5 4 5s2-3.5-1-5"/>',
  scale: '<path d="M12 3v18"/><path d="M7 21h10"/><path d="m3 8 4-4 4 4"/><path d="M3 8a4 4 0 0 0 8 0"/><path d="m13 8 4-4 4 4"/><path d="M13 8a4 4 0 0 0 8 0"/>',
  droplet: '<path d="M12 3s6 6.5 6 10.5a6 6 0 0 1-12 0C6 9.5 12 3 12 3Z"/>',
  beaker: '<path d="M6 3h12"/><path d="M8 3v7l-4 7.5A2 2 0 0 0 5.8 21h12.4a2 2 0 0 0 1.8-3.5L16 10V3"/><path d="M7 15h10"/>',
  ruler: '<path d="m3 17 14-14 4 4L7 21Z"/><path d="m9 11 2 2M12 8l2 2M15 5l2 2"/>',
  hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
  mapPin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  trash: '<path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6"/><path d="M10 11v6M14 11v6"/>',
  filter: '<path d="M3 5h18"/><path d="M6 12h12"/><path d="M10 19h4"/>',
  sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20v.01M20 20v.01M20 17v.01M17 20v.01"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/>',
  offline: '<path d="M2 2l20 20"/><path d="M8 8a11 11 0 0 0-3 2"/><path d="M12 5a11 11 0 0 1 9 4"/><path d="M9 14a4 4 0 0 1 6 0"/><path d="M12 20h.01"/>'
};

function icon(name, cls) {
  const p = ICON_PATHS[name] || ICON_PATHS.info;
  return `<span class="icon ${cls || ''}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${p}</svg></span>`;
}
function iconSvg(name, size) {
  const p = ICON_PATHS[name] || ICON_PATHS.info;
  return `<svg viewBox="0 0 24 24" width="${size || 20}" height="${size || 20}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
}

function escapeHTML(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/* ---------- numbers & dates ---------- */
function isNum(v) { return v !== null && v !== undefined && v !== '' && !isNaN(Number(v)); }
function fmt(v, nd) {
  if (!isNum(v)) return '—';
  const n = Number(v);
  if (nd !== undefined) return n.toFixed(nd);
  if (Number.isInteger(n)) return String(n);
  const s = n.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
  return s;
}
function fmtSigned(v, nd) {
  if (!isNum(v)) return '—';
  const n = Number(v);
  const s = nd !== undefined ? Math.abs(n).toFixed(nd) : fmt(Math.abs(n));
  return (n > 0 ? '+' : n < 0 ? '−' : '±') + s;
}
function pad2(n) { return String(n).padStart(2, '0'); }
function todayISO(d) {
  const t = d || new Date();
  return `${t.getFullYear()}-${pad2(t.getMonth() + 1)}-${pad2(t.getDate())}`;
}
function parseISO(s) {
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s));
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}
function fmtDate(s) {
  const d = parseISO(s);
  if (!d) return '—';
  return `${d.getFullYear()}/${pad2(d.getMonth() + 1)}/${pad2(d.getDate())}`;
}
function fmtDateMD(s) {
  const d = parseISO(s);
  if (!d) return '—';
  return `${d.getMonth() + 1}/${d.getDate()}`;
}
function weekdayJP(s) {
  const d = parseISO(s);
  if (!d) return '';
  return '日月火水木金土'[d.getDay()];
}
function addDays(iso, n) {
  const d = parseISO(iso);
  if (!d) return null;
  d.setDate(d.getDate() + n);
  return todayISO(d);
}
function daysBetween(a, b) {
  const A = parseISO(a), B = parseISO(b);
  if (!A || !B) return null;
  return Math.round((B - A) / 86400000);
}
function fmtDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d)) return '—';
  return `${d.getFullYear()}/${pad2(d.getMonth() + 1)}/${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
function fmtTime(iso) {
  const d = iso ? new Date(iso) : null;
  if (!d || isNaN(d)) return '—';
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
function relDay(iso) {
  if (!iso) return '';
  const diff = daysBetween(todayISO(), iso);
  if (diff === 0) return '今日';
  if (diff === -1) return '昨日';
  if (diff === 1) return '明日';
  if (diff < 0) return `${Math.abs(diff)}日前`;
  return `${diff}日後`;
}
function nowISO() { return new Date().toISOString(); }

/* ---------- stats ---------- */
function mean(a) { return a.length ? a.reduce((s, v) => s + v, 0) / a.length : null; }
function sd(a) {
  if (a.length < 2) return a.length === 1 ? 0 : null;
  const m = mean(a);
  return Math.sqrt(a.reduce((s, v) => s + (v - m) * (v - m), 0) / (a.length - 1));
}
function minOf(a) { return a.length ? Math.min.apply(null, a) : null; }
function maxOf(a) { return a.length ? Math.max.apply(null, a) : null; }
function rounded(n, nd) { return n === null || n === undefined ? null : Number(Number(n).toFixed(nd === undefined ? 2 : nd)); }

/* ---------- misc ---------- */
function uid() {
  try {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  } catch (e) { /* ignore */ }
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}
function debounce(fn, ms) {
  let t;
  return function () {
    const args = arguments, ctx = this;
    clearTimeout(t);
    t = setTimeout(() => fn.apply(ctx, args), ms || 200);
  };
}
function $(sel, root) { return (root || document).querySelector(sel); }
function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

/* ---------- toast ---------- */
let _toastTimer = null;
function clearToasts() {
  clearTimeout(_toastTimer);
  const root = document.getElementById('toastRoot');
  if (root) root.innerHTML = '';
}

function toast(msg, type) {
  const root = document.getElementById('toastRoot');
  if (!root) return;
  const t = document.createElement('div');
  t.className = 'toast ' + (type || '');
  t.innerHTML = (type === 'ok' ? iconSvg('checkCircle', 18) : type === 'err' ? iconSvg('alert', 18) : iconSvg('info', 18)) +
    '<span>' + escapeHTML(msg) + '</span>';
  root.appendChild(t);
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => { t.style.opacity = '0'; t.style.transition = 'opacity .2s'; setTimeout(() => t.remove(), 220); }, 3200);
}

/* ---------- sheet ---------- */
let _sheetCloser = null;
function openSheet(opts) {
  closeSheet();
  const root = document.getElementById('sheetRoot');
  const wrap = document.createElement('div');
  wrap.className = 'sheet-backdrop';
  wrap.setAttribute('role', 'dialog');
  wrap.setAttribute('aria-modal', 'true');
  wrap.innerHTML = `<div class="sheet" tabindex="-1">
      <div class="sheet-grip"></div>
      <div class="sheet-head">
        <div class="grow">
          <div class="sheet-title">${escapeHTML(opts.title || '')}</div>
          ${opts.sub ? `<div class="sheet-sub">${escapeHTML(opts.sub)}</div>` : ''}
        </div>
        <button class="icon-btn" data-close aria-label="閉じる">${iconSvg('x', 22)}</button>
      </div>
      <div class="sheet-body">${opts.body || ''}</div>
      ${opts.footer || ''}
    </div>`;
  root.appendChild(wrap);
  const sheetEl = wrap.querySelector('.sheet');
  const close = () => { wrap.remove(); _sheetCloser = null; document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  _sheetCloser = close;
  wrap.addEventListener('click', (e) => {
    if (e.target === wrap || e.target.closest('[data-close]')) { e.preventDefault(); close(); }
  });
  document.addEventListener('keydown', onKey);
  if (opts.onMount) opts.onMount(sheetEl, close);
  setTimeout(() => sheetEl.focus({ preventScroll: true }), 30);
  return close;
}
function closeSheet() {
  if (_sheetCloser) _sheetCloser();
  const root = document.getElementById('sheetRoot');
  if (root) root.innerHTML = '';
}
function confirmSheet(o) {
  return new Promise((resolve) => {
    const close = openSheet({
      title: o.title || '確認',
      sub: o.sub,
      body: `<p class="small muted" style="line-height:1.7">${escapeHTML(o.message || '')}</p>`,
      footer: `<div class="sheet-actions">
        <button class="btn btn-secondary" data-act="no">${escapeHTML(o.cancelLabel || 'キャンセル')}</button>
        <button class="btn ${o.danger ? 'btn-danger' : 'btn-primary'}" data-act="yes">${escapeHTML(o.confirmLabel || 'OK')}</button>
      </div>`,
      onMount: (el) => {
        el.querySelector('[data-act="no"]').onclick = () => { close(); resolve(false); };
        el.querySelector('[data-act="yes"]').onclick = () => { close(); resolve(true); };
      }
    });
  });
}

/* ---------- misc UI builders ---------- */
function badge(text, cls, dot) {
  return `<span class="badge ${cls || ''}">${dot ? '<span class="dot"></span>' : ''}${escapeHTML(text)}</span>`;
}
function progressBar(pct) {
  const p = Math.max(0, Math.min(100, pct || 0));
  return `<div class="progress"><span style="width:${p}%"></span></div>`;
}
function emptyState(title, sub, iconName) {
  return `<div class="empty">
    <div class="em-icon">${iconSvg(iconName || 'leaf', 22)}</div>
    <div class="em-title">${escapeHTML(title)}</div>
    ${sub ? `<div class="em-sub">${escapeHTML(sub)}</div>` : ''}
  </div>`;
}
function optionList(items, selected, valueKey, labelKey) {
  return items.map((it) => {
    const v = it[valueKey], l = it[labelKey];
    return `<option value="${escapeHTML(v)}"${String(v) === String(selected) ? ' selected' : ''}>${escapeHTML(l)}</option>`;
  }).join('');
}
function vibrate(ms) {
  try { if (navigator.vibrate) navigator.vibrate(ms || 40); } catch (e) { /* ignore */ }
}
function beep(ok) {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = ok ? 1180 : 320;
    g.gain.value = 0.0001;
    o.connect(g); g.connect(ctx.destination);
    const t = ctx.currentTime;
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (ok ? 0.16 : 0.3));
    o.start(t); o.stop(t + (ok ? 0.18 : 0.32));
    setTimeout(() => ctx.close().catch(() => {}), 500);
  } catch (e) { /* ignore */ }
}
function applyTheme(pref) {
  const root = document.documentElement;
  let effective = pref || 'auto';
  if (effective === 'auto') {
    const dark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    effective = dark ? 'dark' : 'light';
  }
  root.setAttribute('data-theme', effective);
  const meta = document.querySelector('meta[name="theme-color"]');
  (document.querySelectorAll('meta[name="theme-color"]') || []).forEach((m) => {
    if (m.media) m.remove();
  });
  if (meta) meta.setAttribute('content', effective === 'dark' ? '#0C110E' : '#1F6B47');
}
