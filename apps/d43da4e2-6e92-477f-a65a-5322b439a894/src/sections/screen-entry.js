/* ============================================================
   screen-entry.js — survey entry form (one section at a time)
   Local-first save: IndexedDB/memory -> sync queue -> server
   ============================================================ */
'use strict';

window.SCREENS = window.SCREENS || {};

const EntryState = {
  plantId: null,
  recordId: null,
  values: {},
  manualAvg: false,
  dirty: false,
  open: 'basic'
};

function blankEntry(plantId, record) {
  const last = App.lastRecordFor(plantId);
  const base = {};
  FORM_SECTIONS.forEach((s) => s.fields.forEach((k) => {
    if (F[k].type === 'number' || F[k].type === 'text' || F[k].type === 'date') base[k] = '';
  }));
  base.notes = '';
  // defaults AFTER clearing, otherwise they get wiped
  base.survey_date = todayISO();
  base.surveyor = App.state.meta.lastSurveyor || '';
  base.growth_stage = (last && last.growth_stage) || '生育期';
  if (record) {
    Object.keys(record).forEach((k) => {
      if (record[k] !== null && record[k] !== undefined) base[k] = record[k];
    });
    base.id = record.id;
  }
  return base;
}

SCREENS.entry = {
  live: false,
  render(params) {
    const p = params || {};
    const plant = p.plantId ? App.plantById(p.plantId) : null;

    if (!plant) {
      return {
        html: `${entryNoPlantHtml()}`,
        mount: (el) => bindNoPlant(el)
      };
    }

    if (EntryState.plantId !== plant.id) {
      EntryState.plantId = plant.id;
      EntryState.recordId = null;
      EntryState.values = null;
      EntryState.manualAvg = false;
    }
    if (p.recordId && EntryState.values && EntryState.recordId !== p.recordId) {
      EntryState.values = null;
      EntryState.manualAvg = false;
    }
    if (!EntryState.values) {
      const todayRec = p.recordId ? App.surveyById(p.recordId) : App.recordForDate(plant.id, todayISO());
      const rec = todayRec && todayRec.plant_id === plant.id ? todayRec : null;
      EntryState.recordId = rec ? rec.id : null;
      EntryState.values = blankEntry(plant.id, rec);
      EntryState.manualAvg = !!(rec && rec.avg_weight_manual);
    }
    const v = EntryState.values;
    const prev = App.prevRecordFor(plant.id, v.survey_date, EntryState.recordId);
    const last = App.lastRecordFor(plant.id);
    const editing = !!EntryState.recordId;
    const todayRec = App.recordForDate(plant.id, todayISO());

    const html = `
      <div class="screen-head">
        <div>
          <div class="eyebrow">STEP 2 ・ 調査入力</div>
          <h1 class="screen-title">${editing ? '記録を修正' : '調査を記録'}</h1>
          <p class="screen-desc">${editing ? `編集中：${fmtDate(v.survey_date)} の記録` : '1株 × 1調査日で1件。保存は端末へ即時保存します。'}</p>
        </div>
      </div>

      <section class="plant-hero" style="padding:12px 14px">
        <div class="ph-icon" style="width:44px;height:44px">${iconSvg('leaf', 24)}</div>
        <div class="grow" style="min-width:0">
          <div class="ph-code mono" style="font-size:21px">${escapeHTML(plant.id)}</div>
          <div class="ph-sub">${escapeHTML(App.cultivarName(plant.cultivar_id))} ・ 系統 ${escapeHTML(App.lineName(plant.line_id))} ・ ${escapeHTML(plant.plot || '—')}</div>
        </div>
        <button class="btn btn-sm ph-scan" data-act="changePlant">${iconSvg('scan', 17)} 変更</button>
      </section>

      <div class="row mt-10" style="gap:6px;justify-content:space-between">
        <div class="caption faint">前回調査：${last ? fmtDate(last.survey_date) + '（' + relDay(last.survey_date) + '）' : 'なし'}</div>
        ${todayRec && !editing ? badge('本日入力済み', 'warn') : ''}
      </div>

      ${p.recordId && !editing ? '' : ''}

      <div class="sec-jump mt-14" id="secJump">
        ${FORM_SECTIONS.map((s) => `<button class="chip chip-sm" data-jump="${s.key}" aria-pressed="${EntryState.open === s.key}"><b class="mono" style="font-weight:600;opacity:.6">${s.no}</b> ${escapeHTML(s.title)}</button>`).join('')}
      </div>

      <div id="formSections" class="mt-10">
        ${FORM_SECTIONS.map((s) => renderSection(s, v, prev)).join('')}
      </div>

      <p class="caption faint mt-18" style="text-align:center">前回値は同一株の直近記録（${prev ? fmtDate(prev.survey_date) : '該当なし'}）との比較です。<br>数値はテンキーで入力できます。</p>

      <div class="savebar">
        <div class="savebar-inner">
          <div class="sb-status" data-sb-status></div>
          <button class="btn btn-primary btn-lg grow" data-act="save">保存する</button>
        </div>
      </div>
    `;

    return {
      html: html,
      mount: (el) => bindEntry(el, plant, prev)
    };
  }
};

