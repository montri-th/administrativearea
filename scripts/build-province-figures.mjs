#!/usr/bin/env node
/**
 * (0.11.0, widened in 0.13.0 and 0.15.0 · VP-01) Every province figure this demo holds, against the 77 provinces, for the other demos' «จังหวัดนี้เทียบ
 * 77 จังหวัด». The owner, 2026-12-25: data kept by province, such as registered vehicles, is the context of the smaller
 * areas (3 > 2 > 1) when compared with the other provinces (09:27); totals and per-head figures apart, so that quantity
 * and quality read apart (plan VP-01, approved 09:55); and proxies from every dataset we hold, used to the full (11:40).
 *
 * Six groups: the size of the market (totals), spending-power signals (per head — proxies, never income, spending or
 * sales), who lives there (shares and rates), shops and services per head (0.13.0: what the sibling demos count, read by
 * scripts/read-family-counts.py), the ground (0.15.0: density, and flooding seen by satellite) and the direction against
 * the year before. The six figures of this page's own
 * province cards keep the cards' values and levels (js/insight.js provinceFigureLevels); every other figure is read from
 * the same files the page's trend blocks read (data/trend/*.json, the population packs, data/provinces-data.json) and
 * levelled the same way (js/levels.js provinceLevels: mid-rank percentile among the provinces with a value).
 *
 * A per-head figure divides by the people in the civil register of the same period, and says so: a province where more
 * people live than are registered reads higher per head than it is.
 *
 * Writes data/context/province-figures.json (schema citymeter-province-figures/2); --check compares and writes nothing.
 *
 *   node scripts/build-province-figures.mjs [--built-on YYYY-MM-DD] [--check]
 */
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {provinceFigureLevels} from '../js/insight.js';
import {provinceLevels} from '../js/levels.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = 'data/provinces-data.json';
const OUT = 'data/context/province-figures.json';
const args = process.argv.slice(2);
const flag = name => args.includes(name);
const opt = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : ''; };

const inputs = [];
const readBytes = f => { const b = readFileSync(join(ROOT, f)); inputs.push([f, createHash('sha256').update(b).digest('hex')]); return b; };
const readJSON = f => JSON.parse(readBytes(f));

const doc = readJSON(SRC);
const pdata = doc.provinces;
const meta = doc.metadata;
const CODES = Object.keys(pdata).sort();
const outside = x => x?.status === 'outside_source_scope';

/* ---------- series readers (citymeter-trend/1): only measured values count; anything else is missing ---------- */
const MEASURED = new Set(['measured', 'measured_zero']); // a measured zero is a value; no_data, suppressed and not_yet are not
const trendCache = new Map();
const trend = name => { if (!trendCache.has(name)) trendCache.set(name, readJSON(`data/trend/${name}.json`)); return trendCache.get(name); };
/** {period → value} of a province in a trend file (one part of a flow when `part` is given). */
function series(name, code, part = '') {
  const out = new Map();
  for (const r of trend(name).areas?.[code] || []) {
    if (!MEASURED.has(r[2]) || !Number.isFinite(r[1])) continue;
    if (part ? r[3] !== part : r.length > 3 && r[3]) continue;
    out.set(r[0], r[1]);
  }
  return out;
}
const packCache = new Map();
/** {month → value} of one measure of a province's population pack. */
function pack(code, measure) {
  if (!packCache.has(code)) packCache.set(code, readJSON(`data/trend/population-pack/${code}.json`));
  const out = new Map();
  for (const r of packCache.get(code).docs?.[measure]?.areas?.[code] || []) if (MEASURED.has(r[2]) && Number.isFinite(r[1])) out.set(r[0], r[1]);
  return out;
}
const months = (end, n) => { // the n months ending at `end` (yyyy-mm), oldest first
  let [y, m] = end.split('-').map(Number);
  const out = [];
  for (let i = 0; i < n; i++) { out.unshift(`${y}-${String(m).padStart(2, '0')}`); if (--m === 0) { m = 12; y--; } }
  return out;
};
/** The sum of every listed period, or NaN when one is missing (never a partial sum). */
const sumOf = (s, periods) => periods.reduce((a, p) => (s.has(p) ? a + s.get(p) : NaN), 0);
/** The mean of a year's measured months of a stock (at least 6), as the trend panel reads a stock. */
function yearMean(s, year) {
  const v = months(`${year}-12`, 12).filter(p => s.has(p)).map(p => s.get(p));
  return v.length >= 6 ? v.reduce((a, b) => a + b, 0) / v.length : NaN;
}
const pct = (a, b) => (Number.isFinite(a) && Number.isFinite(b) && b > 0 ? (100 * (a - b)) / b : NaN);
const per = (a, b, k = 1) => (Number.isFinite(a) && Number.isFinite(b) && b > 0 ? (k * a) / b : NaN);

/* ---------- periods in words ---------- */
const TH_M = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const EN_M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthTh = p => `${TH_M[Number(p.slice(5)) - 1]} ${Number(p.slice(0, 4)) + 543}`;
const monthEn = p => `${EN_M[Number(p.slice(5)) - 1]} ${p.slice(0, 4)}`;
const span12 = end => { const m = months(end, 12); return [`${monthTh(m[0])}–${monthTh(end)}`, `${monthEn(m[0])}–${monthEn(end)}`]; };
const yearTh = y => `ปี ${Number(y) + 543}`;

/* ---------- the latest periods the files hold ---------- */
const END = {
  companies: trend('companies').time.end, vehicles: trend('vehicles-new').time.end,
  pop: '2026-11', // the packs' latest month; checked below
};
const lastYear = name => { // the latest year in which every province of the file has a measured value
  const t = trend(name);
  const parts = (t.measure.parts || []).map(p => p.id);
  const codes = Object.keys(t.areas).filter(c => c !== 'TH');
  for (let y = Number(t.time.end.slice(0, 4)); y >= Number(t.time.start.slice(0, 4)); y--) {
    const ok = codes.every(c => (parts.length ? parts : ['']).every(p => series(name, c, p).has(String(y))));
    if (ok) return String(y);
  }
  throw new Error(`${name}: no year every province has`);
};
const Y = {emp: lastYear('employment'), elec: lastYear('electricity-residential'), doc: lastYear('health-doctors'), moves: lastYear('moves'), births: lastYear('births-deaths')};
const prev = y => String(Number(y) - 1);
const CO12 = months(END.companies, 12), CO24 = months(END.companies, 24).slice(0, 12);
// The five latest years the registration file closes (2026 is still open): the department's pages to 2023, its monthly reports since 2024.
const CONDO = ['2021', '2022', '2023', '2024', '2025'];
for (const code of CODES) if (!pack(code, 'population').has(END.pop)) throw new Error(`${code}: the population pack has no ${END.pop}`);

