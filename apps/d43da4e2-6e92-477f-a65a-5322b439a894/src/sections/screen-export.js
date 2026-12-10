/* ============================================================
   screen-export.js — CSV (UTF-8 BOM / Shift_JIS) and Excel export
   ============================================================ */
'use strict';

window.SCREENS = window.SCREENS || {};

const ExportState = {
  from: '',
  to: '',
  trialId: '',
  cultivarId: '',
  format: 'csv-utf8'
};

const EXPORT_ORDER = [
  'leaf_age', 'attached_leaves', 'plant_height', 'canopy_height', 'petiole_length',
  'petiole_diameter', 'leaflet_length', 'leaflet_width', 'crown_diameter', 'spad',
  'flower_bud_date', 'flowering_date', 'flower_count', 'fruit_set_count',
  'harvest_date', 'fruit_count', 'total_yield', 'marketable_count', 'marketable_yield', 'avg_fruit_weight',
  'brix', 'dry_matter', 'notes'
];

function exportColumns() {
  const cols = [
    { key: 'trial_id', label: '試験ID', get: (r, c) => c.trial ? c.trial.id : '' },
    { key: 'trial_name', label: '試験名', get: (r, c) => c.trial ? c.trial.name : '' },
    { key: 'location', label: '場所', get: (r, c) => c.trial ? (c.trial.location || '') : '' },
    { key: 'cropping_type', label: '作型', get: (r, c) => c.trial ? (c.trial.cropping_type || '') : '' },
    { key: 'cultivar', label: '品種', get: (r, c) => c.cultivar ? c.cultivar.name : '' },
    { key: 'line_id', label: '系統ID', get: (r, c) => c.line ? c.line.id : '' },
    { key: 'line_name', label: '系統名', get: (r, c) => c.line ? (c.line.name || '') : '' },
    { key: 'plant_id', label: '株ID', get: (r) => r.plant_id },
    { key: 'plot', label: '圃場区画', get: (r, c) => c.plant ? (c.plant.plot || '') : '' },
    { key: 'transplant_date', label: '定植日', get: (r, c) => c.plant ? (c.plant.transplant_date || '') : '' },
    { key: 'survey_date', label: '調査日', get: (r) => r.survey_date },
    { key: 'surveyor', label: '調査者', get: (r) => r.surveyor },
    { key: 'growth_stage', label: '生育ステージ', get: (r) => r.growth_stage || '' }
  ];
  EXPORT_ORDER.forEach((k) => {
    const def = F[k];
    cols.push({
      key: k,
      label: colHeader(k),
      get: (r) => {
        const v = r[k];
        if (v === null || v === undefined) return '';
        if (def.type === 'date') return String(v).slice(0, 10);
        if (def.type === 'number') return Number(v);
        return String(v);
      }
    });
  });
  cols.push({ key: 'updated_at', label: '更新日時', get: (r) => fmtDateTime(r.updated_at) });
  return cols;
}

function contextOf(r) {
  const plant = App.plantById(r.plant_id);
  return {
    plant: plant,
    trial: plant ? App.trialById(plant.trial_id) : null,
    cultivar: plant ? App.cultivarById(plant.cultivar_id) : null,
    line: plant ? App.lineById(plant.line_id) : null
  };
}

function exportRows() {
  const recs = App.filterRecords({ from: ExportState.from, to: ExportState.to, trialId: ExportState.trialId, cultivarId: ExportState.cultivarId })
    .slice().sort((a, b) => (a.survey_date === b.survey_date ? String(a.plant_id).localeCompare(String(b.plant_id)) : a.survey_date.localeCompare(b.survey_date)));
  const cols = exportColumns();
  return {
    records: recs,
    cols: cols,
    objects: recs.map((r) => {
      const c = contextOf(r);
      const o = {};
      cols.forEach((col) => { o[col.label] = col.get(r, c); });
      return o;
    })
  };
}

function exportTrialLabel() {
  if (!ExportState.trialId) return 'すべての試験';
  const t = App.trialById(ExportState.trialId);
  return t ? t.name : ExportState.trialId;
}
function exportCultivarLabel() {
  if (!ExportState.cultivarId) return 'すべての品種';
  const c = App.cultivarById(ExportState.cultivarId);
  return c ? c.name : ExportState.cultivarId;
}

