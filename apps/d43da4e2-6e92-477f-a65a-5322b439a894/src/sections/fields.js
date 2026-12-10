/* ============================================================
   fields.js — NARO-aligned survey item definitions
   Item names and units follow the survey standard and must not
   be renamed. `hint` is a short in-field explanation.
   ============================================================ */
'use strict';

const STAGES = ['定植期', '活着期', '生育期', '出蕾期', '開花期', '着果期', '収穫期', '収穫終期'];

const F = {
  survey_date: { key: 'survey_date', label: '調査日', type: 'date', required: true },
  surveyor: { key: 'surveyor', label: '調査者', type: 'text', required: true, placeholder: '例：調査員A', hint: '記録者名（イニシャルや担当記号でも可）' },
  growth_stage: { key: 'growth_stage', label: '生育ステージ', type: 'select', options: STAGES, required: true, hint: '調査時点の生育段階' },

  leaf_age: { key: 'leaf_age', label: '葉齢', unit: '枚', type: 'number', step: 0.1, dec: 1, min: 0, max: 40, required: true, dev: true, hint: '展開済みの本葉の枚数。未展開葉は数えない。' },
  attached_leaves: { key: 'attached_leaves', label: '着生葉数', unit: '枚', type: 'number', step: 1, dec: 0, min: 0, max: 60, required: true, dev: true, hint: '株に着いている展開葉の総数。' },
  plant_height: { key: 'plant_height', label: '草丈', unit: 'cm', type: 'number', step: 0.5, dec: 1, min: 5, max: 60, required: true, dev: true, hint: '地際から最長葉の先端までの高さ。' },
  canopy_height: { key: 'canopy_height', label: '草高', unit: 'cm', type: 'number', step: 0.5, dec: 1, min: 5, max: 60, required: true, dev: true, hint: '地際から草冠（葉群の頂部）までの高さ。' },
  petiole_length: { key: 'petiole_length', label: '葉柄長', unit: 'cm', type: 'number', step: 0.5, dec: 1, min: 2, max: 40, required: true, dev: true, hint: '最長葉の葉柄基部から小葉の付け根まで。' },
  petiole_diameter: { key: 'petiole_diameter', label: '葉柄径', unit: 'mm', type: 'number', step: 0.1, dec: 1, min: 1, max: 15, required: true, dev: true, hint: '葉柄中央部の太さ（ノギス）。' },
  leaflet_length: { key: 'leaflet_length', label: '小葉長', unit: 'cm', type: 'number', step: 0.1, dec: 1, min: 1, max: 15, required: true, dev: true, hint: '中央小葉の長さ。' },
  leaflet_width: { key: 'leaflet_width', label: '小葉幅', unit: 'cm', type: 'number', step: 0.1, dec: 1, min: 1, max: 15, required: true, dev: true, hint: '中央小葉の最大幅。' },
  crown_diameter: { key: 'crown_diameter', label: 'クラウン径', unit: 'mm', type: 'number', step: 0.1, dec: 1, min: 3, max: 40, required: true, dev: true, hint: 'クラウン（冠部）の最大径。' },
  spad: { key: 'spad', label: 'SPAD値', unit: '', type: 'number', step: 1, dec: 1, min: 5, max: 80, required: true, dev: true, hint: '葉緑素計の測定値（中央小葉で測定）。' },

  flower_bud_date: { key: 'flower_bud_date', label: '出蕾日', type: 'date', hint: '花蕾が確認できた日。' },
  flowering_date: { key: 'flowering_date', label: '開花日', type: 'date', hint: '最初の花が開いた日。' },
  flower_count: { key: 'flower_count', label: '着花数', unit: '個', type: 'number', step: 1, dec: 0, min: 0, max: 50, hint: '調査日に着生している花の数。' },
  fruit_set_count: { key: 'fruit_set_count', label: '着果数', unit: '個', type: 'number', step: 1, dec: 0, min: 0, max: 50, hint: '調査日に着生している果実（未熟含む）の数。' },

  harvest_date: { key: 'harvest_date', label: '収穫日', type: 'date', hint: '収穫を行った日。' },
  fruit_count: { key: 'fruit_count', label: '果実数', unit: '個', type: 'number', step: 1, dec: 0, min: 0, max: 200, hint: '収穫した果実の総数。' },
  total_yield: { key: 'total_yield', label: '総収量', unit: 'g', type: 'number', step: 5, dec: 1, min: 0, max: 5000, hint: '収穫果実の合計重量。' },
  marketable_count: { key: 'marketable_count', label: '商品果数', unit: '個', type: 'number', step: 1, dec: 0, min: 0, max: 200, hint: '等級・規格に適合した果実数。' },
  marketable_yield: { key: 'marketable_yield', label: '商品果収量', unit: 'g', type: 'number', step: 5, dec: 1, min: 0, max: 5000, hint: '商品果の合計重量（総収量以下であること）。' },
  avg_fruit_weight: { key: 'avg_fruit_weight', label: '平均一果重', unit: 'g', type: 'number', step: 0.1, dec: 2, min: 0, max: 120, auto: true, hint: '総収量 ÷ 果実数で自動計算。手修正もできます。' },

  brix: { key: 'brix', label: '糖度', unit: 'Brix', type: 'number', step: 0.1, dec: 1, min: 0, max: 25, hint: '果汁の糖度（Brix）。' },
  dry_matter: { key: 'dry_matter', label: '乾物率', unit: '%', type: 'number', step: 0.1, dec: 1, min: 0, max: 40, hint: '果実の乾物率。' },
  notes: { key: 'notes', label: '備考', type: 'textarea', hint: '病害虫・気象・作業メモなど（自由記述）。' }
};

