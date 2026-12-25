/**
 * CityMETER · Administrative Area — what the map and the panel read (`?m=`).
 *
 *   type            the units themselves: per province the number of units that have an outline (count), inside a
 *                   province the type of each unit (categorical, LDS series; the type word is also in every name)
 *   l:<layer>       points of one layer of the research sheet (11_POI_METRICS): per unit, and per province the sum of
 *                   its units (14_PROVINCE_POI_CONTEXT holds the same sums; scripts/build-data.py checks it)
 *   p:<indicator>   a province indicator (15, 16, 18 of the sheet): read per province only
 *
 * Every measure names its family (js/scales.js), its unit and the four parts of its provenance line
 * (dataset · source · date · boundary). A blank stays missing; a province or a unit outside a source's scope is
 * out of scope, never zero.
 */
import {LAYER_GROUPS, sumOver} from './model.js';
import {LANG} from './shell/i18n.js';

const EN = LANG === 'en';
export const L = (th, en) => (EN ? en : th);
export const isEnglish = () => EN;

const SHEET = L('ทะเบียนวิจัย Administrative area', 'research sheet “Administrative area”');
export const UNIT_BOUNDARY = L('ขอบ อปท. และแขวงของ CityMETER (ชุด 4 ต.ค. 2569)', 'CityMETER outlines of the local governments and khwaeng (4 Oct 2026 set)');
export const PROVINCE_BOUNDARY = L('ขอบจังหวัดของ CityMETER', 'CityMETER province outlines');

/** Province indicators: key → definition. `value(p)` reads data/provinces-data.json of one province. */
export const INDICATORS = [
  {key: 'population', th: 'คนในทะเบียนราษฎร', en: 'Registered population', unitTh: 'คน', unitEn: 'people', scale: 'count',
    periodTh: 'ต.ค. 2569', periodEn: 'Oct 2026', sourceTh: 'สำนักทะเบียน กรมการปกครอง (BORA)', sourceEn: 'Bureau of Registration Administration (BORA)',
    value: d => d?.population?.['2026-10']},
  {key: 'population-change', th: 'คนในทะเบียนเปลี่ยนไป', en: 'Change in registered population', unitTh: '%', unitEn: '%', scale: 'delta', decimals: 2,
    periodTh: 'ต.ค. 2569 เทียบ ต.ค. 2568', periodEn: 'Oct 2026 against Oct 2025', sourceTh: 'สำนักทะเบียน กรมการปกครอง (BORA)', sourceEn: 'Bureau of Registration Administration (BORA)',
    value: d => d?.population?.yoyPct},
  {key: 'visitors', th: 'ผู้เยี่ยมเยือน 12 เดือน', en: 'Visitors, 12 months', unitTh: 'คน', unitEn: 'visitors', scale: 'count',
    periodTh: 'พ.ย. 2568–ต.ค. 2569 (เม.ย.–ต.ค. 2569 ตัวเลขเบื้องต้น)', periodEn: 'Nov 2025–Oct 2026 (Apr–Oct 2026 preliminary)',
    sourceTh: 'กระทรวงการท่องเที่ยวและกีฬา', sourceEn: 'Ministry of Tourism and Sports', value: d => d?.visitors?.twelve},
  {key: 'cars', th: 'รถจดทะเบียนใหม่ รย.1–3', en: 'New vehicle registrations (RY 1–3)', unitTh: 'คัน', unitEn: 'vehicles', scale: 'count',
    periodTh: 'ม.ค.–ต.ค. 2569', periodEn: 'Jan–Oct 2026', sourceTh: 'กรมการขนส่งทางบก ผ่าน thai-auto-data', sourceEn: 'Department of Land Transport via thai-auto-data',
    value: d => d?.cars?.janOct2026},
  {key: 'gpp', th: 'ผลิตภัณฑ์มวลรวมจังหวัด (GPP)', en: 'Gross provincial product (GPP)', unitTh: 'ล้านบาท', unitEn: 'million baht', scale: 'price',
    periodTh: 'ปี 2567 ราคาประจำปี (เบื้องต้น)', periodEn: '2024, current prices (preliminary)', sourceTh: 'สศช. ผ่านสถิติรายปี สสช. ตาราง 10.1', sourceEn: 'NESDC via the NSO yearbook, table 10.1',
    value: d => d?.gpp?.million},
  {key: 'gpp-capita', th: 'GPP ต่อหัว', en: 'GPP per person', unitTh: 'บาท/คน', unitEn: 'baht per person', scale: 'density.capita',
    periodTh: 'ปี 2567 (เบื้องต้น) ตัวหารตามชุด GPP', periodEn: '2024 (preliminary), the GPP series’ own denominator', sourceTh: 'สศช. ผ่านสถิติรายปี สสช. ตาราง 10.1', sourceEn: 'NESDC via the NSO yearbook, table 10.1',
    value: d => d?.gpp?.perCapita},
  {key: 'lao-income', th: 'รายได้ของ อปท. ในจังหวัด', en: 'Revenue of the local governments', unitTh: 'ล้านบาท', unitEn: 'million baht', scale: 'price',
    periodTh: 'ปีงบประมาณ 2568', periodEn: 'Fiscal year 2025', sourceTh: 'กรมส่งเสริมการปกครองท้องถิ่น (ไม่รวม อบจ.)', sourceEn: 'Department of Local Administration (without the provincial organisation)',
    value: d => d?.laoIncome?.latestMillion, scope: d => d?.laoIncome?.status !== 'outside_source_scope'},
  {key: 'roads', th: 'ถนนท้องถิ่นที่รายงาน', en: 'Local roads reported', unitTh: 'กม.', unitEn: 'km', scale: 'count', decimals: 0,
    periodTh: 'ปี 2567', periodEn: '2024', sourceTh: 'รายงานโครงสร้างพื้นฐานด้านคมนาคม สนข.', sourceEn: 'OTP transport infrastructure report',
    value: d => d?.roads?.km, scope: d => d?.roads?.status !== 'outside_source_scope'},
];
export const INDICATOR = new Map(INDICATORS.map(x => [x.key, x]));

