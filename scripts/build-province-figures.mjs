#!/usr/bin/env node
/**
 * (0.11.0, widened in 0.13.0, 0.15.0 and 0.17.0 · VP-01) Every province figure this demo holds, against the 77 provinces, for the other demos' «จังหวัดนี้เทียบ
 * 77 จังหวัด». The owner, 2026-12-25: data kept by province, such as registered vehicles, is the context of the smaller
 * areas (3 > 2 > 1) when compared with the other provinces (09:27); totals and per-head figures apart, so that quantity
 * and quality read apart (plan VP-01, approved 09:55); and proxies from every dataset we hold, used to the full (11:40).
 *
 * Six groups: the size of the market (totals), spending-power signals (per head — proxies, never income, spending or
 * sales), who lives there (shares and rates), shops and services per head (0.13.0; since 0.17.0 the counts of the market
 * packs, data/market, so a number here is the number on that demo's own page and in the likeness cards), the ground (0.15.0: density, and flooding seen by satellite; 0.17.0: how close together people
 * live and what can drive to a place, read by scripts/read-family-ground.mjs) and the direction against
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
import {areaOf} from './market/decode.mjs';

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
/** A whole day, “25 ธ.ค. 2569”. */
const dayTh = d => `${Number(d.slice(8))} ${TH_M[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(0, 4)) + 543}`, dayEn = d => `${Number(d.slice(8))} ${EN_M[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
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

/* ---------- what the family's demos count, by province (0.17.0: the market packs, data/market) ---------- */
// The packs read each demo with that demo's own decoder and filter (DATA_METHOD §22): a count here is what the demo's page
// counts and what the likeness cards compare (§25). Until 0.16.0 the shops came from Commercial District's registers of
// 29 Nov 2026, which held 875 gold shops where the demo now lists 2,953.
const market = readJSON('data/market/index.json');
if (market.schema !== 'citymeter-market/1') throw new Error('market packs: schema');
const nation = areaOf(market, readJSON('data/market/TH.json'), 'TH');
const counted = Object.fromEntries(CODES.map(c => [c, areaOf(market, readJSON(`data/market/areas/${c}.json`), c)]));
/** A date as the packs write it: a day, a month, or a term of the Thai academic year (2568/2). */
const packDay = d => (/^\d{4}-\d\d-\d\d$/.test(d) ? [dayTh(d), dayEn(d)] : /^\d{4}-\d\d$/.test(d) ? [monthTh(d), monthEn(d)]
  : (([y, t]) => [`ภาค ${t} ปีการศึกษา ${y}`, `term ${t}, academic year ${Number(y) - 543}`])(d.split('/')));
// the page names a source in words, never its repository (owner, 25 December 2026); the commit of each demo stands in data/market/index.json
const packSource = (name, when) => `CityMETER ${name} ข้อมูลถึง ${when} · ชุดอ่านตลาดของ Administrative Area ${dayTh(market.builtOn)}`;
const popNow = c => pack(c, 'population').get(END.pop);
// the household survey (0.13.0): average income from the trend file, households and their size from the market pack's country file
const REV = pdata.CMI.laoIncome.latestYear; // the newest fiscal year of local-government revenue
const HH_ROUND = '2025', HH_FIRST = trend('household-income').time.start, survey = readJSON('data/market/TH.json').areas;
const NSO = {th: 'สำนักงานสถิติแห่งชาติ', en: 'NSO'}, HH_SRC = 'สำนักงานสถิติแห่งชาติ การสำรวจภาวะเศรษฐกิจและสังคมของครัวเรือน 2568';
const HH_NOTE = {th: 'ค่าประมาณจากการสำรวจตัวอย่างของทั้งจังหวัด จังหวัดเล็กแกว่งได้มากระหว่างรอบ', en: 'An estimate from a sample survey of the whole province; a small province moves a lot between rounds'};
/** Million baht a year: average household spending × 12 × the survey's households (0.17.0). */
const spendingOf = c => series('household-spending', c).get(HH_ROUND) * 12 * survey[c].w.hh / 1e6;
const DEN_NOW = {th: `คนในทะเบียน ${monthTh(END.pop)}`, en: `registered people, ${monthEn(END.pop)}`};
/** People and rooms the packs add up from the demos' records: factory workers, rooms, university students. */
const dayCount = (key, name) => {
  const m = market.day[key], [th, en] = packDay(m.asOf);
  return {by: {th: `CityMETER ${name}`, en: `CityMETER ${name}`}, period: th, periodEn: en, source: packSource(name, th), of: c => counted[c].d[key] ?? 0};
};
const WORKERS = dayCount('fw', 'Factory'), ROOMS = dayCount('rm', 'Hotel'), STUDENTS = dayCount('un', 'University');
/**
 * A demo's records per head of the registered people: how thick the service is on the ground, never sales. A register is
 * ranked only when it reaches the whole country (grade A or B in the packs) and nine records in ten know their province —
 * the rule of the likeness cards (§25); otherwise a rank would read the register, not the provinces.
 */
const perHead = (id, key, name, [th, en], [unit, unitEn], {group = 'retail', k = 1e5, cover, asOf} = {}) => {
  const set = market.datasets[key.split('.')[0]], total = nation.c[key], known = CODES.reduce((n, c) => n + counted[c].c[key], 0), lost = total - known;
  if (!'AB'.includes(set.grade) || !(lost / total <= 0.1)) throw new Error(`${id}: ${key} is grade ${set.grade} with ${lost} of ${total} records without a province`);
  const [when, whenEn] = packDay(asOf || set.asOf), n = x => x.toLocaleString('en-US'), said = cover || set.gradeWhy;
  return {id, group, by: {th: `CityMETER ${name}`, en: `CityMETER ${name}`}, fmt: 'd1', th: `${th}ต่อคน${k === 1e5 ? 'แสน' : 'พัน'}คน`, en: `${en} per ${n(k)} people`, period: when, periodEn: whenEn,
    unit: `${unit}ต่อ${k === 1e5 ? 'แสน' : 'พัน'}คน`, unitEn: `${unitEn ? `${unitEn} ` : ''}per ${n(k)} people`, sources: [packSource(name, when), POP], den: DEN_NOW, value: c => per(counted[c].c[key], popNow(c), k),
    note: {th: `${said.th}${lost ? ` · ${n(lost)} จาก ${n(total)} รายการยังไม่รู้จังหวัด จึงไม่นับในจังหวัดใด` : ''}`, en: `${said.en}${lost ? ` · ${n(lost)} of ${n(total)} records have no known province and count in none` : ''}`}};
};

/* ---------- the ground (0.15.0: scripts/build-flood.py) ---------- */
const flood = readJSON('data/context/flood.json');
if (flood.schema !== 'citymeter-flood-history/1') throw new Error('flood history: schema');
/** Percent of the province in each year; a year without a figure is a year satellites saw none (0 seen, not a dry year). */
const floodOf = c => (flood.areas[c] || flood.years.map(() => null)).map(x => (x ?? 0) / 100);
/* how close together people live, and what can drive to a place (0.17.0: scripts/read-family-ground.mjs) */
const ground = readJSON('data/context/ground.json');
if (ground.schema !== 'citymeter-ground/1') throw new Error('ground: schema');
const groundOf = (c, k) => ground.areas[c]?.[ground.columns.indexOf(k)] ?? null;
/* the vehicles in the register (0.17.0: scripts/build-vehicle-stock.py) */
const stock = readJSON('data/context/vehicle-stock.json');
if (stock.schema !== 'citymeter-vehicle-stock/1') throw new Error('vehicle stock: schema');
const stockOf = (c, k) => stock.provinces[c][stock.columns.indexOf(k)];
const STOCK_SRC = `${stock.source.agency} ${stock.source.dataset}`, STOCK_BASIS = {th: 'นับตามจังหวัดที่จดทะเบียน', en: 'by province of registration'};
const STOCK_NOTE = {th: 'นับตามจังหวัดที่จดทะเบียน ไม่ใช่จังหวัดที่ใช้รถ รถของคนปริมณฑลจำนวนมากจดที่กรุงเทพมหานคร จังหวัดปริมณฑลจึงอ่านได้ต่ำกว่าที่ใช้จริง และหน้านี้ไม่หารต่อประชากร · ไม่รวมรถที่ทะเบียนระงับและรถที่แจ้งเลิกใช้',
  en: 'Counted by the province of registration, not where the vehicle is driven: many vehicles of the provinces round Bangkok are registered in Bangkok, so those provinces read lower than what is driven there and nothing is divided by people; vehicles whose registration is suspended or given up are not included'};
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
  {id: 'facWk', group: G.size, by: WORKERS.by, fmt: 'int', th: 'คนงานโรงงานตามทะเบียน', en: 'Factory workers in the register', period: WORKERS.period, periodEn: WORKERS.periodEn, unit: 'คน', unitEn: 'workers',
    sources: [WORKERS.source], value: WORKERS.of,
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
  // (0.17.0) what the province's households spend in a year: the survey's average spending of a household × its number of households
  {id: 'hhMkt', group: G.size, by: NSO, short: {th: 'รายจ่ายรวมของครัวเรือน', en: 'All household spending'}, lead: true, fmt: 'int', th: 'รายจ่ายของครัวเรือนทั้งจังหวัดต่อปี', en: 'What the province’s households spend in a year', period: 'ปี 2568 · ค่าประมาณจากการสำรวจ', periodEn: '2025 · survey estimate', unit: 'ล้านบาท', unitEn: 'million baht',
    sources: [HH_SRC], value: c => spendingOf(c),
    note: {th: `คำนวณจากรายจ่ายเฉลี่ยต่อครัวเรือน × 12 เดือน × จำนวนครัวเรือนของการสำรวจเดียวกัน · ทุกหมวด รวมค่าเช่าที่คิดเทียบให้บ้านของตนเอง · เป็นรายจ่ายของคนที่อยู่ในจังหวัด ไม่ใช่ยอดขายของร้านในจังหวัด และไม่รวมผู้มาเยือน · ทั้งประเทศ ${Math.round(spendingOf('TH')).toLocaleString('en-US')} ล้านบาท`,
      en: `The average spending of a household × 12 months × the households of the same survey; every kind of spending, with the rent an owned home would cost; what the people who live there spend, not the sales of its shops, and without visitors; the whole country ${Math.round(spendingOf('TH')).toLocaleString('en-US')} million baht`}},
  {id: 'cars', group: G.size, by: {th: 'กรมการขนส่งทางบก', en: 'DLT'}, basis: {th: 'นับตามจังหวัดที่จดทะเบียน', en: 'by province of registration'}, card: 'cars', fmt: 'int', th: 'รถใหม่ที่จดทะเบียนในจังหวัดนี้ รย.1–3', en: 'New vehicles registered in this province, types 1–3', period: 'ม.ค.–ต.ค. 2569', periodEn: 'Jan–Oct 2026', unit: 'คัน', unitEn: 'vehicles',
    sources: [src('dlt_ry1_ry2_ry3_province_month')], value: c => pdata[c]?.cars?.janOct2026,
    note: {th: 'นับตามจังหวัดที่จดทะเบียน รถที่ซื้อผ่านสินเชื่อมักจดในจังหวัดของผู้ให้สินเชื่อ (ส่วนใหญ่กรุงเทพฯ) จึงไม่ใช่จำนวนรถที่คนในจังหวัดซื้อ',
      en: 'Counted by the province of registration; a vehicle bought on credit is often registered where the lender is (mostly Bangkok), so this is not the vehicles the province’s people buy'}},
  {id: 'carStock', group: G.size, by: {th: 'กรมการขนส่งทางบก', en: 'DLT'}, basis: STOCK_BASIS, fmt: 'int', th: 'รถยนต์นั่งที่จดทะเบียนไว้ในจังหวัดนี้ (รย.1)', en: 'Cars in the register of this province (type 1)', period: `ณ ${dayTh(stock.asOf)}`, periodEn: dayEn(stock.asOf), unit: 'คัน', unitEn: 'cars',
    sources: [STOCK_SRC], value: c => stockOf(c, 'cars'), note: STOCK_NOTE},
  {id: 'inc', group: G.size, by: {th: 'กรมส่งเสริมการปกครองท้องถิ่น', en: 'DLA'}, card: 'inc', fmt: 'int', th: 'รายได้ อปท. ในจังหวัด', en: 'Local-government revenue in the province', period: `ปีงบ ${Number(REV) + 543}`, periodEn: `FY${REV}`, unit: 'ล้านบาท', unitEn: 'million baht',
    sources: [src('lao_income_province_fy')], value: c => (outside(pdata[c]?.laoIncome) ? 'outside' : pdata[c]?.laoIncome?.latestMillion)},

  // —— spending-power signals (per head: proxies)
  {id: 'hhInc', group: G.power, by: NSO, short: {th: 'รายได้ครัวเรือน', en: 'Household income'}, lead: true, fmt: 'int', th: 'รายได้เฉลี่ยของครัวเรือนต่อเดือน', en: 'Average household income a month', period: 'ปี 2568 · ค่าประมาณจากการสำรวจ', periodEn: '2025 · survey estimate', unit: 'บาทต่อเดือน', unitEn: 'baht a month',
    sources: [HH_SRC], value: c => series('household-income', c).get(HH_ROUND), den: {th: 'ครัวเรือนในจังหวัด ตามการสำรวจเดียวกัน', en: 'households of the province, the same survey'},
    note: {th: `${HH_NOTE.th} · ค่าเฉลี่ยของทุกครัวเรือน ไม่ใช่รายได้ของลูกค้าร้านใดหรือของอำเภอใด`, en: `${HH_NOTE.en}; the average of all households, not the income of a shop’s customers or of one district`}},
  {id: 'hhExp', group: G.power, by: NSO, short: {th: 'รายจ่ายครัวเรือน', en: 'Household spending'}, lead: true, fmt: 'int', th: 'รายจ่ายเฉลี่ยของครัวเรือนต่อเดือน', en: 'Average household spending a month', period: 'ปี 2568 · ค่าประมาณจากการสำรวจ', periodEn: '2025 · survey estimate', unit: 'บาทต่อเดือน', unitEn: 'baht a month',
    sources: [HH_SRC], value: c => series('household-spending', c).get(HH_ROUND), den: {th: 'ครัวเรือนในจังหวัด ตามการสำรวจเดียวกัน', en: 'households of the province, the same survey'},
    note: {th: `${HH_NOTE.th} · ทุกหมวด รวมค่าเช่าที่คิดเทียบให้บ้านของตนเอง และรายจ่ายที่ไม่ใช่การอุปโภคบริโภค`, en: `${HH_NOTE.en}; every kind of spending, with the rent an owned home would cost and non-consumption expenses`}},
  {id: 'hhExpShare', group: G.power, by: NSO, fmt: 'int', th: 'รายจ่ายเทียบรายได้ของครัวเรือน', en: 'Household spending against income', period: 'ปี 2568 · ค่าประมาณจากการสำรวจ', periodEn: '2025 · survey estimate', unit: '%', unitEn: '%',
    sources: [HH_SRC], value: c => per(series('household-spending', c).get(HH_ROUND), series('household-income', c).get(HH_ROUND), 100), den: {th: 'รายได้เฉลี่ยของครัวเรือน การสำรวจเดียวกัน', en: 'average household income, the same survey'},
    note: {th: `สูงแปลว่าครัวเรือนเหลือเงินน้อย ไม่ใช่กำลังซื้อมาก · ทั้งประเทศ ${Math.round(per(series('household-spending', 'TH').get(HH_ROUND), series('household-income', 'TH').get(HH_ROUND), 100))}%`, en: `High means a household has little left, not more spending power; the whole country ${Math.round(per(series('household-spending', 'TH').get(HH_ROUND), series('household-income', 'TH').get(HH_ROUND), 100))}%`}},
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
  perHead('bizPk', 'company', 'Company', ['สถานประกอบการในทะเบียน VAT ', 'Businesses in the VAT register'], ['แห่ง', ''], {group: G.power, k: 1000, cover: {th: 'สำนักงานใหญ่และสาขานับแยกแห่ง เฉพาะกิจการที่จดทะเบียนภาษีมูลค่าเพิ่ม', en: 'head offices and branches count apart; only businesses registered for value added tax'}}),
  {id: 'incPc', group: G.power, by: {th: 'กรมส่งเสริมการปกครองท้องถิ่น', en: 'DLA'}, fmt: 'int', th: 'รายได้ อปท. ต่อคน', en: 'Local-government revenue per person', period: `ปีงบ ${Number(REV) + 543}`, periodEn: `FY${REV}`, unit: 'บาทต่อคน', unitEn: 'baht per person',
    sources: [src('lao_income_province_fy'), POP], den: {th: `คนในทะเบียนเฉลี่ย ปี ${Number(REV) + 543}`, en: `registered people, mean of ${REV}`},
    value: c => (outside(pdata[c]?.laoIncome) ? 'outside' : per(pdata[c]?.laoIncome?.latestMillion, yearMean(pack(c, 'population'), REV), 1e6))},
  {id: 'bevShare', group: G.power, by: {th: 'กรมการขนส่งทางบก', en: 'DLT'}, basis: STOCK_BASIS, fmt: 'd2', th: 'รถไฟฟ้าล้วนในรถยนต์นั่งที่จดไว้ในจังหวัด', en: 'Battery cars among the cars registered here', period: `ณ ${dayTh(stock.asOf)}`, periodEn: dayEn(stock.asOf), unit: '%', unitEn: '%',
    sources: [STOCK_SRC], value: c => per(stockOf(c, 'batteryCars'), stockOf(c, 'cars'), 100), note: STOCK_NOTE},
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
  {id: 'roomsPk', group: G.people, by: ROOMS.by, fmt: 'd1', th: 'ห้องพักต่อคนพันคน', en: 'Rooms per 1,000 people', period: ROOMS.period, periodEn: ROOMS.periodEn, unit: 'ห้องต่อพันคน', unitEn: 'per 1,000 people',
    sources: [ROOMS.source, POP], den: DEN_NOW, value: c => per(ROOMS.of(c), popNow(c), 1000)},
  {id: 'facPk', group: G.people, lead: true, by: WORKERS.by, short: {th: 'คนงานโรงงานต่อพันคน', en: 'Factory workers per 1,000'}, fmt: 'd1', th: 'คนงานโรงงานตามทะเบียนต่อคนพันคน', en: 'Factory workers in the register per 1,000 people', period: WORKERS.period, periodEn: WORKERS.periodEn, unit: 'คนต่อพันคน', unitEn: 'per 1,000 people',
    sources: [WORKERS.source, POP], den: DEN_NOW, value: c => per(WORKERS.of(c), popNow(c), 1000)},
  {id: 'uniPk', group: G.people, lead: true, by: STUDENTS.by, short: {th: 'นักศึกษาต่อพันคน', en: 'University students per 1,000'}, fmt: 'd1', th: 'นักศึกษามหาวิทยาลัยต่อคนพันคน', en: 'University students per 1,000 people', period: STUDENTS.period, periodEn: STUDENTS.periodEn, unit: 'คนต่อพันคน', unitEn: 'per 1,000 people',
    sources: [STUDENTS.source, POP], den: DEN_NOW, value: c => per(STUDENTS.of(c), popNow(c), 1000),
    note: {th: 'นับตามจังหวัดของหน่วยที่รายงานนักศึกษา นักศึกษาของมหาวิทยาลัยเปิดอาจอยู่จังหวัดอื่น', en: 'By the province of the unit that reports the students; students of an open university may live elsewhere'}},

  // —— shops and services on the ground, per head (what the family's registers list: not a census, not sales)
  perHead('centrePk', 'shoppingcenter', 'Shopping Center', ['ศูนย์การค้าและตลาด', 'Shopping centers and markets'], ['แห่ง', '']),
  perHead('restPk', 'restaurant.chain', 'Restaurants', ['สาขาร้านอาหารและเครื่องดื่มเครือ', 'Chain food and drink outlets'], ['สาขา', ''], {asOf: '2026-11-10', cover: {th: 'สาขาของ 982 เครือในทะเบียนทั่วประเทศ ไม่รวมร้านอิสระ', en: 'outlets of 982 chains, from a national register; independent restaurants are not in it'}}),
  perHead('grocPk', 'grocery', 'Grocery', ['ร้านค้าปลีกของใช้', 'Grocery stores'], ['ร้าน', '']),
  perHead('pharmPk', 'pharmacy', 'Pharmacy', ['ร้านยา', 'Pharmacies'], ['ร้าน', '']),
  perHead('bankPk', 'bank', 'Bank', ['สาขาธนาคาร', 'Bank branches'], ['สาขา', '']),
  perHead('autoPk', 'carservice', 'Car Service', ['ศูนย์บริการรถยนต์', 'Car service outlets'], ['แห่ง', '']),
  perHead('furnPk', 'furniture', 'Furniture and DIY', ['ร้านเฟอร์นิเจอร์และของแต่งบ้าน', 'Furniture, home and DIY stores'], ['ร้าน', '']),
  perHead('optPk', 'opticalshops', 'Optical Shops', ['ร้านแว่นตา', 'Optical shops'], ['ร้าน', '']),
  perHead('beautyPk', 'beautystores', 'Beauty Stores', ['ร้านเครื่องสำอางและความงาม', 'Beauty stores'], ['ร้าน', '']),
  perHead('apparelPk', 'apparel', 'Apparel', ['ร้านเสื้อผ้า', 'Apparel stores'], ['ร้าน', '']),
  perHead('goldPk', 'goldshops', 'Gold Shops', ['ร้านทอง', 'Gold shops'], ['ร้าน', '']),
  perHead('hobbyPk', 'hobbystores', 'Hobby Stores', ['ร้านหนังสือ ของเล่น และของขวัญ', 'Book, toy and gift shops'], ['ร้าน', '']),
  perHead('cinemaPk', 'cinematheatre', 'Cinema and Theatre', ['โรงภาพยนตร์และโรงละคร', 'Cinemas and theatres'], ['แห่ง', '']),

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
  {id: 'incYoy', group: G.trend, by: {th: 'กรมส่งเสริมการปกครองท้องถิ่น', en: 'DLA'}, fmt: 'spct', th: 'รายได้ อปท. ในจังหวัด', en: 'Local-government revenue', period: `ปีงบ ${Number(REV) + 543} เทียบ ${Number(REV) + 542}`, periodEn: `FY${REV} on FY${REV - 1}`, unit: '%', unitEn: '%',
    sources: [tsrc('local-revenue')], value: c => (outside(pdata[c]?.laoIncome) ? 'outside' : pct(series('local-revenue', c).get(REV), series('local-revenue', c).get(String(REV - 1))))},
  {id: 'condo5y', group: G.trend, by: {th: 'กรมที่ดิน', en: 'DOL'}, fmt: 'int', th: 'อาคารชุดจดทะเบียนใหม่ 5 ปี', en: 'Condominiums registered in five years', period: 'ปี 2564–2568', periodEn: '2021–2025', unit: 'แห่ง', unitEn: 'condominiums',
    sources: [tsrc('condo-registrations')], value: c => sumOf(series('condo-registrations', c), CONDO),
    note: {th: 'การจดทะเบียนอาคารชุดตามหน้าและรายงานของกรมที่ดิน ไม่ใช่จำนวนห้องหรือโครงการที่เปิดขาย', en: 'Condominium registrations on the Department of Lands’ pages and reports, not units or projects on sale'}},

  // —— the ground (0.15.0): how thick the people are on it, and how much of it satellites have seen under water
  {id: 'density', group: G.land, by: {th: 'กรมการปกครอง', en: 'DOPA'}, fmt: 'int', th: 'คนในทะเบียนต่อตารางกิโลเมตร', en: 'Registered people per km²', period: monthTh(END.pop), periodEn: monthEn(END.pop), unit: 'คนต่อ ตร.กม.', unitEn: 'people per km²',
    sources: [POP, 'ขอบจังหวัดของ CityMETER'], den: {th: 'พื้นที่ทั้งจังหวัด รวมป่าและภูเขา', en: 'the whole area of the province, forest and mountains included'}, value: c => per(popNow(c), areaOfProvince.get(c), 1e6)},
  {id: 'homeDens', group: G.land, by: {th: 'CityMETER Resident', en: 'CityMETER Resident'}, short: {th: 'คนต่อพื้นที่ที่มีบ้าน', en: 'People per land with homes'}, fmt: 'int', th: 'คนในทะเบียนต่อตารางกิโลเมตรของที่ดินที่มีบ้าน', en: 'Registered people per km² of land with homes', period: `${monthTh(ground.sources.resident.asOf)} · แบบจำลอง`, periodEn: `${monthEn(ground.sources.resident.asOf)} · modelled`, unit: 'คนต่อ ตร.กม.', unitEn: 'people per km²',
    sources: [`${ground.sources.resident.th} รุ่น ${ground.sources.resident.release}`], den: {th: 'ที่ดินที่มีบ้านตามแบบจำลอง ไม่รวมป่า นา และที่ว่าง', en: 'land with a home on it in the model, without forest, fields and empty land'}, value: c => per(groundOf(c, 'people'), groundOf(c, 'livedKm2'), 1),
    note: {th: 'คนที่มีชื่อในทะเบียน ไม่ใช่คนที่อยู่จริงทุกคน · อาคารใดเป็นบ้านเป็นการประเมินของแบบจำลอง', en: 'People with a name in the register, not everyone living there; which buildings are homes is the model’s judgement'}},
  {id: 'roadReach', group: G.land, by: {th: 'CityMETER Road Accessibility', en: 'CityMETER Road Accessibility'}, fmt: 'int', th: 'รถขับมาถึงจุดทั่วไปได้จากกี่ส่วนของวง 3 กม.', en: 'Share of a 3 km circle that can drive to a typical place', period: `${dayTh(ground.sources.access.asOf)} · แบบจำลอง`, periodEn: `${dayEn(ground.sources.access.asOf)} · modelled`, unit: '% ของวง', unitEn: '% of the circle',
    sources: [`${ground.sources.access.th} รุ่น ${ground.sources.access.release} (${ground.sources.access.attribution}, ODbL)`], value: c => groundOf(c, 'reach3'),
    note: {th: 'จุดที่มีถนนในวง 3 กม. ที่ขับมาถึงได้โดยไม่เกิน 3 กม. ถนนตารางสมบูรณ์ได้ราว 64% · ค่ากลางของทุกจุดที่มีถนนในจังหวัด ไม่ใช่เวลาเดินทาง', en: 'Places with a road within 3 km that can drive there in 3 km or less; a perfect grid of streets gives about 64%; the middle of every place with a road in the province, not travel time'}},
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
  {id: G.land, th: 'สภาพพื้นที่', en: 'The ground', hint: {th: 'ความหนาแน่น ถนน และน้ำท่วม', en: 'density, roads and flooding'}},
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

// 77 files of one kind are named as one set, with one digest
const SETS = ['population-pack/', 'market/areas/'], setOf = d => inputs.filter(([f]) => f.includes(d)).sort();
const digest = d => createHash('sha256').update(setOf(d).map(([f, h]) => `${f} ${h}`).join('\n')).digest('hex');
const out = {
  schema: 'citymeter-province-figures/2',
  builtOn: opt('--built-on') || new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10),
  source: {repo: 'montri-th/administrativearea', sheetBuiltOn: meta.builtOn, files: Object.fromEntries(inputs.filter(([f]) => !SETS.some(d => f.includes(d))).sort()),
    populationPacks: {n: setOf('population-pack/').length, latestMonth: END.pop, sha256: digest('population-pack/')}, marketPacks: {n: setOf('market/areas/').length, builtOn: market.builtOn, sha256: digest('market/areas/')}},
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
