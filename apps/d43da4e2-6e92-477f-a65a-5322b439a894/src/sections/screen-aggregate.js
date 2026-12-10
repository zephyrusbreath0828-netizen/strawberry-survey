/* ============================================================
   screen-aggregate.js — summaries by cultivar / line / trial
   ============================================================ */
'use strict';

window.SCREENS = window.SCREENS || {};

const AggState = {
  axis: 'cultivar',
  from: '',
  to: '',
  trialId: '',
  cultivarId: '',
  traits: DEFAULT_TRAITS.slice()
};

SCREENS.aggregate = {
  live: false,
  render() {
    const st = AggState;
    const filter = { from: st.from, to: st.to, trialId: st.trialId, cultivarId: st.cultivarId };
    const agg = App.aggregate(Object.assign({ axis: st.axis, traits: st.traits }, filter));
    const rangeLabel = st.from || st.to ? `${st.from ? fmtDate(st.from) : '指定なし'} 〜 ${st.to ? fmtDate(st.to) : '指定なし'}` : '全期間';

    const html = `
      <div class="screen-head">
        <div>
          <div class="eyebrow">ANALYSIS</div>
          <h1 class="screen-title">集計</h1>
          <p class="screen-desc">品種別・系統別・試験別に形質の平均／SD／範囲／欠測を集計</p>
        </div>
      </div>

      <section class="card tight">
        <div class="date-2up">
          <div class="field" style="margin:0">
            <div class="field-label">期間（From）</div>
            <input class="input num" type="date" data-filter="from" value="${escapeHTML(st.from)}">
          </div>
          <div class="field" style="margin:0">
            <div class="field-label">期間（To）</div>
            <input class="input num" type="date" data-filter="to" value="${escapeHTML(st.to)}">
          </div>
        </div>
        <div class="grid-2 mt-10" style="gap:10px">
          <div class="field" style="margin:0">
            <div class="field-label">試験</div>
            <select class="input" data-filter="trialId">
              <option value="">すべての試験</option>
              ${optionList(App.state.trials, st.trialId, 'id', 'name')}
            </select>
          </div>
          <div class="field" style="margin:0">
            <div class="field-label">品種</div>
            <select class="input" data-filter="cultivarId">
              <option value="">すべての品種</option>
              ${optionList(App.state.cultivars, st.cultivarId, 'id', 'name')}
            </select>
          </div>
        </div>
        <div class="mt-14">
          <div class="field-label">集計軸</div>
          <div class="segmented" data-axis>
            <button data-ax="cultivar" aria-pressed="${st.axis === 'cultivar'}">品種別</button>
            <button data-ax="line" aria-pressed="${st.axis === 'line'}">系統別</button>
            <button data-ax="trial" aria-pressed="${st.axis === 'trial'}">試験別</button>
          </div>
        </div>
        ${(st.from || st.to || st.trialId || st.cultivarId) ? `<div class="row mt-10" style="justify-content:flex-end"><button class="btn btn-sm btn-ghost" data-act="resetFilter">${iconSvg('x', 15)} 期間・条件をクリア</button></div>` : ''}
      </section>

      <section class="card tight mt-14">
        <div class="row" style="align-items:flex-start;gap:8px">
          <div class="grow">
            <div class="small strong">集計する形質</div>
            <div class="caption faint">${st.traits.length}項目を選択中 ・ ${rangeLabel} ・ ${agg.recordCount}件 / ${agg.plantCount}株</div>
          </div>
          <button class="btn btn-sm btn-ghost" data-act="allTraits">すべて</button>
        </div>
        <div class="chips mt-10">
          ${TRAITS.map((k) => `<button class="chip chip-sm" data-trait="${k}" aria-pressed="${st.traits.indexOf(k) >= 0}">${escapeHTML(fieldLabel(k))}</button>`).join('')}
        </div>
        <div class="row mt-10" style="gap:8px">
          <button class="btn btn-sm btn-secondary grow" data-act="coreTraits">主要10項目</button>
          <button class="btn btn-sm btn-secondary grow" data-act="clearTraits">選択解除</button>
        </div>
      </section>

      <div class="mt-14">
        ${st.traits.length ? st.traits.map((t) => renderTraitTable(agg, t, st.axis)).join('') : emptyState('形質が未選択です', '集計する形質を選んでください', 'chart')}
      </div>

      <div class="row mt-18" style="gap:10px">
        <button class="btn btn-primary grow" data-act="toExport">${iconSvg('download', 19)} 集計結果を出力</button>
      </div>
      <p class="caption faint mt-10" style="text-align:center">平均・標準偏差は記録（1株×1調査日）単位。欠測は平均・SDから除外し、欠測数に計上しています。</p>
    `;

    return {
      html: html,
      mount: (el) => {
        el.querySelectorAll('[data-filter]').forEach((inp) => {
          const key = inp.getAttribute('data-filter');
          inp.addEventListener('change', () => {
            AggState[key] = inp.value;
            console.log('[event] aggregate filter', key, inp.value);
            renderScreen();
          });
        });
        el.querySelectorAll('[data-ax]').forEach((b) => {
          b.onclick = () => { AggState.axis = b.getAttribute('data-ax'); renderScreen(); };
        });
        el.querySelectorAll('[data-trait]').forEach((b) => {
          b.onclick = () => {
            const k = b.getAttribute('data-trait');
            const i = AggState.traits.indexOf(k);
            if (i >= 0) AggState.traits.splice(i, 1); else AggState.traits.push(k);
            renderScreen();
          };
        });
        el.querySelector('[data-act="allTraits"]').onclick = () => { AggState.traits = TRAITS.slice(); renderScreen(); };
        el.querySelector('[data-act="coreTraits"]').onclick = () => { AggState.traits = CORE_GROWTH.slice(); renderScreen(); };
        el.querySelector('[data-act="clearTraits"]').onclick = () => { AggState.traits = []; renderScreen(); };
        const reset = el.querySelector('[data-act="resetFilter"]');
        if (reset) reset.onclick = () => { AggState.from = ''; AggState.to = ''; AggState.trialId = ''; AggState.cultivarId = ''; renderScreen(); };
        el.querySelector('[data-act="toExport"]').onclick = () => {
          go('export', { from: AggState.from, to: AggState.to, trialId: AggState.trialId, cultivarId: AggState.cultivarId });
        };
      }
    };
  }
};

