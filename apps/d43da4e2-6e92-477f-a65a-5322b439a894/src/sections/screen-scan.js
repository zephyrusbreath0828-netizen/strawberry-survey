/* ============================================================
   screen-scan.js — QR scan (camera) + manual / search / recent
   ============================================================ */
'use strict';

window.SCREENS = window.SCREENS || {};

const ScanState = {
  stream: null,
  detector: null,
  timer: null,
  canvas: null,
  busy: false,
  lastCode: '',
  lastCodeAt: 0,
  torch: false,
  error: null,
  starting: false
};

function stopScan() {
  if (ScanState.timer) { clearInterval(ScanState.timer); ScanState.timer = null; }
  if (ScanState.stream) {
    ScanState.stream.getTracks().forEach((t) => { try { t.stop(); } catch (e) {} });
    ScanState.stream = null;
  }
  ScanState.detector = null;
  ScanState.busy = false;
}
window.__screenCleanup = null;

function parsePlantCode(text) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  const m = /(?:^|[^A-Z0-9])(S[\s-_]?\d{3,6})(?:[^0-9]|$)/i.exec(raw);
  if (m) return m[1].replace(/[\s_]/g, '-').toUpperCase();
  const m2 = /^([A-Z]{1,3}-?\d{3,6})$/i.exec(raw);
  if (m2) return m2[1].toUpperCase().replace(/^([A-Z]+)(\d)/, '$1-$2');
  return null;
}

