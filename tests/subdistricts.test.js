/**
 * data/subdistricts/<CODE>.json: the subdistrict outlines every demo of the family reads (js/shell/subareas.js from
 * citymeter-shell 0.8.0), and scripts/build-subdistricts.py, which writes them from the frames CityMETER · Pharmacy
 * publishes and the English names CityMETER · Population publishes.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {readJSON, ROOT} from './helpers.js';

const DIR = join(ROOT, 'data/subdistricts'), files = readdirSync(DIR).sort();
const doc = file => JSON.parse(readFileSync(join(DIR, file), 'utf8'));
/** Steps of whole numbers → points, as a page reads them. */
const points = steps => { const out = []; let x = 0, y = 0; for (let i = 0; i < steps.length; i += 2) { x += steps[i]; y += steps[i + 1]; out.push([x, y]); } return out; };
const inside = ([x, y], ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };

test('the 77 provinces, 928 districts and 7,436 subdistricts of the country are there, each once', () => {
  const provinces = readJSON('data/index.json').provinces.map(p => `${p.id}.json`).sort();
  assert.deepEqual(files, provinces);
  const seen = new Set(), dopa = new Set(); let districts = 0, withoutEnglish = 0;
  for (const file of files) {
    const d = doc(file);
    assert.equal(d.schema, 'citymeter-subdistricts/1'); assert.equal(`${d.province}.json`, file); assert.match(d.dopa, /^\d\d$/); dopa.add(d.dopa);
    assert.match(d.sourceCommit, /^[0-9a-f]{40}$/); assert.match(d.sourceSha256, /^[0-9a-f]{64}$/); assert.match(d.retrievedOn, /^\d{4}-\d\d-\d\d$/); assert.match(d.limits, /not an official boundary/);
    const own = new Set(d.districts.map(x => x[0]));
    for (const [code, name, nameEn, areaSqm, lon, lat] of d.districts) { assert.ok(/^\d{4}$/.test(code) && code.startsWith(d.dopa) && name && nameEn && areaSqm > 0 && lon > 97 && lon < 106 && lat > 5 && lat < 21, code); }
    assert.deepEqual([...new Set(d.units.map(u => u[0].slice(0, 4)))].sort(), [...own].sort(), `${file}: every district has its subdistricts`);
    for (const [code, name, nameEn, areaSqm] of d.units) { assert.match(code, /^\d{6}$/); assert.ok(name && areaSqm > 0, code); assert.ok(!seen.has(code), code); seen.add(code); withoutEnglish += !nameEn || /[\u0e00-\u0e7f]/.test(nameEn); }
    districts += own.size;
  }
  assert.equal(seen.size, 7436); assert.equal(districts, 928); assert.equal(dopa.size, 77); assert.equal(withoutEnglish, 0, 'every subdistrict has an English name, and none is written in Thai letters');
});

test('every outline is closed whole numbers of 0.00001 degree, and a label stands in its own subdistrict', () => {
  for (const file of files) for (const [code, , , , lon, lat, polygons] of doc(file).units) {
    const rings = polygons.map(p => p.map(points));
    for (const ring of rings.flat()) { assert.ok(ring.length >= 4, code); assert.deepEqual(ring[0], ring.at(-1), code); assert.ok(ring.every(q => q.every(Number.isInteger)), code); }
    const at = [Math.round(lon * 1e5), Math.round(lat * 1e5)];
    assert.ok(rings.some(([outer, ...holes]) => inside(at, outer) && !holes.some(h => inside(at, h))), `${code}: the label point`);
  }
});

test('a province stays small enough to read when a reader opens it', () => {
  const sizes = files.map(f => statSync(join(DIR, f)).size);
  assert.ok(Math.max(...sizes) <= 700_000, `largest ${Math.max(...sizes)}`); assert.ok(sizes.reduce((a, b) => a + b, 0) <= 18_000_000);
  assert.deepEqual(files.filter(f => /[0-9a-f]{8}-[0-9a-f]{4}-/.test(readFileSync(join(DIR, f), 'utf8'))), [], 'no internal id of an area');
});

