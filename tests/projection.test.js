/**
 * The projection (time-series plan TS-50, gate G-T5): data/trend/population-projection/<CODE>.json and the block that
 * reads them (js/projection-view.js).
 *   files    citymeter-projection/1 · `state: modelled` and `assumption_set_id` (skill test 5) · the country and 77
 *            provinces with their districts · nine actual Decembers then five projected ones, no more than the
 *            backtest tested · the three age groups add up to the people with an age · districts add up to their
 *            province and provinces to the country · low ≤ value ≤ high and a range never narrower further out
 *   actual   every December is the published age-group files' own figure, but for the parts of municipalities that
 *            population-projection-fill.json moves or adds, to the person, and each file names those (0.16.0)
 *   range    the larger of two records: starts since December 2020 and every start since December 2010 (0.16.0)
 *   gate     every criterion passes and the owner has set the gate, and what the coverage is counted on (a release waits)
 *   block    after population in the country and province views, never in a unit's; the label «ประมาณการ», the
 *            sentence, the chart and the table; nothing after the last projected December; no colour value written;
 *            everyday words, the Population page's; English without Thai; one provenance line
 *   chart    (0.6.1, citymeter-shell 0.7.3) the shared axis on round values with its hairlines, and a tip for every
 *            December: actual in full, projected rounded with its likely range, in the page's language
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';
import {join} from 'node:path';
import {ROOT, load, readJSON, popDoc} from './helpers.js';
import {PROJECTION_SCHEMA, PROJECTION_BLOCK, projectionFile, projectionBlock, projectionChart, projectionSentence, filledNote, seriesOf, round3, validProjection} from '../js/projection-view.js';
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
const record = readJSON('data/trend/population-projection-record.json');
const fill = readJSON('data/trend/population-projection-fill.json');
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
    assert.match(doc.assumption_set_id, /^population-m9h-w3-phi0\.9-k1\.0-base\d{4}-12-band80-since2010$/);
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
  assert.equal(docOf('KKN').band.record, 'data/trend/population-projection-record.json');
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

/** {area: {December: [people added by age group]}} of the fill file: a part joins the areas of `to` and leaves those of `from`. */
const added = (() => {
  const out = {}, spans = {g0_14: [0, 15], g15_59: [15, 60], g60: [60, 101]};
  for (const part of fill.parts) for (const [month, row] of Object.entries(part.rows)) {
    assert.equal(row.length, 202, 'men 0–100 then women 0–100');
    assert.equal(row.reduce((a, b) => a + b, 0), part.people[month]);
    for (const [areas, sign] of [[part.to, 1], [part.from || [], -1]]) for (const at of areas) for (const [k, [a, b]] of Object.entries(spans)) {
      const n = row.slice(a, b).concat(row.slice(101 + a, 101 + b)).reduce((x, y) => x + y, 0);
      ((out[at] ??= {})[month] ??= {g0_14: 0, g15_59: 0, g60: 0})[k] += sign * n;
    }
  }
  return out;
})();

test('the actual Decembers are the published age-group files’ own figures, but for the parts the fill file moves or adds (0.16.0)', () => {
  const touched = new Set();
  for (const f of files) {
    const code = f === 'TH.json' ? '' : f.slice(0, -5), doc = docOf(code);
    for (const [k, suffix] of Object.entries(AGE_FILES)) {
      const trend = popDoc(code, `population-${suffix}`);
      for (const at of Object.keys(doc.areas)) {
        if (code && at === 'TH') continue;
        const byMonth = new Map(trend.areas[at].map(p => [p[0], p[1]]));
        doc.time.history.forEach((month, i) => {
          const extra = added[at]?.[month]?.[k] || 0;
          if (extra) touched.add(at);
          assert.equal(doc.areas[at][k].history[i], byMonth.get(month) + extra, `${at} ${k} ${month}`);
        });
      }
    }
  }
  assert.deepEqual([...touched].sort(), ['BKK', 'BKK/D/1047', 'BKK/D/1050', 'CBI/D/2004', 'CBI/D/2007', 'PKN', 'PKN/D/7702', 'PLG/D/9304', 'PLG/D/9309', 'RYG/D/2101', 'RYG/D/2108', 'TH']);
});