SCREENS.scan = {
  live: false,
  render(params) {
    const p = params || {};
    const selected = p.selected ? App.plantById(p.selected) : null;
    const card = selected ? App.plantCard(selected) : null;
    const todayRec = selected ? App.recordForDate(selected.id, todayISO()) : null;
    const recent = (App.state.meta.recentPlants || []).map((id) => App.plantById(id)).filter(Boolean).slice(0, 6);

    const html = `
      <div class="screen-head">
        <div>
          <div class="eyebrow">STEP 1</div>
          <h1 class="screen-title">株を読み取る</h1>
          <p class="screen-desc">QRコード、または株IDの手入力・候補検索で選択します</p>
        </div>
      </div>

      ${selected && card ? renderSelectedCard(card, todayRec) : ''}

      <section class="scanner" id="scanner" style="${selected ? 'display:none' : ''}">
        <video id="scanVideo" playsinline muted autoplay></video>
        <div class="scan-overlay"><div class="scan-frame"><i></i><i></i><i></i><i></i><span class="scan-line"></span></div></div>
        <div class="scan-off" id="scanOff" hidden>
          ${iconSvg('camera', 34)}
          <p id="scanOffMsg">カメラを起動しています…</p>
        </div>
        <div class="scan-hint" id="scanHint">株ラベルのQRコードを枠内に合わせてください</div>
        <button class="icon-btn bordered" id="torchBtn" hidden aria-label="ライト" style="position:absolute;top:10px;right:10px;background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.3);color:#fff">${iconSvg('sun', 21)}</button>
      </section>

      ${!selected ? `<div class="row mt-10" style="gap:8px">
        <button class="btn btn-secondary grow" data-act="restart">${iconSvg('camera', 19)} カメラを起動</button>
        <button class="btn btn-secondary" data-act="focusManual" aria-label="手入力へ">${iconSvg('hash', 19)}</button>
      </div>` : ''}

      <section class="card mt-14" id="manualCard">
        <div class="card-head">
          <div>
            <div class="card-title">${icon('hash')} 株IDで選択</div>
            <div class="card-sub">カメラが使えないときはこちら</div>
          </div>
        </div>
        <div class="input-row">
          <input class="input mono" id="plantInput" inputmode="text" autocapitalize="characters" autocomplete="off"
            placeholder="例：S-0001" aria-label="株ID" style="font-size:18px;font-weight:700">
          <button class="btn btn-primary" id="plantGo" aria-label="株IDで決定">${iconSvg('search', 20)}</button>
        </div>
        <div class="caption faint mt-6">株IDは「S-0001」形式です。品種名・系統名でも検索できます。</div>
        <div class="chips mt-10" id="trialChips">
          <button class="chip chip-sm" data-trial="" aria-pressed="true">すべて</button>
          ${App.state.trials.map((t) => `<button class="chip chip-sm" data-trial="${escapeHTML(t.id)}" aria-pressed="false">${escapeHTML(t.cropping_type || t.id)}</button>`).join('')}
        </div>
        <div class="list mt-10" id="candidateList"></div>
      </section>

      ${recent.length ? `<section class="card tight mt-14">
        <div class="card-head" style="margin-bottom:8px"><div class="card-title" style="font-size:14px">${icon('clock')} 最近使った株</div></div>
        <div class="recent-strip">
          ${recent.map((pl) => `<button class="recent-pill" data-plant="${escapeHTML(pl.id)}">
            <span class="rp-code">${escapeHTML(pl.id)}</span>
            <span class="rp-sub">${escapeHTML(App.cultivarName(pl.cultivar_id))}</span>
          </button>`).join('')}
        </div>
      </section>` : ''}

      <p class="caption faint mt-18" style="text-align:center">読み取り後、株ID・品種・系統・前回調査日を確認してから入力へ進みます</p>
    `;

    const mount = (el) => {
      const input = el.querySelector('#plantInput');
      const list = el.querySelector('#candidateList');
      let trialFilter = '';

      function paintCandidates() {
        const q = (input.value || '').trim();
        let items = App.state.plants.filter((pl) => {
          if (trialFilter && pl.trial_id !== trialFilter) return false;
          if (!q) return true;
          const hay = [pl.id, App.cultivarName(pl.cultivar_id), App.lineName(pl.line_id), pl.plot, App.trialName(pl.trial_id)].join(' ').toLowerCase();
          return hay.indexOf(q.toLowerCase()) >= 0;
        });
        items = items.slice(0, 40);
        if (!items.length) {
          list.innerHTML = emptyState('該当する株がありません', '株IDを確認してください', 'search');
          return;
        }
        list.innerHTML = items.map((pl) => {
          const last = App.lastRecordFor(pl.id);
          return `<button class="list-item" data-plant="${escapeHTML(pl.id)}">
            <div class="li-icon mono" style="font-size:11px;font-weight:700">${escapeHTML(pl.id.replace('S-', ''))}</div>
            <div class="li-main">
              <div class="li-title"><span class="mono">${escapeHTML(pl.id)}</span> ・ ${escapeHTML(App.cultivarName(pl.cultivar_id))}</div>
              <div class="li-sub">${escapeHTML(App.lineName(pl.line_id))} ・ ${escapeHTML(pl.plot || '—')} ・ ${escapeHTML((App.trialById(pl.trial_id) || {}).cropping_type || '')}</div>
            </div>
            <div class="li-side">${last ? `前回<br>${fmtDateMD(last.survey_date)}` : '<span class="faint">未調査</span>'}</div>
          </button>`;
        }).join('');
        list.querySelectorAll('[data-plant]').forEach((b) => {
          b.onclick = () => selectPlant(b.getAttribute('data-plant'));
        });
      }

      input.addEventListener('input', debounce(paintCandidates, 120));
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); tryManual(); }
      });
      el.querySelector('#plantGo').onclick = tryManual;
      el.querySelectorAll('#trialChips [data-trial]').forEach((b) => {
        b.onclick = () => {
          trialFilter = b.getAttribute('data-trial');
          el.querySelectorAll('#trialChips [data-trial]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          paintCandidates();
        };
      });
      el.querySelectorAll('[data-plant]').forEach((b) => {
        b.onclick = () => selectPlant(b.getAttribute('data-plant'));
      });
      const restart = el.querySelector('[data-act="restart"]');
      if (restart) restart.onclick = () => startCamera(true);
      const fm = el.querySelector('[data-act="focusManual"]');
      if (fm) fm.onclick = () => { input.focus(); input.scrollIntoView({ block: 'center', behavior: 'smooth' }); };

      function tryManual() {
        const raw = (input.value || '').trim();
        if (!raw) { toast('株IDを入力してください', 'err'); input.focus(); return; }
        const code = parsePlantCode(raw) || raw.toUpperCase();
        const pl = App.plantById(code);
        if (!pl) {
          toast(`株「${raw}」は見つかりません`, 'err');
          beep(false);
          input.select();
          return;
        }
        selectPlant(pl.id);
      }

      paintCandidates();

      window.__screenCleanup = stopScan;

      if (!selected) {
        if (p.focus === 'manual') {
          const off = el.querySelector('#scanOff');
          off.hidden = false;
          off.querySelector('#scanOffMsg').textContent = '手入力モードです。下の株ID入力から選択してください。';
          setTimeout(() => { input.focus(); }, 200);
          el.querySelector('#scanHint').style.display = 'none';
        } else {
          startCamera(false);
        }
      }

      const sel = el.querySelector('[data-act="entry"]');
      if (sel) sel.onclick = () => go('entry', { plantId: selected.id, recordId: todayRec ? todayRec.id : null });
      const rescan = el.querySelector('[data-act="rescan"]');
      if (rescan) rescan.onclick = () => go('scan');
    };

    return { html: html, mount: mount };
  }
};

