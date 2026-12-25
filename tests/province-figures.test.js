/**
 * (0.10.0 · VP-01) data/context/province-figures.json: the province cards' figures and levels for the other demos
 * (Shopping Center and Commercial District read it by URL for «จังหวัดนี้เทียบ 77 จังหวัด»). The file must be what the
 * build writes from data/provinces-data.json, and every level must be the one this page's own cards show.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {provinceFigureLevels} from '../js/insight.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = f => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const doc = read('data/context/province-figures.json');
const pdata = read('data/provinces-data.json').provinces;

test('the file is what the build writes from the province data', () => {
  assert.equal(doc.schema, 'citymeter-province-figures/1');
  const out = execFileSync(process.execPath, ['scripts/build-province-figures.mjs', '--check'], {cwd: ROOT, encoding: 'utf8'});
  assert.match(out, /^same /);
  assert.equal(Object.keys(doc.provinces).length, 77);
  assert.deepEqual(doc.measures.map(m => m.id), ['pop', 'vis', 'cars', 'gpp', 'gppPc', 'inc', 'roads']);
  for (const m of doc.measures) {
    for (const k of ['th', 'en', 'period', 'periodEn', 'unit', 'unitEn']) assert.ok(m[k], `${m.id}.${k}`);
    assert.ok(m.source?.name, `${m.id} names its source`);
  }
});

test('every level is the level of the province cards, and the values are the cards’ values', () => {
  const cards = provinceFigureLevels(pdata);
  const key = {pop: 'pop', vis: 'vis', cars: 'cars', gpp: 'gpp', inc: 'inc', roads: 'roads'};
  for (const [code, p] of Object.entries(doc.provinces)) {
    for (const [id, card] of Object.entries(key)) {
      const v = p[id];
      if (!Array.isArray(v)) { assert.ok(v === 'outside' || v === null, `${code}.${id}`); continue; }
      assert.equal(v[1], Math.round(cards[card][code] * 10) / 10, `${code}.${id} level`);
      assert.ok(v[2] >= 1 && v[2] <= v[3], `${code}.${id} rank`);
    }
  }
  assert.equal(doc.provinces.PTE.pop[0], pdata.PTE.population['2026-10']);
  assert.equal(doc.provinces.BKK.inc, 'outside');
  assert.ok(doc.measures.find(m => m.id === 'cars').note.th.includes('จังหวัดที่จดทะเบียน'), 'the vehicles say how they are counted');
});
