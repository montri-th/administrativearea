/** The neighbourhoods of business (data/market/zones, `citymeter-zones/1`, DATA_METHOD.md §28): the packs the pages of 25 kinds read. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, readdirSync, statSync} from 'node:fs';
import {ZONED, decodeZones, ringOf, zoneAt, ZONE_ID} from '../js/shell/zones.js';

const DIR = new URL('../data/market/zones/', import.meta.url), read = f => JSON.parse(readFileSync(new URL(f, DIR), 'utf8')), packs = new Map(ZONED.map(d => [d, decodeZones(read(`${d}.json`))]));
const index = JSON.parse(readFileSync(new URL('../data/market/index.json', import.meta.url), 'utf8')), names = JSON.parse(readFileSync(new URL('../data/market/names.json', import.meta.url), 'utf8'));

test('zones: one pack for each of the 25 kinds, on the places of the market packs, and small enough to read', () => {
  assert.deepEqual(readdirSync(DIR).sort(), [...ZONED.map(d => `${d}.json`), 'index.json'].sort());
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

test('zones: the index says what a reader of the packs needs — the file and its SHA-256, how much of the register had a point, what the letter of a name means, whose the outlines are (0.17.8)', () => {
  const note = read('index.json'); assert.equal(note.schema, 'citymeter-zones-index/1'); assert.deepEqual(Object.keys(note.kinds).sort(), [...ZONED].sort());
  const both = (o, what) => assert.ok(o?.th && o?.en && !/[ก-๙]/.test(o.en), what);
  for (const [d, k] of Object.entries(note.kinds)) {
    const p = packs.get(d); assert.equal(createHash('sha256').update(readFileSync(new URL(k.file, DIR))).digest('hex'), k.sha256, d); assert.deepEqual([k.counted, k.placed, k.neighbourhoods, k.alike, k.asOf], [p.counted, p.placed, p.zones.length, p.openings.length, p.asOf], d);
    const share = p.placed / p.counted; assert.equal(k.use, share >= 0.7 ? 'count' : share >= 0.3 ? 'atLeast' : 'whereOnly', d); assert.equal(Object.values(k.namesFrom).reduce((a, b) => a + b, 0), p.zones.length); both(k.pointsFrom, d);
    for (const by of Object.keys(k.namesFrom)) both(note.nameFrom[by], by);
    for (const z of [...p.zones, ...p.openings]) assert.ok(z.nameEn && !/[ก-๙]/.test(z.nameEn), `${d} ${z.id}: an English name`);
    assert.equal(new Set(p.zones.map(z => z.nameEn)).size, p.zones.length, `${d}: English names`);
  }
  for (const k of ['id', 'nameState', 'outline', 'points']) both(note[k], k);
  for (const k of Object.values(note.use)) both(k, 'use');
  assert.equal(note.outline.license, 'ODbL 1.0'); assert.match(note.outline.credit, /OpenStreetMap/); assert.equal(note.moved.to, packs.get('bank').builtOn); for (const [a, b] of Object.entries(note.moved.pairs)) { assert.match(a, ZONE_ID); assert.match(b, ZONE_ID); }
});

test('count rules: one sentence for each dataset says which rows count, with the numbers of its own file (0.17.8)', () => {
  const doc = JSON.parse(readFileSync(new URL('../data/market/count-rules.json', import.meta.url), 'utf8')); assert.equal(doc.schema, 'citymeter-count-rules/1');
  for (const d of ['restaurant', 'park', 'furniture', 'apparel', 'beautystores', 'hobbystores', 'sportstores', 'luxurybrands', 'office', 'pet', 'massagespa', 'nail', 'playground', 'beautyclinic', 'salonbarber', 'artsedutainment']) assert.ok(doc.datasets[d], d);
  for (const [d, r] of Object.entries(doc.datasets)) {
    assert.ok(r.counted.th && r.counted.en && !/[ก-๙]/.test(r.counted.en) && r.field.checked && r.th && r.en, d); assert.equal(r.repository, `montri-th/${d}`); assert.match(r.commit, /^[0-9a-f]{40}$/); assert.match(r.asOf, /^\d{4}-\d\d-\d\d$/);
    if (r.checked !== null) assert.ok(r.checked + r.waiting <= r.records && r.checked >= 0, d); else assert.equal(r.parts.map + r.parts.chains, r.records);
    if (r.market !== null) assert.equal(r.market, packs.get(d).counted, d);
  }
});