function renderSelectedCard(card, todayRec) {
  const p = card.plant;
  const last = card.last;
  const rows = [];
  return `
    <section class="plant-hero">
      <div class="ph-icon">${iconSvg('leaf', 27)}</div>
      <div class="grow" style="min-width:0">
        <div class="ph-code mono">${escapeHTML(p.id)}</div>
        <div class="ph-sub">${escapeHTML(App.cultivarName(p.cultivar_id))} ・ 系統 ${escapeHTML(App.lineName(p.line_id))}</div>
      </div>
      <span class="badge ${todayRec ? 'ok' : ''}" style="background:rgba(255,255,255,.18);border-color:rgba(255,255,255,.3);color:inherit">${todayRec ? '本日入力済み' : '読取OK'}</span>
    </section>

    <section class="card mt-14">
      <div class="info-grid">
        <div class="info-cell"><div class="ic-label">試験</div><div class="ic-value">${escapeHTML((card.trial || {}).cropping_type || '—')} ${escapeHTML((card.trial || {}).id || '')}</div></div>
        <div class="info-cell"><div class="ic-label">圃場区画</div><div class="ic-value">${escapeHTML(p.plot || '—')}</div></div>
        <div class="info-cell"><div class="ic-label">定植日</div><div class="ic-value num">${fmtDate(p.transplant_date)}</div></div>
        <div class="info-cell"><div class="ic-label">前回調査日</div><div class="ic-value num">${last ? fmtDate(last.survey_date) : '未調査'}</div></div>
      </div>
      <hr class="divider mt-14">
      <div class="row mt-14" style="gap:16px;flex-wrap:wrap">
        ${last ? `
          <div><div class="eyebrow">草丈</div><div class="num strong" style="font-size:19px">${fmt(last.plant_height)}<span class="caption faint"> cm</span></div></div>
          <div><div class="eyebrow">葉齢</div><div class="num strong" style="font-size:19px">${fmt(last.leaf_age)}<span class="caption faint"> 枚</span></div></div>
          <div><div class="eyebrow">SPAD値</div><div class="num strong" style="font-size:19px">${fmt(last.spad)}</div></div>
          <div><div class="eyebrow">前回ステージ</div><div class="strong" style="font-size:14px">${escapeHTML(last.growth_stage || '—')}</div></div>
        ` : `<div class="small faint">この株は初回の調査です。前回値はありません。</div>`}
      </div>
      ${todayRec ? `<div class="field-alert mt-14" style="color:var(--info);background:var(--info-soft);border-color:var(--info)">${iconSvg('info', 15)}<span>本日（${fmtDate(todayISO())}）の記録がすでにあります。保存すると上書き更新になります。</span></div>` : ''}
      <button class="btn btn-primary btn-lg btn-block mt-14" data-act="entry">
        ${iconSvg('edit', 21)} ${todayRec ? '本日の記録を開いて修正' : 'この株で調査を入力'}
      </button>
      <button class="btn btn-ghost btn-block mt-6" data-act="rescan">${iconSvg('scan', 18)} 別の株を読み取る</button>
    </section>`;
}

