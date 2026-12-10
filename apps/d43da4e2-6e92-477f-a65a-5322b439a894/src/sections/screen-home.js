/* ============================================================
   screen-home.js — start screen: today, sync, recent entries
   ============================================================ */
'use strict';

window.SCREENS = window.SCREENS || {};

SCREENS.home = {
  live: true,
  render() {
    const m = App.metrics();
    const recent = App.recentEntries(5);
    const st = App.syncStatus();
    const pending = App.state.queue.length;
    const stor = App.state.meta.storageMode;
    const recentPlantIds = (App.state.meta.recentPlants || []).slice(0, 5)
      .map((id) => App.plantById(id)).filter(Boolean);

    const html = `
      <div class="screen-head">
        <div>
          <div class="eyebrow">STRAWBERRY SURVEY</div>
          <h1 class="screen-title">圃場調査をはじめる</h1>
          <p class="screen-desc">NARO標準項目 ・ 全${App.state.plants.length}株 ・ ${App.state.trials.length}試験</p>
        </div>
      </div>

      <section class="card" style="padding:18px 18px 16px">
        <div class="row" style="gap:18px;align-items:flex-start;flex-wrap:wrap">
          <div style="flex:1;min-width:150px">
            <div class="row" style="gap:22px">
              <div>
                <div class="eyebrow" style="letter-spacing:.06em">今日の記録</div>
                <div class="num" style="font-size:38px;font-weight:800;line-height:1.05;letter-spacing:-.03em">${m.todayCount}<span class="caption faint" style="font-weight:700;margin-left:4px">件</span></div>
              </div>
              <div>
                <div class="eyebrow" style="letter-spacing:.06em">直近7日</div>
                <div class="num" style="font-size:26px;font-weight:800;line-height:1.35">${m.weekCount}<span class="caption faint" style="font-weight:700;margin-left:3px">件</span></div>
              </div>
            </div>
            <div class="caption faint mt-6">最新調査日 ${m.latest ? fmtDate(m.latest) : '—'} ・ 総件数 ${m.total}件</div>
          </div>
        </div>
        <div class="action-grid mt-14">
          <button class="quick-action accent" data-act="scan">
            <span class="qa-icon">${iconSvg('scan', 24)}</span>
            <span class="grow"><span class="qa-title" style="display:block">QRで株を読む</span><span class="qa-sub">カメラで株ラベルをスキャン</span></span>
            ${iconSvg('chevronRight', 18)}
          </button>
          <button class="quick-action" data-act="manual">
            <span class="qa-icon">${iconSvg('hash', 24)}</span>
            <span class="grow"><span class="qa-title" style="display:block">株IDで入力</span><span class="qa-sub">手入力・候補検索・最近の株</span></span>
            ${iconSvg('chevronRight', 18)}
          </button>
        </div>
      </section>

      <section class="card tight mt-14">
        <div class="sync-status" data-state="${st}" style="background:transparent;border:0;padding:2px 0">
          <div class="ss-icon">${iconSvg(st === 'synced' ? 'cloudCheck' : st === 'offline' ? 'wifiOff' : st === 'error' ? 'alert' : 'refresh', 20)}</div>
          <div class="grow">
            <div class="ss-title">${escapeHTML(App.syncLabel())}</div>
            <div class="ss-sub">${App.state.meta.lastSyncedAt ? '最終同期 ' + fmtDateTime(App.state.meta.lastSyncedAt) : (pending ? '端末に保存済み' : 'サーバーの記録を表示中')}${pending ? ` ・ 未同期 ${pending}件` : ''}</div>
          </div>
          <button class="btn btn-sm btn-secondary" data-act="sync">${iconSvg('refresh', 18)} 同期</button>
        </div>
        ${stor !== 'indexeddb' ? `<div class="caption faint mt-10" style="display:flex;gap:6px;align-items:flex-start;color:var(--warn)">${iconSvg('info', 14)}<span>端末保存：${escapeHTML(storageLabel())}</span></div>` : ''}
      </section>

      ${recentPlantIds.length ? `
      <section class="card tight mt-14">
        <div class="card-head" style="margin-bottom:8px">
          <div class="card-title" style="font-size:14px">${icon(  'clock', 'icon')}最近使った株</div>
          <button class="btn btn-sm btn-ghost" data-act="scan">変更</button>
        </div>
        <div class="recent-strip">
          ${recentPlantIds.map((p) => `<button class="recent-pill" data-plant="${escapeHTML(p.id)}">
            <span class="rp-code">${escapeHTML(p.id)}</span>
            <span class="rp-sub">${escapeHTML(App.cultivarName(p.cultivar_id))} ・ ${escapeHTML(App.lineName(p.line_id))}</span>
          </button>`).join('')}
        </div>
      </section>` : ''}

      <section class="card mt-14">
        <div class="card-head">
          <div>
            <div class="card-title">${icon('clipboard')} 直近の入力</div>
            <div class="card-sub">タップで記録を開いて修正</div>
          </div>
          <button class="btn btn-sm btn-ghost" data-act="dashboard">一覧 ${iconSvg('chevronRight', 16)}</button>
        </div>
        ${recent.length ? `<div class="list">
          ${recent.map((r) => {
            const p = App.plantById(r.plant_id);
            return `<button class="list-item" data-record="${escapeHTML(r.id)}">
              <div class="li-icon">${iconSvg('leaf', 19)}</div>
              <div class="li-main">
                <div class="li-title"><span class="mono">${escapeHTML(r.plant_id)}</span> ・ ${escapeHTML(App.cultivarName(p && p.cultivar_id))}</div>
                <div class="li-sub">${escapeHTML(r.growth_stage || '—')} ・ ${escapeHTML(r.surveyor || '—')}${r._pending ? ' ・ 未同期' : ''}</div>
              </div>
              <div class="li-side">
                <div class="strong num">${fmtDateMD(r.survey_date)}</div>
                <div class="caption">草丈 ${fmt(r.plant_height)}cm</div>
              </div>
            </button>`;
          }).join('')}
        </div>` : emptyState('まだ記録がありません', 'QR読取から最初の調査を記録しましょう', 'edit')}
      </section>

      <section class="card mt-14">
        <div class="card-head">
          <div>
            <div class="card-title">${icon('chart')} 試験別の進捗</div>
            <div class="card-sub">調査済み株 / 供試株</div>
          </div>
          <button class="btn btn-sm btn-ghost" data-act="dashboard">詳細 ${iconSvg('chevronRight', 16)}</button>
        </div>
        <div class="stack" style="gap:14px">
          ${m.trialProgress.map((t) => `
            <div>
              <div class="row" style="gap:8px;margin-bottom:5px">
                <div class="grow" style="min-width:0">
                  <div class="small strong" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHTML(t.trial.name)}</div>
                  <div class="caption faint">${escapeHTML(t.trial.cropping_type || '')} ・ 記録${t.records}件 ・ 最新 ${t.latest ? fmtDateMD(t.latest) : '—'}</div>
                </div>
                <div class="small strong num nowrap">${t.surveyed}/${t.plants}</div>
              </div>
              ${progressBar(t.pct)}
            </div>`).join('')}
        </div>
      </section>

      <p class="caption faint mt-18" style="text-align:center">${SMALL_VERSION} ・ 調査項目は農研機構の標準調査項目に準拠</p>
    `;

    const mount = (el) => {
      el.querySelector('[data-act="scan"]').onclick = () => go('scan');
      el.querySelectorAll('[data-act="scan"]:not(:first-child)').forEach((b) => { b.onclick = () => go('scan'); });
      el.querySelector('[data-act="manual"]').onclick = () => go('scan', { focus: 'manual' });
      el.querySelector('[data-act="sync"]').onclick = openSyncSheet;
      el.querySelector('[data-act="dashboard"]').onclick = () => go('dashboard');
      el.querySelectorAll('[data-plant]').forEach((b) => {
        b.onclick = () => go('entry', { plantId: b.getAttribute('data-plant') });
      });
      el.querySelectorAll('[data-record]').forEach((b) => {
        b.onclick = () => {
          const rec = App.surveyById(b.getAttribute('data-record'));
          if (rec) go('entry', { plantId: rec.plant_id, recordId: rec.id });
        };
      });
    };
    return { html: html, mount: mount };
  }
};
