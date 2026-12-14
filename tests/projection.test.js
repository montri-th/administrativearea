/**
 * The projection (time-series plan TS-50, gate G-T5): data/trend/population-projection/<CODE>.json and the block that
 * reads them (js/projection-view.js).
 *   files    citymeter-projection/1 · `state: modelled` and `assumption_set_id` (skill test 5) · the country and 77
 *            provinces with their districts · nine measured Decembers then five projected ones, no more than the
 *            backtest tested · the three age groups add up to the people with an age · districts add up to their
 *            province and provinces to the country · the measured Decembers are the published age-group files' own
 *            figures · low ≤ value ≤ high and a band never narrower further out
 *   gate     every criterion passes and the owner has set the gate (a release waits for it)
 *   block    after population in the country and province views, never in a unit's; the label «ประมาณการ», the
 *            sentence, the chart and the table; nothing after the last projected December; no colour value written;
 *            English without Thai; one provenance line
 *   chart    (0.6.1, citymeter-shell 0.7.3) the shared axis on round values with its hairlines, and a tip for every
 *            December: measured in full, projected rounded with its 80% band, in the page's language
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';
import {join} from 'node:path';
import {ROOT, load, readJSON} from './helpers.js';
import {PROJECTION_SCHEMA, PROJECTION_BLOCK, projectionFile, projectionBlock, projectionChart, seriesOf, round3, validProjection} from '../js/projection-view.js';
import {TREND_BLOCKS, TREND_FILES, populationFile, trendSection, trendSources, trendBlock} from '../js/trend-view.js';
import {renderProvince, renderCountry, renderUnit} from '../js/panel.js';
import {resolveMeasure, DEFAULT_MEASURE} from '../js/measures.js';
import {provinceCharacter, provinceFigureLevels} from '../js/insight.js';
import {unitLevels} from '../js/levels.js';

const GROUPS = ['tot', 'g0_14', 'g15_59', 'g60'];
const AGE_FILES = {g0_14: 'age-0-14', g15_59: 'age-15-59', g60: 'age-60-plus'};
const files = readdirSync(join(ROOT, 'data/trend/population-projection')).filter(f => f.endsWith('.json')).sort();
const docOf = code => readJSON(projectionFile(code));
const backtest = readJSON('data/trend/population-projection-backtest.json');
const text = html => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ');

test('the files: the country and 77 provinces, the contract, modelled, its assumption set (skill test 5)', () => {
  const {index} = load();
  assert.equal(files.length, 78);
  assert.deepEqual(files, ['TH.json', ...index.provinces.map(p => `${p.id}.json`)].sort());
  for (const f of files) {
    const doc = readJSON(`data/trend/population-projection/${f}`);
    assert.ok(validProjection(doc), f);
    assert.equal(doc.schema, PROJECTION_SCHEMA);
    assert.equal(doc.state, 'modelled');
    assert.match(doc.assumption_set_id, /^population-m9h-w3-phi0\.9-k1\.0-base\d{4}-12-band80$/);
    assert.deepEqual(doc.measures.map(m => m.id), GROUPS);
    assert.deepEqual(doc.time.history, ['2017', '2018', '2019', '2020', '2021', '2022', '2023', '2024', '2025'].map(y => `${y}-12`));
    assert.deepEqual(doc.time.projection, ['2026', '2027', '2028', '2029', '2030'].map(y => `${y}-12`));
    for (const [at, a] of Object.entries(doc.areas)) for (const k of GROUPS) assert.ok(seriesOf(doc, at, k), `${f} ${at} ${k}`);
  }
});

test('never further than the backtest tested; the band evidence is the backtest file', () => {
  assert.equal(Math.max(...backtest.design.horizons), docOf('').time.projection.length);
  assert.equal(backtest.assumption_set_id, docOf('').assumption_set_id);
  assert.equal(docOf('KKN').band.backtest, 'data/trend/population-projection-backtest.json');
});

test('every level adds up: the age groups to the total, districts to the province, provinces to the country', () => {
  const th = docOf('').areas.TH;
  const provinceSum = GROUPS.map(() => Array(5).fill(0));
  for (const f of files.filter(x => x !== 'TH.json')) {
    const doc = readJSON(`data/trend/population-projection/${f}`);
    const code = f.slice(0, -5);
    const districts = Object.keys(doc.areas).filter(a => a.startsWith(`${code}/D/`));
    assert.deepEqual(Object.keys(doc.parents).sort(), [code, ...districts].sort());
    for (const [at, a] of Object.entries(doc.areas)) {
      for (let i = 0; i < 9; i++) assert.ok(Math.abs(a.g0_14.history[i] + a.g15_59.history[i] + a.g60.history[i] - a.tot.history[i]) <= 0, `${at} history ${i}`);
      for (let h = 0; h < 5; h++) assert.ok(Math.abs(a.g0_14.projection[h][0] + a.g15_59.projection[h][0] + a.g60.projection[h][0] - a.tot.projection[h][0]) <= 2, `${at} ${h}`);
    }
    GROUPS.forEach((k, gi) => {
      for (let h = 0; h < 5; h++) {
        const sum = districts.reduce((s, d) => s + doc.areas[d][k].projection[h][0], 0);
        assert.ok(Math.abs(sum - doc.areas[code][k].projection[h][0]) <= districts.length, `${code} ${k} ${h}`);
        provinceSum[gi][h] += doc.areas[code][k].projection[h][0];
      }
      for (let i = 0; i < 9; i++) assert.equal(districts.reduce((s, d) => s + doc.areas[d][k].history[i], 0), doc.areas[code][k].history[i], `${code} ${k} history`);
    });
    assert.deepEqual(doc.areas.TH, th, `${f} carries the country as TH.json does`);
  }
  GROUPS.forEach((k, gi) => { for (let h = 0; h < 5; h++) assert.ok(Math.abs(provinceSum[gi][h] - th[k].projection[h][0]) <= 77, `${k} ${h}`); });
});

test('the measured Decembers are the published age-group files’ own figures (Khon Kaen, Bangkok, the country)', () => {
  for (const code of ['KKN', 'BKK', '']) {
    const doc = docOf(code);
    const places = code ? [code, 'TH', Object.keys(doc.areas).find(a => a.includes('/D/'))] : ['TH'];
    for (const at of places) {
      for (const [k, suffix] of Object.entries(AGE_FILES)) {
        const trend = readJSON(populationFile(code).replace('.json', `.${suffix}.json`));
        const byMonth = new Map(trend.areas[at].map(p => [p[0], p[1]]));
        assert.deepEqual(doc.areas[at][k].history, doc.time.history.map(p => byMonth.get(p)), `${code} ${at} ${k}`);
      }
    }
  }
});

test('the band: low ≤ value ≤ high, every figure a whole person, never narrower further out', () => {
  for (const f of files) {
    const doc = readJSON(`data/trend/population-projection/${f}`);
    for (const [at, a] of Object.entries(doc.areas)) for (const k of GROUPS) {
      const p = a[k].projection;
      assert.ok(p.flat().every(Number.isInteger) && a[k].history.every(Number.isInteger), `${at} ${k}`);
      for (let h = 1; h < 5; h++) {
        const w = r => (r[2] - r[1]) / r[0];
        assert.ok(w(p[h]) >= w(p[h - 1]) - 1e-4, `${f} ${at} ${k} h${h + 1}`);
      }
    }
  }
});

test('gate G-T5: every criterion passes, and the owner has set the gate (a release waits for it)', () => {
  const gate = backtest.gate;
  assert.equal(gate.id, 'G-T5');
  assert.ok(gate.criteria.length >= 3 && gate.criteria.every(c => c.pass === true), JSON.stringify(gate.criteria.filter(c => !c.pass)));
  assert.equal(gate.status, 'owner-set', 'the owner sets G-T5 before this release');
  assert.ok(gate.setBy === 'owner' && /^\d{4}-\d{2}-\d{2}T/.test(gate.setAt || '') && gate.record, 'set by the owner, when, which set (no owner words in a public file)');
});

test('the block: the label, one sentence, the chart and the table; nothing after December 2030; no colour value', () => {
  const doc = docOf('KKN');
  const html = projectionBlock(PROJECTION_BLOCK, doc, 'KKN', {lang: 'th'});
  assert.match(html, /<span class="proj-tag">ประมาณการ<\/span>/);
  assert.match(html, /data-state="modelled"/);
  assert.ok(html.includes(`data-assumption="${doc.assumption_set_id}"`));
  assert.match(text(html), /ธ\.ค\. 2573 ราว 1\.70 ล้านคน \(ช่วง 80% 1\.69–1\.72 ล้าน\) เทียบกับที่วัดได้ 1\.76 ล้านคน เมื่อ ธ\.ค\. 2568/);
  assert.equal((html.match(/<tr[ >]/g) || []).length, 1 + 9 + 5, 'head, nine measured and five projected Decembers');
  assert.ok(!/2574|2031/.test(text(html)), 'nothing after the last projected December');
  assert.ok(!/#[0-9A-Fa-f]{3,6}\b/.test(html), 'the theme’s tokens only');
  assert.equal(round3(1700746), 1700000);
  assert.equal(round3(177249), 177000);
  for (const v of PROJECTION_BLOCK.variants) assert.ok(trendBlock(PROJECTION_BLOCK, doc, 'KKN', {variant: v.id}).includes(`data-measure="${v.id}"`), v.id);
  assert.equal(projectionBlock(PROJECTION_BLOCK, null, 'KKN', {pending: true}), '', 'the default view waits out of sight');
  assert.match(projectionBlock(PROJECTION_BLOCK, null, 'KKN', {variant: 'g60', pending: true}), /กำลังโหลด/);
});

function ctxFor(level, province = '', unit = -1, docs = {}) {
  const {index, metrics, pdata} = load();
  const at = level === 'province' ? province : 'TH';
  const html = trendSection(docs, at, {lang: 'th'});
  return {index, metrics, pdata, measure: resolveMeasure(DEFAULT_MEASURE, metrics), level, province, unit, levels: unitLevels(index, metrics),
    character: provinceCharacter(pdata), figureLevels: provinceFigureLevels(pdata), provincesGeo: null, provinceFeature: () => null, frameOf: () => null,
    trend: level === 'unit' ? null : (html ? {html, sources: trendSources(docs, {country: at === 'TH', lang: 'th'})} : null)};
}

test('the views: after population in a province and the country, none in a unit; one provenance line names it', () => {
  const order = TREND_BLOCKS.map(b => b.key);
  assert.equal(order.indexOf('projection'), order.indexOf('population') + 1);
  const docs = {population: readJSON(populationFile('KKN')), projection: docOf('KKN'), visitors: readJSON(TREND_FILES.visitors)};
  const html = renderProvince(ctxFor('province', 'KKN', -1, docs), 'KKN');
  assert.ok(html.indexOf('id="trend-population"') < html.indexOf('id="trend-projection"'));
  assert.equal((html.match(/class="provenance hint"/g) || []).length, 1);
  assert.match(text(html), /ประมาณการจากแบบจำลองกลุ่มรุ่นอายุของ CityMETER \(ฐาน ธ\.ค\. 2568/);
  const country = renderCountry(ctxFor('country', '', -1, {population: readJSON(populationFile('')), projection: docOf('')}));
  assert.ok(country.includes('id="trend-projection"'));
  const {index} = load();
  const unit = index.unitsByProvince.get('KKN')[0];
  assert.ok(!renderUnit(ctxFor('unit', 'KKN', unit), unit).includes('proj-block'));
});

test('English: the block speaks English and years are Christian era', () => {
  for (const v of PROJECTION_BLOCK.variants) {
    const html = projectionBlock(PROJECTION_BLOCK, docOf('KKN'), 'KKN', {lang: 'en', variant: v.id});
    assert.match(text(html), /Projection/);
    assert.match(text(html), /Dec 2030/);
    assert.ok(!/[ก-๙]/.test(text(html)), `${v.id}: no Thai left`);
  }
});

test('the chart: the shared axis on round values, and a tip for every December — measured in full, projected rounded with its band (0.6.1)', () => {
  const doc = docOf('KKN');
  const s = seriesOf(doc, 'KKN', 'tot');
  const tipsOf = html => [...html.matchAll(/<rect class="trend-hit" x="([\d.]+)" y="0" width="([\d.]+)" height="180" data-tip="([^"]*)"\/>/g)]
    .map(m => ({x: Number(m[1]), w: Number(m[2]), lines: m[3].split('\n')}));
  const th = projectionChart(doc, 'KKN', 'tot', 'th');
  const labels = [...th.matchAll(/<span class="trend-tick"><span>([^<]*)<\/span><\/span>/g)].map(m => m[1]);
  assert.ok(labels.length >= 2 && labels.length <= 4, labels.join(' | '));
  assert.ok(labels.every(l => / ล้าน$/.test(l)), `a Khon Kaen axis reads in millions: ${labels}`);
  const values = labels.map(l => Number(l.replace(' ล้าน', '')));
  assert.ok(values.every((v, i) => i === 0 || v < values[i - 1]), 'largest at the top');
  const lowest = Math.min(...s.history, ...s.projection.flat()), highest = Math.max(...s.history, ...s.projection.flat());
  assert.ok(values.at(-1) * 1e6 <= lowest && values[0] * 1e6 >= highest, 'the axis covers every December and the band');
  assert.equal((th.match(/<g class="trend-grid">[\s\S]*?<\/g>/)[0].match(/<line /g) || []).length, labels.length, 'a hairline per label');
  const tips = tipsOf(th);
  assert.equal(tips.length, doc.time.history.length + doc.time.projection.length, 'one column per December');
  assert.ok(tips.every((t, i) => i === 0 || Math.abs(tips[i - 1].x + tips[i - 1].w - t.x) < 0.11), 'the columns tile the chart');
  assert.deepEqual(tips[doc.time.history.length - 1].lines, ['ธ.ค. 2568', `${s.history.at(-1).toLocaleString('en-US')} คน`], 'a measured December in full');
  assert.deepEqual(tips.at(-1).lines, ['ธ.ค. 2573 · ประมาณการ', 'ราว 1.70 ล้านคน', 'ช่วง 80% 1.69–1.72 ล้าน'], 'a projected one rounded, with its band');
  assert.match(th, /<div class="trend-plot" data-tips tabindex="0" role="group" aria-label="ค่ารายช่วงเวลา: ชี้หรือแตะที่กราฟ หรือกดลูกศรซ้ายขวา">/);
  assert.match(th, /<div class="trend-tip" role="status" aria-live="polite"><div class="trend-tip-body"><\/div><\/div>/);
  const en = projectionChart(doc, 'KKN', 'tot', 'en');
  assert.deepEqual(tipsOf(en).at(-1).lines, ['Dec 2030 · projected', 'about 1.70 million people', '80% band 1.69–1.72 million']);
  assert.ok([...en.matchAll(/(?:data-tip|aria-label)="([^"]*)"/g)].every(m => !/[ก-๙]/.test(m[1])), 'no Thai in an English tip or label');
  assert.ok([...en.matchAll(/<span class="trend-tick"><span>([^<]*)<\/span>/g)].every(m => /^[\d.]+M$/.test(m[1])), 'English labels read 1.80M');
});