const src = id => meta.sources[id]?.name || id;
const tsrc = name => trend(name).source.name;
const POP = 'ทะเบียนราษฎร (CityMETER production) · ชุดคนในทะเบียนรายเดือนของ Administrative Area';

/* ---------- what the sibling demos count, by province (0.13.0: scripts/read-family-counts.py) ---------- */
const family = readJSON('data/context/family-counts.json');
if (family.schema !== 'citymeter-family-counts/1') throw new Error('family counts: schema');
const fam = id => family.sets[id];
const popNow = c => pack(c, 'population').get(END.pop);
// the household survey (0.13.0): average income from the trend file, households and their size from the market pack's country file
const HH_ROUND = '2025', HH_FIRST = trend('household-income').time.start, survey = readJSON('data/market/TH.json').areas;
const NSO = {th: 'สำนักงานสถิติแห่งชาติ', en: 'NSO'}, HH_SRC = 'สำนักงานสถิติแห่งชาติ การสำรวจภาวะเศรษฐกิจและสังคมของครัวเรือน 2568';
const HH_NOTE = {th: 'ค่าประมาณจากการสำรวจตัวอย่างของทั้งจังหวัด จังหวัดเล็กแกว่งได้มากระหว่างรอบ', en: 'An estimate from a sample survey of the whole province; a small province moves a lot between rounds'};
const DEN_NOW = {th: `คนในทะเบียน ${monthTh(END.pop)}`, en: `registered people, ${monthEn(END.pop)}`};
const FSRC = id => `${fam(id).by} · ${fam(id).source.repo}@${fam(id).source.commit.slice(0, 7)}`;
/** A demo's records per 100,000 registered people: how thick the service is on the ground, never sales. */
const perHead = (id, key, th, en) => ({id, group: 'retail', by: {th: fam(key).by, en: fam(key).by}, fmt: 'd1', th: `${th}ต่อคนแสนคน`, en: `${en} per 100,000 people`, period: fam(key).dateTh, periodEn: fam(key).dateEn,
  unit: `${fam(key).unit}ต่อแสนคน`, unitEn: 'per 100,000 people', sources: [FSRC(key), POP], den: DEN_NOW, value: c => per(fam(key).p[c], popNow(c), 1e5),
  ...(fam(key).unknown ? {note: {th: `${fam(key).unknown.toLocaleString('en-US')} จาก ${fam(key).total.toLocaleString('en-US')} รายการยังไม่รู้จังหวัด จึงไม่นับในจังหวัดใด`, en: `${fam(key).unknown.toLocaleString('en-US')} of ${fam(key).total.toLocaleString('en-US')} records have no known province and count in none`}} : {})});

/* ---------- the ground (0.15.0: scripts/build-flood.py) ---------- */
const flood = readJSON('data/context/flood.json');
if (flood.schema !== 'citymeter-flood-history/1') throw new Error('flood history: schema');
/** Percent of the province in each year; a year without a figure is a year satellites saw none (0 seen, not a dry year). */
const floodOf = c => (flood.areas[c] || flood.years.map(() => null)).map(x => (x ?? 0) / 100);
const FLOOD_SPAN = {th: `${flood.years[0] + 543}–${flood.years.at(-1) + 543}`, en: `${flood.years[0]}–${flood.years.at(-1)}`};
const FLOOD_NOTE = {th: 'รวมทุกครั้งในปีเดียวกัน ดาวเทียมเห็นน้ำในที่โล่งได้ดีกว่าในเมือง จังหวัดที่เป็นเมืองจึงอาจอ่านได้ต่ำกว่าจริง · ไม่ใช่ระดับความเสี่ยงของทางการ', en: 'Every flood of a year together; a satellite sees water in the open better than between buildings, so an urban province may read lower than it was; not an official risk rating'};
const areaOfProvince = new Map(readJSON('data/index.json').provinces.map(p => [p.id, p.areaSqm]));

