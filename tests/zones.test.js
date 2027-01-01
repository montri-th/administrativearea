/** The neighbourhoods of business (data/market/zones, `citymeter-zones/1`, DATA_METHOD.md §28): the packs the pages of 31 kinds read; and the clusters of factories and new companies (data/market/clusters, §30). */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, readdirSync, statSync} from 'node:fs';
import {ZONED, decodeZones, decodeRing, ringOf, zoneAt, ZONE_ID, readWhy, readAsked} from '../js/shell/zones.js';
import {decodeClusters, readCluster, reaching} from '../js/shell/clusters.js';

const DIR = new URL('../data/market/zones/', import.meta.url), read = f => JSON.parse(readFileSync(new URL(f, DIR), 'utf8')), packs = new Map(ZONED.map(d => [d, decodeZones(read(`${d}.json`))]));
const index = JSON.parse(readFileSync(new URL('../data/market/index.json', import.meta.url), 'utf8')), names = JSON.parse(readFileSync(new URL('../data/market/names.json', import.meta.url), 'utf8'));

test('zones: one pack for each of the 31 kinds, on the places of the market packs, and small enough to read', () => {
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
      assert.match(z.id, ZONE_ID); assert.ok(z.shops >= p.gather.least && (z.brands === null || z.brands >= 2), `${d} ${z.id}`);         // hotels, markets and offices carry no brand assert.ok(provinces.has(z.province) && districts.has(z.district) && subs.has(z.subdistrict), z.id); assert.match(z.edge, /^[bp]$/); assert.match(z.by, /^[crmswap]$/);
      const r = ringOf(z); assert.ok(r.length >= 5 && r.length < 500, `${d} ${z.id} ${r.length}`); assert.deepEqual(r[0], r.at(-1));
    }
    for (const z of p.zones.slice(0, 40)) { const at = zoneAt(p, z.lon, z.lat); assert.ok(at.within || at.m < 1, `${d} ${z.id}`); }
  }
});