test('what was corrected is named: in the fill file with its source, and in the file of every area it touches', () => {
  assert.equal(fill.source.site, 'stat.bora.dopa.go.th');
  assert.match(fill.source.sha256, /^[0-9a-f]{64}$/);
  // a step is one set of people, whole in every age and sex, that the register's files and production count in two places
  assert.deepEqual(fill.steps.map(t => [t.id, t.from[0], t.to[0], Object.keys(t.rows).join(' ')]), [['tha-makham', 'KRI/D/7101', 'KRI/D/7106', '2023-12 2024-12 2025-12']]);
  for (const t of fill.steps) for (const [m, row] of Object.entries(t.rows)) assert.ok(row.length === 202 && row.every(n => Number.isInteger(n) && n >= 0) && row.reduce((a, b) => a + b, 0) === t.people[m], `${t.id} ${m}`);
  assert.equal(fill.production, docOf('').source.sha256, 'the corrections belong to these production answers');
  const named = {};
  for (const f of files) {
    const doc = readJSON(`data/trend/population-projection/${f}`);
    if (!doc.adjusted) continue;
    assert.ok(doc.adjusted.source.name && doc.adjusted.source.nameEn && doc.adjusted.source.retrieved);
    named[f.slice(0, -5)] = doc.adjusted.parts.map(p => p.id);
    for (const p of doc.adjusted.parts) {
      assert.ok(/[ก-๙]/.test(p.th) && !/[ก-๙]/.test(p.en) && ['missing', 'moved', 'step'].includes(p.kind), p.id);
      for (const at of [...p.to, ...(p.from || [])]) assert.ok(doc.areas[at], `${f} ${p.id} ${at}`);
      assert.ok(Object.keys(p.people).length && Object.keys(p.people).every(m => doc.time.history.includes(m)), `${f} ${p.id}: Decembers of this file only`);
    }
  }
  assert.deepEqual(named, {BKK: ['bang-na', 'bang-bon'], CBI: ['laem-chabang'], KRI: ['tha-makham'], PKN: ['sam-krathai'], PLG: ['mae-khri', 'mae-khri-khok-sak'], RYG: ['map-ta-phut'], TH: ['sam-krathai', 'bang-na', 'bang-bon']});
  assert.match(filledNote(docOf('PKN'), 'PKN'), /^ธ\.ค\. 2560–2565 รวมคนที่ระบบยังไม่ได้นับไว้แล้ว แต่ละปี 1,439–1,472 คน จากไฟล์ของกรมการปกครอง$/);
  assert.match(filledNote(docOf('BKK'), 'BKK'), /^ธ\.ค\. 2560 รวมคนที่ระบบยังไม่ได้นับไว้แล้ว 953 คน /);
  assert.equal(filledNote(docOf('KKN'), 'KKN'), '');
  assert.equal(filledNote(docOf('CBI'), 'CBI'), '', 'a part moved inside a province changes no province figure');
  assert.ok(text(projectionBlock(PROJECTION_BLOCK, docOf('PKN'), 'PKN', {lang: 'th'})).includes(filledNote(docOf('PKN'), 'PKN')));
  assert.ok(!/[ก-๙]/.test(filledNote(docOf('PKN'), 'PKN', 'en')) && /1,439–1,472 people/.test(filledNote(docOf('PKN'), 'PKN', 'en')));
});

test('the range: the larger of the starts since December 2020 and every start since December 2010, never narrower further out', () => {
  assert.deepEqual([record.design.starts[0], record.design.starts.at(-1), record.design.starts.length], ['2010-12', '2024-12', 15]);
  assert.equal(record.production, docOf('').source.sha256);
  assert.equal(record.placement.equalToProduction + Object.keys(record.placement.differ).length, record.placement.districtDecembers);
  assert.ok(Object.keys(record.placement.differ).every(k => /^KRI\/D\/710[16] 202[345]-12$/.test(k)), 'nothing else of the register differs from production');
  for (const k of GROUPS) for (const c of ['province', 'D<30k', 'D30–60k', 'D60–120k', 'D≥120k']) {
    let before = 0;
    for (let h = 1; h <= 5; h++) {
      const b = backtest.bands[`${k}|${c}|h${h}`];
      assert.equal(b.since2010, record.classes[`${k}|${c}|h${h}`].p80);
      assert.ok(Math.abs(b.q - Math.max(before, b.recent, b.since2010)) < 2e-6, `${k} ${c} ${h}`);
      before = b.q;
    }
  }
  // tried on every start with a range made of the others, the range holds what it says, in every age group
  for (const [k, v] of Object.entries(record.coverage.mean)) assert.ok(v >= 0.75 && v <= 0.85, `${k} ${v}`);
  assert.deepEqual(backtest.coverage, record.coverage);
});