/* ---------------- no plant selected ---------------- */
function entryNoPlantHtml() {
  const recent = (App.state.meta.recentPlants || []).map((id) => App.plantById(id)).filter(Boolean).slice(0, 5);
  return `
    <div class="screen-head">
      <div>
        <div class="eyebrow">STEP 2 ・ 調査入力</div>
        <h1 class="screen-title">株を選んでください</h1>
        <p class="screen-desc">QR読取、または株IDの選択からはじめます</p>
      </div>
    </div>
    <div class="action-grid">
      <button class="quick-action accent" data-act="scan">
        <span class="qa-icon">${iconSvg('scan', 24)}</span>
        <span class="grow"><span class="qa-title" style="display:block">QRで読む</span><span class="qa-sub">カメラで株ラベルをスキャン</span></span>
      </button>
      <button class="quick-action" data-act="pick">
        <span class="qa-icon">${iconSvg('list', 24)}</span>
        <span class="grow"><span class="qa-title" style="display:block">一覧から選ぶ</span><span class="qa-sub">${App.state.plants.length}株を検索</span></span>
      </button>
    </div>
    ${recent.length ? `<section class="card mt-14">
      <div class="card-head" style="margin-bottom:8px"><div class="card-title" style="font-size:14px">${icon('clock')} 最近使った株</div></div>
      <div class="list">${recent.map((pl) => `<button class="list-item" data-plant="${escapeHTML(pl.id)}">
        <div class="li-icon mono" style="font-size:11px;font-weight:700">${escapeHTML(pl.id.replace('S-', ''))}</div>
        <div class="li-main"><div class="li-title"><span class="mono">${escapeHTML(pl.id)}</span></div><div class="li-sub">${escapeHTML(App.cultivarName(pl.cultivar_id))} ・ ${escapeHTML(App.lineName(pl.line_id))}</div></div>
        ${iconSvg('chevronRight', 18)}
      </button>`).join('')}</div>
    </section>` : ''}
    <section class="card mt-14" id="pickCard">
      <div class="card-head"><div><div class="card-title">${icon('hash')} 株IDで選択</div><div class="card-sub">S-0001 形式・品種名でも検索できます</div></div></div>
      <input class="input mono" id="pickInput" placeholder="例：S-0001" style="font-size:18px;font-weight:700">
      <div class="list mt-10" id="pickList"></div>
    </section>`;
}
function bindNoPlant(el) {
  el.querySelector('[data-act="scan"]').onclick = () => go('scan');
  el.querySelector('[data-act="pick"]').onclick = () => {
    const i = el.querySelector('#pickInput');
    i.focus(); i.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  const input = el.querySelector('#pickInput');
  const list = el.querySelector('#pickList');
  const paint = () => {
    const q = (input.value || '').trim().toLowerCase();
    const items = App.state.plants.filter((pl) => !q || [pl.id, App.cultivarName(pl.cultivar_id), App.lineName(pl.line_id)].join(' ').toLowerCase().indexOf(q) >= 0).slice(0, 30);
    list.innerHTML = items.length ? items.map((pl) => `<button class="list-item" data-plant="${escapeHTML(pl.id)}">
        <div class="li-icon mono" style="font-size:11px;font-weight:700">${escapeHTML(pl.id.replace('S-', ''))}</div>
        <div class="li-main"><div class="li-title"><span class="mono">${escapeHTML(pl.id)}</span> ・ ${escapeHTML(App.cultivarName(pl.cultivar_id))}</div><div class="li-sub">${escapeHTML(App.lineName(pl.line_id))}</div></div>
        ${iconSvg('chevronRight', 18)}
      </button>`).join('') : emptyState('該当なし', '株IDを確認してください', 'search');
    list.querySelectorAll('[data-plant]').forEach((b) => { b.onclick = () => go('entry', { plantId: b.getAttribute('data-plant') }); });
  };
  input.addEventListener('input', debounce(paint, 100));
  paint();
  el.querySelectorAll('[data-plant]').forEach((b) => { b.onclick = () => go('entry', { plantId: b.getAttribute('data-plant') }); });
}

/* ---------------- section / field rendering ---------------- */
function renderSection(sec, values, prev) {
  const filled = sec.fields.filter((k) => isFilled(k, values[k])).length;
  const reqCount = sec.fields.filter((k) => F[k].required).length;
  const reqFilled = sec.fields.filter((k) => F[k].required && isFilled(k, values[k])).length;
  const open = EntryState.open === sec.key;
  return `<details class="sec ${reqCount && reqFilled === reqCount ? 'done' : ''}" data-sec="${sec.key}" ${open ? 'open' : ''}>
    <summary class="summary">
      <span class="sec-no">${sec.no}</span>
      <span class="sec-title">${escapeHTML(sec.title)}<span class="caption faint" style="display:block;font-weight:500">${escapeHTML(sec.desc)}</span></span>
      <span class="sec-meta" data-meta="${sec.key}">${reqCount ? `必須 ${reqFilled}/${reqCount}` : `${filled}項目`}</span>
      <span class="sec-chev">${iconSvg('chevronDown', 20)}</span>
    </summary>
    <div class="sec-body">
      ${sec.fields.map((k) => renderField(k, values, prev)).join('')}
      <button class="btn btn-secondary btn-block mt-10" data-next="${sec.key}">${iconSvg('chevronRight', 18)} 次のセクションへ</button>
    </div>
  </details>`;
}

function isFilled(key, val) {
  if (key === 'notes') return true;
  return val !== '' && val !== null && val !== undefined;
}

function renderField(key, values, prev) {
  const f = F[key];
  const val = values[key] === undefined || values[key] === null ? '' : values[key];
  const prevVal = prev ? prev[key] : null;
  const req = f.required ? '<span class="req">必須</span>' : '<span class="opt">任意</span>';

  if (f.type === 'date') {
    return `<div class="field" data-field="${key}">
      <div class="field-label">${escapeHTML(f.label)} ${req}</div>
      <input class="input num" type="date" data-key="${key}" value="${escapeHTML(String(val).slice(0, 10))}" aria-label="${escapeHTML(f.label)}">
      ${f.hint ? `<div class="field-hint">${escapeHTML(f.hint)}</div>` : ''}
    </div>`;
  }
  if (f.type === 'text') {
    return `<div class="field" data-field="${key}">
      <div class="field-label">${escapeHTML(f.label)} ${req}</div>
      <input class="input" type="text" data-key="${key}" value="${escapeHTML(val)}" placeholder="${escapeHTML(f.placeholder || '')}" autocomplete="off" aria-label="${escapeHTML(f.label)}">
      ${f.hint ? `<div class="field-hint">${escapeHTML(f.hint)}</div>` : ''}
    </div>`;
  }
  if (f.type === 'textarea') {
    return `<div class="field" data-field="${key}">
      <div class="field-label">${escapeHTML(f.label)} ${req}</div>
      <textarea class="input" data-key="${key}" placeholder="病害虫・気象・作業メモなど" aria-label="${escapeHTML(f.label)}">${escapeHTML(val)}</textarea>
      ${f.hint ? `<div class="field-hint">${escapeHTML(f.hint)}</div>` : ''}
    </div>`;
  }
  if (f.type === 'select') {
    return `<div class="field" data-field="${key}">
      <div class="field-label">${escapeHTML(f.label)} ${req}</div>
      <div class="chips" data-stage-group>
        ${f.options.map((o) => `<button class="chip" type="button" data-opt="${escapeHTML(o)}" aria-pressed="${val === o}">${escapeHTML(o)}</button>`).join('')}
      </div>
      ${f.hint ? `<div class="field-hint">${escapeHTML(f.hint)}</div>` : ''}
    </div>`;
  }

  /* numeric */
  const prevNum = isNum(prevVal) ? Number(prevVal) : null;
  const valNum = isNum(val) ? Number(val) : null;
  let deltaHtml = '';
  if (prevNum !== null && valNum !== null) {
    const d = valNum - prevNum;
    const pct = prevNum !== 0 ? (d / prevNum) * 100 : null;
    deltaHtml = `<b class="delta ${d > 0 ? 'up' : d < 0 ? 'down' : 'same'}">${fmtSigned(d, f.dec)}${pct === null ? '' : ` (${fmtSigned(pct, 1)}%)`}</b>`;
  }
  const isAuto = key === 'avg_fruit_weight';
  return `<div class="field" data-field="${key}">
    <div class="field-label">${escapeHTML(f.label)} ${req}${isAuto ? `<span class="badge ${EntryState.manualAvg ? 'warn' : 'info'}" style="margin-left:2px" data-avg-badge>${EntryState.manualAvg ? '手修正' : '自動'}</span>` : ''}</div>
    <div class="input-row">
      <button class="stepper" type="button" data-step="${key}:-1" aria-label="${escapeHTML(f.label)}を減らす">−</button>
      <div class="val-wrap" data-wrap="${key}">
        <input class="val-input" type="text" inputmode="decimal" data-key="${key}" value="${escapeHTML(fmt(val, val === '' ? undefined : f.dec))}" aria-label="${escapeHTML(f.label)}" autocomplete="off">
        ${f.unit ? `<span class="val-unit">${escapeHTML(f.unit)}</span>` : ''}
      </div>
      <button class="stepper" type="button" data-step="${key}:1" aria-label="${escapeHTML(f.label)}を増やす">＋</button>
    </div>
    <div class="field-note">
      <span class="prev-info">${prevNum !== null ? `前回 ${fmt(prevNum, f.dec)}${f.unit || ''} ${deltaHtml}` : '<span class="faint">前回値なし</span>'}</span>
      <span class="faint">許容 ${fmt(f.min)}〜${fmt(f.max)}${f.unit || ''}</span>
    </div>
    ${isAuto ? `<button class="btn btn-sm btn-ghost mt-6" type="button" data-autoavg ${EntryState.manualAvg ? '' : 'hidden'}>${iconSvg('refresh', 15)} 自動計算に戻す</button>` : ''}
    <div class="field-alert" data-alert="${key}" hidden></div>
    ${f.hint ? `<div class="field-hint">${escapeHTML(f.hint)}</div>` : ''}
  </div>`;
}

/* ---------------- binding ---------------- */
function bindEntry(el, plant, prev) {
  App.state.plant = plant.id;
  renderChrome();

  const v = EntryState.values;

  el.querySelector('[data-act="changePlant"]').onclick = () => {
    EntryState.values = null; EntryState.plantId = null; EntryState.recordId = null;
    go('scan');
  };

  /* accordion: one open at a time */
  el.querySelectorAll('details.sec').forEach((d) => {
    d.addEventListener('toggle', () => {
      if (!d.open) return;
      EntryState.open = d.getAttribute('data-sec');
      el.querySelectorAll('details.sec').forEach((o) => { if (o !== d) o.open = false; });
      el.querySelectorAll('[data-jump]').forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-jump') === EntryState.open)));
    });
  });
  el.querySelectorAll('[data-jump]').forEach((b) => {
    b.onclick = () => {
      const key = b.getAttribute('data-jump');
      const d = el.querySelector(`details[data-sec="${key}"]`);
      if (!d) return;
      d.open = true;
      EntryState.open = key;
      d.scrollIntoView({ block: 'start', behavior: 'smooth' });
    };
  });
  el.querySelectorAll('[data-next]').forEach((b) => {
    b.onclick = () => {
      const idx = FORM_SECTIONS.findIndex((s) => s.key === b.getAttribute('data-next'));
      const next = FORM_SECTIONS[idx + 1];
      if (!next) { el.querySelector('[data-act="save"]').scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
      const d = el.querySelector(`details[data-sec="${next.key}"]`);
      if (d) { d.open = true; EntryState.open = next.key; d.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
    };
  });

  /* inputs */
  const updateField = (key, raw) => {
    v[key] = raw;
    EntryState.dirty = true;
    if (key === 'avg_fruit_weight') {
      EntryState.manualAvg = true;
      const badgeEl = el.querySelector('[data-avg-badge]');
      if (badgeEl) { badgeEl.textContent = '手修正'; badgeEl.className = 'badge warn'; }
      const ab = el.querySelector('[data-autoavg]');
      if (ab) ab.hidden = false;
    }
    if (key === 'total_yield' || key === 'fruit_count') recalcAvg(el);
    validateOne(el, key, prev);
    updateSectionMeta(el);
    updateSaveBar(el, prev);
  };

  el.querySelectorAll('input[data-key], textarea[data-key]').forEach((inp) => {
    const key = inp.getAttribute('data-key');
    const def = F[key];
    inp.addEventListener('input', () => {
      let val = inp.value;
      if (def.type === 'number') val = normalizeNumeric(val);
      updateField(key, val);
      if (def.type === 'number') validateOne(el, key, prev);
    });
    inp.addEventListener('blur', () => {
      if (def.type === 'number' && inp.value !== '') {
        const n = Number(normalizeNumeric(inp.value));
        if (!isNaN(n)) inp.value = fmt(n, def.dec);
      }
    });
  });

  /* survey date changes -> previous record changes -> re-render */
  const dateInput = el.querySelector('input[data-key="survey_date"]');
  if (dateInput) {
    dateInput.addEventListener('change', () => {
      v.survey_date = dateInput.value;
      const prev2 = App.prevRecordFor(plant.id, v.survey_date, EntryState.recordId);
      const keepOpen = EntryState.open;
      const out = SCREENS.entry.render({ plantId: plant.id });
      document.getElementById('view').innerHTML = `<div class="screen" id="screenRoot">${out.html}</div>`;
      EntryState.open = keepOpen;
      out.mount(document.getElementById('screenRoot'), { plantId: plant.id });
    });
  }

  /* steppers */
  el.querySelectorAll('[data-step]').forEach((b) => {
    b.onclick = () => {
      const parts = b.getAttribute('data-step').split(':');
      const key = parts[0], dir = Number(parts[1]);
      const def = F[key];
      const cur = isNum(v[key]) ? Number(v[key]) : (isNum(prev && prev[key]) ? Number(prev[key]) : (def.min || 0));
      let next = cur + dir * def.step;
      if (def.min !== undefined) next = Math.max(def.min, next);
      if (def.max !== undefined) next = Math.min(def.max, next);
      next = Number(next.toFixed(def.dec));
      v[key] = next;
      EntryState.dirty = true;
      if (key === 'avg_fruit_weight') EntryState.manualAvg = true;
      const inp = el.querySelector(`input[data-key="${key}"]`);
      if (inp) inp.value = fmt(next, def.dec);
      if (key === 'total_yield' || key === 'fruit_count') recalcAvg(el);
      validateOne(el, key, prev);
      updateSectionMeta(el);
      updateSaveBar(el, prev);
      vibrate(15);
    };
  });

  /* stage chips */
  el.querySelectorAll('[data-opt]').forEach((b) => {
    b.onclick = () => {
      const key = 'growth_stage';
      v[key] = b.getAttribute('data-opt');
      el.querySelectorAll('[data-opt]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      EntryState.dirty = true;
      updateSectionMeta(el);
      updateSaveBar(el, prev);
    };
  });

  /* restore auto average */
  const autoBtn = el.querySelector('[data-autoavg]');
  if (autoBtn) autoBtn.onclick = () => {
    EntryState.manualAvg = false;
    v.avg_weight_manual = false;
    recalcAvg(el, true);
    const badgeEl = el.querySelector('[data-avg-badge]');
    if (badgeEl) { badgeEl.textContent = '自動'; badgeEl.className = 'badge info'; }
    autoBtn.hidden = true;
    vibrate(20);
  };

  /* save */
  const saveBtn = el.querySelector('[data-act="save"]');
  if (saveBtn) saveBtn.onclick = () => attemptSave(el, plant, prev);

  /* reset states that are per-record */
  if (EntryState.manualAvg) v.avg_weight_manual = true;

  FORM_SECTIONS.forEach((s) => s.fields.forEach((k) => {
    if (F[k].type === 'number') validateOne(el, k, prev);
  }));
  recalcAvg(el);
  updateSectionMeta(el);
  updateSaveBar(el, prev);

  // keep the save bar attached to the viewport
  document.body.classList.add('entry-mode');
}

function normalizeNumeric(raw) {
  if (raw === null || raw === undefined) return '';
  let s = String(raw).replace(/[，、]/g, ',').replace(/。/g, '.').replace(/[^\d.\-]/g, '');
  if (s.indexOf('.') !== s.lastIndexOf('.')) s = s.slice(0, s.lastIndexOf('.'));
  return s;
}

function recalcAvg(el, force) {
  const v = EntryState.values;
  if (EntryState.manualAvg && !force) return;
  const total = Number(v.total_yield);
  const count = Number(v.fruit_count);
  const inp = el.querySelector('input[data-key="avg_fruit_weight"]');
  if (!inp) return;
  if (isNum(v.total_yield) && isNum(v.fruit_count) && count > 0) {
    const avg = total / count;
    v.avg_fruit_weight = Number(avg.toFixed(2));
    inp.value = fmt(v.avg_fruit_weight, 2);
  } else if (force) {
    v.avg_fruit_weight = '';
    inp.value = '';
  }
}

function validateOne(el, key, prev) {
  const def = F[key];
  if (!def || def.type !== 'number') return;
  const wrap = el.querySelector(`[data-wrap="${key}"]`);
  const alertEl = el.querySelector(`[data-alert="${key}"]`);
  if (!wrap || !alertEl) return;
  const val = EntryState.values[key];
  wrap.classList.remove('warn', 'invalid');
  alertEl.hidden = true;
  alertEl.className = 'field-alert';
  if (val === '' || val === null || val === undefined) return;

  // hard rule: marketable yield cannot exceed total yield
  if (key === 'marketable_yield' && isNum(EntryState.values.total_yield) && Number(val) > Number(EntryState.values.total_yield)) {
    wrap.classList.add('invalid');
    alertEl.hidden = false;
    alertEl.classList.add('danger');
    alertEl.innerHTML = iconSvg('alert', 15) + `<span>商品果収量が総収量（${fmt(EntryState.values.total_yield)} g）を超えています。修正してください。</span>`;
    return;
  }
  if (key === 'total_yield' && isNum(EntryState.values.marketable_yield) && Number(EntryState.values.marketable_yield) > Number(val)) {
    wrap.classList.add('invalid');
    alertEl.hidden = false;
    alertEl.classList.add('danger');
    alertEl.innerHTML = iconSvg('alert', 15) + `<span>総収量が商品果収量（${fmt(EntryState.values.marketable_yield)} g）を下回っています。</span>`;
    return;
  }

  const range = rangeIssue(def, val);
  const dev = deviationIssue(def, val, prev ? prev[key] : null);
  if (range || dev) {
    wrap.classList.add('warn');
    alertEl.hidden = false;
    alertEl.innerHTML = iconSvg('alert', 15) + `<span>${escapeHTML((range ? range.text : '') + (range && dev ? '／' : '') + (dev ? dev.text : ''))}</span>`;
  }
}

function updateSectionMeta(el) {
  FORM_SECTIONS.forEach((sec) => {
    const meta = el.querySelector(`[data-meta="${sec.key}"]`);
    if (!meta) return;
    const reqCount = sec.fields.filter((k) => F[k].required).length;
    const reqFilled = sec.fields.filter((k) => F[k].required && isFilled(k, EntryState.values[k])).length;
    meta.textContent = reqCount ? `必須 ${reqFilled}/${reqCount}` : `${sec.fields.filter((k) => isFilled(k, EntryState.values[k])).length}項目`;
    const det = el.querySelector(`details[data-sec="${sec.key}"]`);
    if (det) det.classList.toggle('done', reqCount > 0 && reqFilled === reqCount);
  });
}

function requiredFields() {
  const req = ['survey_date', 'surveyor', 'growth_stage'].concat(CORE_GROWTH);
  return req.map((k) => ({ key: k, label: F[k].label, unit: F[k].unit || '', val: EntryState.values[k] }))
    .filter((x) => !isFilled(x.key, x.val) || String(x.val).trim() === '');
}

function collectIssues(prev) {
  const issues = [];
  NUMERIC_KEYS.forEach((k) => {
    const def = F[k];
    const val = EntryState.values[k];
    if (!isNum(val)) return;
    const r = rangeIssue(def, val);
    const d = deviationIssue(def, val, prev ? prev[k] : null);
    if (r || d) issues.push({ key: k, label: def.label, text: [r && r.text, d && d.text].filter(Boolean).join('／') });
  });
  return issues;
}

function hardErrors() {
  const v = EntryState.values;
  const errs = [];
  if (isNum(v.marketable_yield) && isNum(v.total_yield) && Number(v.marketable_yield) > Number(v.total_yield)) {
    errs.push('商品果収量が総収量を超えています');
  }
  if (isNum(v.marketable_count) && isNum(v.fruit_count) && Number(v.marketable_count) > Number(v.fruit_count)) {
    errs.push('商品果数が果実数を超えています');
  }
  return errs;
}

function updateSaveBar(el, prev) {
  const bar = el.querySelector('[data-sb-status]');
  if (!bar) return;
  const req = requiredFields();
  const issues = collectIssues(prev);
  const hard = hardErrors();
  const totalReq = 3 + CORE_GROWTH.length;
  const filled = totalReq - req.length;
  bar.innerHTML = `<b>必須 ${filled}/${totalReq}</b><br>${hard.length ? `<span style="color:var(--berry);font-weight:700">${hard.length}件の矛盾</span>` : req.length ? `未入力 ${req.length}件` : issues.length ? `要確認 ${issues.length}件` : '入力OK'}`;
}

function attemptSave(el, plant, prev) {
  const req = requiredFields();
  const issues = collectIssues(prev);
  const hard = hardErrors();

  if (!req.length && !issues.length && !hard.length) { doSave(el, plant); return; }

  const body = `
    ${hard.length ? `<div class="warn-box danger mb-14">${hard.map((h) => `<div class="wb-line">${iconSvg('alert', 16)}<span>${escapeHTML(h)}</span></div>`).join('')}<div class="caption mt-6">矛盾した数値は保存できません。修正してください。</div></div>` : ''}
    ${req.length ? `<div class="warn-box mb-14">
      <div class="wb-title">未入力の必須項目（${req.length}件）</div>
      ${req.map((r) => `<div class="wb-line">${iconSvg('info', 15)}<span>${escapeHTML(r.label)}</span></div>`).join('')}
    </div>` : ''}
    ${issues.length ? `<div class="warn-box mb-14">
      <div class="wb-title">値の確認（${issues.length}件）</div>
      ${issues.map((r) => `<div class="wb-line">${iconSvg('alert', 15)}<span><b>${escapeHTML(r.label)}</b>：${escapeHTML(r.text)}</span></div>`).join('')}
      <div class="caption mt-6">現場の実測値であれば、そのまま保存できます。</div>
    </div>` : ''}
    <p class="small muted">未入力のまま保存すると「欠測」として記録されます。集計・欠測率に反映されます。</p>`;

  openSheet({
    title: hard.length ? '保存前に修正が必要です' : '保存前の確認',
    sub: `${plant.id} ・ ${fmtDate(EntryState.values.survey_date)}`,
    body: body,
    footer: `<div class="sheet-actions">
      <button class="btn btn-secondary" data-act="back">戻って修正</button>
      ${hard.length ? '' : `<button class="btn btn-primary" data-act="go">${iconSvg('check', 19)} 保存を続ける</button>`}
    </div>`,
    onMount: (sheetEl, close) => {
      sheetEl.querySelector('[data-act="back"]').onclick = () => {
        close();
        const target = req.length ? 'basic' : 'growth';
        const d = el.querySelector(`details[data-sec="${target}"]`);
        if (d) { d.open = true; EntryState.open = target; d.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
      };
      const goBtn = sheetEl.querySelector('[data-act="go"]');
      if (goBtn) goBtn.onclick = async () => { close(); await doSave(el, plant); };
    }
  });
}

async function doSave(el, plant) {
  const v = Object.assign({}, EntryState.values);
  const idKey = EntryState.recordId;
  // defensive: keep the auto-calculated average even if the field was never touched
  if (!EntryState.manualAvg) {
    const tc = Number(v.fruit_count), ty = Number(v.total_yield);
    if (isNum(v.fruit_count) && isNum(v.total_yield) && tc > 0) {
      v.avg_fruit_weight = Number((ty / tc).toFixed(2));
    }
  }
  if (idKey) v.id = idKey;
  ['leaf_age', 'attached_leaves', 'plant_height', 'canopy_height', 'petiole_length', 'petiole_diameter',
    'leaflet_length', 'leaflet_width', 'crown_diameter', 'spad', 'flower_count', 'fruit_set_count',
    'fruit_count', 'total_yield', 'marketable_count', 'marketable_yield', 'avg_fruit_weight',
    'brix', 'dry_matter'].forEach((k) => { v[k] = numOrNull(v[k]); });
  v.avg_weight_manual = !!EntryState.manualAvg;
  v.notes = v.notes || null;
  v.growth_stage = v.growth_stage || null;

  if (!String(v.surveyor || '').trim()) v.surveyor = '—';

  try {
    const rec = await App.saveRecord(v, plant.id);
    EntryState.recordId = rec.id;
    EntryState.values = blankEntry(plant.id, rec);
    EntryState.dirty = false;
    App.state.meta.lastSurveyor = rec.surveyor;
    const list = (App.state.meta.surveyors || []).filter((s) => s !== rec.surveyor);
    list.unshift(rec.surveyor);
    App.state.meta.surveyors = list.slice(0, 5);
    await App.persistMeta();
    beep(true); vibrate(70);
    showSaveResult(rec, plant);
    console.log('[event] record saved locally', rec.id);
  } catch (e) {
    console.error('[error] save failed:', e.message);
    toast('保存に失敗しました。もう一度お試しください', 'err');
  }
}

function showSaveResult(rec, plant) {
  const pending = App.state.queue.length;
  const st = App.syncStatus();
  openSheet({
    title: '保存しました',
    sub: `${plant.id} ・ ${fmtDate(rec.survey_date)}`,
    body: `
      <div class="save-result">
        <div class="sr-check">${iconSvg('check', 30)}</div>
        <div class="sr-title">端末に保存しました</div>
        <div class="sr-sub">記録ID：${escapeHTML(rec.id.slice(0, 18))}…</div>
      </div>
      <div class="sync-status mt-14" data-state="${st}" style="margin-top:14px">
        <div class="ss-icon">${iconSvg(st === 'synced' ? 'cloudCheck' : st === 'offline' ? 'wifiOff' : 'refresh', 20)}</div>
        <div class="grow">
          <div class="ss-title">${escapeHTML(App.syncLabel())}</div>
          <div class="ss-sub">${st === 'synced' ? 'サーバーと同期済みです' : st === 'offline' ? '端末に保存済み。オンライン復帰時に自動同期します' : `${pending}件をバックグラウンドで同期します`}</div>
        </div>
      </div>
      ${(() => {
        const cells = [['草丈','plant_height','cm'],['葉齢','leaf_age','枚'],['SPAD値','spad',''],['糖度','brix','Brix'],['総収量','total_yield','g'],['平均一果重','avg_fruit_weight','g']]
          .filter(([, k]) => rec[k] !== null && rec[k] !== undefined && rec[k] !== '')
          .slice(0, 6);
        if (!cells.length) return `<p class="caption faint mt-16" style="text-align:center">数値はまだ入力されていません。次回の調査で前回値として表示されます。</p>`;
        return `<div class="mini-grid mt-14">${cells.map(([label, k, unit]) =>
          `<div class="mini-stat"><div class="ms-label">${label}</div><div class="ms-value">${fmt(rec[k])}${unit ? `<span> ${unit}</span>` : ''}</div></div>`).join('')}</div>`;
      })()}`,
    footer: `<div class="sheet-actions" style="flex-direction:column;gap:8px">
      <button class="btn btn-primary btn-block" data-act="next">${iconSvg('scan', 19)} 続けて次の株を読み取る</button>
      <button class="btn btn-secondary btn-block" data-act="home">ホームに戻る</button>
    </div>`,
    onMount: (el, close) => {
      el.querySelector('[data-act="next"]').onclick = () => { close(); EntryState.values = null; go('scan'); };
      el.querySelector('[data-act="home"]').onclick = () => { close(); EntryState.values = null; go('home'); };
    }
  });
}
