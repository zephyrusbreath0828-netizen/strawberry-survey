/* ============================================================
   screen-dashboard.js — counts, missing data, trial progress
   ============================================================ */
'use strict';

window.SCREENS = window.SCREENS || {};

SCREENS.dashboard = {
  live: true,
  render() {
    const m = App.metrics();
    const recent = App.recentEntries(10);
    const maxBar = Math.max(1, ...m.last7.map((d) => d.count));
    const pending = App.state.queue.length;

    const html = `
      <div class="screen-head">
        <div>
          <div class="eyebrow">OVERVIEW</div>
          <h1 class="screen-title">ダッシュボード</h1>
          <p class="screen-desc">入力状況・欠測・試験進捗の全体像</p>
        </div>
        <button class="btn btn-sm btn-secondary" data-act="export">${iconSvg('download', 17)} 出力</button>
      </div>

      <div class="kpi-grid">
        <div class="kpi accent">
          <div class="kpi-label">${iconSvg('clipboard', 14)} 総調査件数</div>
          <div class="kpi-value">${m.total}<span class="kpi-unit">件</span></div>
          <div class="kpi-foot">${App.state.plants.length}株 / ${App.state.trials.length}試験</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">${iconSvg('calendar', 14)} 本日</div>
          <div class="kpi-value">${m.todayCount}<span class="kpi-unit">件</span></div>
          <div class="kpi-foot">${fmtDate(todayISO())}</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">${iconSvg('chart', 14)} 直近7日</div>
          <div class="kpi-value">${m.weekCount}<span class="kpi-unit">件</span></div>
          <div class="kpi-foot">${fmtDate(addDays(todayISO(), -6))}〜</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">${iconSvg('alert', 14)} 欠測率</div>
          <div class="kpi-value">${m.missingRate.toFixed(1)}<span class="kpi-unit">%</span></div>
          <div class="kpi-foot">生育10項目の未入力 ${m.missing}セル</div>
        </div>
      </div>

      <section class="card mt-14">
        <div class="card-head">
          <div>
            <div class="card-title">${icon('calendar')} 直近7日の入力数</div>
            <div class="card-sub">最新調査日：${m.latest ? fmtDate(m.latest) : '—'}</div>
          </div>
          ${pending ? badge(`未同期 ${pending}件`, 'warn', true) : badge('同期済み', 'ok', true)}
        </div>
        <div class="bar-chart">
          ${m.last7.map((d, i) => {
            const h = Math.round((d.count / maxBar) * 78);
            return `<div class="bar-col ${d.date === todayISO() ? 'is-today' : ''} ${d.count ? '' : 'is-zero'}">
              <div class="bar-value">${d.count || ''}</div>
              <div class="bar" style="height:${Math.max(d.count ? 8 : 4, h)}px"></div>
              <div class="bar-label">${fmtDateMD(d.date)}</div>
            </div>`;
          }).join('')}
        </div>
      </section>

      <section class="card mt-14">
        <div class="card-head">
          <div>
            <div class="card-title">${icon('chart')} 試験別の進捗</div>
            <div class="card-sub">調査済み株数 / 供試株数</div>
          </div>
        </div>
        <div class="stack" style="gap:16px">
          ${m.trialProgress.map((t) => `
            <div>
              <div class="row" style="gap:8px;margin-bottom:5px;align-items:flex-start">
                <div class="grow" style="min-width:0">
                  <div class="small strong">${escapeHTML(t.trial.name)}</div>
                  <div class="caption faint">${escapeHTML(t.trial.id)} ・ ${escapeHTML(t.trial.cropping_type || '')} ・ ${escapeHTML(t.trial.location || '')}</div>
                  <div class="caption faint">記録 ${t.records}件 ・ 最終 ${t.latest ? fmtDate(t.latest) : '—'}</div>
                </div>
                <div style="text-align:right">
                  <div class="num strong" style="font-size:17px">${t.surveyed}<span class="faint" style="font-size:12px">/${t.plants}</span></div>
                  <div class="caption faint">${t.pct.toFixed(0)}%</div>
                </div>
              </div>
              ${progressBar(t.pct)}
            </div>`).join('')}
        </div>
      </section>

      <section class="card mt-14">
        <div class="card-head">
          <div>
            <div class="card-title">${icon('alert')} 欠測の内訳</div>
            <div class="card-sub">生育調査10項目 ・ 全${m.total}件が対象</div>
          </div>
        </div>
        <div class="table-scroll">
          <table class="data">
            <thead><tr><th>項目</th><th>欠測数</th><th>欠測率</th><th style="width:90px">分布</th></tr></thead>
            <tbody>
              ${m.missingByTrait.map((t) => `<tr>
                <td class="group-name">${escapeHTML(t.label)}${t.unit ? `<span class="unit">${escapeHTML(t.unit)}</span>` : ''}</td>
                <td class="num">${t.missing}</td>
                <td class="num">${t.rate.toFixed(1)}%</td>
                <td><div class="progress thin"><span style="width:${Math.max(t.rate, 0.5)}%;background:${t.rate > 10 ? 'var(--berry)' : 'var(--warn)'}"></span></div></td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
        <p class="caption faint mt-10">欠測率＝未入力セル数 ÷（調査件数 × 10項目）。未入力は集計の平均・SDから除外されます。</p>
      </section>

      <section class="card mt-14">
        <div class="card-head">
          <div>
            <div class="card-title">${icon('clock')} 直近の入力履歴</div>
            <div class="card-sub">新しい順・最大10件</div>
          </div>
          <button class="btn btn-sm btn-ghost" data-act="home">ホーム ${iconSvg('chevronRight', 16)}</button>
        </div>
        ${recent.length ? `<div class="list">
          ${recent.map((r) => {
            const p = App.plantById(r.plant_id);
            return `<button class="list-item" data-record="${escapeHTML(r.id)}">
              <div class="li-icon">${iconSvg('leaf', 19)}</div>
              <div class="li-main">
                <div class="li-title"><span class="mono">${escapeHTML(r.plant_id)}</span> ・ ${escapeHTML(App.cultivarName(p && p.cultivar_id))}</div>
                <div class="li-sub">${escapeHTML(r.surveyor || '—')} ・ ${escapeHTML(r.growth_stage || '—')} ・ 草丈 ${fmt(r.plant_height)}cm ・ SPAD ${fmt(r.spad)}</div>
              </div>
              <div class="li-side">
                <div class="strong num">${fmtDateMD(r.survey_date)}</div>
                <div class="caption">${escapeHTML(weekdayJP(r.survey_date))}</div>
                ${r._pending ? '<span class="badge warn" style="margin-top:2px">未同期</span>' : ''}
              </div>
            </button>`;
          }).join('')}
        </div>` : emptyState('記録がありません', '入力すると履歴が表示されます', 'edit')}
      </section>
    `;

    return {
      html: html,
      mount: (el) => {
        el.querySelector('[data-act="export"]').onclick = () => go('export');
        const h = el.querySelector('[data-act="home"]');
        if (h) h.onclick = () => go('home');
        el.querySelectorAll('[data-record]').forEach((b) => {
          b.onclick = () => {
            const rec = App.surveyById(b.getAttribute('data-record'));
            if (rec) go('entry', { plantId: rec.plant_id, recordId: rec.id });
          };
        });
      }
    };
  }
};