function renderTraitTable(agg, trait, axis) {
  const def = F[trait];
  const unit = def.unit || '';
  return `<section class="card tight" style="margin-bottom:14px">
    <div class="card-head" style="margin-bottom:8px">
      <div>
        <div class="card-title" style="font-size:15px">${escapeHTML(def.label)}${unit ? `<span class="faint" style="font-size:11px;font-weight:600;margin-left:4px">${escapeHTML(unit)}</span>` : ''}</div>
        <div class="caption faint">全体 平均 ${fmt(agg.totals[trait].mean)}${unit} ・ SD ${fmt(agg.totals[trait].sd)} ・ n=${agg.totals[trait].n}</div>
      </div>
      <span class="badge">${axis === 'cultivar' ? '品種別' : axis === 'line' ? '系統別' : '試験別'}</span>
    </div>
    <div class="table-scroll agg-table">
      <table class="data">
        <thead><tr>
          <th>${axis === 'cultivar' ? '品種' : axis === 'line' ? '系統' : '試験'}</th>
          <th>供試株数</th><th>調査件数</th><th>有効N</th>
          <th>平均</th><th>標準偏差</th><th>最小</th><th>最大</th><th>欠測数</th>
        </tr></thead>
        <tbody>
          ${agg.rows.map((r) => {
            const s = r.stats[trait];
            return `<tr>
              <td class="group-name">${escapeHTML(r.label)}${r.sub ? `<span class="unit">${escapeHTML(r.sub)}</span>` : ''}</td>
              <td class="num">${r.plantCount}</td>
              <td class="num">${r.recordCount}</td>
              <td class="num">${s.n}</td>
              <td class="num strong">${fmt(s.mean)}</td>
              <td class="num">${fmt(s.sd)}</td>
              <td class="num">${fmt(s.min)}</td>
              <td class="num">${fmt(s.max)}</td>
              <td class="num" style="${s.missing ? 'color:var(--warn);font-weight:700' : ''}">${s.missing}</td>
            </tr>`;
          }).join('')}
          <tr class="total">
            <td>全体</td>
            <td class="num">${agg.plantCount}</td>
            <td class="num">${agg.recordCount}</td>
            <td class="num">${agg.totals[trait].n}</td>
            <td class="num">${fmt(agg.totals[trait].mean)}</td>
            <td class="num">${fmt(agg.totals[trait].sd)}</td>
            <td class="num">${fmt(agg.totals[trait].min)}</td>
            <td class="num">${fmt(agg.totals[trait].max)}</td>
            <td class="num">${agg.totals[trait].missing}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="agg-cards">
      ${agg.rows.map((r) => {
        const s = r.stats[trait];
        return `<div class="agg-row">
          <div class="agg-top"><span class="group-name">${escapeHTML(r.label)}${r.sub ? `<span class="unit">${escapeHTML(r.sub)}</span>` : ''}</span><span class="agg-n">${r.plantCount}株 / ${r.recordCount}件</span></div>
          <div class="agg-stats"><span>平均 <b>${fmt(s.mean)}</b>${unit}</span><span>SD ${fmt(s.sd)}</span><span>${fmt(s.min)}〜${fmt(s.max)}${unit}</span><span class="${s.missing ? 'warn' : ''}">欠測 ${s.missing}</span></div>
        </div>`;
      }).join('')}
      <div class="agg-row total">
        <div class="agg-top"><span class="group-name">全体</span><span class="agg-n">${agg.plantCount}株 / ${agg.recordCount}件</span></div>
        <div class="agg-stats"><span>平均 <b>${fmt(agg.totals[trait].mean)}</b>${unit}</span><span>SD ${fmt(agg.totals[trait].sd)}</span><span>${fmt(agg.totals[trait].min)}〜${fmt(agg.totals[trait].max)}${unit}</span><span class="${agg.totals[trait].missing ? 'warn' : ''}">欠測 ${agg.totals[trait].missing}</span></div>
      </div>
    </div>
  </section>`;
}
