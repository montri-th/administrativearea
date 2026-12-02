/** The shipped data: units, outlines, counts, province sums, indicators and publication hygiene. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {load, readJSON, frameFiles, sha256, ROOT} from './helpers.js';

test('77 provinces and 7,954 units: 7,774 อปท. with an outline outside Bangkok and the 180 แขวง of Bangkok', () => {
  const {index} = load();
  assert.equal(index.provinces.length, 77);
  assert.equal(index.n, 7954);
  const u = index.units;
  assert.equal(u.kind.filter(k => k === 'M').length, 7774);
  assert.equal(u.kind.filter(k => k === 'S').length, 180);
  assert.ok(u.province.every((p, i) => (u.kind[i] === 'S') === (p === 'BKK')), 'แขวง are Bangkok, อปท. are not');
  assert.equal(new Set(u.id).size, index.n, 'area ids are unique');
  assert.equal(index.byRef.size, index.n, 'kind + code is unique (the address of a unit)');
  const types = Object.fromEntries(index.types.map((t, i) => [t.th, u.type.filter(x => x === i).length]));
  assert.deepEqual(types, {'เทศบาลนคร': 30, 'เทศบาลเมือง': 195, 'เทศบาลตำบล': 2247, 'อบต.': 5300, 'รูปแบบพิเศษ': 1, 'อปท. รอตรวจประเภท': 1, 'แขวง': 180});
  for (let i = 0; i < index.n; i++) {
    assert.ok(Array.isArray(u.label[i]) && u.label[i].length === 2, `${u.id[i]} label`);
    const [w, s, e, n] = u.bbox[i];
    assert.ok(w <= u.label[i][0] && u.label[i][0] <= e && s <= u.label[i][1] && u.label[i][1] <= n, `${u.id[i]} label inside its box`);
    assert.ok(u.areaSqm[i] > 0, `${u.id[i]} production area`);
  }
});

test('every province has its frame, with exactly its units, and the frame hashes are the ones the index names', () => {
  const {index, indexJSON} = load();
  assert.equal(frameFiles().length, 77);
  for (const p of index.provinces) {
    const path = `data/frames/${p.id}.json`;
    const frame = readJSON(path);
    const ids = frame.units.features.map(f => f.id).sort((a, b) => a - b);
    assert.deepEqual(ids, [...index.unitsByProvince.get(p.id)].sort((a, b) => a - b), p.id);
    assert.equal(sha256(readFileSync(join(ROOT, path))), indexJSON.metadata.frames[p.id], `${p.id} frame hash`);
    for (const f of frame.units.features) assert.ok(['Polygon', 'MultiPolygon'].includes(f.geometry.type));
  }
});

test('counts: every value is a positive count of one unit; province sums equal the units; blanks stay blank', () => {
  const {index, metrics} = load();
  assert.equal(metrics.layers.length, 46);
  for (const l of metrics.layers) {
    let total = 0;
    const perProvince = {};
    for (let i = 0; i < index.n; i++) {
      const v = l.values[i];
      if (Number.isNaN(v)) continue;
      assert.ok(v > 0, `${l.key} ${index.units.id[i]} is ${v}: a counted value is never 0 (JOIN-03)`);
      total += v;
      perProvince[index.units.province[i]] = (perProvince[index.units.province[i]] || 0) + v;
    }
    assert.equal(total, l.total, `${l.key} total`);
    assert.deepEqual(perProvince, l.province, `${l.key} province sums`);
    assert.ok(['Land', 'Location', 'Living'].includes(l.group), l.key);
    assert.ok(l.unitTh && l.unitEn && l.th && l.en, `${l.key} names and units`);
  }
  // matched points = the sheet's matched_lao + matched_khwaeng (07_POI_SOURCES) for point layers
  for (const l of metrics.layers.filter(x => x.kind === 'point')) assert.equal(l.total, (l.matchedLao || 0) + (l.matchedKhwaeng || 0), `${l.key} reconciles with 07_POI_SOURCES`);
  assert.equal(metrics.noResult.size, 24, 'units the sheet marks no_admitted_record');
});

test('province indicators: 77 provinces; Bangkok outside the scope of the local-government revenue and road sources', () => {
  const {pdata} = load();
  assert.equal(Object.keys(pdata).length, 77);
  assert.equal(pdata.BKK.laoIncome.status, 'outside_source_scope');
  assert.equal(pdata.BKK.roads.status, 'outside_source_scope');
  assert.equal(pdata.BKK.population['2026-10'], 5396889);
  assert.ok(Object.values(pdata).every(d => Number.isFinite(d.population['2026-10'])));
  assert.ok(Object.values(pdata).every(d => d.monthly.visitors.length >= 12));
});

test('publication hygiene: no private sheet or Drive link, no credential, no full LDS library in the published files', () => {
  for (const path of ['data/index.json', 'data/metrics.json', 'data/provinces-data.json', 'data/build-report.json', 'data/receipts.json', 'index.html']) {
    const text = readFileSync(join(ROOT, path), 'utf8');
    assert.doesNotMatch(text, /docs\.google\.com|drive\.google\.com/, path);
    assert.doesNotMatch(text, /api[_-]?key|secret|password/i, path);
  }
  const report = readJSON('data/build-report.json');
  assert.deepEqual(report.problems, []);
  assert.equal(report.outlineSameAsSheet.same, 7774, 'every อปท. outline is the response the sheet counted in (10_DEMO_BOUNDARIES SHA-256)');
});
