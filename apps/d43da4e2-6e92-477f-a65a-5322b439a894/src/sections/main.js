/* ============================================================
   main.js — shell, router, sync panel, boot
   ============================================================ */
'use strict';

const SECTIONS = []; // the page runs itself through init()

const SCREEN_META = {
  home: { label: 'ホーム', icon: 'home' },
  scan: { label: 'QR読取', icon: 'scan' },
  entry: { label: '調査入力', icon: 'edit' },
  dashboard: { label: 'ダッシュボード', icon: 'dashboard' },
  aggregate: { label: '集計', icon: 'chart' },
  export: { label: '出力', icon: 'download' }
};
const TAB_ORDER = ['home', 'scan', 'entry', 'dashboard', 'aggregate', 'export'];

const Route = { screen: 'home', params: {} };

function go(screen, params) {
  if (window.__screenCleanup) {
    try { window.__screenCleanup(); } catch (e) { /* ignore */ }
    window.__screenCleanup = null;
  }
  Route.screen = screen;
  Route.params = params || {};
  if (typeof clearToasts === 'function') clearToasts();
  console.log('[event] navigate ->', screen);
  renderScreen();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

/* ------------------------------------------------------------
   chrome
   ------------------------------------------------------------ */
function renderChrome() {
  const meta = SCREEN_META[Route.screen] || SCREEN_META.home;
  const isEntry = Route.screen === 'entry';
  const shell = document.getElementById('shell');
  shell.setAttribute('data-screen', Route.screen);
  document.body.setAttribute('data-screen', Route.screen);

  const d = new Date();
  const dateLabel = `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日（${'日月火水木金土'[d.getDay()]}）`;
  const st = App.syncStatus();

  document.getElementById('appbar').innerHTML = `
    <div class="appbar-inner">
      ${isEntry ? `<button class="icon-btn" data-act="back" aria-label="戻る">${iconSvg('chevronLeft', 24)}</button>` : ''}
      <div class="brand">
        <div class="brand-mark">${iconSvg('sprout', 22)}</div>
        <div class="brand-text">
          <div class="brand-title">${isEntry ? '調査入力' : 'イチゴ調査'}</div>
          <div class="brand-sub">${isEntry ? (App.state.plant ? escapeHTML(App.state.plant) : '株を選択') : (meta.label === 'ホーム' ? dateLabel : meta.label)}</div>
        </div>
      </div>
      <div class="spacer"></div>
      <button class="sync-chip" data-act="sync" data-state="${st}" aria-label="同期状態：${App.syncLabel()}。タップで同期パネル">
        <span class="dot"></span><span>${escapeHTML(App.syncLabel())}</span>
      </button>
      <button class="icon-btn" data-act="theme" aria-label="表示テーマ切替">${iconSvg(themeIcon(), 21)}</button>
    </div>`;

  document.getElementById('tabbar').innerHTML = `<div class="tabbar-inner">` + TAB_ORDER.map((k) => {
    const m = SCREEN_META[k];
    const cur = Route.screen === k;
    return `<button class="tab" data-tab="${k}" ${cur ? 'aria-current="page"' : ''} aria-label="${m.label}">
      ${iconSvg(m.icon, 23)}<span>${k === 'dashboard' ? '状況' : m.label.replace('QR読取', '読取')}</span>
      ${k === 'home' && App.state.queue.length ? `<span class="tab-badge">${App.state.queue.length}</span>` : ''}
    </button>`;
  }).join('') + '</div>';

  renderOfflineBanner();

  const ab = document.getElementById('appbar');
  ab.querySelector('[data-act="sync"]').onclick = openSyncSheet;
  const back = ab.querySelector('[data-act="back"]');
  if (back) back.onclick = () => go('home');
  ab.querySelector('[data-act="theme"]').onclick = cycleTheme;
  document.querySelectorAll('[data-tab]').forEach((b) => {
    b.onclick = () => go(b.getAttribute('data-tab'));
  });
}
const SMALL_VERSION = 'Strawberry Survey v1.0';

function themeIcon() {
  const pref = App.state.meta.theme || 'auto';
  return pref === 'light' ? 'sun' : pref === 'dark' ? 'moon' : 'sliders';
}
function cycleTheme() {
  const order = ['auto', 'light', 'dark'];
  const cur = App.state.meta.theme || 'auto';
  const next = order[(order.indexOf(cur) + 1) % order.length];
  App.state.meta.theme = next;
  applyTheme(next);
  App.persistMeta();
  renderChrome();
  toast(next === 'auto' ? 'テーマ：端末設定に合わせる' : next === 'light' ? 'テーマ：ライト' : 'テーマ：ダーク', 'ok');
}

function renderOfflineBanner() {
  const el = document.getElementById('offlineBanner');
  const offline = !App.isOnline();
  const err = App.state.meta.lastSyncError;
  if (!offline && !err) { el.hidden = true; el.innerHTML = ''; return; }
  el.hidden = false;
  el.innerHTML = offline
    ? `${iconSvg('wifiOff', 17)}<span>オフライン：入力・閲覧は端末保存で継続できます${App.state.queue.length ? `（未同期 ${App.state.queue.length}件）` : ''}</span>`
    : `${iconSvg('alert', 17)}<span>同期エラー：${escapeHTML(err)}</span>`;
  el.style.background = offline ? '' : 'var(--berry-soft)';
  el.style.color = offline ? '' : 'var(--berry)';
  el.style.borderBottomColor = offline ? '' : 'var(--berry)';
}

/* ------------------------------------------------------------
   screen mount
   ------------------------------------------------------------ */
function renderScreen() {
  const meta = SCREEN_META[Route.screen] || SCREEN_META.home;
  const mod = window.SCREENS && window.SCREENS[Route.screen];
  const view = document.getElementById('view');
  renderChrome();
  if (!mod) {
    view.innerHTML = `<div class="screen">${emptyState('画面が見つかりません', meta.label)}</div>`;
    return;
  }
  try {
    const out = mod.render(Route.params) || {};
    view.innerHTML = `<div class="screen" id="screenRoot">${out.html || ''}</div>`;
    if (out.mount) out.mount(document.getElementById('screenRoot'), Route.params);
    console.log('[render]', Route.screen, 'done');
  } catch (e) {
    console.error('[error] render', Route.screen, e.message);
    view.innerHTML = `<div class="screen">${emptyState('表示中にエラーが発生しました', e.message, 'alert')}</div>`;
  }
}

let _refreshTimer = null;
function scheduleRefresh() {
  clearTimeout(_refreshTimer);
  _refreshTimer = setTimeout(() => {
    const mod = window.SCREENS && window.SCREENS[Route.screen];
    if (mod && mod.live) renderScreen();
    else renderChrome();
  }, 120);
}

/* ------------------------------------------------------------
   sync panel
   ------------------------------------------------------------ */
let _syncSheetPaint = null;

function openSyncSheet() {
  const close = openSheet({
    title: '同期とデータ保存',
    sub: '通信状態・未同期キュー・競合の扱い',
    body: `<div id="syncSheetBody"></div>`,
    onMount: (el) => {
      _syncSheetPaint = () => {
        const body = el.querySelector('#syncSheetBody');
        if (body) { body.innerHTML = syncSheetHtml(); bindSyncSheet(el, () => closeSheet()); }
      };
      _syncSheetPaint();
    }
  });
}

function storageLabel() {
  const m = App.state.meta.storageMode;
  if (m === 'indexeddb') return 'IndexedDB（端末に永続保存）';
  if (m === 'session') return 'セッション保存（タブを閉じると消えます）';
  return 'メモリ（このプレビューでは端末保存が制限）';
}

function syncSheetHtml() {
  const st = App.syncStatus();
  const q = App.state.queue;
  const meta = App.state.meta;
  const conflicts = q.filter((x) => x.conflict);
  const waiting = q.filter((x) => !x.conflict);

  return `
    <div class="sync-status" data-state="${st}">
      <div class="ss-icon">${iconSvg(st === 'synced' ? 'cloudCheck' : st === 'offline' ? 'wifiOff' : st === 'error' ? 'alert' : 'refresh', 20)}</div>
      <div class="grow">
        <div class="ss-title">${escapeHTML(App.syncLabel())}</div>
        <div class="ss-sub">最終同期：${meta.lastSyncedAt ? fmtDateTime(meta.lastSyncedAt) : '未実施（初回）'}</div>
        ${meta.lastSyncError ? `<div class="ss-sub" style="color:var(--berry);font-weight:700">${escapeHTML(meta.lastSyncError)}</div>` : ''}
      </div>
    </div>

    <div class="row mt-14" style="gap:10px">
      <button class="btn btn-primary grow" data-act="syncnow" ${!App.isOnline() || App.state.syncing || !waiting.length ? 'disabled' : ''}>
        ${iconSvg('refresh', 19)} ${App.state.syncing ? '同期中…' : `今すぐ同期（${waiting.length}件）`}
      </button>
      <button class="btn btn-secondary" data-act="pull" ${!App.isOnline() ? 'disabled' : ''} aria-label="サーバーから再取得">${iconSvg('download', 19)}</button>
    </div>

    <div class="section-label">通信のデモ</div>
    <div class="card tight flat" style="box-shadow:none">
      <div class="row" style="gap:12px">
        <div class="grow">
          <div class="small strong">通信を切断（オフライン再現）</div>
          <div class="caption faint">オンにすると通信できず、記録は端末のキューに貯まります。オフに戻すと自動で同期します。</div>
        </div>
        <label class="switch"><input type="checkbox" id="simOffline" ${meta.simulatedOffline ? 'checked' : ''} aria-label="通信を切断"><span class="track"></span></label>
      </div>
      <div class="caption faint mt-10">${App.isOnline() ? '現在：オンライン' : '現在：オフライン（端末保存モード）'}</div>
    </div>

    <div class="section-label">未同期キュー${waiting.length ? `（${waiting.length}件）` : ''}</div>
    ${waiting.length ? waiting.slice(0, 20).map((item) => {
      const rec = App.surveyById(item.id);
      const p = rec ? App.plantById(rec.plant_id) : null;
      return `<div class="queue-item">
        <div class="qi-main">
          <div class="qi-title">${escapeHTML(p ? p.id : item.id)} ・ ${escapeHTML(item.survey_date)}</div>
          <div class="qi-sub">${escapeHTML(rec ? App.cultivarName(p && p.cultivar_id) : '')}${item.error ? ' ・ ' + escapeHTML(item.error) : ''}${item.tries ? `（試行${item.tries}回）` : ''}</div>
        </div>
        <span class="badge warn"><span class="dot"></span>未同期</span>
      </div>`;
    }).join('') : emptyState('未同期の記録はありません', '保存した記録は自動で同期されます', 'cloudCheck')}

    ${conflicts.length ? `
      <div class="section-label">競合（${conflicts.length}件）</div>
      <p class="caption faint mb-10">同じ記録が別の端末で更新されています。どちらの値を残すか選んでください。</p>
      ${conflicts.map((item) => {
        const rec = App.surveyById(item.id);
        return `<div class="queue-item" style="display:block">
          <div class="row"><div class="qi-title grow">${escapeHTML(rec ? App.plantById(rec.plant_id) && App.plantById(rec.plant_id).id : item.id)} ・ ${escapeHTML(item.survey_date)}</div>${badge('競合', 'danger')}</div>
          <div class="qi-sub">端末の更新：${fmtDateTime(rec ? rec.updated_at : '')} / サーバーの更新：${fmtDateTime(item.conflict.server_updated_at)}</div>
          <div class="row mt-10" style="gap:8px">
            <button class="btn btn-sm btn-primary grow" data-conflict="local" data-id="${escapeHTML(item.id)}">この端末の値で上書き</button>
            <button class="btn btn-sm btn-secondary grow" data-conflict="server" data-id="${escapeHTML(item.id)}">サーバーの値を使う</button>
          </div>
        </div>`;
      }).join('')}` : ''}

    <div class="section-label">端末への保存</div>
    <div class="card tight flat" style="box-shadow:none">
      <div class="row" style="gap:10px;align-items:flex-start">
        <span class="icon" style="color:${meta.storageMode === 'indexeddb' ? 'var(--ok)' : 'var(--warn)'};margin-top:2px">${iconSvg(meta.storageMode === 'indexeddb' ? 'checkCircle' : 'alert', 19)}</span>
        <div class="grow">
          <div class="small strong">${escapeHTML(storageLabel())}</div>
          <div class="caption faint">${meta.storageMode === 'indexeddb'
            ? 'アプリを閉じても記録と未同期キューは端末に残ります。'
            : 'この表示環境（サンドボックス）では永続ストレージが使えないため、ページを再読み込みすると未同期データは消えます。配信中のアプリ／ホーム画面に追加したPWAでは IndexedDB に保存されます。'}</div>
        </div>
      </div>
      <div class="caption faint mt-10">PWA：${escapeHTML(App.state.pwa || '配信環境で利用可')}</div>
      <div class="caption faint">端末ID：${escapeHTML(meta.clientId || '—')} ・ 保存レコード ${App.state.surveys.length}件</div>
    </div>`;
}

function bindSyncSheet(el, close) {
  const sim = el.querySelector('#simOffline');
  if (sim) {
    sim.onchange = async () => {
      App.state.meta.simulatedOffline = sim.checked;
      await App.persistMeta();
      App.notify();
      console.log('[event] simulated offline =', sim.checked);
      if (!sim.checked) {
        await App.pull();
        await App.sync({ manual: false });
      }
      if (_syncSheetPaint) _syncSheetPaint();
    };
  }
  const sn = el.querySelector('[data-act="syncnow"]');
  if (sn) sn.onclick = async () => {
    await App.sync({ manual: true });
    if (_syncSheetPaint) _syncSheetPaint();
  };
  const pl = el.querySelector('[data-act="pull"]');
  if (pl) pl.onclick = async () => {
    toast('サーバーから再取得しています…');
    const ok = await App.pull();
    toast(ok ? '最新のデータを取得しました' : '取得に失敗しました', ok ? 'ok' : 'err');
    if (_syncSheetPaint) _syncSheetPaint();
    App.notify();
  };
  el.querySelectorAll('[data-conflict]').forEach((b) => {
    b.onclick = async () => {
      const id = b.getAttribute('data-id');
      const useLocal = b.getAttribute('data-conflict') === 'local';
      await App.resolveConflict(id, useLocal);
      if (_syncSheetPaint) _syncSheetPaint();
    };
  });
}

/* ------------------------------------------------------------
   boot
   ------------------------------------------------------------ */
async function init() {
  console.log('[init] starting');
  applyTheme('auto');
  document.getElementById('view').innerHTML = `<div class="screen">
      <div class="card" style="padding:40px 20px;text-align:center">
        <div class="skeleton" style="height:14px;width:120px;margin:0 auto 14px"></div>
        <div class="skeleton" style="height:30px;width:70%;margin:0 auto 10px"></div>
        <div class="skeleton" style="height:14px;width:50%;margin:0 auto"></div>
        <p class="small faint mt-18">端末のデータを読み込んでいます…</p>
      </div>
    </div>`;

  try {
    await App.boot();
    applyTheme(App.state.meta.theme || 'auto');

    App.state.onChange = () => {
      const mod = window.SCREENS && window.SCREENS[Route.screen];
      if (mod && mod.live) scheduleRefresh();
      else renderChrome();
      if (_syncSheetPaint) _syncSheetPaint();
    };

    window.addEventListener('online', async () => {
      console.log('[event] online');
      App.notify();
      toast('オンラインに復帰しました。同期します', 'ok');
      await App.pull();
      await App.sync();
      App.notify();
    });
    window.addEventListener('offline', () => {
      console.log('[event] offline');
      App.notify();
      toast('オフラインになりました。端末保存で継続します', 'err');
    });

    renderScreen();

    if (App.isOnline()) {
      // refresh in the background; cached data is already on screen
      App.pull().then((ok) => {
        if (ok) { App.sync(); App.notify(); }
      });
      App.sync();
    }

    registerPWA();
    console.log('[render] initial screen ready');
  } catch (e) {
    console.error('[error] boot failed:', e.message);
    document.getElementById('view').innerHTML = `<div class="screen">
        <div class="card" style="padding:30px 20px;text-align:center">
          <div class="em-icon" style="width:46px;height:46px;margin:0 auto 10px;display:grid;place-items:center;border-radius:14px;background:var(--berry-soft);color:var(--berry)">${iconSvg('alert', 22)}</div>
          <div class="strong">起動できませんでした</div>
          <p class="small muted mt-6">${escapeHTML(e.message)}</p>
          <button class="btn btn-primary mt-14" onclick="location.reload()">再読み込み</button>
        </div>
      </div>`;
  }
}

function registerPWA() {
  App.state.pwa = '未登録';
  try {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').then(() => {
        App.state.pwa = 'サービスワーカー登録済み（オフライン起動可）';
      }).catch((e) => {
        App.state.pwa = 'この表示環境では登録不可（配信時に有効）';
        console.log('[warn] sw registration skipped:', e.message);
      });
    } else {
      App.state.pwa = 'このブラウザは Service Worker 非対応';
    }
  } catch (e) {
    App.state.pwa = 'この表示環境では登録不可';
  }
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    App.state.installPrompt = e;
    App.state.pwa = 'ホーム画面に追加できます';
    renderChrome();
  });
}

window.go = go;
window.App = App;
init();
