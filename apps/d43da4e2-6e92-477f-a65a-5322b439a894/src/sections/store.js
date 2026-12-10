/* ============================================================
   store.js — offline-first local store, sync queue, aggregation
   Save path: memory/IndexedDB first -> sync queue -> server.
   ============================================================ */
'use strict';

const STORE_KEY = {
  master: 'sbx.master.v1',
  surveys: 'sbx.surveys.v1',
  queue: 'sbx.queue.v1',
  meta: 'sbx.meta.v1'
};

/* ---------- storage adapter: IndexedDB -> sessionStorage -> memory ---------- */
const Storage = (function () {
  let db = null;
  const mem = new Map();
  let mode = 'memory';

  function openIDB() {
    return new Promise((resolve, reject) => {
      let req;
      try { req = indexedDB.open('strawberry-survey', 1); } catch (e) { reject(e); return; }
      req.onupgradeneeded = () => {
        try { req.result.createObjectStore('kv'); } catch (e) { /* exists */ }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('indexedDB unavailable'));
      req.onblocked = () => reject(new Error('indexedDB blocked'));
      setTimeout(() => reject(new Error('indexedDB timeout')), 2500);
    });
  }

  function idbGet(key) {
    return new Promise((resolve) => {
      try {
        const tx = db.transaction('kv', 'readonly');
        const r = tx.objectStore('kv').get(key);
        r.onsuccess = () => resolve(r.result === undefined ? null : r.result);
        r.onerror = () => resolve(null);
      } catch (e) { resolve(null); }
    });
  }
  function idbSet(key, val) {
    return new Promise((resolve) => {
      try {
        const tx = db.transaction('kv', 'readwrite');
        tx.objectStore('kv').put(val, key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (e) { resolve(false); }
    });
  }

  return {
    get mode() { return mode; },
    async init() {
      try {
        db = await openIDB();
        await idbSet('__probe', 1);
        const probe = await idbGet('__probe');
        if (probe !== 1) throw new Error('probe failed');
        mode = 'indexeddb';
      } catch (e) {
        db = null;
        try {
          sessionStorage.setItem('__sbx', '1');
          sessionStorage.removeItem('__sbx');
          mode = 'session';
        } catch (e2) {
          mode = 'memory';
        }
      }
      console.log('[storage] mode =', mode);
      return mode;
    },
    async get(key) {
      if (db) return idbGet(key);
      if (mode === 'session') {
        try { const raw = sessionStorage.getItem(key); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
      }
      return mem.has(key) ? mem.get(key) : null;
    },
    async set(key, val) {
      if (db) return idbSet(key, val);
      if (mode === 'session') {
        try { sessionStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { mode = 'memory'; }
      }
      mem.set(key, val);
      return true;
    },
    async del(key) {
      if (db) {
        try {
          const tx = db.transaction('kv', 'readwrite');
          tx.objectStore('kv').delete(key);
        } catch (e) { /* ignore */ }
        return;
      }
      if (mode === 'session') { try { sessionStorage.removeItem(key); } catch (e) {} }
      mem.delete(key);
    }
  };
})();

/* ---------- date/time helpers ---------- */
function ts(v) {
  if (!v) return 0;
  if (typeof v === 'number') return v;
  let s = String(v);
  if (!/[zZ]|[+-]\d{2}:?\d{2}$/.test(s) && s.indexOf('T') > 0) s = s.replace(' ', 'T') + 'Z';
  const t = new Date(s).getTime();
  return isNaN(t) ? 0 : t;
}
function numOrNull(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return isNaN(n) ? null : n;
}

/* ---------- application store ---------- */
const App = {
  state: {
    ready: false,
    bootError: null,
    trials: [],
    cultivars: [],
    lines: [],
    plants: [],
    surveys: [],
    queue: [],
    meta: {
      theme: 'auto',
      lastSurveyor: '',
      recentPlants: [],
      clientId: '',
      lastSyncedAt: null,
      lastSyncError: null,
      simulatedOffline: false,
      storageMode: 'memory'
    },
    online: true,
    syncing: false,
    pulling: false,
    onChange: null,
    bootedAt: Date.now()
  },

  /* ---------- basics ---------- */
  isOnline() {
    const navOn = (typeof navigator.onLine === 'boolean') ? navigator.onLine : true;
    return navOn && !this.state.meta.simulatedOffline;
  },
  syncStatus() {
    if (this.state.syncing) return 'syncing';
    if (!this.isOnline()) return 'offline';
    if (this.state.queue.some((q) => q.conflict)) return 'error';
    if (this.state.queue.length) return 'pending';
    if (this.state.meta.lastSyncError) return 'error';
    return 'synced';
  },
  syncLabel() {
    const st = this.syncStatus();
    if (st === 'syncing') return '同期中…';
    if (st === 'offline') return this.state.queue.length ? `オフライン・未同期${this.state.queue.length}` : 'オフライン';
    if (st === 'error') return this.state.queue.some((q) => q.conflict) ? '競合あり' : '同期エラー';
    if (st === 'pending') return `未同期 ${this.state.queue.length}`;
    return '同期済み';
  },
  notify() { if (typeof this.state.onChange === 'function') this.state.onChange(); },

  /* ---------- boot ---------- */
  async boot() {
    console.log('[init] store boot');
    const mode = await Storage.init();
    this.state.meta.storageMode = mode;
    const [master, surveys, queue, meta] = await Promise.all([
      Storage.get(STORE_KEY.master),
      Storage.get(STORE_KEY.surveys),
      Storage.get(STORE_KEY.queue),
      Storage.get(STORE_KEY.meta)
    ]);
    if (master) {
      this.state.trials = master.trials || [];
      this.state.cultivars = master.cultivars || [];
      this.state.lines = master.lines || [];
      this.state.plants = master.plants || [];
    }
    if (Array.isArray(surveys)) this.state.surveys = surveys;
    if (Array.isArray(queue)) this.state.queue = queue;
    if (meta && typeof meta === 'object') {
      this.state.meta = Object.assign(this.state.meta, meta, { storageMode: mode });
    }
    if (!this.state.meta.clientId) {
      this.state.meta.clientId = 'dev-' + uid().slice(0, 8);
      await this.persistMeta();
    }
    this.state.ready = true;
    console.log('[data] local cache', this.state.surveys.length, 'records,', this.state.plants.length, 'plants, queue', this.state.queue.length);
  },

  async pull() {
    if (!this.isOnline() || this.state.pulling) return false;
    this.state.pulling = true;
    try {
      console.log('[data] pulling from server');
      const [tr, cv, ln, pl, sv] = await Promise.all([
        window.agentdb.executeQuery('q_master_trials', {}),
        window.agentdb.executeQuery('q_master_cultivars', {}),
        window.agentdb.executeQuery('q_master_lines', {}),
        window.agentdb.executeQuery('q_master_plants', {}),
        window.agentdb.executeQuery('q_surveys', {})
      ]);
      this.state.trials = tr.rows || [];
      this.state.cultivars = cv.rows || [];
      this.state.lines = ln.rows || [];
      this.state.plants = pl.rows || [];
      const serverRows = (sv.rows || []).map(normalizeSurvey);
      const pendingIds = new Set(this.state.queue.map((q) => q.id));
      const localPending = this.state.surveys.filter((r) => pendingIds.has(r.id));
      const byId = new Map(serverRows.map((r) => [r.id, r]));
      // local unsynced edits win over the server copy
      localPending.forEach((r) => byId.set(r.id, Object.assign({}, byId.get(r.id) || {}, r, { _pending: true })));
      this.state.surveys = Array.from(byId.values()).sort(bySurveyDateDesc);
      this.state.meta.lastSyncError = null;
      this.state.meta.lastPulledAt = nowISO();
      console.log('[data] server rows', serverRows.length, '(pending kept:', localPending.length + ')');
      await this.persistAll();
      return true;
    } catch (e) {
      console.error('[error] pull failed:', e.message);
      this.state.meta.lastSyncError = e.message || 'サーバーに接続できません';
      this.state.meta.lastSyncAtError = nowISO();
      await this.persistMeta();
      return false;
    } finally {
      this.state.pulling = false;
    }
  },

  /* ---------- persistence ---------- */
  async persistMaster() {
    await Storage.set(STORE_KEY.master, {
      trials: this.state.trials, cultivars: this.state.cultivars,
      lines: this.state.lines, plants: this.state.plants
    });
  },
  async persistSurveys() { await Storage.set(STORE_KEY.surveys, this.state.surveys); },
  async persistQueue() { await Storage.set(STORE_KEY.queue, this.state.queue); },
  async persistMeta() { await Storage.set(STORE_KEY.meta, this.state.meta); },
  async persistAll() {
    await Promise.all([this.persistMaster(), this.persistSurveys(), this.persistQueue(), this.persistMeta()]);
  },
  async persistLocalRecord(rec) {
    await this.persistSurveys();
    await this.persistQueue();
  },

  /* ---------- master lookups ---------- */
  trialById(id) { return this.state.trials.find((t) => t.id === id) || null; },
  cultivarById(id) { return this.state.cultivars.find((c) => c.id === id) || null; },
  lineById(id) { return this.state.lines.find((l) => l.id === id) || null; },
  plantById(id) {
    const key = String(id || '').toUpperCase().trim();
    return this.state.plants.find((p) => String(p.id).toUpperCase() === key) || null;
  },
  surveyById(id) { return this.state.surveys.find((s) => s.id === id) || null; },
  cultivarName(id) { const c = this.cultivarById(id); return c ? c.name : '—'; },
  lineName(id) { const l = this.lineById(id); return l ? (l.name || l.id) : '—'; },
  trialName(id) { const t = this.trialById(id); return t ? t.name : '—'; },

  plantsFor(filter) {
    const f = filter || {};
    return this.state.plants.filter((p) => {
      if (f.trialId && p.trial_id !== f.trialId) return false;
      if (f.cultivarId && p.cultivar_id !== f.cultivarId) return false;
      return true;
    });
  },

  recordsForPlant(plantId) {
    return this.state.surveys.filter((s) => s.plant_id === plantId).sort(bySurveyDateDesc);
  },
  lastRecordFor(plantId) {
    const rows = this.recordsForPlant(plantId).filter((r) => !r._draft);
    return rows.length ? rows[0] : null;
  },
  prevRecordFor(plantId, surveyDate, excludeId) {
    const d = surveyDate || todayISO();
    return this.state.surveys
      .filter((r) => r.plant_id === plantId && r.id !== excludeId && r.survey_date < d)
      .sort(bySurveyDateDesc)[0] || null;
  },
  recordForDate(plantId, surveyDate) {
    return this.state.surveys.find((s) => s.plant_id === plantId && s.survey_date === surveyDate) || null;
  },
  plantCard(plant) {
    if (!plant) return null;
    const trial = this.trialById(plant.trial_id);
    const last = this.lastRecordFor(plant.id);
    return {
      plant: plant,
      trial: trial,
      cultivar: this.cultivarById(plant.cultivar_id),
      line: this.lineById(plant.line_id),
      last: last,
      lastDate: last ? last.survey_date : null
    };
  },
  touchRecentPlant(plantId) {
    const list = (this.state.meta.recentPlants || []).filter((id) => id !== plantId);
    list.unshift(plantId);
    this.state.meta.recentPlants = list.slice(0, 6);
    this.persistMeta();
  },

  /* ---------- write path ---------- */
  buildRecord(values, plantId, existing) {
    const base = existing ? Object.assign({}, existing) : {
      id: uid(),
      created_at: nowISO()
    };
    const rec = Object.assign(base, values, {
      plant_id: plantId,
      id: base.id,
      created_at: base.created_at || nowISO(),
      updated_at: nowISO(),
      _pending: true
    });
    NUMERIC_KEYS.forEach((k) => { rec[k] = numOrNull(rec[k]); });
    DATE_KEYS.forEach((k) => { if (!rec[k]) rec[k] = null; });
    rec.avg_weight_manual = !!rec.avg_weight_manual;
    return rec;
  },

  async saveRecord(values, plantId) {
    const existing = values.id ? this.surveyById(values.id)
      : this.recordForDate(plantId, values.survey_date);
    const rec = this.buildRecord(values, plantId, existing);
    const idx = this.state.surveys.findIndex((s) => s.id === rec.id);
    if (idx >= 0) this.state.surveys[idx] = rec;
    else this.state.surveys.unshift(rec);
    this.state.surveys = this.state.surveys.filter((s, i, arr) => arr.findIndex((x) => x.id === s.id) === i);
    this.state.surveys.sort(bySurveyDateDesc);

    // queue: one entry per record, newest payload wins
    const queued = this.state.queue.find((q) => q.id === rec.id);
    const base_updated_at = queued ? (queued.base_updated_at || null)
      : (existing && !existing._pending && existing.updated_at ? existing.updated_at : null);
    this.state.queue = this.state.queue.filter((q) => q.id !== rec.id);
    this.state.queue.push({
      id: rec.id,
      plant_id: rec.plant_id,
      survey_date: rec.survey_date,
      payload: payloadOf(rec),
      base_updated_at: base_updated_at,
      created_at: nowISO(),
      tries: 0,
      error: null,
      conflict: null
    });

    this.state.meta.lastSyncError = null;
    await this.persistLocalRecord(rec);
    this.touchRecentPlant(plantId);
    this.notify();

    // immediate local save is done; push in the background
    this.syncSoon();
    return rec;
  },

  syncSoon() {
    clearTimeout(this._syncTimer);
    this._syncTimer = setTimeout(() => { this.sync(); }, 700);
  },

  /* ---------- sync ---------- */
  async sync(opts) {
    const manual = opts && opts.manual;
    if (this.state.syncing) return { ok: false, reason: 'busy' };
    if (!this.isOnline()) {
      this.state.meta.lastSyncError = 'オフラインのため同期できません（端末に保存済み）';
      await this.persistMeta();
      this.notify();
      if (manual) toast('オフラインです。端末に保存されています', 'err');
      return { ok: false, reason: 'offline' };
    }
    const targets = this.state.queue.filter((q) => !q.conflict);
    if (!targets.length) {
      if (manual) toast('未同期の記録はありません', 'ok');
      this.state.meta.lastSyncError = null;
      await this.persistMeta();
      this.notify();
      return { ok: true, done: 0 };
    }
    this.state.syncing = true;
    this.notify();
    let done = 0, failed = null, conflicts = 0;

    for (const item of targets) {
      if (!this.state.queue.find((q) => q.id === item.id)) continue;
      try {
        // conflict probe for records that came from the server
        if (item.base_updated_at) {
          const meta = await window.agentdb.executeQuery('q_survey_meta', { id: item.id });
          const server = meta.rows && meta.rows[0];
          if (server && ts(server.updated_at) > ts(item.base_updated_at) + 999) {
            const q = this.state.queue.find((x) => x.id === item.id);
            if (q) {
              q.conflict = {
                server: normalizeSurvey(server),
                server_updated_at: server.updated_at
              };
            }
            conflicts++;
            continue;
          }
        }
        const res = await window.agentdb.executeQuery('q_upsert_survey', { payload: JSON.stringify(item.payload) });
        const row = (res.rows && res.rows[0]) || {};
        let localId = item.id;
        if (row.id && row.id !== item.id) {
          // the server already had this plant+date under another id
          const old = this.surveyById(item.id);
          this.state.surveys = this.state.surveys.filter((s) => s.id !== item.id);
          if (old) { old.id = row.id; old._pending = false; this.state.surveys.unshift(old); }
          localId = row.id;
        }
        const rec = this.surveyById(localId);
        if (rec) {
          rec._pending = false;
          rec.updated_at = row.updated_at || rec.updated_at;
          rec.id = localId;
        }
        this.state.queue = this.state.queue.filter((q) => q.id !== item.id && q.id !== localId);
        done++;
      } catch (e) {
        failed = { id: item.id, message: e.message || String(e) };
        const q = this.state.queue.find((x) => x.id === item.id);
        if (q) { q.error = failed.message; q.tries = (q.tries || 0) + 1; }
        console.error('[error] sync failed:', failed.message);
        break;
      }
    }

    this.state.syncing = false;
    this.state.meta.lastSyncedAt = done ? nowISO() : this.state.meta.lastSyncedAt;
    this.state.meta.lastSyncAt = nowISO();
    this.state.meta.lastSyncError = failed ? failed.message : null;
    this.state.surveys.sort(bySurveyDateDesc);
    await this.persistAll();
    this.notify();
    if (failed) {
      toast('同期に失敗しました。未同期のまま端末に保持しています', 'err');
      return { ok: false, reason: 'error', message: failed.message, done, conflicts };
    }
    if (manual) toast(done ? `${done}件を同期しました` : '同期対象はありません', 'ok');
    return { ok: true, done, conflicts };
  },

  async resolveConflict(id, useLocal) {
    const item = this.state.queue.find((q) => q.id === id);
    if (!item) return;
    if (useLocal) {
      item.conflict = null;
      item.base_updated_at = null;
      item.error = null;
      await this.persistAll();
      await this.sync({ manual: true });
    } else {
      const server = item.conflict && item.conflict.server;
      this.state.queue = this.state.queue.filter((q) => q.id !== id);
      if (server) {
        this.state.surveys = this.state.surveys.filter((s) => s.id !== id);
        this.state.surveys.unshift(Object.assign({}, server, { _pending: false }));
        this.state.surveys.sort(bySurveyDateDesc);
      }
      await this.persistAll();
      this.notify();
      toast('サーバーの値で置き換えました', 'ok');
    }
  },

  /* ---------- filters & aggregation ---------- */
  filterRecords(filter) {
    const f = filter || {};
    const plantIds = new Set(this.plantsFor({ trialId: f.trialId, cultivarId: f.cultivarId }).map((p) => p.id));
    return this.state.surveys.filter((s) => {
      if (!plantIds.has(s.plant_id)) return false;
      if (f.from && s.survey_date < f.from) return false;
      if (f.to && s.survey_date > f.to) return false;
      return true;
    });
  },

  groupKeyFor(survey, axis) {
    const plant = this.plantById(survey.plant_id);
    if (!plant) return '—';
    if (axis === 'trial') return plant.trial_id;
    if (axis === 'line') return plant.line_id;
    return plant.cultivar_id;
  },

  groupLabel(key, axis) {
    if (axis === 'trial') { const t = this.trialById(key); return t ? t.name : key; }
    if (axis === 'line') { const l = this.lineById(key); return l ? `${l.name || l.id}（${this.cultivarName(l.cultivar_id)}）` : key; }
    return this.cultivarName(key);
  },

  groupsFor(axis, filter) {
    const f = filter || {};
    if (axis === 'trial') {
      return this.state.trials.filter((t) => !f.trialId || t.id === f.trialId)
        .map((t) => ({ key: t.id, label: t.name, sub: t.cropping_type || '' }));
    }
    if (axis === 'line') {
      return this.state.lines
        .filter((l) => !f.cultivarId || l.cultivar_id === f.cultivarId)
        .map((l) => ({ key: l.id, label: l.name || l.id, sub: this.cultivarName(l.cultivar_id) }));
    }
    return this.state.cultivars.filter((c) => !f.cultivarId || c.id === f.cultivarId)
      .map((c) => ({ key: c.id, label: c.name, sub: '' }));
  },

  aggregate(filter) {
    const f = Object.assign({ axis: 'cultivar', traits: DEFAULT_TRAITS }, filter || {});
    const plantFilter = { trialId: f.trialId, cultivarId: f.cultivarId };
    const basePlants = this.plantsFor(plantFilter);
    const records = this.filterRecords(f);
    const byPlant = new Map();
    basePlants.forEach((p) => byPlant.set(p.id, p));
    const groups = this.groupsFor(f.axis, plantFilter);
    const rows = groups.map((g) => {
      const gPlants = basePlants.filter((p) => {
        if (f.axis === 'trial') return p.trial_id === g.key;
        if (f.axis === 'line') return p.line_id === g.key;
        return p.cultivar_id === g.key;
      });
      const gPlantIds = new Set(gPlants.map((p) => p.id));
      const gRecs = records.filter((r) => gPlantIds.has(r.plant_id));
      const stats = {};
      (f.traits || []).forEach((t) => { stats[t] = traitStats(gRecs, t); });
      return {
        key: g.key, label: g.label, sub: g.sub,
        plantCount: gPlants.length,
        recordCount: gRecs.length,
        stats: stats
      };
    });
    const totals = {};
    (f.traits || []).forEach((t) => { totals[t] = traitStats(records, t); });
    return {
      rows: rows, totals: totals, recordCount: records.length,
      plantCount: basePlants.length, traits: f.traits || []
    };
  },

  /* ---------- dashboard metrics ---------- */
  metrics() {
    const surveys = this.state.surveys;
    const today = todayISO();
    const weekAgo = addDays(today, -6);
    const todayCount = surveys.filter((s) => s.survey_date === today).length;
    const weekCount = surveys.filter((s) => s.survey_date >= weekAgo && s.survey_date <= today).length;
    const latest = surveys.reduce((m, s) => (s.survey_date > m ? s.survey_date : m), '');
    const totalCells = surveys.length * CORE_GROWTH.length;
    let missing = 0;
    surveys.forEach((s) => CORE_GROWTH.forEach((k) => { if (!isNum(s[k])) missing++; }));
    const missingRate = totalCells ? (missing / totalCells) * 100 : 0;

    const last7 = [];
    for (let i = 6; i >= 0; i--) {
      const d = addDays(today, -i);
      last7.push({ date: d, count: surveys.filter((s) => s.survey_date === d).length });
    }

    const trialProgress = this.state.trials.map((t) => {
      const plants = this.state.plants.filter((p) => p.trial_id === t.id);
      const ids = new Set(plants.map((p) => p.id));
      const recs = surveys.filter((s) => ids.has(s.plant_id));
      const surveyed = new Set(recs.map((r) => r.plant_id)).size;
      const last = recs.reduce((m, r) => (r.survey_date > m ? r.survey_date : m), '');
      return {
        trial: t, plants: plants.length, surveyed: surveyed,
        records: recs.length, latest: last,
        pct: plants.length ? (surveyed / plants.length) * 100 : 0
      };
    });

    const missingByTrait = CORE_GROWTH.map((k) => {
      const miss = surveys.filter((s) => !isNum(s[k])).length;
      return {
        key: k, label: fieldLabel(k), unit: fieldUnit(k),
        missing: miss, rate: surveys.length ? (miss / surveys.length) * 100 : 0
      };
    }).sort((a, b) => b.missing - a.missing);

    return {
      total: surveys.length, todayCount, weekCount, latest, missing, missingRate,
      last7, trialProgress, missingByTrait, pending: this.state.queue.length
    };
  },

  recentEntries(n) {
    return this.state.surveys.slice().sort((a, b) => {
      if (a.survey_date !== b.survey_date) return b.survey_date.localeCompare(a.survey_date);
      return ts(b.updated_at) - ts(a.updated_at);
    }).slice(0, n || 8);
  }
};

/* ---------- helpers ---------- */
function bySurveyDateDesc(a, b) {
  if (a.survey_date !== b.survey_date) return String(b.survey_date).localeCompare(String(a.survey_date));
  return String(a.plant_id).localeCompare(String(b.plant_id));
}
function normalizeSurvey(r) {
  const rec = Object.assign({}, r);
  NUMERIC_KEYS.forEach((k) => { rec[k] = numOrNull(rec[k]); });
  if (typeof rec.avg_weight_manual === 'string') rec.avg_weight_manual = rec.avg_weight_manual === 'true' || rec.avg_weight_manual === 't';
  return rec;
}
function payloadOf(rec) {
  const p = {};
  ['id', 'plant_id', 'survey_date', 'surveyor', 'growth_stage']
    .concat(NUMERIC_KEYS).concat(DATE_KEYS)
    .concat(['notes', 'updated_at', 'created_at', 'avg_weight_manual'])
    .forEach((k) => { p[k] = rec[k] === undefined ? null : rec[k]; });
  return p;
}
function traitStats(records, key) {
  const vals = records.map((r) => r[key]).filter((v) => isNum(v)).map(Number);
  const miss = records.length - vals.length;
  return {
    n: vals.length, missing: miss,
    mean: rounded(mean(vals), 2),
    sd: rounded(sd(vals), 2),
    min: rounded(minOf(vals), 2),
    max: rounded(maxOf(vals), 2)
  };
}
