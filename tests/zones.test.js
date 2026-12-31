/** The neighbourhoods of business (data/market/zones, `citymeter-zones/1`, DATA_METHOD.md §28): the packs the pages of 25 kinds read. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync, statSync} from 'node:fs';
import {ZONED, decodeZones, ringOf, zoneAt, ZONE_ID} from '../js/shell/zones.js';

const DIR = new URL('../data/market/zones/', import.meta.url), read = f => JSON.parse(readFileSync(new URL(f, DIR), 'utf8')), packs = new Map(ZONED.map(d => [d, decodeZones(read(`${d}.json`))]));
const index = JSON.parse(readFileSync(new URL('../data/market/index.json', import.meta.url), 'utf8')), names = JSON.parse(readFileSync(new URL('../data/market/names.json', import.meta.url), 'utf8'));

test('zones: one pack for each of the 25 kinds, on the places of the market packs, and small enough to read', () => {
  assert.deepEqual(readdirSync(DIR).sort(), ZONED.map(d => `${d}.json`).sort());
  for (const [d, p] of packs) {
    assert.equal(p.dataset, d); assert.equal(p.asOf, index.datasets[d].asOf); assert.ok(p.placed <= p.counted && p.inside <= p.placed, d); assert.ok(statSync(new URL(`${d}.json`, DIR)).size < 1.8e6, d);
    assert.equal(p.zones.reduce((s, z) => s + z.shops, 0), p.inside, d); assert.equal(p.bound.reduce((a, b) => a + b, 0), p.inside, `${d}: every shop of a neighbourhood is tied to a building or said to have none`);
  }
});

test('zones: an id and a name open one neighbourhood; it lies in areas that exist; its outline is a closed line round its busiest spot', () => {
  const provinces = new Set(names.provinces.map(p => p[0])), districts = new Set(names.districts.map(d => String(d[0]))), subs = new Set(Object.values(names.subdistricts).flat().map(s => String(s[0])));
  for (const [d, p] of packs) {
    assert.equal(new Set(p.zones.map(z => z.id)).size, p.zones.length, d); assert.equal(new Set(p.zones.map(z => z.name)).size, p.zones.length, `${d}: names`);
    for (const z of p.zones) {
      assert.match(z.id, ZONE_ID); assert.ok(z.shops >= p.gather.least && (z.brands === null || z.brands >= 2), `${d} ${z.id}`);         // hotels, markets and offices carry no brand assert.ok(provinces.has(z.province) && districts.has(z.district) && subs.has(z.subdistrict), z.id); assert.match(z.edge, /^[bp]$/); assert.match(z.by, /^[crmswa]$/);
      const r = ringOf(z); assert.ok(r.length >= 5 && r.length < 500, `${d} ${z.id} ${r.length}`); assert.deepEqual(r[0], r.at(-1));
    }
    for (const z of p.zones.slice(0, 40)) { const at = zoneAt(p, z.lon, z.lat); assert.ok(at.within && at.m < 1, `${d} ${z.id}`); }
  }
});

test('zones: what a kind likes is a share against the same districts; an opening has none of the kind near it; what others say names its page', () => {
  for (const [d, p] of packs) {
    for (const l of p.likes) assert.ok(l.share >= 0 && l.share <= 1 && l.expected >= 0 && l.expected <= 1, `${d} ${l.what}`);
    for (const o of p.openings) { assert.ok(o.nearestM >= 500 && o.like >= 50, `${d} ${o.id}`); assert.equal(typeof o.unplaced, 'number'); }
    assert.equal(p.said.length, 3, d); for (const s of p.said) { assert.match(s.url, /^https?:\/\//); assert.ok(s.th && s.en && s.source); assert.doesNotMatch(s.th, /ชีต|FIX/); assert.doesNotMatch(s.en, /[ก-๙]/); }
  }
});