test('the band: low ≤ value ≤ high, every figure a whole person, never narrower further out', () => {
  for (const f of files) {
    const doc = readJSON(`data/trend/population-projection/${f}`);
    for (const [at, a] of Object.entries(doc.areas)) for (const k of GROUPS) {
      const p = a[k].projection;
      assert.ok(p.flat().every(Number.isInteger) && a[k].history.every(Number.isInteger), `${at} ${k}`);
      for (let h = 1; h < 5; h++) {
        const w = r => (r[2] - r[1]) / r[0];
        assert.ok(w(p[h]) >= w(p[h - 1]) - 2 / p[h][0], `${f} ${at} ${k} h${h + 1}`); // whole people: the ends are rounded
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
  assert.deepEqual(gate.criteria.map(c => [c.id, c.max ?? c.min ?? null]), [['district-total-mdape', 0.015], ['province-total-mdape', 0.01], ['district-total-p90', 0.03], ['district-children-mdape', 0.05], ['district-60plus-mdape', 0.02], ['coverage', 0.75], ['beats-simple', null], ['latest-month', 0.005]], 'the criteria are the figures the owner set');
  const basis = gate.coverageBasis;
  assert.ok(basis.status === 'owner-set' && basis.setBy === 'owner' && /^\d{4}-\d{2}-\d{2}T/.test(basis.setAt || ''), 'the owner decides what the coverage is counted on before this release');
});

test('the block: the label, one sentence, the chart and the table; nothing after December 2030; no colour value', () => {
  const doc = docOf('KKN');
  const html = projectionBlock(PROJECTION_BLOCK, doc, 'KKN', {lang: 'th'});
  assert.match(html, /<span class="proj-tag">ประมาณการ<\/span>/);
  assert.match(html, /data-state="modelled"/);
  assert.ok(html.includes(`data-assumption="${doc.assumption_set_id}"`));
  assert.match(text(html), /ธ\.ค\. 2573 จะเหลือราว 1\.70 ล้านคน \(น่าจะอยู่ระหว่าง 1\.69–1\.72 ล้าน\) ลดลง 3\.3% จาก 1\.76 ล้านคนเมื่อ ธ\.ค\. 2568/);
  assert.equal((html.match(/<tr[ >]/g) || []).length, 1 + 9 + 5, 'head, nine actual and five projected Decembers');
  assert.ok(!/2574|2031/.test(text(html)), 'nothing after the last projected December');
  assert.ok(!/#[0-9A-Fa-f]{3,6}\b/.test(html), 'the theme’s tokens only');
  assert.equal(round3(1700746), 1700000);
  assert.equal(round3(177249), 177000);
  for (const v of PROJECTION_BLOCK.variants) assert.ok(trendBlock(PROJECTION_BLOCK, doc, 'KKN', {variant: v.id}).includes(`data-measure="${v.id}"`), v.id);
  for (const v of PROJECTION_BLOCK.variants) for (const lang of ['th', 'en']) assert.ok(!/ช่วง 80%|วัดจริง|วัดได้|คลาด|สุทธิ|80% band|measured/.test(text(trendBlock(PROJECTION_BLOCK, docOf('PKN'), 'PKN', {variant: v.id, lang}))), `${v.id} ${lang}: everyday words, the Population page's`);
  assert.equal(projectionBlock(PROJECTION_BLOCK, null, 'KKN', {pending: true}), '', 'the default view waits out of sight');
  assert.match(projectionBlock(PROJECTION_BLOCK, null, 'KKN', {variant: 'g60', pending: true}), /กำลังโหลด/);
});

test('when the last actual figure is itself a likely one, the sentence does not say which way it goes', () => {
  const seen = {unclear: 0, down: 0, up: 0};
  for (const f of files) {
    const doc = readJSON(`data/trend/population-projection/${f}`), at = f.slice(0, -5);
    for (const k of GROUPS) {
      const s = seriesOf(doc, at, k), [v, lo, hi] = s.projection.at(-1), base = s.history.at(-1), th = projectionSentence(doc, at, k, 'th'), en = projectionSentence(doc, at, k, 'en');
      const way = lo <= base && base <= hi ? 'unclear' : v < base ? 'down' : 'up';
      seen[way]++;
      assert.match(th, {unclear: /จะมีราว .* ใกล้เคียง .* ยังไม่ชัดว่าเพิ่มหรือลด$/, down: /จะเหลือราว .* ลดลง [\d.]+% จาก /, up: /จะเพิ่มเป็นราว .* เพิ่มขึ้น [\d.]+% จาก /}[way], `${at} ${k}`);
      assert.match(en, {unclear: /too close to .* to say whether the number will rise or fall$/, down: /: down [\d.]+% to about /, up: /: up [\d.]+% to about /}[way], `${at} ${k}`);
    }
  }
  assert.ok(seen.unclear > 0 && seen.down > 0 && seen.up > 0, JSON.stringify(seen));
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
  const docs = {population: popDoc('KKN'), projection: docOf('KKN'), visitors: readJSON(TREND_FILES.visitors)};
  const html = renderProvince(ctxFor('province', 'KKN', -1, docs), 'KKN');
  assert.ok(html.indexOf('id="trend-population"') < html.indexOf('id="trend-projection"'));
  assert.equal((html.match(/class="provenance hint"/g) || []).length, 1);
  assert.match(text(html), /ประมาณการโดย CityMETER จากคนแต่ละวัยเมื่อ ธ\.ค\. 2568 ลองทายอดีตตั้งแต่ปี 2553 แล้ว/);
  const country = renderCountry(ctxFor('country', '', -1, {population: popDoc(''), projection: docOf('')}));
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

test('the chart: the shared axis on round values, and a tip for every December — actual in full, projected rounded with its likely range (0.6.1)', () => {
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
  assert.ok(values.at(-1) * 1e6 <= lowest && values[0] * 1e6 >= highest, 'the axis covers every December and the range');
  assert.equal((th.match(/<g class="trend-grid">[\s\S]*?<\/g>/)[0].match(/<line /g) || []).length, labels.length, 'a hairline per label');
  const tips = tipsOf(th);
  assert.equal(tips.length, doc.time.history.length + doc.time.projection.length, 'one column per December');
  assert.ok(tips.every((t, i) => i === 0 || Math.abs(tips[i - 1].x + tips[i - 1].w - t.x) < 0.11), 'the columns tile the chart');
  assert.deepEqual(tips[doc.time.history.length - 1].lines, ['ธ.ค. 2568 · ตัวเลขจริง', `${s.history.at(-1).toLocaleString('en-US')} คน`], 'an actual December in full');
  assert.deepEqual(tips.at(-1).lines, ['ธ.ค. 2573 · ประมาณการ', 'ราว 1.70 ล้านคน', 'น่าจะอยู่ระหว่าง 1.69–1.72 ล้าน'], 'a projected one rounded, with its range');
  assert.match(th, /<div class="trend-plot" data-tips tabindex="0" role="group" aria-label="ค่ารายช่วงเวลา: ชี้หรือแตะที่กราฟ หรือกดลูกศรซ้ายขวา">/);
  assert.match(th, /<div class="trend-tip" role="status" aria-live="polite"><div class="trend-tip-body"><\/div><\/div>/);
  const en = projectionChart(doc, 'KKN', 'tot', 'en');
  assert.deepEqual(tipsOf(en).at(-1).lines, ['Dec 2030 · projected', 'about 1.70 million people', 'likely between 1.69 and 1.72 million']);
  assert.ok([...en.matchAll(/(?:data-tip|aria-label)="([^"]*)"/g)].every(m => !/[ก-๙]/.test(m[1])), 'no Thai in an English tip or label');
  assert.ok([...en.matchAll(/<span class="trend-tick"><span>([^<]*)<\/span>/g)].every(m => /^[\d.]+M$/.test(m[1])), 'English labels read 1.80M');
});