function selectPlant(plantId) {
  const p = App.plantById(plantId);
  if (!p) { toast('株が見つかりません', 'err'); return; }
  App.touchRecentPlant(plantId);
  vibrate(50);
  stopScan();
  Route.params = { selected: p.id };
  renderScreen();
  setTimeout(() => {
    const hero = document.querySelector('.plant-hero');
    if (hero) hero.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, 60);
}

async function startCamera(fromUser) {
  const video = document.getElementById('scanVideo');
  const off = document.getElementById('scanOff');
  const msg = document.getElementById('scanOffMsg');
  const hint = document.getElementById('scanHint');
  if (!video) return;
  if (ScanState.starting) return;
  if (ScanState.stream) return;
  ScanState.starting = true;
  ScanState.error = null;
  if (off) off.hidden = true;
  if (hint) hint.style.display = '';
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('この環境ではカメラAPIを利用できません');
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } },
      audio: false
    });
    ScanState.stream = stream;
    const sc = document.getElementById('scanner');
    if (sc) sc.classList.remove('scan-failed');
    video.srcObject = stream;
    video.setAttribute('playsinline', '');
    await video.play().catch(() => {});
    console.log('[event] camera started');

    const track = stream.getVideoTracks()[0];
    const caps = track.getCapabilities ? track.getCapabilities() : {};
    const torchBtn = document.getElementById('torchBtn');
    if (caps && caps.torch && torchBtn) {
      torchBtn.hidden = false;
      torchBtn.onclick = async () => {
        ScanState.torch = !ScanState.torch;
        try {
          await track.applyConstraints({ advanced: [{ torch: ScanState.torch }] });
          torchBtn.style.background = ScanState.torch ? 'rgba(255,255,255,.5)' : 'rgba(255,255,255,.14)';
        } catch (e) { toast('ライトを切り替えできません', 'err'); }
      };
    }

    // preferred: native BarcodeDetector
    let useNative = false;
    if ('BarcodeDetector' in window) {
      try {
        const formats = await window.BarcodeDetector.getSupportedFormats();
        if (formats.indexOf('qr_code') >= 0) {
          ScanState.detector = new window.BarcodeDetector({ formats: ['qr_code'] });
          useNative = true;
        }
      } catch (e) { useNative = false; }
    }
    const canvas = document.createElement('canvas');
    ScanState.canvas = canvas;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    ScanState.timer = setInterval(async () => {
      if (ScanState.busy || !ScanState.stream) return;
      if (video.readyState < 2) return;
      ScanState.busy = true;
      try {
        if (useNative && ScanState.detector) {
          const codes = await ScanState.detector.detect(video);
          if (codes && codes.length) onCode(codes[0].rawValue);
        } else if (window.jsQR) {
          canvas.width = video.videoWidth || 640;
          canvas.height = video.videoHeight || 480;
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const res = window.jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
          if (res && res.data) onCode(res.data);
        } else if (!window.__jsqrRequested) {
          window.__jsqrRequested = true;
          loadScript('https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js').catch(() => {
            if (msg) { off.hidden = false; msg.textContent = 'QR解析ライブラリを読み込めません。株ID入力をご利用ください。'; }
          });
        }
      } catch (e) {
        console.log('[warn] detect error', e.message);
      } finally {
        ScanState.busy = false;
      }
    }, 280);
  } catch (e) {
    console.log('[error] camera:', e.name, e.message);
    const reason = e.name === 'NotAllowedError' ? 'カメラの利用が許可されていません。ブラウザの設定でカメラを許可してください。'
      : e.name === 'NotFoundError' ? 'カメラが見つかりません。'
        : e.name === 'NotReadableError' ? 'カメラが他のアプリで使用中です。'
          : e.message || 'カメラを起動できません。';
    ScanState.error = reason;
    if (off) off.hidden = false;
    if (msg) msg.textContent = reason;
    if (hint) hint.style.display = 'none';
    const sc = document.getElementById('scanner');
    if (sc) sc.classList.add('scan-failed');
    if (fromUser) toast(reason, 'err');
  } finally {
    ScanState.starting = false;
  }
}

function onCode(raw) {
  const now = Date.now();
  if (raw === ScanState.lastCode && now - ScanState.lastCodeAt < 2500) return;
  ScanState.lastCode = raw;
  ScanState.lastCodeAt = now;
  const code = parsePlantCode(raw);
  const pl = code ? App.plantById(code) : null;
  if (!pl) {
    toast(`株IDを判別できません（${String(raw).slice(0, 24)}）`, 'err');
    beep(false);
    return;
  }
  beep(true);
  selectPlant(pl.id);
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new Error('script load failed'));
    document.head.appendChild(s);
  });
}