export const GROUP_LABEL = Object.freeze({
  area: {th: 'พื้นที่', en: 'Areas'}, province: {th: 'ตัวชี้วัดจังหวัด', en: 'Province indicators'},
  Land: {th: 'Land · ที่ดินและอาคาร', en: 'Land'}, Location: {th: 'Location · ทำเลและธุรกิจ', en: 'Location'}, Living: {th: 'Living · บริการและการใช้ชีวิต', en: 'Living'},
});

/** Every measure the picker offers, in order. */
export function measureList(metrics) {
  const out = [{key: 'type', group: 'area', th: 'ชนิดพื้นที่ (อปท./แขวง)', en: 'Area type (local government / khwaeng)'}];
  for (const x of INDICATORS) out.push({key: `p:${x.key}`, group: 'province', th: x.th, en: x.en});
  for (const g of LAYER_GROUPS) {
    for (const l of metrics.layers.filter(l => l.group === g)) out.push({key: `l:${l.key}`, group: g, th: l.th, en: l.en});
  }
  return out;
}

export const DEFAULT_MEASURE = 'type';

/** A measure key → its definition (null when unknown). */
export function resolveMeasure(key, metrics) {
  if (key === 'type') return {key, kind: 'type', th: 'ชนิดพื้นที่', en: 'Area type', scale: 'count', unitTh: 'หน่วย', unitEn: 'units'};
  if (key?.startsWith('p:')) {
    const x = INDICATOR.get(key.slice(2));
    return x ? {...x, key, kind: 'indicator'} : null;
  }
  if (key?.startsWith('l:')) {
    const l = metrics.byKey.get(key.slice(2));
    return l ? {key, kind: 'layer', layer: l, th: l.th, en: l.en, unitTh: l.unitTh, unitEn: l.unitEn, scale: 'count'} : null;
  }
  return null;
}

/** The measure's word for its unit in the page language. */
export const unitWord = m => (m ? L(m.unitTh, m.unitEn) : '');
export const nameOf = m => (m ? L(m.th, m.en) : '');

/**
 * The value of a measure for one province: {value, state} — state measured | no_record | out_of_scope.
 * `type` counts the province's units that have an outline.
 */
export function provinceValue(m, code, {index, metrics, pdata}) {
  if (!m) return {value: null, state: 'no_record'};
  if (m.kind === 'type') return {value: index.unitsByProvince.get(code)?.length ?? 0, state: 'measured'};
  if (m.kind === 'indicator') {
    const d = pdata?.[code];
    if (m.scope && !m.scope(d)) return {value: null, state: 'out_of_scope'};
    const v = m.value(d);
    return Number.isFinite(v) ? {value: v, state: 'measured'} : {value: null, state: 'no_record'};
  }
  const l = m.layer;
  if (!inScope(l, code)) return {value: null, state: 'out_of_scope'};
  const v = l.province?.[code];
  return Number.isFinite(v) ? {value: v, state: 'measured'} : {value: null, state: 'no_record'};
}