/* ---------- the measures ---------- */
const withAge = code => ['population-age-0-14', 'population-age-15-59', 'population-age-60-plus'].map(m => pack(code, m).get(END.pop));
const G = {size: 'size', power: 'power', people: 'people', retail: 'retail', trend: 'trend', land: 'land'};
const [co12Th, co12En] = span12(END.companies);
const MEASURES = [
  // —— the size of the market (totals)
  {id: 'pop', group: G.size, by: {th: 'กรมการปกครอง', en: 'DOPA'}, short: {th: 'คนในทะเบียน', en: 'Registered people'}, card: 'pop', lead: true, fmt: 'int', th: 'คนในทะเบียนราษฎร', en: 'Registered population', period: 'ต.ค. 2569', periodEn: 'Oct 2026', unit: 'คน', unitEn: 'people',
    sources: [src('bora_population_control')], value: c => pdata[c]?.population?.['2026-10']},
  {id: 'emp', group: G.size, by: {th: 'สำนักงานสถิติแห่งชาติ', en: 'NSO'}, short: {th: 'ผู้มีงานทำ', en: 'People employed'}, lead: true, fmt: 'int', th: 'ผู้มีงานทำ (เฉลี่ยทั้งปี)', en: 'People employed (mean of the year)', period: yearTh(Y.emp), periodEn: Y.emp, unit: 'พันคน', unitEn: 'thousand people',
    sources: [tsrc('employment')], value: c => series('employment', c).get(Y.emp)},
  {id: 'vis', group: G.size, by: {th: 'กระทรวงการท่องเที่ยวและกีฬา', en: 'MOTS'}, short: {th: 'ผู้เยี่ยมเยือน', en: 'Visitors'}, card: 'vis', lead: true, fmt: 'int', th: 'ผู้เยี่ยมเยือน 12 เดือน', en: 'Visitors, 12 months', period: 'พ.ย. 2568–ต.ค. 2569', periodEn: 'Nov 2025–Oct 2026', unit: 'คน-ครั้ง', unitEn: 'visits',
    sources: [src('mots_visitors_province_month')], value: c => pdata[c]?.visitors?.twelve},
  {id: 'hh', group: G.size, by: NSO, fmt: 'int', th: 'ครัวเรือน', en: 'Households', period: 'ปี 2568 · ค่าประมาณจากการสำรวจ', periodEn: '2025 · survey estimate', unit: 'ครัวเรือน', unitEn: 'households',
    sources: [HH_SRC], value: c => survey[c]?.w?.hh, note: HH_NOTE},
  {id: 'rcpt', group: G.size, by: {th: 'กระทรวงการท่องเที่ยวและกีฬา', en: 'MOTS'}, short: {th: 'รายได้จากผู้เยี่ยมเยือน', en: 'Visitor receipts'}, lead: true, fmt: 'int', th: 'รายได้จากผู้เยี่ยมเยือน 12 เดือน', en: 'Visitor receipts, 12 months', period: 'พ.ย. 2568–ต.ค. 2569 · เบื้องต้น', periodEn: 'Nov 2025–Oct 2026 · preliminary', unit: 'ล้านบาท', unitEn: 'million baht',
    sources: [src('mots_visitors_province_month')], value: c => pdata[c]?.visitors?.twelveReceiptsMillion,
    note: {th: 'รายได้จากผู้เยี่ยมเยือนตามที่กระทรวงประมาณ ไม่ใช่ยอดขายของร้านค้า', en: 'Receipts as the ministry estimates them, not shops’ sales'}},
  {id: 'students', group: G.size, by: {th: 'ชุดโรงเรียนของ CityMETER', en: 'CityMETER School'}, fmt: 'int', th: 'นักเรียนในโรงเรียนที่มีตัวเลข', en: 'Students in the schools with a figure', period: 'ปีการศึกษา 2569', periodEn: 'school year 2026', unit: 'คน', unitEn: 'students',
    sources: [src('school_demo_2026_province')], value: c => pdata[c]?.schools?.students},
  {id: 'facWk', group: G.size, by: {th: fam('facwk').by, en: fam('facwk').by}, fmt: 'int', th: 'คนงานโรงงานตามทะเบียน', en: 'Factory workers in the register', period: fam('facwk').dateTh, periodEn: fam('facwk').dateEn, unit: 'คน', unitEn: 'workers',
    sources: [FSRC('facwk')], value: c => fam('facwk').p[c],
    note: {th: 'จำนวนตามทะเบียนโรงงาน ไม่ใช่การจ้างงานวันนี้', en: 'Workers as the factory register states them, not employment today'}},
  {id: 'gpp', group: G.size, by: {th: 'สศช.', en: 'NESDC'}, short: {th: 'GPP', en: 'GPP'}, card: 'gpp', lead: true, fmt: 'int', th: 'ผลิตภัณฑ์มวลรวมจังหวัด (GPP)', en: 'Gross provincial product (GPP)', period: 'ปี 2567 · เบื้องต้น', periodEn: '2024 · preliminary', unit: 'ล้านบาท', unitEn: 'million baht',
    sources: [src('gpp_2024_nso_yearbook')], value: c => pdata[c]?.gpp?.million},
  {id: 'elecBiz', group: G.size, by: {th: 'กระทรวงพลังงาน', en: 'Ministry of Energy'}, fmt: 'int', th: 'ไฟฟ้าที่กิจการใช้', en: 'Electricity sold to businesses', period: yearTh(Y.elec), periodEn: Y.elec, unit: 'ล้านหน่วย', unitEn: 'GWh',
    sources: [tsrc('electricity-business')], value: c => series('electricity-business', c).get(Y.elec)},
  {id: 'coNew', group: G.size, by: {th: 'กรมพัฒนาธุรกิจการค้า', en: 'DBD'}, fmt: 'int', th: 'นิติบุคคลจดทะเบียนใหม่ 12 เดือน', en: 'Businesses registered, 12 months', period: co12Th, periodEn: co12En, unit: 'ราย', unitEn: 'businesses',
    sources: [tsrc('companies')], value: c => sumOf(series('companies', c, 'new'), CO12)},
  {id: 'coCap', group: G.size, by: {th: 'กรมพัฒนาธุรกิจการค้า', en: 'DBD'}, fmt: 'int', th: 'ทุนจดทะเบียนของนิติบุคคลจดใหม่ 12 เดือน', en: 'Registered capital of the businesses registered, 12 months', period: co12Th, periodEn: co12En, unit: 'ล้านบาท', unitEn: 'million baht',
    sources: [tsrc('companies-capital')], value: c => sumOf(series('companies-capital', c), CO12),
    note: {th: 'ทุนจดทะเบียนไม่ใช่เงินลงทุนจริงหรือรายได้', en: 'Registered capital is not money invested or revenue'}},
  {id: 'cars', group: G.size, by: {th: 'กรมการขนส่งทางบก', en: 'DLT'}, basis: {th: 'นับตามจังหวัดที่จดทะเบียน', en: 'by province of registration'}, card: 'cars', fmt: 'int', th: 'รถใหม่ที่จดทะเบียนในจังหวัดนี้ รย.1–3', en: 'New vehicles registered in this province, types 1–3', period: 'ม.ค.–ต.ค. 2569', periodEn: 'Jan–Oct 2026', unit: 'คัน', unitEn: 'vehicles',
    sources: [src('dlt_ry1_ry2_ry3_province_month')], value: c => pdata[c]?.cars?.janOct2026,
    note: {th: 'นับตามจังหวัดที่จดทะเบียน รถที่ซื้อผ่านสินเชื่อมักจดในจังหวัดของผู้ให้สินเชื่อ (ส่วนใหญ่กรุงเทพฯ) จึงไม่ใช่จำนวนรถที่คนในจังหวัดซื้อ',
      en: 'Counted by the province of registration; a vehicle bought on credit is often registered where the lender is (mostly Bangkok), so this is not the vehicles the province’s people buy'}},
  {id: 'inc', group: G.size, by: {th: 'กรมส่งเสริมการปกครองท้องถิ่น', en: 'DLA'}, card: 'inc', fmt: 'int', th: 'รายได้ อปท. ในจังหวัด', en: 'Local-government revenue in the province', period: 'ปีงบ 2567', periodEn: 'FY2024', unit: 'ล้านบาท', unitEn: 'million baht',
    sources: [src('lao_income_province_fy')], value: c => (outside(pdata[c]?.laoIncome) ? 'outside' : pdata[c]?.laoIncome?.fy2024Million)},

  // —— spending-power signals (per head: proxies)
  {id: 'hhInc', group: G.power, by: NSO, short: {th: 'รายได้ครัวเรือน', en: 'Household income'}, lead: true, fmt: 'int', th: 'รายได้เฉลี่ยของครัวเรือนต่อเดือน', en: 'Average household income a month', period: 'ปี 2568 · ค่าประมาณจากการสำรวจ', periodEn: '2025 · survey estimate', unit: 'บาทต่อเดือน', unitEn: 'baht a month',
    sources: [HH_SRC], value: c => series('household-income', c).get(HH_ROUND), den: {th: 'ครัวเรือนในจังหวัด ตามการสำรวจเดียวกัน', en: 'households of the province, the same survey'},
    note: {th: `${HH_NOTE.th} · ค่าเฉลี่ยของทุกครัวเรือน ไม่ใช่รายได้ของลูกค้าร้านใดหรือของอำเภอใด`, en: `${HH_NOTE.en}; the average of all households, not the income of a shop’s customers or of one district`}},
  {id: 'hhIncChg', group: G.power, by: NSO, fmt: 'spct', th: `รายได้เฉลี่ยของครัวเรือน เทียบ ${yearTh(HH_FIRST)}`, en: `Average household income, against ${HH_FIRST}`, period: `ปี 2568 เทียบ ${yearTh(HH_FIRST)}`, periodEn: `2025 on ${HH_FIRST}`, unit: '%', unitEn: '%',
    sources: [HH_SRC], value: c => pct(series('household-income', c).get(HH_ROUND), series('household-income', c).get(HH_FIRST)),
    note: {th: `ตามราคาของปีที่สำรวจ ไม่ปรับเงินเฟ้อ · ทั้งประเทศ ${pct(series('household-income', 'TH').get(HH_ROUND), series('household-income', 'TH').get(HH_FIRST)).toFixed(1)}% · จังหวัดเล็กแกว่งได้มากระหว่างรอบ`, en: `In the baht of each survey year, not adjusted for prices; the whole country ${pct(series('household-income', 'TH').get(HH_ROUND), series('household-income', 'TH').get(HH_FIRST)).toFixed(1)}%; a small province moves a lot between rounds`}},
  {id: 'gppPc', group: G.power, by: {th: 'สศช.', en: 'NESDC'}, short: {th: 'GPP ต่อหัว', en: 'GPP per person'}, lead: true, fmt: 'int', th: 'GPP ต่อหัว', en: 'GPP per person', period: 'ปี 2567 · เบื้องต้น', periodEn: '2024 · preliminary', unit: 'บาทต่อคน', unitEn: 'baht per person',
    sources: [src('gpp_2024_nso_yearbook')], value: c => pdata[c]?.gpp?.perCapita,
    note: {th: 'ค่าต่อหัวของแหล่งเอง มูลค่าการผลิตในจังหวัด ไม่ใช่รายได้ของครัวเรือน', en: 'The source’s own per-head figure: the value produced in the province, not household income'}},
  {id: 'elecResPc', group: G.power, by: {th: 'กระทรวงพลังงาน', en: 'Ministry of Energy'}, short: {th: 'ไฟฟ้าบ้านต่อคน', en: 'Home electricity per person'}, lead: true, fmt: 'int', th: 'ไฟฟ้าบ้านอยู่อาศัยต่อคน', en: 'Electricity sold to homes, per person', period: yearTh(Y.elec), periodEn: Y.elec, unit: 'หน่วยต่อคนต่อปี', unitEn: 'kWh per person a year',
    sources: [tsrc('electricity-residential'), POP], den: {th: `คนในทะเบียนเฉลี่ย ${yearTh(Y.elec)}`, en: `registered people, mean of ${Y.elec}`},
    value: c => per(series('electricity-residential', c).get(Y.elec), yearMean(pack(c, 'population'), Y.elec), 1e6)},
  {id: 'coNewPk', group: G.power, by: {th: 'กรมพัฒนาธุรกิจการค้า', en: 'DBD'}, short: {th: 'ธุรกิจจดใหม่ต่อพันคน', en: 'New businesses per 1,000'}, lead: true, fmt: 'd2', th: 'นิติบุคคลจดใหม่ต่อคนพันคน', en: 'Businesses registered per 1,000 people', period: co12Th, periodEn: co12En, unit: 'รายต่อพันคน', unitEn: 'per 1,000 people',
    sources: [tsrc('companies'), POP], den: {th: `คนในทะเบียน ${monthTh(END.pop)}`, en: `registered people, ${monthEn(END.pop)}`},
    value: c => per(sumOf(series('companies', c, 'new'), CO12), pack(c, 'population').get(END.pop), 1000)},
  {id: 'incPc', group: G.power, by: {th: 'กรมส่งเสริมการปกครองท้องถิ่น', en: 'DLA'}, fmt: 'int', th: 'รายได้ อปท. ต่อคน', en: 'Local-government revenue per person', period: 'ปีงบ 2567', periodEn: 'FY2024', unit: 'บาทต่อคน', unitEn: 'baht per person',
    sources: [src('lao_income_province_fy'), POP], den: {th: 'คนในทะเบียนเฉลี่ย ปี 2567', en: 'registered people, mean of 2024'},
    value: c => (outside(pdata[c]?.laoIncome) ? 'outside' : per(pdata[c]?.laoIncome?.fy2024Million, yearMean(pack(c, 'population'), '2024'), 1e6))},
  {id: 'docPk', group: G.power, by: {th: 'กระทรวงสาธารณสุข', en: 'MOPH'}, short: {th: 'แพทย์ต่อหมื่นคน', en: 'Doctors per 10,000'}, lead: true, fmt: 'd1', th: 'แพทย์ต่อคนหมื่นคน', en: 'Doctors per 10,000 people', period: yearTh(Y.doc), periodEn: Y.doc, unit: 'คนต่อหมื่นคน', unitEn: 'per 10,000 people',
    sources: [tsrc('health-doctors'), POP], den: {th: `คนในทะเบียนเฉลี่ย ${yearTh(Y.doc)}`, en: `registered people, mean of ${Y.doc}`},
    value: c => per(series('health-doctors', c).get(Y.doc), yearMean(pack(c, 'population'), Y.doc), 1e4),
    note: {th: 'แพทย์ตามหน่วยบริการที่ตอบสำรวจของกระทรวงสาธารณสุข ไม่ใช่แพทย์ทุกคนในจังหวัด', en: 'Doctors of the service units that answered the ministry’s survey, not every doctor in the province'}},

  {id: 'rcptPv', group: G.power, by: {th: 'กระทรวงการท่องเที่ยวและกีฬา', en: 'MOTS'}, short: {th: 'รายได้ต่อผู้เยี่ยมเยือน', en: 'Receipts per visitor'}, lead: true, fmt: 'int', th: 'รายได้ต่อผู้เยี่ยมเยือนหนึ่งคน-ครั้ง', en: 'Receipts per visit', period: 'พ.ย. 2568–ต.ค. 2569 · เบื้องต้น', periodEn: 'Nov 2025–Oct 2026 · preliminary', unit: 'บาทต่อคน-ครั้ง', unitEn: 'baht per visit',
    sources: [src('mots_visitors_province_month')], den: {th: 'ผู้เยี่ยมเยือน 12 เดือนเดียวกัน', en: 'visitors of the same 12 months'},
    value: c => per(pdata[c]?.visitors?.twelveReceiptsMillion, pdata[c]?.visitors?.twelve, 1e6),
    note: {th: 'ผู้เยี่ยมเยือนนับทั้งคนค้างคืนและไปเช้าเย็นกลับ', en: 'Visitors include overnight guests and day visitors'}},

  // —— who lives there (shares and rates)
  {id: 'age014', group: G.people, by: {th: 'กรมการปกครอง', en: 'DOPA'}, fmt: 'pct', th: 'เด็กอายุ 0–14 ปี', en: 'Children aged 0–14', period: monthTh(END.pop), periodEn: monthEn(END.pop), unit: '%', unitEn: '%', den: {th: 'คนที่มีอายุในทะเบียน', en: 'people with an age in the register'},
    sources: [POP], value: c => { const [a, b, d] = withAge(c); return per(a, a + b + d, 100); }},
  {id: 'age60', group: G.people, by: {th: 'กรมการปกครอง', en: 'DOPA'}, fmt: 'pct', th: 'ผู้สูงอายุ 60 ปีขึ้นไป', en: 'People aged 60 and over', period: monthTh(END.pop), periodEn: monthEn(END.pop), unit: '%', unitEn: '%', den: {th: 'คนที่มีอายุในทะเบียน', en: 'people with an age in the register'},
    sources: [POP], value: c => { const [a, b, d] = withAge(c); return per(d, a + b + d, 100); }},
  {id: 'empRatio', group: G.people, lead: true, by: {th: 'สำนักงานสถิติแห่งชาติ', en: 'NSO'}, short: {th: 'ผู้มีงานทำเทียบคนวัยทำงานในทะเบียน', en: 'Employed against registered working-age people'}, fmt: 'int', th: 'ผู้มีงานทำเทียบคนในทะเบียนวัย 15–59 ปี', en: 'People employed against registered people aged 15–59', period: yearTh(Y.emp), periodEn: Y.emp, unit: 'ต่อ 100 คน', unitEn: 'per 100',
    sources: [tsrc('employment'), POP], den: {th: `คนในทะเบียนวัย 15–59 ปี เฉลี่ย ${yearTh(Y.emp)}`, en: `registered people aged 15–59, mean of ${Y.emp}`},
    value: c => per(series('employment', c).get(Y.emp) * 1000, yearMean(pack(c, 'population-age-15-59'), Y.emp), 100),
    note: {th: 'ผู้มีงานทำมาจากการสำรวจคนที่อยู่จริง ค่าที่เกิน 100 จึงบอกว่ามีคนทำงานอยู่ในจังหวัดมากกว่าคนวัยทำงานในทะเบียน',
      en: 'The employed come from a survey of the people who live there, so a value over 100 says more people work in the province than its registered working-age people'}},
  {id: 'visPc', group: G.people, lead: true, by: {th: 'กระทรวงการท่องเที่ยวและกีฬา', en: 'MOTS'}, short: {th: 'ผู้เยี่ยมเยือนต่อคนในทะเบียน', en: 'Visits per registered person'}, fmt: 'd1', th: 'ผู้เยี่ยมเยือนต่อคนในทะเบียนหนึ่งคน', en: 'Visits per registered person', period: 'พ.ย. 2568–ต.ค. 2569', periodEn: 'Nov 2025–Oct 2026', unit: 'ครั้งต่อคน', unitEn: 'visits per person',
    sources: [src('mots_visitors_province_month'), src('bora_population_control')], den: {th: 'คนในทะเบียน ต.ค. 2569', en: 'registered people, Oct 2026'},
    value: c => per(pdata[c]?.visitors?.twelve, pdata[c]?.population?.['2026-10'])},
  {id: 'netMoves', group: G.people, by: {th: 'กรมการปกครอง', en: 'DOPA'}, fmt: 'sd1', th: 'ย้ายเข้าสุทธิตามทะเบียนบ้านต่อคนพันคน', en: 'Net registered moves in per 1,000 people', period: yearTh(Y.moves), periodEn: Y.moves, unit: 'ครั้งต่อพันคน', unitEn: 'per 1,000 people',
    sources: [tsrc('moves'), POP], den: {th: `คนในทะเบียนเฉลี่ย ${yearTh(Y.moves)}`, en: `registered people, mean of ${Y.moves}`},
    value: c => per(series('moves', c, 'in').get(Y.moves) - series('moves', c, 'out').get(Y.moves), yearMean(pack(c, 'population'), Y.moves), 1000)},
  {id: 'birthsPk', group: G.people, by: {th: 'กรมการปกครอง', en: 'DOPA'}, fmt: 'd1', th: 'คนเกิดต่อคนพันคน', en: 'Births per 1,000 people', period: yearTh(Y.births), periodEn: Y.births, unit: 'คนต่อพันคน', unitEn: 'per 1,000 people',
    sources: [tsrc('births-deaths'), POP], den: {th: `คนในทะเบียนเฉลี่ย ${yearTh(Y.births)}`, en: `registered people, mean of ${Y.births}`},
    value: c => per(series('births-deaths', c, 'births').get(Y.births), yearMean(pack(c, 'population'), Y.births), 1000)},

  {id: 'hhSize', group: G.people, by: NSO, fmt: 'd1', th: 'คนต่อครัวเรือน', en: 'People per household', period: 'ปี 2568 · ค่าประมาณจากการสำรวจ', periodEn: '2025 · survey estimate', unit: 'คนต่อครัวเรือน', unitEn: 'people per household',
    sources: [HH_SRC], den: {th: 'ครัวเรือนในจังหวัด ตามการสำรวจเดียวกัน', en: 'households of the province, the same survey'}, value: c => survey[c]?.w?.hs, note: HH_NOTE},
  {id: 'foreign', group: G.people, by: {th: 'กระทรวงการท่องเที่ยวและกีฬา', en: 'MOTS'}, fmt: 'pct', th: 'ชาวต่างชาติในผู้เยี่ยมเยือน', en: 'Foreign visitors among visitors', period: 'ต.ค. 2569 · เบื้องต้น', periodEn: 'Oct 2026 · preliminary', unit: '%', unitEn: '%',
    sources: [src('mots_visitors_province_month')], den: {th: 'ผู้เยี่ยมเยือนเดือนเดียวกัน', en: 'visitors of the same month'}, value: c => per(pdata[c]?.visitors?.foreign, pdata[c]?.visitors?.month, 100),
    note: {th: 'เดือนเดียว สัดส่วนเปลี่ยนตามฤดูกาล', en: 'One month: the share changes with the season'}},
  {id: 'roomsPk', group: G.people, by: {th: fam('rooms').by, en: fam('rooms').by}, fmt: 'd1', th: 'ห้องพักต่อคนพันคน', en: 'Rooms per 1,000 people', period: fam('rooms').dateTh, periodEn: fam('rooms').dateEn, unit: 'ห้องต่อพันคน', unitEn: 'per 1,000 people',
    sources: [FSRC('rooms'), POP], den: DEN_NOW, value: c => per(fam('rooms').p[c], popNow(c), 1000)},
  {id: 'facPk', group: G.people, lead: true, by: {th: fam('facwk').by, en: fam('facwk').by}, short: {th: 'คนงานโรงงานต่อพันคน', en: 'Factory workers per 1,000'}, fmt: 'd1', th: 'คนงานโรงงานตามทะเบียนต่อคนพันคน', en: 'Factory workers in the register per 1,000 people', period: fam('facwk').dateTh, periodEn: fam('facwk').dateEn, unit: 'คนต่อพันคน', unitEn: 'per 1,000 people',
    sources: [FSRC('facwk'), POP], den: DEN_NOW, value: c => per(fam('facwk').p[c], popNow(c), 1000)},
  {id: 'uniPk', group: G.people, lead: true, by: {th: fam('unistu').by, en: fam('unistu').by}, short: {th: 'นักศึกษาต่อพันคน', en: 'University students per 1,000'}, fmt: 'd1', th: 'นักศึกษามหาวิทยาลัยต่อคนพันคน', en: 'University students per 1,000 people', period: fam('unistu').dateTh, periodEn: fam('unistu').dateEn, unit: 'คนต่อพันคน', unitEn: 'per 1,000 people',
    sources: [FSRC('unistu'), POP], den: DEN_NOW, value: c => per(fam('unistu').p[c], popNow(c), 1000),
    note: {th: 'นับตามจังหวัดของหน่วยที่รายงานนักศึกษา นักศึกษาของมหาวิทยาลัยเปิดอาจอยู่จังหวัดอื่น', en: 'By the province of the unit that reports the students; students of an open university may live elsewhere'}},

  // —— shops and services on the ground, per head (what the family's registers list: not a census, not sales)
  perHead('centrePk', 'centre', 'ศูนย์การค้าและตลาด', 'Shopping centers and markets'),
  perHead('grocPk', 'groc', 'ร้านค้าปลีกของใช้', 'Grocery stores'),
  perHead('bankPk', 'bank', 'สาขาธนาคาร', 'Bank branches'),
  perHead('autoPk', 'auto', 'ศูนย์บริการรถยนต์', 'Car service outlets'),
  perHead('furnPk', 'furn', 'ร้านเฟอร์นิเจอร์และของแต่งบ้าน', 'Furniture, home and DIY stores'),
  perHead('optPk', 'opt', 'ร้านแว่นตา', 'Optical shops'),
  perHead('beautyPk', 'beauty', 'ร้านเครื่องสำอางและความงาม', 'Beauty stores'),
  perHead('apparelPk', 'apparel', 'ร้านเสื้อผ้า', 'Apparel stores'),
  perHead('goldPk', 'gold', 'ร้านทอง', 'Gold shops'),
  perHead('sportPk', 'sport', 'ร้านกีฬา', 'Sport stores'),
  perHead('cinemaPk', 'cinema', 'โรงภาพยนตร์และโรงละคร', 'Cinemas and theatres'),

  // —— the direction against the year before
  {id: 'popYoy', group: G.trend, by: {th: 'กรมการปกครอง', en: 'DOPA'}, fmt: 'spct2', th: 'คนในทะเบียน', en: 'Registered population', period: 'ต.ค. 2569 เทียบ ต.ค. 2568', periodEn: 'Oct 2026 on Oct 2025', unit: '%', unitEn: '%',
    sources: [src('bora_population_control')], value: c => pdata[c]?.population?.yoyPct},
  {id: 'empYoy', group: G.trend, by: {th: 'สำนักงานสถิติแห่งชาติ', en: 'NSO'}, fmt: 'spct', th: 'ผู้มีงานทำ', en: 'People employed', period: `${yearTh(Y.emp)} เทียบ ${yearTh(prev(Y.emp))}`, periodEn: `${Y.emp} on ${prev(Y.emp)}`, unit: '%', unitEn: '%',
    sources: [tsrc('employment')], value: c => pct(series('employment', c).get(Y.emp), series('employment', c).get(prev(Y.emp)))},
  {id: 'visYoy', group: G.trend, by: {th: 'กระทรวงการท่องเที่ยวและกีฬา', en: 'MOTS'}, fmt: 'spct', th: 'ผู้เยี่ยมเยือน 12 เดือน', en: 'Visitors, 12 months', period: 'เทียบ 12 เดือนก่อนหน้า', periodEn: 'on the 12 months before', unit: '%', unitEn: '%',
    sources: [src('mots_visitors_province_month')], value: c => pct(pdata[c]?.visitors?.twelve, pdata[c]?.visitors?.twelvePrev)},
  {id: 'elecResYoy', group: G.trend, by: {th: 'กระทรวงพลังงาน', en: 'Ministry of Energy'}, fmt: 'spct', th: 'ไฟฟ้าบ้านอยู่อาศัย', en: 'Electricity sold to homes', period: `${yearTh(Y.elec)} เทียบ ${yearTh(prev(Y.elec))}`, periodEn: `${Y.elec} on ${prev(Y.elec)}`, unit: '%', unitEn: '%',
    sources: [tsrc('electricity-residential')], value: c => pct(series('electricity-residential', c).get(Y.elec), series('electricity-residential', c).get(prev(Y.elec)))},
  {id: 'elecBizYoy', group: G.trend, by: {th: 'กระทรวงพลังงาน', en: 'Ministry of Energy'}, fmt: 'spct', th: 'ไฟฟ้าที่กิจการใช้', en: 'Electricity sold to businesses', period: `${yearTh(Y.elec)} เทียบ ${yearTh(prev(Y.elec))}`, periodEn: `${Y.elec} on ${prev(Y.elec)}`, unit: '%', unitEn: '%',
    sources: [tsrc('electricity-business')], value: c => pct(series('electricity-business', c).get(Y.elec), series('electricity-business', c).get(prev(Y.elec)))},
  {id: 'coNewYoy', group: G.trend, by: {th: 'กรมพัฒนาธุรกิจการค้า', en: 'DBD'}, fmt: 'spct', th: 'นิติบุคคลจดทะเบียนใหม่ 12 เดือน', en: 'Businesses registered, 12 months', period: 'เทียบ 12 เดือนก่อนหน้า', periodEn: 'on the 12 months before', unit: '%', unitEn: '%',
    sources: [tsrc('companies')], value: c => pct(sumOf(series('companies', c, 'new'), CO12), sumOf(series('companies', c, 'new'), CO24))},
  {id: 'coDis', group: G.trend, by: {th: 'กรมพัฒนาธุรกิจการค้า', en: 'DBD'}, fmt: 'int', th: 'นิติบุคคลเลิกต่อจดใหม่ 100 ราย', en: 'Businesses dissolved per 100 registered', period: co12Th, periodEn: co12En, unit: 'ราย', unitEn: 'businesses',
    sources: [tsrc('companies')], den: {th: 'นิติบุคคลจดใหม่ใน 12 เดือนเดียวกัน', en: 'businesses registered in the same 12 months'}, value: c => per(sumOf(series('companies', c, 'dissolved'), CO12), sumOf(series('companies', c, 'new'), CO12), 100),
    note: {th: 'ค่ามากแปลว่าเลิกมากเมื่อเทียบกับจดใหม่', en: 'A higher value means more closures against new registrations'}},
  {id: 'incYoy', group: G.trend, by: {th: 'กรมส่งเสริมการปกครองท้องถิ่น', en: 'DLA'}, fmt: 'spct', th: 'รายได้ อปท. ในจังหวัด', en: 'Local-government revenue', period: 'ปีงบ 2567 เทียบ 2566', periodEn: 'FY2024 on FY2023', unit: '%', unitEn: '%',
    sources: [tsrc('local-revenue')], value: c => (outside(pdata[c]?.laoIncome) ? 'outside' : pct(series('local-revenue', c).get('2024'), series('local-revenue', c).get('2023')))},
  {id: 'condo5y', group: G.trend, by: {th: 'กรมที่ดิน', en: 'DOL'}, fmt: 'int', th: 'อาคารชุดจดทะเบียนใหม่ 5 ปี', en: 'Condominiums registered in five years', period: 'ปี 2564–2568', periodEn: '2021–2025', unit: 'แห่ง', unitEn: 'condominiums',
    sources: [tsrc('condo-registrations')], value: c => sumOf(series('condo-registrations', c), CONDO),
    note: {th: 'การจดทะเบียนอาคารชุดตามหน้าและรายงานของกรมที่ดิน ไม่ใช่จำนวนห้องหรือโครงการที่เปิดขาย', en: 'Condominium registrations on the Department of Lands’ pages and reports, not units or projects on sale'}},

  // —— the ground (0.15.0): how thick the people are on it, and how much of it satellites have seen under water
  {id: 'density', group: G.land, by: {th: 'กรมการปกครอง', en: 'DOPA'}, fmt: 'int', th: 'คนในทะเบียนต่อตารางกิโลเมตร', en: 'Registered people per km²', period: monthTh(END.pop), periodEn: monthEn(END.pop), unit: 'คนต่อ ตร.กม.', unitEn: 'people per km²',
    sources: [POP, 'ขอบจังหวัดของ CityMETER'], den: {th: 'พื้นที่ทั้งจังหวัด รวมป่าและภูเขา', en: 'the whole area of the province, forest and mountains included'}, value: c => per(popNow(c), areaOfProvince.get(c), 1e6)},
  {id: 'floodAvg', group: G.land, by: {th: 'GISTDA', en: 'GISTDA'}, fmt: 'd2', th: 'พื้นที่ที่ดาวเทียมพบน้ำท่วม เฉลี่ยต่อปี', en: 'Area where satellites saw flooding, mean of the years', period: `ปี ${FLOOD_SPAN.th}`, periodEn: FLOOD_SPAN.en, unit: '% ของพื้นที่', unitEn: '% of the area',
    sources: [flood.source.th], value: c => floodOf(c).reduce((a, b) => a + b, 0) / flood.years.length, note: FLOOD_NOTE},
  {id: 'floodMax', group: G.land, by: {th: 'GISTDA', en: 'GISTDA'}, fmt: 'd1', th: 'พื้นที่ที่ดาวเทียมพบน้ำท่วม ปีที่มากที่สุด', en: 'Area where satellites saw flooding, worst year', period: `ปี ${FLOOD_SPAN.th}`, periodEn: FLOOD_SPAN.en, unit: '% ของพื้นที่', unitEn: '% of the area',
    sources: [flood.source.th], value: c => Math.max(...floodOf(c)), note: FLOOD_NOTE},
];