SCREENS.export = {
  live: false,
  render(params) {
    if (params && (params.from || params.to || params.trialId || params.cultivarId)) {
      ExportState.from = params.from || '';
      ExportState.to = params.to || '';
      ExportState.trialId = params.trialId || '';
      ExportState.cultivarId = params.cultivarId || '';
    }
    const { records, cols, objects } = exportRows();
    const rangeLabel = ExportState.from || ExportState.to
      ? `${ExportState.from ? fmtDate(ExportState.from) : '指定なし'} 〜 ${ExportState.to ? fmtDate(ExportState.to) : '指定なし'}`
      : '全期間';
    const preview = objects.slice(0, 3);

    const html = `
      <div class="screen-head">
        <div>
          <div class="eyebrow">EXPORT</div>
          <h1 class="screen-title">CSV / Excel 出力</h1>
          <p class="screen-desc">マスタ情報＋全調査項目。Excelで文字化けしない形式で出力します。</p>
        </div>
        <button class="btn btn-sm btn-primary" data-act="run-top">${iconSvg('download', 17)} 出力する</button>
      </div>

      <section class="card tight">
        <details class="range-details" ${(ExportState.from || ExportState.to || ExportState.trialId || ExportState.cultivarId) ? 'open' : ''}>
          <summary>
            <span class="rd-ico">${icon('filter')}</span>
            <span class="grow">
              <span class="rd-title">出力範囲</span>
              <span class="rd-sub">${rangeLabel} ・ ${exportTrialLabel()} ・ ${exportCultivarLabel()}</span>
            </span>
            <span class="rd-toggle"><span class="when-closed">変更</span><span class="when-open">閉じる</span>${iconSvg('chevronDown', 16)}</span>
          </summary>
          <div class="mt-14">
            <div class="date-2up">
              <div class="field" style="margin:0"><div class="field-label">期間（From）</div>
                <input class="input num" type="date" data-filter="from" value="${escapeHTML(ExportState.from)}"></div>
              <div class="field" style="margin:0"><div class="field-label">期間（To）</div>
                <input class="input num" type="date" data-filter="to" value="${escapeHTML(ExportState.to)}"></div>
            </div>
            <div class="grid-2 mt-10" style="gap:10px">
              <div class="field" style="margin:0"><div class="field-label">試験</div>
                <select class="input" data-filter="trialId"><option value="">すべての試験</option>${optionList(App.state.trials, ExportState.trialId, 'id', 'name')}</select></div>
              <div class="field" style="margin:0"><div class="field-label">品種</div>
                <select class="input" data-filter="cultivarId"><option value="">すべての品種</option>${optionList(App.state.cultivars, ExportState.cultivarId, 'id', 'name')}</select></div>
            </div>
            <div class="row mt-10" style="justify-content:flex-end">
              <button class="btn btn-sm btn-ghost" data-act="reset">条件をクリア</button>
            </div>
          </div>
        </details>
      </section>

      <section class="card tight mt-14">
        <div class="row" style="gap:14px;flex-wrap:wrap">
          <div><div class="eyebrow">対象</div><div class="num strong" style="font-size:22px">${records.length}<span class="caption faint"> 件</span></div><div class="caption faint">${rangeLabel}</div></div>
          <div><div class="eyebrow">列数</div><div class="num strong" style="font-size:22px">${cols.length}</div><div class="caption faint">マスタ13列＋調査${cols.length - 14}列</div></div>
          <div><div class="eyebrow">調査日</div><div class="strong num" style="font-size:14px">${records.length ? fmtDate(records[0].survey_date) + ' 〜 ' + fmtDate(records[records.length - 1].survey_date) : '—'}</div><div class="caption faint">並び：調査日→株ID</div></div>
        </div>
      </section>

      <section class="card mt-14">
        <div class="card-title" style="font-size:15px">${icon('download')} ファイル形式</div>
        <div class="stack mt-10" role="radiogroup" aria-label="ファイル形式">
          ${formatOption('csv-utf8', 'CSV（UTF-8 BOM）', 'Excelでそのまま開けます。文字化けしません。', '最も互換性が高い')}
          ${formatOption('csv-sjis', 'CSV（Shift_JIS）', '旧来のExcel・集計ソフト向け。文字コード指定がある場合に。', '')}
          ${formatOption('xlsx', 'Excel（.xlsx・4シート）', '明細／品種別集計／系統別集計／試験別集計を1ファイルに。', '')}
        </div>
        <button class="btn btn-primary btn-lg btn-block mt-14" data-act="run">${iconSvg('download', 21)} 出力する</button>
        <p class="caption faint mt-10" style="text-align:center">Excel出力にはSheetJS、Shift_JIS変換にはEncoding.jsを使用します（初回のみ読み込み）。</p>
      </section>

      <section class="card mt-14">
        <div class="card-head"><div><div class="card-title" style="font-size:15px">${icon('list')} プレビュー</div>
          <div class="card-sub">先頭3件・全${cols.length}列（横にスクロールできます）</div></div></div>
        ${preview.length ? `<div class="table-scroll">
          <table class="data" style="font-size:11.5px">
            <thead><tr>${cols.map((c) => `<th>${escapeHTML(c.label)}</th>`).join('')}</tr></thead>
            <tbody>${preview.map((o) => `<tr>${cols.map((c) => `<td>${escapeHTML(o[c.label] === '' ? '—' : o[c.label])}</td>`).join('')}</tr>`).join('')}</tbody>
          </table>
        </div>` : emptyState('対象データがありません', '期間・試験・品種の条件を変更してください', 'filter')}
      </section>

      <p class="caption faint mt-18" style="text-align:center">出力は端末内のデータから作成されます（オフラインでも可）。<br>未同期の記録も含まれます。</p>
    `;

    return {
      html: html,
      mount: (el) => {
        el.querySelectorAll('[data-filter]').forEach((inp) => {
          inp.addEventListener('change', () => {
            ExportState[inp.getAttribute('data-filter')] = inp.value;
            renderScreen();
          });
        });
        el.querySelectorAll('[data-format]').forEach((b) => {
          b.onclick = () => { ExportState.format = b.getAttribute('data-format'); renderScreen(); };
        });
        el.querySelector('[data-act="reset"]').onclick = () => {
          ExportState.from = ''; ExportState.to = ''; ExportState.trialId = ''; ExportState.cultivarId = '';
          renderScreen();
        };
        el.querySelector('[data-act="run"]').onclick = (ev) => runExport(ev.currentTarget);
        const top = el.querySelector('[data-act="run-top"]');
        if (top) top.onclick = (ev) => runExport(ev.currentTarget);
      }
    };
  }
};