test('zones: what a kind likes is a share against the same districts; an opening has none of the kind near it; what others say names its page', () => {
  for (const [d, p] of packs) {
    for (const l of p.likes) assert.ok(l.share >= 0 && l.share <= 1 && l.expected >= 0 && l.expected <= 1, `${d} ${l.what}`);
    for (const o of p.openings) { assert.ok(o.nearestM >= 500 && o.like >= 50, `${d} ${o.id}`); assert.equal(typeof o.unplaced, 'number'); }
    assert.ok(p.said.length === 3 || (p.rule || d === 'opticalshops') && !p.said.length, d); for (const s of p.said) { assert.match(s.url, /^https?:\/\//); assert.ok(s.th && s.en && s.source); assert.doesNotMatch(s.th, /ชีต|FIX/); assert.doesNotMatch(s.en, /[ก-๙]/); }
  }
});

/** The shares a page shows (js/shell/zones.js): sure, and clearly more or clearly less than in the same districts. */
const shown = p => p.likes.some(l => l.sure && (l.lift >= 1.2 && l.share >= 0.1 || l.lift <= 0.75 && l.expected >= 0.1));

test('zones: what stands round a kind is a difference that is there, in both languages; what customers said names who asked, when and where (0.18.0)', () => {
  let answers = 0, thai = 0, bare = 0;
  for (const [d, p] of packs) {
    // no second reading where it finds nothing and the shares against the same districts have already said what differs
    if (!p.why) { bare++; assert.ok(shown(p), d); assert.equal(readWhy(p, {cfg: index.datasets[d]}), null, d); } else {
    assert.ok(p.why.rows.length || !shown(p), d);
    assert.ok(p.why.n <= 1800 && p.why.n === p.why.shops * 2, d); for (const r of p.why.rows) assert.ok(Math.abs(r.more) >= 0.1 && Math.abs(r.z) >= 3 && Math.sign(r.more) === Math.sign(r.z), `${d} ${r.what}`);
    for (const lang of ['th', 'en']) { const w = readWhy(p, {lang, cfg: index.datasets[d]}); assert.ok(w.title && w.note && w.rows.length <= 5, d); for (const r of w.rows) assert.ok(r.text && r.mine !== r.others && r.own <= 1 && r.other <= 1, `${d} ${r.what}`); if (lang === 'en') assert.doesNotMatch(JSON.stringify(w), /[ก-๙]/, d); }
    }
    for (const a of p.asked) { answers++; thai += !a.countryEn || a.countryEn === 'Thailand'; assert.ok(a.th && a.en && a.source && /^https?:\/\//.test(a.url) && /^(who|when|far|together)$/.test(a.slot), d); assert.doesNotMatch(a.en, /[ก-๙]/); }
    assert.equal(readAsked(p).reduce((s, g) => s + g.rows.length, 0), p.asked.length, d);
  }
  assert.ok(answers >= 100 && thai > answers / 2, `${answers} ${thai}`); assert.ok(bare >= 8 && bare <= 16, `${bare} kinds whose second reading found nothing`);
});

test('clusters: subdistricts that touch, where one line is thicker than in the country; every number adds up and every place exists (0.18.0)', () => {
  const at = new URL('../data/market/clusters/', import.meta.url), subs = new Set(Object.values(names.subdistricts).flat().map(s => String(s[0]))), provinces = index.provinces, note = read('index.json').clusters.files;
  assert.deepEqual(readdirSync(at).sort(), ['company.json', 'factory.json']); assert.deepEqual(Object.keys(note).sort(), ['company', 'factory']);
  for (const d of ['factory', 'company']) {
    const file = readFileSync(new URL(`${d}.json`, at)), p = decodeClusters(JSON.parse(file)); assert.equal(createHash('sha256').update(file).digest('hex'), note[d].sha256, d); assert.ok(file.length < 6e5, d);
    assert.equal(new Set(p.clusters.map(c => c.id)).size, p.clusters.length); assert.ok(p.inside <= p.read && p.read <= p.counted); assert.equal(p.groups.reduce((s, g) => s + g.inside, 0), p.inside); assert.equal(p.groups.reduce((s, g) => s + g.clusters, 0), p.clusters.length);
    for (const g of p.groups) assert.equal(new Set(p.clusters.filter(c => c.group === g.id).map(c => c.name)).size, g.clusters, `${d} ${g.id}: names`);
    for (const c of p.clusters) {
      assert.match(c.id, ZONE_ID); assert.ok(c.n >= p.rule.least && c.lift >= 1 && c.areas.length && c.areas.every(a => subs.has(a)) && provinces[c.subdistrict.slice(0, 2)] === c.province, `${d} ${c.id}`); assert.ok(c.nameEn && !/[ก-๙]/.test(c.nameEn), c.id);
      if (c.stages) assert.equal(c.stages.reduce((a, b) => a + b, 0), c.n, c.id); if (c.years) assert.equal(c.years.reduce((a, b) => a + b, 0), c.n, c.id);
      for (const r of c.ring.split(' ').map(decodeRing)) { assert.ok(r.length >= 4 && r.length < 900, `${c.id} ${r.length}`); assert.deepEqual(r[0], r.at(-1)); }
      const en = readCluster(p, c, 'en'); assert.doesNotMatch(JSON.stringify([en.name, en.group, en.thick, en.stages, en.missing, en.beside, en.estates, en.wide, en.change]), /[ก-๙]/, c.id);
    }
    assert.ok(reaching(p.clusters, 'SKN', provinces).length && reaching(p.clusters, 'SKN/D/7401', provinces).length);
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
  assert.equal(note.outline.license, 'ODbL 1.0'); assert.match(note.outline.credit, /OpenStreetMap/); assert.equal(note.moved.to, packs.get('bank').builtOn); assert.ok(note.moved.from < note.moved.to); both(note.moved.note, 'moved');
  // an id of the release before that no neighbourhood of its kind carries now leads to one that does, or to nothing
  for (const [d, pairs] of Object.entries(note.moved.pairs)) { const now = new Set(packs.get(d).zones.map(z => z.id)); for (const [a, b] of Object.entries(pairs)) { assert.match(a, ZONE_ID); assert.ok(!now.has(a) && (b === null || now.has(b)), `${d} ${a}`); } }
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