const GROUPS = [
  {id: G.size, th: 'ขนาดของตลาด', en: 'The size of the market', hint: {th: 'ยอดรวมของจังหวัด', en: 'totals of the province'}},
  {id: G.power, th: 'สัญญาณกำลังซื้อ', en: 'Spending-power signals', hint: {th: 'รายได้ครัวเรือนและตัวชี้วัดแทน', en: 'household income and proxies'}},
  {id: G.people, th: 'คนในจังหวัดเป็นใคร', en: 'Who lives in the province', hint: {th: 'สัดส่วนและอัตรา', en: 'shares and rates'}},
  {id: G.retail, th: 'ร้านและบริการต่อประชากร', en: 'Shops and services per head', hint: {th: 'ต่อคนในทะเบียนแสนคน', en: 'per 100,000 registered people'}},
  {id: G.land, th: 'สภาพพื้นที่', en: 'The ground', hint: {th: 'ความหนาแน่นและน้ำท่วม', en: 'density and flooding'}},
  {id: G.trend, th: 'ทิศทางเทียบปีก่อน', en: 'The direction against the year before', hint: {th: 'การเปลี่ยนแปลง', en: 'change'}},
];

const DIGITS = {int: 0, d1: 1, d2: 2, pct: 1, spct: 1, spct2: 2, sd1: 1};
const cards = provinceFigureLevels(pdata);
const round = (v, k) => Math.round(v * 10 ** k) / 10 ** k;
const provinces = Object.fromEntries(CODES.map(c => [c, {}]));
const measures = [];
for (const m of MEASURES) {
  const raw = Object.fromEntries(CODES.map(c => [c, m.value(c)]));
  const values = Object.fromEntries(Object.entries(raw).map(([c, v]) => [c, v === 'outside' ? NaN : Number(v)]));
  const levels = m.card ? cards[m.card] : provinceLevels(values);
  const finite = Object.entries(values).filter(([, v]) => Number.isFinite(v));
  if (finite.length < 70) throw new Error(`${m.id}: only ${finite.length} provinces have a value`);
  for (const c of CODES) {
    const v = values[c];
    if (!Number.isFinite(v)) { provinces[c][m.id] = raw[c] === 'outside' ? 'outside' : null; continue; }
    const rank = finite.filter(([, w]) => w > v).length + 1;
    const ties = finite.filter(([, w]) => w === v).length;
    provinces[c][m.id] = [round(v, Math.max(2, DIGITS[m.fmt])), round(levels[c], 1), rank, finite.length, ties];
  }
  measures.push({id: m.id, group: m.group, th: m.th, en: m.en, period: m.period, periodEn: m.periodEn, unit: m.unit, unitEn: m.unitEn, fmt: m.fmt, n: finite.length,
    by: m.by, ...(m.short ? {short: m.short} : {}), ...(m.basis ? {basis: m.basis} : {}), ...(m.lead ? {lead: true} : {}), ...(m.card ? {card: true} : {}), sources: m.sources, ...(m.den ? {den: m.den} : {}), ...(m.note ? {note: m.note} : {})});
}