const FORM_SECTIONS = [
  {
    key: 'basic', no: '01', title: '基本情報', icon: 'clipboard',
    desc: '調査日・調査者・生育ステージ',
    fields: ['survey_date', 'surveyor', 'growth_stage']
  },
  {
    key: 'growth', no: '02', title: '生育調査', icon: 'leaf',
    desc: '葉・草姿・クラウン・SPAD（10項目）',
    fields: ['leaf_age', 'attached_leaves', 'plant_height', 'canopy_height', 'petiole_length',
      'petiole_diameter', 'leaflet_length', 'leaflet_width', 'crown_diameter', 'spad']
  },
  {
    key: 'repro', no: '03', title: '生殖生長調査', icon: 'flower',
    desc: '出蕾・開花・着花・着果',
    fields: ['flower_bud_date', 'flowering_date', 'flower_count', 'fruit_set_count']
  },
  {
    key: 'yield', no: '04', title: '収量調査', icon: 'scale',
    desc: '収穫日・果実数・収量・商品果',
    fields: ['harvest_date', 'fruit_count', 'total_yield', 'marketable_count', 'marketable_yield', 'avg_fruit_weight']
  },
  {
    key: 'quality', no: '05', title: '品質調査', icon: 'beaker',
    desc: '糖度・乾物率・備考',
    fields: ['brix', 'dry_matter', 'notes']
  }
];

const CORE_GROWTH = ['leaf_age', 'attached_leaves', 'plant_height', 'canopy_height', 'petiole_length',
  'petiole_diameter', 'leaflet_length', 'leaflet_width', 'crown_diameter', 'spad'];

/* Numeric traits available in aggregation / export */
const TRAITS = [
  ...CORE_GROWTH,
  'flower_count', 'fruit_set_count',
  'fruit_count', 'total_yield', 'marketable_count', 'marketable_yield', 'avg_fruit_weight',
  'brix', 'dry_matter'
];

const DEFAULT_TRAITS = ['plant_height', 'leaf_age', 'spad'];

const NUMERIC_KEYS = TRAITS.slice();
const DATE_KEYS = ['flower_bud_date', 'flowering_date', 'harvest_date'];

function fieldDef(key) { return F[key] || null; }
function fieldUnit(key) { const f = F[key]; return f && f.unit ? f.unit : ''; }
function fieldLabel(key) { const f = F[key]; return f ? f.label : key; }
function colHeader(key) {
  const f = F[key];
  if (!f) return key;
  return f.unit ? `${f.label}(${f.unit})` : f.label;
}

/* Deviation rule: warn when a value falls below 50% or above 200% of the
   previous measurement of the same plant (field-typo guard). */
function deviationIssue(def, value, prev) {
  if (!def || !def.dev || !isNum(value) || !isNum(prev) || Number(prev) === 0) return null;
  const v = Number(value), p = Number(prev);
  if (v < p * 0.5) return { kind: 'dev', text: `前回値（${fmt(p)}${def.unit || ''}）の50%未満です` };
  if (v > p * 2) return { kind: 'dev', text: `前回値（${fmt(p)}${def.unit || ''}）の200%超です` };
  return null;
}
function rangeIssue(def, value) {
  if (!def || !isNum(value)) return null;
  const v = Number(value);
  if (def.min !== undefined && v < def.min) return { kind: 'range', text: `許容範囲 ${fmt(def.min)}〜${fmt(def.max)}${def.unit || ''} を外れています` };
  if (def.max !== undefined && v > def.max) return { kind: 'range', text: `許容範囲 ${fmt(def.min)}〜${fmt(def.max)}${def.unit || ''} を外れています` };
  return null;
}
