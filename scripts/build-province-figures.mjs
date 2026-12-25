#!/usr/bin/env node
/**
 * (0.10.0 · VP-01) The province's key figures against the 77 provinces, for the other demos (owner 2026-12-25 09:27:
 * some data is kept by province, such as registered vehicles, and is the context of the smaller areas, 3 > 2 > 1, when
 * compared with the other provinces). The figures and levels are the ones this page's own cards show: the same data file
 * (data/provinces-data.json) and the same functions (js/insight.js provinceFigureLevels, js/levels.js provinceLevels), so
 * the two pages agree. GPP per person is levelled the same way. Writes data/context/province-figures.json
 * (schema citymeter-province-figures/1); --check compares with the file on disk and writes nothing.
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

const bytes = readFileSync(join(ROOT, SRC));
const doc = JSON.parse(bytes);
const pdata = doc.provinces;
const meta = doc.metadata;
const outside = x => x?.status === 'outside_source_scope';

/** One measure per card, in the cards' order; `value` reads a province's record, `levels` its level among the 77. */
const MEASURES = [
  {id: 'pop', th: 'คนในทะเบียนราษฎร', en: 'Registered population', period: 'ต.ค. 2569', periodEn: 'Oct 2026', unit: 'คน', unitEn: 'people',
    source: 'bora_population_control', value: d => d?.population?.['2026-10'], level: 'pop'},
  {id: 'vis', th: 'ผู้เยี่ยมเยือน 12 เดือน', en: 'Visitors, 12 months', period: 'พ.ย. 2568–ต.ค. 2569', periodEn: 'Nov 2025–Oct 2026', unit: 'คน', unitEn: 'visitors',
    source: 'mots_visitors_province_month', value: d => d?.visitors?.twelve, level: 'vis'},
  {id: 'cars', th: 'รถจดทะเบียนใหม่ รย.1–3', en: 'New vehicle registrations, types 1–3', period: 'ม.ค.–ต.ค. 2569', periodEn: 'Jan–Oct 2026', unit: 'คัน', unitEn: 'vehicles',
    source: 'dlt_ry1_ry2_ry3_province_month', value: d => d?.cars?.janOct2026, level: 'cars',
    note: {th: 'นับตามจังหวัดที่จดทะเบียน รถที่ซื้อผ่านสินเชื่อมักจดในจังหวัดของผู้ให้สินเชื่อ จึงไม่ใช่จำนวนรถของคนในจังหวัด',
      en: 'Counted by the province of registration; vehicles bought on credit are often registered where the lender is, so this is not the vehicles of the province’s people'}},
  {id: 'gpp', th: 'ผลิตภัณฑ์มวลรวมจังหวัด (GPP)', en: 'Gross provincial product (GPP)', period: 'ปี 2567 · เบื้องต้น', periodEn: '2024 · preliminary', unit: 'ล้านบาท', unitEn: 'million baht',
    source: 'gpp_2024_nso_yearbook', value: d => d?.gpp?.million, level: 'gpp'},
  {id: 'gppPc', th: 'GPP ต่อหัว', en: 'GPP per person', period: 'ปี 2567 · เบื้องต้น', periodEn: '2024 · preliminary', unit: 'บาทต่อคน', unitEn: 'baht per person',
    source: 'gpp_2024_nso_yearbook', value: d => d?.gpp?.perCapita, level: null},
  {id: 'inc', th: 'รายได้ อปท. ในจังหวัด', en: 'Local-government revenue in the province', period: 'ปีงบ 2567', periodEn: 'FY2024', unit: 'ล้านบาท', unitEn: 'million baht',
    source: 'lao_income_province_fy', value: d => (outside(d?.laoIncome) ? NaN : d?.laoIncome?.fy2024Million), level: 'inc'},
  {id: 'roads', th: 'ถนนท้องถิ่นที่รายงาน', en: 'Local roads reported', period: 'ปี 2567', periodEn: '2024', unit: 'กม.', unitEn: 'km',
    source: 'local_road_province_2024', value: d => (outside(d?.roads) ? NaN : d?.roads?.km), level: 'roads'},
];

const cards = provinceFigureLevels(pdata);
const round = (v, k) => (Number.isFinite(v) ? Math.round(v * 10 ** k) / 10 ** k : null);
const provinces = {};
const measures = [];
for (const m of MEASURES) {
  const values = Object.fromEntries(Object.entries(pdata).map(([code, d]) => [code, Number(m.value(d))]));
  const levels = m.level ? cards[m.level] : provinceLevels(values);
  const finite = Object.entries(values).filter(([, v]) => Number.isFinite(v));
  const n = finite.length;
  for (const [code, v] of Object.entries(values)) {
    const p = provinces[code] || (provinces[code] = {});
    if (!Number.isFinite(v)) { p[m.id] = outside(m.id === 'inc' ? pdata[code]?.laoIncome : m.id === 'roads' ? pdata[code]?.roads : null) ? 'outside' : null; continue; }
    const rank = finite.filter(([, w]) => w > v).length + 1;
    p[m.id] = [round(v, 2), round(levels[code], 1), rank, n];
  }
  const s = meta.sources[m.source] || {};
  measures.push({id: m.id, th: m.th, en: m.en, period: m.period, periodEn: m.periodEn, unit: m.unit, unitEn: m.unitEn, n,
    source: {id: m.source, name: s.name || '', status: s.status || ''}, levelFrom: m.level ? `provinceFigureLevels().${m.level}` : 'provinceLevels()', ...(m.note ? {note: m.note} : {})});
}

const out = {
  schema: 'citymeter-province-figures/1',
  builtOn: opt('--built-on') || new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10),
  source: {repo: 'montri-th/administrativearea', file: SRC, sha256: createHash('sha256').update(bytes).digest('hex'), sheetBuiltOn: meta.builtOn, tabs: meta.tabs},
  rule: {
    th: 'ตัวเลขและระดับเดียวกับการ์ดตัวเลขสำคัญของจังหวัดในหน้า Administrative Area · ระดับคือ mid-rank percentile (0–100) ในจังหวัดที่มีค่า · อันดับนับจากค่ามากสุด · แต่ละตัวเลขมีหน่วยและช่วงเวลาของแหล่งเอง ไม่รวมหรือหารข้ามตัวเลข · ค่าว่างไม่ใช่ศูนย์',
    en: 'The figures and levels of the province cards of Administrative Area · a level is the mid-rank percentile (0–100) among the provinces with a value · rank counts from the largest · each figure keeps its own unit and period; none is added to or divided by another · blank is not zero',
  },
  fields: ['value', 'level', 'rank', 'of'],
  measures,
  provinces: Object.fromEntries(Object.entries(provinces).sort(([a], [b]) => a.localeCompare(b))),
};
const text = `${JSON.stringify(out)}\n`;
if (flag('--check')) {
  let disk = '';
  try { disk = readFileSync(join(ROOT, OUT), 'utf8'); } catch { /* missing */ }
  const same = JSON.stringify({...JSON.parse(disk || '{}'), builtOn: ''}) === JSON.stringify({...out, builtOn: ''});
  console.log(`${same ? 'same' : 'DIFFERS'} ${OUT}`);
  process.exit(same ? 0 : 1);
}
mkdirSync(join(ROOT, 'data/context'), {recursive: true});
writeFileSync(join(ROOT, OUT), text);
console.log(`${OUT}: ${Object.keys(out.provinces).length} provinces · ${measures.length} measures · ${text.length} bytes`);