const out = {
  schema: 'citymeter-province-figures/2',
  builtOn: opt('--built-on') || new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10),
  source: {repo: 'montri-th/administrativearea', sheetBuiltOn: meta.builtOn, files: Object.fromEntries(inputs.filter(([f]) => !f.includes('population-pack/')).sort()),
    populationPacks: {n: inputs.filter(([f]) => f.includes('population-pack/')).length, latestMonth: END.pop,
      sha256: createHash('sha256').update(inputs.filter(([f]) => f.includes('population-pack/')).sort().map(([f, h]) => `${f} ${h}`).join('\n')).digest('hex')}},
  rule: {
    th: 'ตัวเลขของการ์ดจังหวัดในหน้า Administrative Area และตัวเลขจากไฟล์แนวโน้มชุดเดียวกับที่หน้านั้นวาด · ระดับคือ mid-rank percentile (0–100) ในจังหวัดที่มีค่า · อันดับนับจากค่ามากสุด · ตัวเลขต่อหัวหารด้วยคนในทะเบียนราษฎรของช่วงเดียวกัน จังหวัดที่มีคนอยู่จริงมากกว่าทะเบียนจึงอ่านได้สูงกว่าจริง · สัญญาณกำลังซื้อมีรายได้เฉลี่ยของครัวเรือนจากการสำรวจ ซึ่งเป็นค่าประมาณของทั้งจังหวัด ตัวเลขอื่นในกลุ่มนี้เป็นตัวชี้วัดแทน ไม่ใช่รายได้ รายจ่าย หรือยอดขายของคนในจังหวัด · ร้านและบริการต่อประชากรนับรายการที่ชุดข้อมูลของ CityMETER เก็บ ไม่ใช่สำมะโนและไม่ใช่ยอดขาย บอกทั้งความหนาแน่นของบริการและของคู่แข่ง · แต่ละตัวเลขมีหน่วยและช่วงเวลาของแหล่งเอง ไม่นำมาบวกกัน · ค่าว่างไม่ใช่ศูนย์',
    en: 'The figures of the province cards of Administrative Area and figures from the trend files that page draws · a level is the mid-rank percentile (0–100) among the provinces with a value · rank counts from the largest value · a per-head figure divides by the people in the civil register of the same period, so a province where more people live than are registered reads higher than it is · the spending-power signals hold the average household income of the survey, an estimate for the whole province; the other figures of the group are proxies, never the income, spending or sales of the province’s people · shops and services per head count the records CityMETER’s datasets hold, not a census and not sales: they say how thick the service is, and the competition · each figure keeps its own unit and period; none is added to another · blank is not zero',
  },
  fields: ['value', 'level', 'rank', 'of', 'ties'],
  groups: GROUPS,
  measures,
  provinces,
};
const text = `${JSON.stringify(out)}\n`;
if (flag('--check')) {
  let disk = '{}';
  try { disk = readFileSync(join(ROOT, OUT), 'utf8'); } catch { /* missing */ }
  const same = JSON.stringify({...JSON.parse(disk), builtOn: ''}) === JSON.stringify({...out, builtOn: ''});
  console.log(`${same ? 'same' : 'DIFFERS'} ${OUT}`);
  process.exit(same ? 0 : 1);
}
mkdirSync(join(ROOT, 'data/context'), {recursive: true});
writeFileSync(join(ROOT, OUT), text);
console.log(`${OUT}: ${CODES.length} provinces · ${measures.length} measures · ${text.length} bytes · years ${JSON.stringify(Y)} · companies to ${END.companies}`);