test('the builder writes steps, takes an English name only for the same Thai name, and writes nothing when a set or a name is missing', () => {
  const work = mkdtempSync(join(tmpdir(), 'subdistricts-')), run = (...more) => execFileSync('python3', ['-I', join(ROOT, 'scripts/build-subdistricts.py'), '--frames', join(work, 'frames'), '--commit', 'a'.repeat(40), '--names', work, '--names-commit', 'b'.repeat(40), '--out', join(work, 'out'), ...more], {encoding: 'utf8', stdio: 'pipe'});
  try {
    mkdirSync(join(work, 'frames')); mkdirSync(join(work, 'subdistricts'));
    const square = (x, y) => ({type: 'Polygon', coordinates: [[[x, y], [x + 0.01, y], [x + 0.01, y], [x + 0.01, y + 0.01], [x, y + 0.01], [x, y]]]});
    const area = (id, name, nameEn, x) => ({type: 'Feature', properties: {id, name, nameEn, district: id.slice(0, 4), areaSqm: 1.4, label: [x + 0.005, 13.005]}, geometry: square(x, 13)});
    writeFileSync(join(work, 'frames/BKK.json'), JSON.stringify({metadata: {retrievedOn: '2026-10-23'}, areas: {features: [area('100102', 'ข', '', 100.01), area('100101', 'ก', 'Ko', 100), area('100103', 'ค', '', 100.02)]}, districts: {features: [{properties: {id: '1001', name: 'เขต', areaSqm: 4, label: [100, 13]}}]}}));
    writeFileSync(join(work, 'areas.json'), JSON.stringify({names: {BKK: ['กรุงเทพมหานคร', 'Bangkok'], 'BKK/D/1001': ['เขต', 'District']}}));
    writeFileSync(join(work, 'subdistricts/BKK.json'), JSON.stringify({areas: {'BKK/S/100101': {th: 'ก', en: 'Other'}, 'BKK/S/100102': {th: 'ข', en: 'Kho'}, 'BKK/S/100103': {th: 'another', en: 'Another'}}}));
    assert.throws(() => run('--expect', '1,1,3'), e => /no English name for 100103/.test(e.stderr), 'a name of another Thai name is not taken over, and a gap stops the build');
    writeFileSync(join(work, 'subdistricts/BKK.json'), JSON.stringify({areas: {'BKK/S/100101': {th: 'ก', en: 'Other'}, 'BKK/S/100102': {th: 'ข', en: 'Kho'}, 'BKK/S/100103': {th: 'ค', en: 'Khwai'}}}));
    assert.throws(() => run('--expect', '77,928,7436'), e => /STOP: 1 provinces, 1 districts, 3 subdistricts/.test(e.stderr)); assert.throws(() => readdirSync(join(work, 'out')), /ENOENT/);
    run('--expect', '1,1,3');
    const d = JSON.parse(readFileSync(join(work, 'out/BKK.json'), 'utf8'));
    assert.deepEqual(d.units.map(u => u.slice(0, 3)), [['100101', 'ก', 'Ko'], ['100102', 'ข', 'Kho'], ['100103', 'ค', 'Khwai']]);
    assert.deepEqual(d.units[0][6], [[[10000000, 1300000, 1000, 0, 0, 1000, -1000, 0, 0, -1000]]], 'a point said twice is one step'); assert.deepEqual(d.districts, [['1001', 'เขต', 'District', 4, 100, 13]]);
    assert.match(run('--expect', '1,1,3', '--check'), /same bytes/);
    writeFileSync(join(work, 'out/BKK.json'), 'x'); assert.throws(() => run('--expect', '1,1,3', '--check'), e => /differs: BKK/.test(e.stdout));
  } finally { rmSync(work, {recursive: true, force: true}); }
});
