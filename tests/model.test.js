/** The model, the measures and the scales: pure functions on the shipped data. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from './helpers.js';
import {shortName, rankAmong, highlightsOf, searchUnits, areaRai} from '../js/model.js';
import {resolveMeasure, provinceValue, unitValue, measureList, provenance, inScope} from '../js/measures.js';
import {halfIn, cityShare, valueText, tableRows} from '../js/panel.js';
import {rampFor, COUNT_SCALE, DELTA_SCALE, PRICE_SCALE, CAPITA_SCALE} from '../js/scales.js';

test('short names keep the type in words (the map labels)', () => {
  assert.equal(shortName('เทศบาลตำบล ตะโหมด'), 'ทต.ตะโหมด');
  assert.equal(shortName('องค์การบริหารส่วนตำบล บางพลีใหญ่'), 'อบต.บางพลีใหญ่');
  assert.equal(shortName('เทศบาลนคร สมุทรปราการ'), 'ทน.สมุทรปราการ');
  assert.equal(shortName('เมืองพัทยา'), 'เมืองพัทยา');
  assert.equal(areaRai(1600), 1);
});

test('ranks skip units without a record; ties share the better rank', () => {
  const values = new Float64Array([5, NaN, 5, 2, 9]);
  assert.deepEqual(rankAmong(values, 0, [0, 1, 2, 3, 4]), {rank: 2, of: 4, value: 5});
  assert.deepEqual(rankAmong(values, 2, [0, 1, 2, 3, 4]), {rank: 2, of: 4, value: 5});
  assert.equal(rankAmong(values, 1, [0, 1, 2, 3, 4]), null);
});

test('measures: states are measured, no_record or out_of_scope — never 0 for a blank', () => {
  const ctx = load();
  const condo = resolveMeasure('l:condo', ctx.metrics);
  assert.equal(provinceValue(condo, 'CMI', ctx).state, 'out_of_scope');
  assert.equal(provinceValue(condo, 'BKK', ctx).value, 3949);
  const massage = resolveMeasure('l:massage', ctx.metrics);
  assert.equal(provinceValue(massage, 'SPK', ctx).state, 'no_record');
  const income = resolveMeasure('p:lao-income', ctx.metrics);
  assert.equal(provinceValue(income, 'BKK', ctx).state, 'out_of_scope');
  assert.equal(provinceValue(resolveMeasure('type', ctx.metrics), 'BKK', ctx).value, 180);
  const i = ctx.index.byRef.get('M:03110102');
  assert.equal(unitValue(resolveMeasure('l:restaurant', ctx.metrics), i, ctx).value, 29);
  assert.ok(measureList(ctx.metrics).length === 1 + 8 + 46);
  assert.ok(!inScope(ctx.metrics.byKey.get('moto'), 'CMI') && inScope(ctx.metrics.byKey.get('moto'), 'BKK'));
  for (const key of ['type', 'l:hotel', 'p:gpp']) {
    const p = provenance(resolveMeasure(key, ctx.metrics), {level: 'province', index: ctx.index});
    assert.ok(p.dataset && p.source && p.date && p.boundary, `${key}: dataset · source · date · boundary`);
  }
});

test('the first findings are computed from the data (no constant in the page)', () => {
  const {index, metrics} = load();
  const a = cityShare(index, metrics.byKey.get('restaurant'));
  assert.equal(a.units, 225);
  assert.equal(a.inCity, 3964);
  assert.equal(a.all, 9082);
  assert.ok(a.areaShare > 1.2 && a.areaShare < 1.4);
  const all = Array.from({length: index.n}, (_, i) => i);
  const h = halfIn(metrics.byKey.get('restaurant').values, all);
  assert.equal(h.total, 13005);
  assert.ok(h.k > 0 && h.k < h.withValue);
});

test('highlights: top 10% of the same type nationwide, with a named peer count', () => {
  const {index, metrics} = load();
  const i = index.byRef.get('S:103301');
  const hl = highlightsOf(metrics, index, i);
  assert.ok(hl.length >= 1);
  for (const h of hl) assert.ok(h.rank / h.of <= 0.1 && h.of >= 10);
});

test('search finds provinces, อปท. by the bare name and แขวง by English', () => {
  const {index} = load();
  assert.equal(searchUnits(index, 'เชียงใหม่')[0].kind, 'P');
  const hit = searchUnits(index, 'ตะโหมด')[0];
  assert.equal(index.units.name[hit.i], 'เทศบาลตำบล ตะโหมด');
  assert.equal(index.units.code[searchUnits(index, 'khlong toei')[0].i].slice(0, 4), '1033');
});

test('scales: the four families are exact 41-sample LUTs; diverging puts 0 on sample 20', () => {
  for (const s of [COUNT_SCALE, PRICE_SCALE, CAPITA_SCALE, DELTA_SCALE]) assert.equal(s.lut.length, 41);
  const r = rampFor([1, 2, 3, 100], {scaleId: 'count', unit: 'แห่ง'});
  assert.equal(r.levels[0].index, 0);
  assert.equal(r.levels.at(-1).index, 40);
  const d = rampFor([-2, -1, 0, 3], {scaleId: 'delta', unit: '%'});
  assert.deepEqual(d.levels.map(l => l.index), [0, 19, 20, 40]);
  assert.equal(d.levels[2].fill, DELTA_SCALE.lut[20]);
});

test('the table reads the same measure; rows without a record come last and are not 0', () => {
  const ctx = load();
  const m = resolveMeasure('l:restaurant', ctx.metrics);
  const rows = tableRows({...ctx, measure: m, level: 'province', province: 'CMI'});
  assert.equal(rows.length, ctx.index.unitsByProvince.get('CMI').length);
  const firstBlank = rows.findIndex(r => r.value.state !== 'measured');
  assert.ok(rows.slice(firstBlank).every(r => r.value.state !== 'measured'));
  assert.match(valueText(m, {state: 'no_record'}), /ไม่มีระเบียน/);
});
