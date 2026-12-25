/**
 * (0.15.0 · VP-07) «โอกาส อุปสรรค ความเสี่ยง» of the country, the provinces, the districts and the units: data/lens-cards.json,
 * js/area-cards.js and the shared js/lens-cards.js. The file is rebuilt only by scripts/build-lens-cards.mjs; a card is one fact
 * of one CityMETER dataset, filed by a fixed rule — no score, no gradient, no data colour (Location Intelligence Profile
 * for LDS 0.9.7, li.opportunity, li.threat) — and written once, at the level it is about.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {ROOT, load, readJSON, readText} from './helpers.js';
import {unitLevels} from '../js/levels.js';
import {unitHighlights} from '../js/insight.js';
import {LENS_CARDS_SCHEMA, validLensCards, lensCardText} from '../js/lens-cards.js';
import {areaCards, areaCardsHTML, districtCode, validAreaCards} from '../js/area-cards.js';

const doc = readJSON('data/lens-cards.json');
const rules = Object.fromEntries(doc.rules.map(r => [r.id, r]));
const THAI = /[\u0E00-\u0E7F]/;
const SHOPPING = path.resolve(ROOT, '../shoppingcenter'), FAMILY = path.resolve(ROOT, '../family');
const siblings = fs.existsSync(path.join(SHOPPING, 'scripts/nearby-cards.mjs')) && fs.existsSync(path.join(FAMILY, 'transit/data/transit.json')) && fs.readFileSync(path.join(SHOPPING, 'scripts/nearby-cards.mjs'), 'utf8').includes('export function floodRules');
const skip = siblings ? false : 'the sibling demos are not checked out beside this repository';

test('both files are fresh builds of the data they read', {skip}, () => {
  for (const script of ['scripts/build-nearby-proxies.mjs', 'scripts/build-lens-cards.mjs']) assert.match(execFileSync('node', [script, '--family', FAMILY, '--check'], {cwd: ROOT, encoding: 'utf8'}), /: same/);
});

test('contract: lenses, rules in both languages, cards that fit their rule, every address real', () => {
  assert.equal(doc.schema, LENS_CARDS_SCHEMA);
  assert.ok(validLensCards(doc) && validAreaCards(doc));
  assert.deepEqual(doc.lenses.map(l => [l.id, l.profile, l.shape]), [['opportunity', 'li.opportunity', 'diamond'], ['obstacle', 'li.threat', 'triangle'], ['risk', 'li.threat', 'triangle']]);
  for (const r of doc.rules) {
    assert.ok(doc.states[r.state], `${r.id}: state`);
    for (const part of [r, r.basis, r.when, r.next]) {
      assert.ok(part?.th && part?.en, `${r.id}: both languages`);
      assert.ok(!THAI.test(part.en), `${r.id}: Thai in English`);
    }
    const slots = [...`${r.th}${r.en}${r.basis.th}${r.basis.en}${r.when.th}${r.when.en}${r.next.th}${r.next.en}`.matchAll(/\{(\d+)\}/g)].map(m => Number(m[1]));
    assert.ok(slots.every(i => i < r.args.length), `${r.id}: a slot beyond its values`);
    // dataset · source · date · boundary: the basis names a day, a year or a period, or the sentence itself carries it
    if (!/25\d\d|\{\d\}/.test(r.basis.th)) {
      const of = Object.values(doc.places).flat().filter(c => c[0] === r.id);
      assert.ok(of.length && of.every(c => r.args.some((t, i) => t === 'label' && /25\d\d/.test(doc.labels[c[i + 1]].th))), `${r.id}: no date in the basis or the sentence`);
    }
  }
  const {index} = load();
  const lists = [...Object.entries(doc.places), ...Object.entries(doc.context).map(([code, list]) => [`context ${code}`, list])];
  for (const [at, list] of lists) {
    const [province, kind, code] = at.replace('context ', '').split('/');
    if (kind === 'M' || kind === 'S') assert.equal(index.units.province[index.byRef.get(`${kind}:${code}`)], province, at);
    else assert.ok(at === 'TH' || index.provinceById.has(province), at);
    for (const c of list) {
      const r = rules[c[0]];
      assert.ok(r && c.length - 1 === r.args.length, `${at}: ${c[0]}`);
      r.args.forEach((t, i) => {
        const v = c[i + 1];
        if (t === 'label') assert.ok(doc.labels[v]?.th, `${at}: label ${v}`);
        else if (t === 'list') assert.ok(v.length && v.every(([k, n]) => doc.labels[k]?.th && Number.isFinite(n)), `${at}: list of ${c[0]}`);
        else assert.ok(Number.isFinite(v), `${at}: ${c[0]} value ${i}`);
      });
    }
  }
  assert.equal(Object.keys(doc.places).filter(at => !at.includes('/')).length, 78, 'the country and every province have cards');
  for (const p of index.provinces) assert.ok(doc.places[p.id].length >= 1, p.id);
  assert.equal(doc.counts.cards, Object.values(doc.places).reduce((s, c) => s + c.length, 0));
});

test('a unit reads its own cards, its district’s and its province’s, in the order of the rules, the nearest area first where two say the same', () => {
  const {index} = load(), u = index.units;
  assert.equal(districtCode('M', '03130301'), '1303');
  assert.equal(districtCode('S', '100703'), '1007');
  assert.equal(districtCode('M', '3200408'), '2004', 'a special local government has lost its leading 0');
  const rank = new Map(doc.rules.map((r, i) => [r.id, i]));
  let own = 0, higher = 0;
  for (let i = 0; i < index.n; i += 7) {
    const at = `${u.province[i]}/${u.kind[i]}/${u.code[i]}`, cards = areaCards(doc, at);
    assert.deepEqual(cards.map(c => rank.get(c[0])), cards.map(c => rank.get(c[0])).sort((a, b) => a - b), at);
    assert.ok(cards.filter(c => c[0] === 'flood-seen').length <= 1, `${at}: one flooding card`);
    const mine = (doc.places[at] || []).find(c => c[0] === 'flood-seen'), district = (doc.places[`${u.province[i]}/D/${districtCode(u.kind[i], u.code[i])}`] || []).find(c => c[0] === 'flood-seen');
    if (mine) { assert.deepEqual(cards.find(c => c[0] === 'flood-seen'), mine, at); own++; } else if (district) { assert.deepEqual(cards.find(c => c[0] === 'flood-seen'), district, at); higher++; }
    for (const id of ['prov-lead', 'inc-down']) { const c = (doc.context[u.province[i]] || []).find(x => x[0] === id); if (c) assert.ok(cards.includes(c), `${at}: ${id} of its province`); }
  }
  assert.ok(own > 50 && higher > 20, `${own} own, ${higher} of the district`);
  assert.deepEqual(areaCards(doc, 'PTE'), doc.places.PTE, 'a province reads its own list, never the shortened one');
});

test('the figures on the cards are the figures of the files', () => {
  const figures = readJSON('data/context/province-figures.json'), income = readJSON('data/trend/household-income.json').areas, flood = readJSON('data/context/flood.json');
  const {index, metrics} = load();
  // household income: the three rounds as the survey file holds them, and the two rules
  const at = (code, y) => income[code].find(p => p[0] === y)[1];
  let up = 0, down = 0;
  for (const p of index.provinces) {
    const c = doc.places[p.id].find(x => /^inc-/.test(x[0])), v = ['2017', '2023', '2025'].map(y => at(p.id, y));
    const isDown = v[2] < 0.98 * v[0] && v[2] < 0.98 * v[1];
    assert.equal(c?.[0] === 'inc-down', isDown, p.id);
    if (c) { assert.deepEqual(c.slice(3), v, p.id); assert.ok(Math.abs(c[2] - Math.abs(100 * (v[2] / v[0] - 1))) <= 0.051, p.id); if (c[0] === 'inc-up') { up++; assert.ok(v[2] > 1.02 * v[1], p.id); } else down++; }
  }
  assert.deepEqual([up, down], [12, 5]);
  // flooding: the years at 1 % or more and the worst one, for every area with a card, and none missed
  for (const [key, v] of Object.entries(flood.areas)) {
    if (key === 'TH') continue;
    const n = v.filter(x => x != null && x >= 100).length, worst = Math.max(...v.map(x => x ?? -1)), c = (doc.places[key] || []).find(x => x[0] === 'flood-seen');
    assert.equal(Boolean(c), n >= 5 || worst >= 2500, key);
    if (c) assert.deepEqual([c[2], c[3], c[4]], [n, `fy:${flood.years[v.lastIndexOf(worst)]}`, Math.round(worst / 100)], key);
  }
  // what a unit stands out for: only layers that placed 85 % of their records, and only what the page's own rule shows
  const levels = unitLevels(index, metrics), ctx = {index, metrics}, u = index.units;
  let seen = 0;
  for (let i = 0; i < index.n; i += 11) {
    const list = doc.places[`${u.province[i]}/${u.kind[i]}/${u.code[i]}`] || [], shown = new Map(unitHighlights(ctx, i, {levels, limit: Infinity}).map(h => [`ly:${h.layer.key}`, h.value]));
    for (const c of list.filter(x => x[0] === 'draws' || x[0] === 'top-shops')) for (const [k, n] of c[2]) {
      assert.equal(shown.get(k), n, `${u.id[i]} ${k}`);
      const l = metrics.byKey.get(k.slice(3)); assert.ok(((l.matchedLao || 0) + (l.matchedKhwaeng || 0)) / l.inputRecords >= 0.85, k);
      seen++;
    }
  }
  assert.ok(seen > 100);
  // a first or last rank: never vehicles (registered where the lender is) and never registered capital
  for (const p of index.provinces) for (const c of doc.places[p.id].filter(x => /^(lead|low)-|^dense-/.test(x[0]))) assert.doesNotMatch(`${doc.labels[c[2]].th} ${doc.labels[c[2]].en}`, /รถใหม่|ทุนจดทะเบียน|New vehicles|Registered capital/, p.id);
  assert.ok(figures.provinces.PTE.hhInc[2] <= 7);
  assert.match(lensCardText(doc, doc.places.PTE.find(c => c[0] === 'lead-power')), /รายได้ครัวเรือน 39,646 บาทต่อเดือน \(อันดับ 5\)/);
  assert.match(lensCardText(doc, doc.places.PTE.find(c => c[0] === 'inc-down')), /ลดลง 4\.4% จากปี 2560 และต่ำกว่ารอบก่อน \(2560: 41,484 · 2566: 45,729 · 2568: 39,646 บาทต่อเดือน\)/);
});

test('fewer or more than the areas alike holds as a number and per person', () => {
  const index = readJSON('data/market/index.json');
  assert.match(rules['peers-many'].when.th, /ทั้งเมื่อนับเป็นจำนวนและเมื่อหารด้วยคนในทะเบียน/);
  assert.match(rules['p-few'].when.en, /both as a number and per registered person/);
  // Mueang Samut Prakan holds more of everything than its likes because it has twice their people: no such card
  assert.ok(!(doc.places['SPK/D/1101'] || []).some(c => c[0] === 'peers-many' && c[2].some(x => x[0] === 'pk:grocery')));
  assert.equal(index.similar.keep, 20);
});

test('the block: three lenses in both languages, no Thai outside a Thai name on the English page, no score', () => {
  const th = areaCardsHTML(doc, 'PTE/M/03130301', {lang: 'th'});
  for (const word of ['โอกาส', 'อุปสรรค', 'ความเสี่ยง', 'ถนนที่นับรถได้ตั้งแต่', 'ทล.1']) assert.ok(th.includes(word), word);
  assert.doesNotMatch(th, /คะแนนรวม|style="[^"]*(background|color)/);
  for (const at of ['TH', 'PTE', 'BKK', 'CMI', 'PTE/M/03130301', 'BKK/S/100703', 'BKK/S/101601', 'YST', 'NMA']) {
    const en = areaCardsHTML(doc, at, {lang: 'en'}), bare = en.replace(/<([a-z]+)[^>]*lang="th"[^>]*>[\s\S]*?<\/\1>/g, '');
    assert.ok(!THAI.test(bare), `${at}: ${(bare.match(/[^<>]*[\u0E00-\u0E7F][^<>]*/) || [''])[0].slice(0, 80)}`);
    assert.doesNotMatch(en, /undefined|NaN|\{\d\}/, at);
    assert.doesNotMatch(en.replace(/<[^>]+>/g, ''), /\b1 (stations|branches|places|shops|pharmacies|records)\b/, `${at}: one of a kind is singular`);
  }
  // an area no rule met still says what that means
  const empty = areaCardsHTML({...doc, places: {}, context: {}}, 'PTE/M/03130301', {lang: 'th'});
  assert.equal((empty.match(/ยังไม่พบข้อที่เข้าเกณฑ์/g) || []).length, 3);
});

test('one module in the three demos; the panels carry the block, the province figures and the unit’s flooding', {skip: fs.existsSync(path.join(SHOPPING, 'js/lens-cards.js')) ? false : 'Shopping Center is not checked out beside this repository'}, () => {
  if (siblings) for (const f of ['js/lens-cards.js', 'js/province-context.js']) assert.equal(readText(f), fs.readFileSync(path.join(SHOPPING, f), 'utf8'), f);
  const panel = readText('js/panel.js'), app = readText('js/app.js');
  assert.equal((panel.match(/if \(ctx\.cards\) parts\.push\(ctx\.cards\);/g) || []).length, 3, 'the country, a province and a unit');
  assert.equal((panel.match(/if \(ctx\.figures\) parts\.push\(ctx\.figures\);/g) || []).length, 2, 'a province and a unit');
  for (const key of ["'lens-cards': [", "'province-figures': ["]) assert.ok(app.includes(key), key);
  assert.match(readText('styles.css'), /\.lens-card > summary \{ min-height: 44px;/);
});
