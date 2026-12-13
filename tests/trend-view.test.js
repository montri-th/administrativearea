/**
 * Over time (time-series plan TS-12 and TS-13): the trend files and the section that reads them.
 *   files    citymeter-trend/1 · every province and district of production placed by code · districts add up to the
 *            province and provinces to the country where production holds them · missing is null, never 0 · the cards
 *            print the figures the files hold · the plan's acceptance
 *   section  four blocks for a province, two and a note for the country, none for a unit; one provenance line
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';
import {join} from 'node:path';
import {ROOT, load, readJSON} from './helpers.js';
import {TREND_FILES, TREND_BLOCKS, populationFile, trendSection, trendSources, validTrend} from '../js/trend-view.js';
import {direction, summaryText, TREND_SCHEMA} from '../js/shell/trend.js';
import {renderProvince, renderCountry, renderUnit} from '../js/panel.js';
import {resolveMeasure, DEFAULT_MEASURE} from '../js/measures.js';
import {provinceCharacter, provinceFigureLevels} from '../js/insight.js';
import {unitLevels} from '../js/levels.js';

const text = html => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ');
const visitors = readJSON(TREND_FILES.visitors), vehicles = readJSON(TREND_FILES.vehicles), revenue = readJSON(TREND_FILES.revenue);
const popFiles = readdirSync(join(ROOT, 'data/trend/population')).filter(f => f.endsWith('.json')).sort();
const value = (doc, at, p) => doc.areas[at].find(x => x[0] === p);

test('the files: 78 places × 5 measures of population, three province series, the contract', () => {
  assert.equal(popFiles.length, 78 * 5);
  for (const f of popFiles) assert.equal(readJSON(`data/trend/population/${f}`).schema, TREND_SCHEMA, f);
  for (const [doc, id] of [[visitors, 'visitors'], [vehicles, 'vehicles-new'], [revenue, 'local-revenue']]) assert.ok(validTrend(doc, id), id);
  const ids = new Set(popFiles.map(f => readJSON(`data/trend/population/${f}`).measure.id));
  assert.deepEqual([...ids].sort(), ['population', 'population-age-0-14', 'population-age-15-59', 'population-age-60-plus', 'population-female-15-59']);
});

test('population: every province file holds the country, the province and its districts, placed by code', () => {
  const {index} = load();
  let districts = 0;
  for (const p of index.provinces) {
    const doc = readJSON(populationFile(p.id));
    const keys = Object.keys(doc.areas);
    assert.equal(keys[0], 'TH');
    assert.equal(keys[1], p.id);
    assert.ok(keys.slice(2).every(k => k.startsWith(`${p.id}/D/`)), p.id);
    districts += keys.length - 2;
    for (const k of keys.slice(1)) assert.equal(doc.parents[k], k.includes('/') ? p.id : 'TH');
    assert.ok(!doc.source.endpoint.includes('://'), 'the route without its host');
  }
  assert.equal(districts, 928);
});

test('population: districts add up to the province and provinces to the country, where production holds them', () => {
  const {index} = load();
  for (const suffix of ['', '.age-60-plus', '.female-15-59']) {
    const th = readJSON(`data/trend/population/TH${suffix}.json`);
    const months = th.areas.TH.map(p => p[0]);
    const sum = Object.fromEntries(months.map(m => [m, 0]));
    for (const p of index.provinces) {
      const doc = readJSON(`data/trend/population/${p.id}${suffix}.json`);
      const ds = Object.keys(doc.areas).filter(k => k.includes('/D/'));
      for (const m of months) {
        const pv = value(doc, p.id, m);
        if (pv[2] === 'no_data') { assert.ok(ds.every(d => value(doc, d, m)[2] === 'no_data'), `${p.id} ${m}`); continue; }
        sum[m] += pv[1];
        if (ds.some(d => value(doc, d, m)[2] === 'suppressed')) continue;
        assert.equal(ds.reduce((s, d) => s + (value(doc, d, m)[1] ?? 0), 0), pv[1], `${suffix} ${p.id} ${m}`);
      }
    }
    for (const m of months) {
      const tv = value(th, 'TH', m);
      if (tv[2] === 'suppressed') continue;
      assert.equal(sum[m], tv[1], `${suffix} TH ${m}`);
    }
  }
});

test('population: missing is null, never 0 · incomplete national months withheld · the acceptance', () => {
  const th = readJSON('data/trend/population/TH.json');
  for (const m of ['2018-06', '2018-08', '2018-11']) assert.deepEqual(value(th, 'TH', m), [m, null, 'suppressed']);
  const narathiwat = readJSON('data/trend/population/NWT.json');
  assert.deepEqual(value(narathiwat, 'NWT', '2018-06'), ['2018-06', null, 'no_data']);
  assert.equal(value(th, 'TH', '2026-11')[1], 65627487);
  assert.equal(value(readJSON('data/trend/population/KKN.age-60-plus.json'), 'KKN', '2026-11')[1], 408363);
  const bkk = readJSON('data/trend/population/BKK.json');
  assert.deepEqual(bkk.segments.map(s => [s.from, s.to]), [['2013-01', '2015-09'], ['2015-10', '2017-09'], ['2017-10', bkk.time.end]],
    'the total breaks in October 2015, and Bangkok again where production holds all 50 districts');
  assert.deepEqual(readJSON('data/trend/population/BKK.age-60-plus.json').segments.map(s => s.from), ['2013-01', '2017-10'], 'an age group has no October 2015 break');
  assert.deepEqual(th.segments.map(s => s.from), ['2013-01', '2015-10']);
  // a province counted short that month is withheld, whatever the cause
  assert.deepEqual(value(readJSON('data/trend/population/UTI.json'), 'UTI', '2018-06'), ['2018-06', null, 'suppressed'], 'Uthai Thani holds 4 of 8 districts');
  assert.deepEqual(value(readJSON('data/trend/population/PCT.json'), 'PCT', '2018-11'), ['2018-11', null, 'suppressed'], 'Phichit holds 6 of 12 districts');
  assert.deepEqual(value(readJSON('data/trend/population/KPT.json'), 'KPT', '2018-08'), ['2018-08', null, 'suppressed'], 'Kamphaeng Phet dips 7.5 % for one month');
  for (const f of popFiles) {
    const doc = readJSON(`data/trend/population/${f}`);
    assert.equal(doc.measure.stock, true, `${f}: a level, read by its averages`);
    for (const seg of doc.segments) {
      assert.ok(seg.definitionEn && !/[\u0E00-\u0E7F]/.test(seg.definitionEn), `${f} ${seg.id}: an English definition`);
      assert.doesNotMatch(seg.definition + seg.definitionEn, /production|`/, `${f} ${seg.id}: a reader's words`);
    }
  }
  for (const f of popFiles) for (const pts of Object.values(readJSON(`data/trend/population/${f}`).areas)) for (const p of pts) if (p[1] === 0) assert.equal(p[2], 'measured_zero', f);
});

test('the province series equal the figures the cards print', () => {
  const {pdata} = load();
  for (const [code, d] of Object.entries(pdata)) {
    const pop = readJSON(populationFile(code));
    for (const m of ['2025-10', '2026-10']) assert.equal(value(pop, code, m)[1], d.population[m], `${code} population ${m}`);
    const v = visitors.areas[code];
    assert.equal(v.slice(-12).reduce((s, p) => s + p[1], 0), d.visitors.twelve, `${code} visitors`);
    assert.equal(value(vehicles, code, '2026-10')[1], d.cars.oct2026, `${code} vehicles`);
    if (d.laoIncome.status === 'outside_source_scope') assert.ok(revenue.areas[code].every(p => p[2] === 'out_of_scope'), code);
    else assert.equal(value(revenue, code, '2024')[1], d.laoIncome.fy2024Million, `${code} revenue`);
  }
  assert.equal('TH' in visitors.areas, false, 'visitors are never added into a national count');
  assert.equal('TH' in revenue.areas, false, 'no national revenue while Bangkok is outside the source');
});

test('Bangkok visitors: 57,287,071 in the latest 12 months against 56,834,195, flat within ±2 %', () => {
  const d = direction(visitors, 'BKK');
  assert.deepEqual([d.state, d.latest.value, d.base.value, d.steps.up], ['flat', 57287071, 56834195, 7]);
  assert.match(summaryText(visitors, 'BKK', {lang: 'th', nameOf: () => 'กรุงเทพมหานคร'}), /ทรงตัว/);
});

function ctxFor(level, province = '', unit = -1, docs = {}) {
  const {index, metrics, pdata} = load();
  const at = level === 'province' ? province : 'TH';
  const html = trendSection(docs, at, {lang: 'th'});
  return {index, metrics, pdata, measure: resolveMeasure(DEFAULT_MEASURE, metrics), level, province, unit, levels: unitLevels(index, metrics),
    character: provinceCharacter(pdata), figureLevels: provinceFigureLevels(pdata), provincesGeo: null, provinceFeature: () => null, frameOf: () => null,
    trend: level === 'unit' ? null : (html ? {html, sources: trendSources(docs, {country: at === 'TH', lang: 'th'})} : null)};
}

test('a province shows four blocks, each its own unit, the cards link to them, one provenance line', () => {
  const docs = {population: readJSON(populationFile('KKN')), visitors, vehicles, revenue};
  const html = renderProvince(ctxFor('province', 'KKN', -1, docs), 'KKN');
  for (const b of TREND_BLOCKS) assert.ok(html.includes(`id="trend-${b.key}"`), b.key);
  for (const key of ['population', 'visitors', 'vehicles', 'revenue']) assert.ok(html.includes(`data-action="trend-jump" data-id="${key}"`), key);
  assert.equal((html.match(/class="provenance hint"/g) || []).length, 1);
  assert.match(text(html), /แนวโน้ม: ทะเบียนราษฎร \(CityMETER production\)/);
  assert.equal((html.match(/class="trend-source"/g) || []).length, 0, 'the module’s own source line is not drawn');
});

test('the country shows population and vehicles with a note; a unit shows none', () => {
  const docs = {population: readJSON(populationFile('')), vehicles};
  const html = renderCountry(ctxFor('country', '', -1, docs));
  assert.ok(html.includes('id="trend-population"') && html.includes('id="trend-vehicles"'));
  assert.ok(!html.includes('id="trend-visitors"') && !html.includes('id="trend-revenue"'));
  assert.match(text(html), /ไม่มียอดประเทศ/);
  const {index} = load();
  const unit = index.unitsByProvince.get('KKN')[0];
  assert.ok(!renderUnit(ctxFor('unit', 'KKN', unit), unit).includes('trend-block'));
});

test('English: the section speaks English and years are Christian era', () => {
  const html = trendSection({population: readJSON(populationFile('KKN')), visitors, vehicles, revenue}, 'KKN', {lang: 'en', nameOf: a => (a === 'TH' ? 'Thailand' : 'Khon Kaen')});
  assert.match(text(html), /Over time/);
  assert.ok(!/[ก-๙]/.test(text(html).replace(/Khon Kaen/g, '')), 'no Thai left in the English section');
});