function formatOption(key, title, desc, tag) {
  const on = ExportState.format === key;
  return `<button class="format-option ${on ? 'on' : ''}" data-format="${key}" role="radio" aria-checked="${on}">
    <span class="fo-radio">${on ? '<i></i>' : ''}</span>
    <span class="grow" style="text-align:left">
      <span class="fo-title">${escapeHTML(title)} ${tag ? `<span class="badge ok" style="margin-left:4px">${escapeHTML(tag)}</span>` : ''}</span>
      <span class="fo-desc">${escapeHTML(desc)}</span>
    </span>
  </button>`;
}

/* ---------------- builders ---------------- */
function csvEscape(v) {
  if (v === null || v === undefined) return '';
  const s = String(v);
  if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}
function buildCsv(rows, cols) {
  const head = cols.map((c) => csvEscape(c.label)).join(',');
  const body = rows.map((o) => cols.map((c) => csvEscape(o[c.label])).join(','));
  return [head].concat(body).join('\r\n') + '\r\n';
}

function buildAggLongRows() {
  const out = [];
  const axes = [['cultivar', '品種別'], ['line', '系統別'], ['trial', '試験別']];
  axes.forEach(([axis, label]) => {
    const agg = App.aggregate({ axis: axis, traits: TRAITS, from: ExportState.from, to: ExportState.to, trialId: ExportState.trialId, cultivarId: ExportState.cultivarId });
    agg.rows.forEach((r) => {
      TRAITS.forEach((t) => {
        const s = r.stats[t];
        out.push({
          '集計軸': label,
          'グループ': r.label,
          '区分': r.sub || '',
          '形質': F[t].label,
          '単位': F[t].unit || '',
          '供試株数': r.plantCount,
          '調査件数': r.recordCount,
          '有効N': s.n,
          '平均': s.mean === null ? '' : s.mean,
          '標準偏差': s.sd === null ? '' : s.sd,
          '最小': s.min === null ? '' : s.min,
          '最大': s.max === null ? '' : s.max,
          '欠測数': s.missing
        });
      });
    });
  });
  return out;
}