/** Bangkok-only layers (the source is Bangkok's own register): every other province is outside their scope. */
export const BANGKOK_ONLY = new Set(['condo', 'moto']);
export const inScope = (layer, code) => !BANGKOK_ONLY.has(layer.key) || code === 'BKK';

/** A unit's value for a layer measure: {value, state}. */
export function unitValue(m, i, {index, metrics}) {
  if (!m || m.kind !== 'layer') return {value: null, state: 'not_applicable'};
  if (!inScope(m.layer, index.units.province[i])) return {value: null, state: 'out_of_scope'};
  if (metrics.noResult.has(i)) return {value: null, state: 'no_result'};
  const v = m.layer.values[i];
  return Number.isFinite(v) ? {value: v, state: 'measured'} : {value: null, state: 'no_record'};
}

/** Sum of a layer over a province's units (the panel checks it against the province total). */
export const provinceSum = (layer, index, code) => sumOver(layer.values, index.unitsByProvince.get(code) || []);

/** The four parts of a provenance line. */
export function provenance(m, {level = 'country', index} = {}) {
  if (!m) return null;
  const boundary = level === 'unit' || (level === 'province' && m.kind !== 'indicator') ? UNIT_BOUNDARY : PROVINCE_BOUNDARY;
  if (m.kind === 'type') {
    return {dataset: L('Administrative area · ทะเบียน อปท. และแขวง', 'Administrative area · local governments and khwaeng'),
      source: L(`${SHEET} แท็บ 01, 03, 10 · ทะเบียน อปท. ของ CityMETER production`, `${SHEET}, tabs 01, 03, 10 · CityMETER production register`),
      date: L(`ทะเบียนตรวจ 28 พ.ย. 2569 · ขอบอ่าน ${thaiDate(index?.metadata?.outlines?.retrievedTo)}`, `register checked 28 Nov 2026 · outlines read ${englishDate(index?.metadata?.outlines?.retrievedTo)}`),
      boundary};
  }
  if (m.kind === 'indicator') {
    return {dataset: L(m.th, m.en), source: L(`${m.sourceTh} ผ่าน${SHEET}`, `${m.sourceEn} via the ${SHEET}`), date: L(m.periodTh, m.periodEn), boundary: PROVINCE_BOUNDARY};
  }
  const l = m.layer;
  const thaiName = /[ก-๙]/.test(l.name || '');
  return {dataset: L(`${l.th}${l.name ? ` (${l.name})` : ''}`, `${l.en}${l.name && !thaiName ? ` (${l.name})` : ''}`),
    source: L(`${SHEET} แท็บ 11_POI_METRICS`, `${SHEET}, tab 11_POI_METRICS`), date: periodText(l.period), boundary};
}

/** The sheet's reference period as readable text (some layers carry a small JSON). */
export function periodText(period) {
  const p = String(period || '').trim();
  if (!p) return L('ไม่ระบุในทะเบียน', 'not stated in the sheet');
  if (p.startsWith('{')) {
    try {
      const o = JSON.parse(p);
      const parts = Object.entries(o).map(([k, v]) => `${k === 'readOn' ? L('อ่าน', 'read') : k === 'builtOn' ? L('สร้าง', 'built') : k === 'checkedOn' ? L('ตรวจ', 'checked') : k === 'catalogCheckedOn' ? L('ตรวจแค็ตตาล็อก', 'catalogue checked') : k} ${EN ? englishDate(v) : thaiDate(v)}`);
      return parts.join(' · ');
    } catch { return p; }
  }
  return /^\d{4}-\d{2}-\d{2}$/.test(p) ? (EN ? englishDate(p) : thaiDate(p)) : p;
}

const TH_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** '2026-12-02' → '2 ธ.ค. 2569'. */
export function thaiDate(iso) {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(String(iso || ''));
  if (!m) return String(iso || '');
  return `${m[3] ? `${Number(m[3])} ` : ''}${TH_MONTHS[Number(m[2]) - 1]} ${Number(m[1]) + 543}`;
}
/** '2026-12-02' → '2 Dec 2026'. */
export function englishDate(iso) {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(String(iso || ''));
  if (!m) return String(iso || '');
  return `${m[3] ? `${Number(m[3])} ` : ''}${EN_MONTHS[Number(m[2]) - 1]} ${m[1]}`;
}
/** '2026-10' → 'ต.ค. 69' (short, for chart ticks). */
export const shortMonth = ym => {
  const m = /^(\d{4})-(\d{2})/.exec(ym || '');
  return m ? (EN ? `${EN_MONTHS[Number(m[2]) - 1]} ${m[1].slice(2)}` : `${TH_MONTHS[Number(m[2]) - 1]} ${String(Number(m[1]) + 543).slice(2)}`) : ym;
};
