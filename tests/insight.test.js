/** Locale Insight (0.2.0): levels, profiles, the province triangle, pictograms and the three panels rendered on the shipped data. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {load, readJSON} from './helpers.js';
import {midPctSorted, levelFill, levelStep, unitLevels, provinceLevels} from '../js/levels.js';
import {PERSONAS, GROUPS, MIN_PEERS, personasOf, weekLevels, peakHours, clearWords} from '../js/personas.js';
import {LAYER_ICON, ROLE_CODEPOINT, layerGlyph, characterType, CHARACTER_TYPES, provinceCharacter, triangleSVG, provinceFigureLevels,
  provinceHighlights, unitHighlights, characterMix, countryFigures, layerConcentration} from '../js/insight.js';
import {renderCountry, renderProvince, renderUnit} from '../js/panel.js';
import {resolveMeasure, inScope} from '../js/measures.js';
import {COUNT_SCALE} from '../js/scales.js';
import {compact, singular} from '../js/format.js';

let shared = null;
function context() {
  if (shared) return shared;
  const {index, metrics, pdata} = load();
  const provincesGeo = readJSON('data/provinces.geojson');
  const features = new Map(provincesGeo.features.map(f => [String(f.id ?? f.properties?.id), f]));
  const frames = new Map();
  const frameOf = code => { if (!frames.has(code)) frames.set(code, readJSON(`data/frames/${code}.json`).units); return frames.get(code); };
  shared = {index, metrics, pdata, levels: unitLevels(index, metrics), character: provinceCharacter(pdata), figureLevels: provinceFigureLevels(pdata),
    provincesGeo, provinceFeature: code => features.get(code) || null, frameOf};
  return shared;
}
const withMeasure = (ctx, key) => ({...ctx, measure: resolveMeasure(key, ctx.metrics)});
const unitAt = (index, ref) => index.byRef.get(ref);
const BROKEN = /undefined|NaN|\[object |null(?![-\w])/;

test('levels: mid-rank percentile among peers; a value without peers or a blank has no level, never 0', () => {
  const s = Float64Array.from([1, 2, 2, 3]);
  assert.equal(midPctSorted(1, s), 12.5);
  assert.equal(midPctSorted(2, s), 50);
  assert.equal(midPctSorted(3, s), 87.5);
  assert.equal(midPctSorted(2, new Float64Array()), null);
  assert.equal(midPctSorted(NaN, s), null);
  assert.equal(COUNT_SCALE.lut.length, 41, 'the colour of a level is one of the 41 LDS samples');
  assert.equal(levelFill(0), COUNT_SCALE.lut[0]);
  assert.equal(levelFill(50), COUNT_SCALE.lut[20]);
  assert.equal(levelFill(100), COUNT_SCALE.lut[40]);
  assert.deepEqual([null, 0, 19.9, 20, 59, 99, 100].map(levelStep), [0, 1, 1, 2, 3, 5, 5]);
  const lv = provinceLevels({A: 1, B: 2, C: NaN});
  assert.deepEqual(Object.keys(lv), ['A', 'B'], 'a province without the figure has no level');
});

test('levels of a unit: peers are the same type with a counted record; no record and no count give no level', () => {
  const {index, metrics, levels} = context();
  const u = index.units;
  const hotel = metrics.byKey.get('hotel');
  for (let i = 0; i < index.n; i += 97) {
    const peers = levels.peers(hotel, i);
    assert.ok(peers.every(Number.isFinite));
    const level = levels.level(hotel, i);
    if (metrics.noResult.has(i) || !Number.isFinite(hotel.values[i])) assert.equal(level, null, `${u.id[i]} blank has no level`);
    else assert.ok(level > 0 && level <= 100, `${u.id[i]} level ${level}`);
  }
  const sameType = index.n && [...Array(index.n).keys()].filter(i => u.type[i] === u.type[0] && !metrics.noResult.has(i) && Number.isFinite(hotel.values[i])).length;
  assert.equal(levels.peers(hotel, 0).length, sameType);
});

test('profiles: every layer they read exists, weeks are 2 × 24, ids unique, groups in the owner order', () => {
  const {metrics} = context();
  assert.deepEqual(GROUPS.map(g => g.id), ['res', 'gst', 'com']);
  assert.equal(new Set(PERSONAS.map(p => p.id)).size, PERSONAS.length);
  for (const p of PERSONAS) {
    assert.ok(GROUPS.some(g => g.id === p.g), p.id);
    for (const key of [...(p.needs || []), ...(p.any || []), ...p.uses]) assert.ok(metrics.byKey.has(key), `${p.id} reads ${key}`);
    assert.equal(p.week.length, 2);
    assert.ok(p.week.every(d => d.length === 24));
    const w = weekLevels(p.week);
    assert.ok(w.flat().every(v => v >= 1 && v <= 5) && w.flat().includes(5), `${p.id} week has its busiest hour`);
    assert.ok(p.doTh && p.doEn);
  }
  assert.equal(peakHours([...Array(11).fill(1), 5, 5, 5, ...Array(10).fill(1)]), '11:00–14:00');
  assert.deepEqual(clearWords(80), ['ชัดมาก', 'very clear']);
  assert.deepEqual(clearWords(50), ['ชัด', 'clear']);
});

test('profiles of a unit: one per group, clarity 50 or more, at most three; Laem Chabang reads housing estates and factories', () => {
  const {index, metrics, levels} = context();
  const opts = {layerOf: key => metrics.byKey.get(key), levels, noResult: metrics.noResult};
  const lc = unitAt(index, 'M:03200701');
  assert.ok(Number.isInteger(lc), 'เทศบาลนคร แหลมฉบัง');
  const got = personasOf(lc, opts);
  assert.deepEqual(got.map(x => x.p.id).sort(), ['estate', 'factory']);
  for (let i = 0; i < index.n; i += 53) {
    const ps = personasOf(i, opts);
    assert.ok(ps.length <= 3);
    assert.equal(new Set(ps.map(x => x.p.g)).size, ps.length, 'one profile per group');
    for (const x of ps) {
      assert.ok(x.score >= 50);
      if (!x.ranked) assert.equal(x.score, 60, 'too few peers to rank: shown as ชัด, marked');
      assert.ok(levels.peers(metrics.byKey.get(x.p.needs?.[0] || x.p.any.find(k => Number.isFinite(metrics.byKey.get(k).values[i]))), i).length >= (x.ranked ? MIN_PEERS : 0));
    }
    if (metrics.noResult.has(i)) assert.deepEqual(ps, []);
  }
});

test('pictograms: every layer has a role in the subset font and the label glyphs are the font’s codepoints', () => {
  const {metrics} = context();
  const manifest = readJSON('assets/icons/material-pictogram-300.json');
  for (const l of metrics.layers) {
    const role = LAYER_ICON[l.key];
    assert.ok(role, `${l.key} has a pictogram`);
    assert.ok(manifest.glyphs[role], `${role} is in the font`);
    assert.equal(ROLE_CODEPOINT[role], manifest.glyphs[role].codepoint.slice(2), `${role} codepoint`);
    assert.match(layerGlyph(l.key), /^"\\[0-9A-F]{4}"$/);
  }
});

test('the province triangle: levels among the 77 provinces, eight types that add up to 77', () => {
  const {pdata} = context();
  const character = provinceCharacter(pdata);
  assert.equal(Object.keys(character).length, 77);
  for (const v of Object.values(character)) assert.ok(v.length === 3 && v.every(x => x > 0 && x <= 100));
  assert.equal(characterType([80, 20, 60]), '101');
  assert.equal(characterType([49.4, 50, 0]), '010');
  assert.equal(Object.keys(CHARACTER_TYPES).length, 8);
  const counts = {};
  for (const v of Object.values(character)) counts[characterType(v)] = (counts[characterType(v)] || 0) + 1;
  assert.equal(Object.values(counts).reduce((a, b) => a + b, 0), 77);
  assert.deepEqual(counts, {111: 26, 110: 1, 101: 4, '011': 5, 100: 8, '010': 7, '001': 4, '000': 22});
  const svg = triangleSVG(character.CMI, {title: 'x'});
  assert.equal((svg.match(/<circle /g) || []).length, 3);
  for (const level of character.CMI) assert.ok(svg.includes(`fill="${levelFill(level)}"`), 'dot colours are LDS samples');
});

test('province figures: income and local roads are outside the sources’ scope in Bangkok — no level, not 0', () => {
  const {figureLevels} = context();
  assert.equal(figureLevels.inc.BKK, undefined);
  assert.equal(figureLevels.roads.BKK, undefined);
  assert.equal(Object.keys(figureLevels.pop).length, 77);
  assert.equal(Object.keys(figureLevels.inc).length, 76);
});

test('highlights: level 90 or more among at least 10 peers; a count shared by many peers is not a highlight', () => {
  const ctx = context();
  for (const p of ctx.index.provinces) {
    for (const h of provinceHighlights(ctx, p.id)) assert.ok(h.of >= 10 && h.level >= 90 && h.rank / h.of <= 0.1, `${p.id} ${h.layer.key}`);
  }
  assert.ok(provinceHighlights(ctx, 'BKK').every(h => h.rank === 1));
  const air = ctx.metrics.byKey.get('air');
  const withOne = Object.entries(air.province).filter(([, v]) => v === 1).map(([c]) => c);
  assert.ok(withOne.length >= 10, 'many provinces have one airport');
  for (const code of withOne) assert.ok(!provinceHighlights(ctx, code, {limit: 99}).some(h => h.layer.key === 'air'), `${code}: one airport is shared, not a highlight`);
  const khw = ctx.index.byRef.get('S:103301');
  assert.ok(unitHighlights(ctx, khw, {levels: ctx.levels}).length >= 1, 'Khlong Toei has a highlight');
  for (let i = 0; i < ctx.index.n; i += 97) {
    for (const h of unitHighlights(ctx, i, {levels: ctx.levels, limit: 99})) assert.ok(h.of >= 10 && h.level >= 90 && h.rank / h.of <= 0.1);
  }
});

test('the three panels render on the shipped data without a blank printed as text', () => {
  const base = context();
  const country = renderCountry(withMeasure(base, 'type'));
  assert.ok(!BROKEN.test(country), 'country');
  for (const key of ['type', 'p:population', 'l:hotel', 'l:condo', 'l:restaurant']) {
    const ctx = withMeasure(base, key);
    for (const p of base.index.provinces) {
      const html = renderProvince(ctx, p.id);
      const bad = html.match(BROKEN);
      assert.ok(!bad, `${key} ${p.id}: …${bad && html.slice(Math.max(0, bad.index - 80), bad.index + 40)}…`);
      assert.ok(html.includes('class="li"'), `${p.id} has its Locale Insight`);
    }
  }
  const ctx = withMeasure(base, 'l:hotel');
  for (let i = 0; i < base.index.n; i += 37) {
    const html = renderUnit(ctx, i);
    const bad = html.match(BROKEN);
    assert.ok(!bad, `${base.index.units.id[i]}: …${bad && html.slice(Math.max(0, bad.index - 80), bad.index + 40)}…`);
  }
});

test('numbers in words: full figures below a million, ล้าน and ล้านล้าน in Thai', () => {
  assert.equal(compact(348123), '348,123');
  assert.equal(compact(1.79e6), '1.79 ล้าน');
  assert.equal(compact(293809e6), '293,809 ล้าน');
  assert.equal(compact(6351792e6), '6.35 ล้านล้าน');
  assert.equal(compact(NaN), '—');
  assert.deepEqual(['places', 'facilities', 'points of sale', 'rai', 'pharmacies'].map(singular), ['place', 'facility', 'point of sale', 'rai', 'pharmacy']);
});

test('Thailand (0.3.0): every province reachable from its type group; sums of the provinces; concentration from 50 records', () => {
  const ctx = context();
  // owner 2026-12-02 21:56: “ตรง "..." ควรให้คลิกดูว่า 26 จังหวัดมีจังหวัดอะไรบ้าง ให้ได้ครบด้วย”
  const mix = characterMix(ctx.index, ctx.character);
  const ids = [...mix.matchAll(/data-action="open-province" data-id="([A-Z]{3})"/g)].map(m => m[1]);
  assert.equal(ids.length, 77, 'every province is a button once');
  assert.equal(new Set(ids).size, 77);
  assert.ok(mix.includes('<summary>อีก 22 จังหวัด</summary>'), 'the 26 of the first type: four in view, 22 behind the fold');
  assert.ok(!/…/.test(mix), 'no ellipsis hides a province');

  const f = countryFigures(ctx.pdata, ctx.index);
  const total = get => Object.values(ctx.pdata).map(get).filter(Number.isFinite).reduce((s, v) => s + v, 0);
  assert.equal(f.provinces, 77);
  assert.equal(f.pop.now.n, 77);
  assert.equal(f.pop.now.total, total(d => d?.population?.['2026-10']));
  assert.equal(f.pop.now.top.code, 'BKK');
  for (const s of [f.pop.now, f.vis.now, f.cars.now, f.gpp.now, f.inc.now, f.roads.now]) {
    assert.ok(Math.abs(s.top.value + s.next4 + s.rest - s.total) < 1e-6 * s.total, 'first + next four + the rest = the sum');
  }
  assert.equal(f.inc.provinces, 76, 'Bangkok is outside the income source: 76 provinces, not a 0');
  assert.equal(f.inc.now.n, 76);
  assert.equal(f.roads.now.n, 76);
  assert.ok(f.vis.monthly.length >= 12 && f.cars.monthly.length >= 12, 'months that all 77 provinces have');
  for (const [, v] of f.vis.monthly) assert.ok(v > 0);

  const list = layerConcentration(ctx.metrics, ctx.index);
  assert.ok(list.length >= 20);
  for (let k = 0; k < list.length; k++) {
    const c = list[k];
    assert.ok(inScope(c.layer, 'CMI'), `${c.layer.key}: a Bangkok-only layer has no national spread`);
    assert.equal(c.layer.kind, 'point', `${c.layer.key}: places counted by their point, not an area estimate`);
    assert.ok(c.total >= 50 && c.share > 0 && c.share <= 100 && c.half >= 1 && c.half <= c.provinces);
    if (k) assert.ok(list[k - 1].share >= c.share, 'most concentrated first');
  }
  const country = renderCountry(withMeasure(ctx, 'type'));
  for (const id of ['li-mix-title', 'li-ckpi-title', 'li-conc-title', 'li-ccmp-title']) assert.ok(country.includes(`id="${id}"`), id);
});


test('a province lists the units of each type behind its own disclosure, each a button to the unit (owner 2026-12-17)', () => {
  const ctx = withMeasure(context(), 'l:hotel');
  const {index} = ctx;
  for (const code of ['KKN', 'CMI', 'NMA']) {
    const html = renderProvince(ctx, code);
    const list = index.unitsByProvince.get(code) || [];
    const lists = html.slice(html.indexOf('<div class="li-type-lists">'));
    const types = new Set(list.map(i => index.units.type[i]));
    assert.equal((lists.match(/<details class="li-mix-more li-type-list">/g) || []).length, types.size, code);
    const ids = [...lists.matchAll(/data-action="open-unit" data-id="(\d+)"/g)].map(m => Number(m[1]));
    assert.deepEqual([...ids].sort((a, b) => a - b), [...list].sort((a, b) => a - b), `${code}: every unit once`);
    assert.doesNotMatch(lists, BROKEN);
  }
});