function fileStamp() {
  return todayISO().replace(/-/g, '');
}

async function runExport(btn) {
  const fmt = ExportState.format;
  const { objects, cols, records } = exportRows();
  if (!records.length) { toast('対象データがありません', 'err'); return; }
  btn.disabled = true;
  try {
    if (fmt === 'csv-utf8') {
      const csv = buildCsv(objects, cols);
      await window.agentdb.download(csv, `イチゴ調査_明細_${fileStamp()}.csv`);
      toast(`${records.length}件をCSV（UTF-8）で出力しました`, 'ok');
    } else if (fmt === 'csv-sjis') {
      await ensureEncoding();
      const csv = buildCsv(objects, cols);
      const arr = window.Encoding.convert(csv, { to: 'SJIS', from: 'UNICODE', type: 'array' });
      const buf = new Uint8Array(arr);
      await window.agentdb.download(buf.buffer, `イチゴ調査_明細_SJIS_${fileStamp()}.csv`);
      toast(`${records.length}件をCSV（Shift_JIS）で出力しました`, 'ok');
    } else {
      await ensureXlsx();
      const wb = window.XLSX.utils.book_new();
      const ws = window.XLSX.utils.json_to_sheet(objects, { header: cols.map((c) => c.label) });
      ws['!cols'] = cols.map((c) => ({ wch: Math.min(28, Math.max(9, c.label.length + 4)) }));
      window.XLSX.utils.book_append_sheet(wb, ws, '明細');

      const long = buildAggLongRows();
      const aggHeaders = ['集計軸', 'グループ', '区分', '形質', '単位', '供試株数', '調査件数', '有効N', '平均', '標準偏差', '最小', '最大', '欠測数'];
      [['品種別集計', '品種別'], ['系統別集計', '系統別'], ['試験別集計', '試験別']].forEach(([sheet, label]) => {
        const rows = long.filter((r) => r['集計軸'] === label);
        const sh = window.XLSX.utils.json_to_sheet(rows, { header: aggHeaders });
        sh['!cols'] = aggHeaders.map((h) => ({ wch: Math.max(10, Math.min(30, h.length * 2 + 4)) }));
        window.XLSX.utils.book_append_sheet(wb, sh, sheet);
      });

      const out = window.XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      await window.agentdb.download(out, `イチゴ調査_${fileStamp()}.xlsx`);
      toast(`Excel（4シート・${records.length}件）を出力しました`, 'ok');
    }
    App.state.meta.lastExportAt = nowISO();
    await App.persistMeta();
  } catch (e) {
    console.error('[error] export failed:', e.message);
    toast('出力に失敗しました：' + (e.message || e.code || '不明なエラー'), 'err');
  } finally {
    btn.disabled = false;
  }
}

function ensureScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => resolve(true);
    s.onerror = () => reject(new Error('読み込み失敗: ' + src));
    document.head.appendChild(s);
  });
}
async function ensureEncoding() {
  if (window.Encoding && window.Encoding.convert) return true;
  try { await ensureScript('https://cdn.jsdelivr.net/npm/encoding-japanese@2.2.0/encoding.min.js'); } catch (e) {}
  if (!window.Encoding) throw new Error('Shift_JIS変換ライブラリを読み込めません（オフライン？）');
  return true;
}
async function ensureXlsx() {
  if (window.XLSX && window.XLSX.utils) return true;
  const urls = [
    'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js',
    'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'
  ];
  for (const u of urls) {
    try { await ensureScript(u); } catch (e) {}
    if (window.XLSX && window.XLSX.utils) return true;
  }
  throw new Error('Excelライブラリを読み込めません（オフライン？ CSVをご利用ください）');
}
