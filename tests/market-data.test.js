/**
 * The market data packs (data/market, `citymeter-market/1`, built by scripts/build-market.py): the files, their sizes,
 * the vocabulary of the index, and the figures a reader gets through scripts/market/decode.mjs.
 *
 * The packs are counts other demos already publish, placed in provinces, districts and subdistricts. What these tests
 * hold: a figure that is missing is never a zero; every figure names its dataset, source, date and boundary; the people
 * are the Population page's; a range among similar areas exists only where the dataset can be compared; an hour grid
 * made from the rules published here equals the grid Commercial District's own page makes; and no file carries what
 * the family keeps out of its public files.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, statSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {ROOT, readJSON, popDoc} from './helpers.js';
import {areaOf, provinceOf, valueOf, percentile, levelOf, signalsOf, gridOf, pointsOf} from '../scripts/market/decode.mjs';

const DIR = 'data/market';
const index = readJSON(`${DIR}/index.json`), TH = readJSON(`${DIR}/TH.json`);
const codes = Object.values(index.provinces).sort();
const pack = code => readJSON(`${DIR}/areas/${code}.json`), points = code => readJSON(`${DIR}/points/${code}.json`);
const area = address => areaOf(index, address.includes('/') ? pack(address.split('/')[0]) : TH, address);
const ids = Object.keys(index.datasets);
const size = path => statSync(join(ROOT, path)).size;
const both = (o, what) => assert.ok(o && typeof o.th === 'string' && o.th && typeof o.en === 'string' && o.en, `${what}: Thai and English`);

test('the files: one index, the country with its 77 provinces, and an area pack and a point pack per province, each within its limit', () => {
  assert.equal(codes.length, 77);
  assert.deepEqual(readdirSync(join(ROOT, DIR)).sort(), ['TH.json', 'areas', 'clusters', 'coming.json', 'count-rules.json', 'homes', 'index.json', 'names.json', 'points', 'zones']);
  for (const folder of ['areas', 'homes', 'points']) assert.deepEqual(readdirSync(join(ROOT, DIR, folder)).sort(), codes.map(c => `${c}.json`));
  assert.ok(size(`${DIR}/index.json`) <= 400_000, 'index.json');
  for (const c of codes) {
    assert.ok(size(`${DIR}/areas/${c}.json`) <= 380_000, `areas/${c}`);
    assert.ok(size(`${DIR}/points/${c}.json`) <= 1_500_000, `points/${c}`);      // with the belt of the neighbours (`edge`)
    assert.deepEqual([pack(c).schema, pack(c).province, points(c).schema, points(c).province], ['citymeter-market/1', c, 'citymeter-market/1', c]);
  }
  assert.ok(['index', 'TH', ...codes.flatMap(c => [`areas/${c}`, `points/${c}`])].reduce((n, f) => n + size(`${DIR}/${f}.json`), 0) <= 20_000_000, 'all of them');
  assert.equal(index.schema, 'citymeter-market/1');
  assert.equal(Object.keys(TH.areas).length, 78);
  const n = {D: 0, S: 0};
  for (const c of codes) for (const a of Object.keys(pack(c).areas)) if (a.includes('/D/')) n.D++; else if (a.includes('/S/')) n.S++; else assert.equal(a, c);
  assert.deepEqual(n, {D: 928, S: 7436});
});

test('all 49 datasets are described: names, group, mode, grade with its reason, unit, source and date, in Thai and English', () => {
  assert.equal(ids.length, 49);
  const modes = {market: 0, service: 0, base: 0}, grades = {A: 0, B: 0, C: 0};
  for (const [id, d] of Object.entries(index.datasets)) {
    both(d, id);
    assert.ok(['Land', 'Location', 'Living'].includes(d.group), `${id}: group`);
    modes[d.mode]++;
    grades[d.grade]++;
    both(d.gradeWhy, `${id} gradeWhy`);
    for (const k of ['unitTh', 'unitEn', 'sourceTh', 'sourceEn', 'asOf']) assert.ok(typeof d[k] === 'string' && d[k], `${id}: ${k}`);
    assert.ok(Number.isInteger(d.count.TH) && d.count.TH > 0, `${id}: a country count`);
    assert.ok(d.count.compare.includes('P'), `${id}: provinces can always be compared`);
    for (const k of d.spend) assert.ok(index.spending.categories[k], `${id}: spending category ${k}`);
    for (const [k, v] of Object.entries(d.kinds || {})) both(v, `${id}.${k}`);
  }
  assert.deepEqual(modes, {market: 36, service: 8, base: 5});
  assert.deepEqual(grades, {A: 14, B: 19, C: 16});
});

test('every figure names its dataset, source, date and boundary', () => {
  both(index.boundary, 'boundary');
  assert.match(index.boundary.asOf, /^\d{4}-\d{2}-\d{2}$/);
  assert.deepEqual([index.levels.P.n, index.levels.D.n, index.levels.S.n], [77, 928, 7436]);
  assert.ok(index.people.source && index.people.sourceTh && index.people.month === index.month);
  for (const [k, w] of Object.entries({...index.day, ...index.price})) {
    both(w, k);
    assert.ok(w.source, `${k}: source`);
    assert.ok(typeof w.asOf === 'string' && w.asOf, `${k}: date`);
  }
  const s = index.spending;
  assert.ok(s.source && s.sourceEn && s.asOf && s.url.startsWith('https://') && s.boundaryTh && s.boundaryEn);
  for (const k of ['in', 'ic', 'hs', 'hh']) assert.equal(index.price[k].what, 'official_survey', `${k} is a survey estimate`);
  // a price is always said for what it is: an official appraisal, an asking price, a recorded rate or a menu level
  for (const [k, what] of Object.entries({cr: 'official_appraisal', co: 'official_appraisal', cm: 'official_appraisal', re: 'menu', ht: 'recorded', hm: 'recorded', he: 'asking', or: 'asking'})) assert.equal(index.price[k].what, what, k);
  assert.equal(index.sources.length, 50, '48 sibling demos, this repository and the subdistrict outlines');
  for (const src of index.sources.slice(0, 47)) assert.match(src.commit, /^[0-9a-f]{40}$/, src.demo);
});

test('the people are the Population page’s: the latest month, December 2018 and the projection of December 2030, for the country and Khon Kaen', () => {
  const sum = (p, from, to) => p.slice(from, to).reduce((a, b) => a + b, 0);
  const three = p => [p[0], sum(p, 1, 4), sum(p, 4, 9), sum(p, 9, 11)];
  const th = area('TH'), kkn = area('KKN');
  assert.equal(index.month, '2026-11');
  assert.deepEqual(three(th.p), [65627487, 8822785, 41063922, 14535580]);
  assert.deepEqual(three(kkn.p), [1759168, 223212, 1119178, 408363]);
  assert.deepEqual(th.pt.y, [2013, 2018, 2021, 2026]);
  assert.deepEqual(['t', 'y0', 'y1', 'y2'].map(k => th.pt[k][1]), [66413975, 11153397, 42996625, 10666803]);
  assert.deepEqual(['t', 'y0', 'y1', 'y2'].map(k => kkn.pt[k][1]), [1805895, 287838, 1205112, 299639]);
  assert.deepEqual([th.pf.y, ...th.pf.t, th.pf.y0, th.pf.y1, th.pf.y2], [2030, 62681007, 63261120, 63852070, 7185896, 39613552, 16461671]);
  assert.deepEqual([...kkn.pf.t, kkn.pf.y0, kkn.pf.y1, kkn.pf.y2], [1685151, 1700747, 1716634, 177052, 1055169, 468526]);
  // and this repository's own monthly files say the same
  const at = (id, code, month) => popDoc(code, id).areas[code === '' ? 'TH' : code].find(q => q[0] === month)[1];
  assert.equal(at('population', 'KKN', index.month), kkn.p[0]);
  assert.equal(at('population-age-60-plus', 'KKN', index.month), sum(kkn.p, 9, 11));
  // production had no row for a part of Prachuap Khiri Khan before 2023: Population reads it from the register's own files, the trend files here do not
  const more = (r, code) => ['population', 'population-age-0-14', 'population-age-15-59', 'population-age-60-plus'].map((id, i) => r.pt[['t', 'y0', 'y1', 'y2'][i]][1] - at(id, code, '2018-12'));
  assert.deepEqual(more(th, ''), more(area('PKN'), 'PKN'));
  assert.deepEqual(more(kkn, 'KKN'), [0, 0, 0, 0]);
  // the first December: a district read from those files has no total, a subdistrict drawn anew since has no figure at all
  assert.ok(area('BKK/D/1047').pt.t[0] === null && area('BKK/D/1047').pt.y0[0] > 0);
  assert.deepEqual(['t', 'y0', 'y1', 'y2'].map(k => area('BKK/S/100905').pt[k][0]), [null, null, null, null]);
  both({th: index.people.past.filledTh, en: index.people.past.filledEn}, 'the first December');
  assert.equal(index.people.forecast.y, 2030, 'no figure after the five years the model is tested for');
  assert.ok(index.people.forecast.label.th === 'ประมาณการ');
  // a projection is a band, low ≤ mid ≤ high, wherever there is one
  for (const r of Object.values(pack('KKN').areas)) if (r.pf) assert.ok(r.pf.t[0] <= r.pf.t[1] && r.pf.t[1] <= r.pf.t[2]);
});

test('counts: the country equals each demo’s own total, provinces add up to it, and districts to their province', () => {
  const th = area('TH');
  const expected = {hotel: 30701, school: 40828, hospital: 41828, factory: 74047, pharmacy: 18136, bank: 7280, nonbank: 24838, grocery: 28195, condominium: 8559, housingestate: 19753,
    shoppingcenter: 6582, governmentoffice: 440005, temple: 52651, company: 1047140, opticalshops: 4258, restaurant: 97413, transit: 301, university: 574, population: 65627487};
  for (const [id, n] of Object.entries(expected)) assert.equal(th.c[id], n, id);
  for (const id of ids) assert.equal(th.c[id], index.datasets[id].count.TH, id);
  for (const id of ids) {
    const none = index.datasets[id].count.noProvince;
    if (none === null) continue; // a road or a decree lies in several provinces
    // the restaurant map is one sheet round Bangkok: a province it covers in part, or not at all, holds the chain register's outlets alone,
    // under their own name, and count.partly says how many of the map's own places stand in the provinces it covers in part (0.19.0)
    const of = c => (id === 'restaurant' && area(c).c[id] === null ? area(c).c['restaurant.chain'] : area(c).c[id] ?? 0);
    assert.equal(codes.reduce((n, c) => n + of(c), 0) + none + (index.datasets[id].count.partly || 0), th.c[id], `${id}: provinces + records without a province`);
  }
  for (const code of ['KKN', 'BKK', 'PKT']) {
    const p = area(code), districts = Object.keys(pack(code).areas).filter(a => a.includes('/D/')).map(area);
    for (const id of ids) {
      if (p.c[id] === null || districts[0].c[id] === null) continue;
      const inDistricts = districts.reduce((n, d) => n + d.c[id], 0);
      assert.equal(inDistricts + (p.u[id] || 0), p.c[id], `${code} ${id}: districts + records without a district`);
    }
  }
  const mueang = area('KKN/D/4001');
  assert.deepEqual([mueang.n, mueang.level, mueang.c.hotel, mueang.c.bank, mueang.c.pharmacy], ['เมืองขอนแก่น', 'D', 238, 68, 265]);
});

test('missing is never zero: no figure where a dataset does not cover a province or cannot be counted at a level', () => {
  const covered = index.datasets.restaurant.covers.provinces;
  assert.deepEqual([...covered].sort(), ['BKK', 'CCO', 'NBI', 'NPT', 'PTE', 'SKN', 'SPK']);
  assert.equal(area('KKN').c.restaurant, null, 'the restaurant map does not cover Khon Kaen');
  // (0.19.0) the sheet of the map ends inside six of the seven: an area with less than 95% of its land on it has no figure, never a low one
  assert.deepEqual(covered.filter(c => area(c).c.restaurant !== null).sort(), ['BKK', 'SPK']);
  assert.ok(index.datasets.restaurant.count.partly > 10_000);
  assert.equal(area('NPT/D/7301').c.restaurant, null, 'the town of Nakhon Pathom lies beyond the sheet');
  assert.ok(area('NPT/D/7301').c['restaurant.chain'] > 0);
  assert.ok(area('NBI/D/1201').c.restaurant > 0, 'the town of Nonthaburi lies on it');
  assert.ok(area('KKN').c['restaurant.chain'] > 0, 'but the chain register is national');
  assert.ok(area('BKK').c.restaurant > 0);
  assert.equal(area('KKN').w.re, undefined, 'no menu tiers without the map');
  assert.equal(valueOf(index, area('KKN'), 'rest_upper'), null);
  assert.ok(!index.datasets.transit.covers.provinces.includes('PKT') && area('PKT').c.transit === null);
  for (const id of ['road', 'landexpropriation']) {
    assert.ok(area('KKN').c[id] > 0, `${id} by province`);
    assert.equal(area('KKN/D/4001').c[id], null, `${id} is not counted by district`);
    assert.ok(!(id in area('KKN/S/400101').c));
  }
  // a dataset that places too few of its records in districts has no percentile table and no range there
  for (const id of ids) for (const level of ['D', 'S']) {
    if (!index.datasets[id].count.compare.includes(level)) {
      assert.equal(index.scale[level][`c:${id}`], undefined, `${id} ${level}: no table`);
      assert.ok(!index.ranged[level].includes(id), `${id} ${level}: no range`);
    }
  }
  // the Condominium demo publishes its homes: each tier holds homes, and only of condominiums with both figures
  assert.equal(index.price.co.ready, true);
  assert.deepEqual([area('TH').w.co.length, area('TH').w.co.reduce((a, b) => a + b, 0)], [5, area('TH').w.cu]);
  assert.equal(area('KKN/S/400101').w.co?.length ?? 5, 5);
});

test('similar areas and the range among them: twenty of the same level, a range only for grades A and B, none where nothing is alike enough', () => {
  assert.equal(index.similar.keep, 20);
  assert.equal(index.similar.label.th, 'ข้อสรุปจากข้อมูล (Inference)');
  const seen = {P: 0, D: 0, S: 0}, far = {P: 0, D: 0, S: 0};
  const check = (address, level) => {
    const a = area(address);
    seen[level]++;
    assert.ok(a.s.length > 0 && a.s.length <= 20, `${address}: ${a.s.length} similar areas`);
    assert.ok(!a.s.includes(address), `${address} is not its own neighbour`);
    for (const s of a.s) assert.equal(s.includes('/S/') ? 'S' : s.includes('/D/') ? 'D' : 'P', level, `${address} → ${s}`);
    if (a.sx) { far[level]++; assert.deepEqual(a.x, {}, `${address}: no range when nothing is alike enough`); return; }
    for (const [id, [lo, mid, hi]] of Object.entries(a.x)) {
      assert.ok(lo <= mid && mid <= hi, `${address} ${id}`);
      assert.ok(['A', 'B'].includes(index.datasets[id].grade) && index.datasets[id].mode !== 'base', `${address} ${id}: a range needs a comparable count`);
    }
  };
  for (const c of codes) check(c, 'P');
  for (const a of Object.keys(pack('KKN').areas)) if (a !== 'KKN') check(a, a.includes('/S/') ? 'S' : 'D');
  for (const a of Object.keys(pack('BKK').areas)) if (a.includes('/D/')) check(a, 'D');
  assert.ok(far.P > 0 && far.P < 15 && far.D > 0, 'Bangkok and the islands have no twenty areas alike');
  assert.equal(area('BKK').sx, 1);
  // the neighbours of a district exist, in their own province's pack
  for (const s of area('KKN/D/4001').s) assert.ok(area(s)?.n, s);
  // the first three are also written by name, Thai and English, at every level: a page that holds no file of another
  // province can still print them
  assert.deepEqual(index.similar.named, {P: 3, D: 3, S: 3});
  // many districts and subdistricts share a name: one of another province carries its province, unless its name says it
  const named = (own, s) => { const x = area(s), p = s.split('/')[0], away = s.includes('/') && p !== own && !x.n.includes(area(p).n); return [away ? `${x.n} (${area(p).n})` : x.n, x.e ? (away ? `${x.e} (${area(p).e})` : x.e) : null]; };
  for (const c of codes) for (const [address, r] of Object.entries(pack(c).areas)) {
    const a = area(address);
    assert.deepEqual(r.sn, a.s.slice(0, 3).map(s => named(c, s)), `${address}: the names of its first three similar areas`);
  }
  assert.deepEqual(area('KKN/D/4001').sn[0], ['เมืองนครราชสีมา', 'Mueang Nakhon Ratchasima']);
  for (const c of codes) assert.deepEqual(TH.areas[c].sn, pack(c).areas[c].sn, `${c}: the same names in the country file`);
  assert.equal(provinceOf(index, 4001), 'KKN');
  assert.ok(area('KKN/D/4001').s.includes('NMA/D/3001'), 'Mueang Khon Kaen reads beside Mueang Nakhon Ratchasima');
});

test('the words name whose figures they are, and a province that holds other things is counted, never ranked', () => {
  const text = readFileSync(join(ROOT, 'scripts/market/datasets.json'), 'utf8');
  for (const [, words] of text.matchAll(/"(?:th|en|\w+(?:Th|En))": "([^"]*)"/g)) assert.doesNotMatch(words.replace(/ขย\.1|อายุ 45 ปี|people of 45/g, ''), /\d/, `a figure is typed: ${words}`);
  for (const id of ids) for (const words of Object.values(index.datasets[id].gradeWhy)) assert.doesNotMatch(words, /[{}]/, id);
  assert.match(index.datasets.artsedutainment.gradeWhy.th, /^ทั้งประเทศ.* 1,307 รายการ .* 506 รายการ/);
  assert.match(index.datasets.company.sourceTh, /กรมสรรพากร/);
  for (const id of ['hotel', 'touristdestination', 'industrialestate', 'factory']) assert.equal(index.datasets[id].count.rate, false, `${id}: its guests or buyers are not the residents`);
  const g = index.datasets.governmentoffice;
  both(g.apart, 'why Bangkok stands apart');
  assert.deepEqual(g.apart.provinces, ['BKK']);
  assert.equal(area('BKK').c.governmentoffice, 521);
  assert.equal(index.scale.P['c:governmentoffice'].n, 76);
  assert.equal(area('BKK/D/1039').x.governmentoffice, undefined, 'no range for it');
  assert.ok(area('KKN/D/4001').x.governmentoffice, 'the others are compared among themselves');
  for (const id of ids) assert.deepEqual([...new Set(index.datasets[id].reachM)].sort((a, b) => a - b), index.datasets[id].reachM, `${id}: each distance once, nearest first`);
});

test('a series that a page draws itself is not named a second time, and the module knows each dataset’s kind before the packs come', async () => {
  const settings = JSON.parse(readFileSync(join(ROOT, 'scripts/market/datasets.json'), 'utf8')).datasets, drawn = Object.entries(settings).filter(([, c]) => c.drawn);
  assert.deepEqual(drawn.map(([id]) => id).sort(), ['condominium', 'road']);
  for (const [id, c] of drawn) assert.deepEqual(index.datasets[id].trends, c.trends.filter(t => !c.drawn.includes(t)), id);
  const {KINDS, AHEAD} = await import('../js/shell/market.js');             // from citymeter-shell 0.10.0 on
  if (!KINDS) return;
  const kind = id => ['service', 'base'].find(k => KINDS[k].split(' ').includes(id)) || 'market';
  for (const [id, d] of Object.entries(index.datasets)) assert.equal(kind(id), d.mode, `${id}: the word over the section`);
  for (const id of KINDS.shop.split(' ')) assert.ok(index.datasets[id], `${id} is a dataset of the packs`);
  assert.equal(AHEAD, area('TH').pf.y, 'the year the projection ends in');
});

test('percentile tables: 41 samples in order for every level, read by mid-rank', () => {
  for (const level of ['P', 'D', 'S']) for (const [field, t] of Object.entries(index.scale[level])) {
    assert.equal(t.q.length, 41, `${level} ${field}`);
    assert.ok(t.q.every((v, i) => i === 0 || v >= t.q[i - 1]), `${level} ${field}: ascending`);
    assert.ok(t.n >= 10, `${level} ${field}: ${t.n} areas`);
  }
  assert.equal(percentile({q: [0, 0, 1, 2]}, 0), 25);
  assert.equal(percentile({q: [0, 0, 1, 2]}, 3), 100);
  assert.equal(percentile(null, 3), null);
  const mueang = area('KKN/D/4001');
  assert.ok(levelOf(index, mueang, 'pop') > 95 && levelOf(index, mueang, 'c:pharmacy') > 95);
  assert.equal(levelOf(index, mueang, 'c:restaurant'), null, 'no level without a figure');
  for (const [k, f] of Object.entries(index.fields)) { both(f, k); assert.ok(f.value); }
});

test('price signals: tiers, never one money score; household figures are survey estimates of the province or the region', () => {
  const th = area('TH'), kkn = area('KKN');
  assert.deepEqual(index.price.cr.cuts, [40000, 60000, 100000, 150000]);
  assert.deepEqual(index.price.ht.cuts, [800, 2500, 5000]);
  // a signal in tiers names every tier and the money it is counted in: “100,000 or more” of nothing is no price
  for (const [k, p] of Object.entries(index.price)) if (p.cuts) assert.ok(p.tiersTh?.length === p.cuts.length + 1 && p.tiersEn?.length === p.cuts.length + 1 && p.perTh && p.perEn && p.whatTh && p.whatEn, k);
  assert.equal(th.w.cr.length, 5);
  assert.equal(th.w.cr.reduce((a, b) => a + b, 0), 8423, 'condominiums with an appraisal');
  assert.equal(th.w.ht.length, 4);
  assert.equal(th.w.re.length, 5);
  assert.equal(th.w.he.length, 5);
  assert.deepEqual([th.w.in, th.w.hh, th.w.rg], [28308, 24791289, 'TH']);
  assert.deepEqual([kkn.w.in, kkn.w.rg], [19304, 'NE']);
  assert.equal(codes.reduce((n, c) => n + area(c).w.hh, 0), th.w.hh, 'the households of the provinces are the country’s');
  for (const c of codes) {
    const w = area(c).w;
    assert.ok(index.price.ic.regions[w.rg], `${c}: region`);
    assert.equal(w.ic.length, index.price.ic.to.length);
    assert.ok(Math.abs(w.ic.reduce((a, b) => a + b, 0) - 100) < 0.4, `${c}: classes add to 100`);
  }
  assert.equal(area('KKN/D/4001').w.in, undefined, 'no household income below the province');
  assert.ok(!('score' in index.price) && !Object.keys(index.price).some(k => /power|wealth|income_index/i.test(k)));
  // spending: a tree by region, never by province, never the sales of the shops
  const cats = index.spending.categories;
  assert.equal(Object.keys(cats).length, 55);
  assert.deepEqual([cats.total.baht.TH, cats.food_away.baht.TH, cats.medicine.baht.TH, cats.clothing.baht.TH, cats.personal_services.baht.TH], [22420, 2108, 134, 297, 133]);
  assert.equal(cats.apparel.baht.TH, cats.clothing.baht.TH + cats.footwear.baht.TH, 'a part adds up to its whole, so the two are never added together');
  for (const [k, c] of Object.entries(cats)) {
    both(c, k);
    assert.ok(c.parent === null || cats[c.parent], `${k}: parent`);
    assert.deepEqual(Object.keys(c.baht).sort(), ['BKK3', 'C', 'N', 'NE', 'S', 'TH']);
  }
  assert.match(index.spending.neverTh, /ไม่ใช่ยอดขาย/);
});

test('hours: the rule family as data gives the very grid of five neighbourhoods, and a dataset’s hours say what they rest on', () => {
  const H = index.hours;
  assert.equal(H.label.th, 'สมมติฐาน');
  assert.match(H.neverTh, /ไม่ใช่จำนวนคน/);
  assert.deepEqual([H.base.weekday.length, H.base.weekend.length, H.cuts.length, H.days.length], [24, 24, 4, 7]);
  assert.equal(H.examples.length, 5);
  assert.equal(new Set(H.examples.map(e => e.grid)).size, 5, 'five different weeks');
  for (const e of H.examples) {
    assert.match(e.grid, /^[1-5]{168}$/);
    assert.equal(gridOf(index, e.signals), e.grid, e.id);
    const hood = points(e.province).hoods.find(h => h[0] === e.id);
    assert.equal(hood[8], e.grid, `${e.id}: the same grid in the points of its province`);
  }
  const s = signalsOf(index, area('KKN/D/4001'));
  assert.deepEqual(Object.keys(s).sort(), ['ctr', 'factory', 'gst', 'rail', 'res', 'school', 'university', 'work']);
  assert.ok(Object.values(s).every(v => v >= 0 && v <= 1));
  assert.match(gridOf(index, s), /^[1-5]{168}$/);
  const withHours = ids.filter(id => index.datasets[id].hours);
  assert.equal(withHours.length, 35);
  for (const id of withHours) {
    const d = index.datasets[id];
    for (const day of ['weekday', 'weekend']) assert.ok(d.hours[day].length === 24 && d.hours[day].every(v => Number.isInteger(v) && v >= 0 && v <= 4), `${id} ${day}`);
    both(d.hoursBasis, `${id} hoursBasis`);
    assert.match(d.hoursBasis.th, /สมมติฐาน/);
    assert.ok(d.hoursEvidence, `${id}: published opening hours behind it`);
  }
  // the demos without a published opening hour claim none
  for (const id of ['commercialdistrict', 'company', 'nonbank', 'factory', 'housingestate', 'landexpropriation', 'population', 'road', 'shophouserent', 'shophousesale', 'administrativearea', 'industrialestate']) {
    assert.ok(!index.datasets[id].hours && !index.datasets[id].hoursEvidence && !index.datasets[id].hoursBasis, id);
  }
  for (const id of ids.filter(i => index.datasets[i].hoursEvidence)) {
    const ev = index.datasets[id].hoursEvidence;
    assert.equal(ev.places.reduce((n, p) => n + p.rows, 0), ev.rows, id);
    for (const p of ev.places) {
      if (p.rows < 3 && (p.weekday || p.weekend || p.allDay)) assert.match(ev.th, /อย่างน้อย/, `${id}: under three rows the wording is “at least”`);
      for (const u of p.u) assert.match(index.research.urls[u], /^https:\/\//);
    }
  }
});

test('research: store counts stay one series per brand, a publisher’s forecast keeps its label, every row has its link', () => {
  let series = 0, lines = 0, forecasts = 0;
  for (const [id, d] of Object.entries(index.datasets)) {
    for (const s of d.history || []) {
      series++;
      assert.ok(s.brand && s.scope && s.y.length === s.n.length && s.y.every((y, i) => y > 2500 && y < 2600 && (i === 0 || y > s.y[i - 1])), `${id} ${s.brand}`);
      for (const u of s.u) assert.ok(index.research.urls[u]);
    }
    for (const l of d.situation || []) {
      lines++;
      assert.ok(l.publisher && l.measure && (l.value !== undefined || l.growth !== undefined) && index.research.urls[l.u], `${id} ${l.measure}`);
      assert.ok(['measured', 'forecast_by_publisher'].includes(l.status));
      if (l.status === 'forecast_by_publisher') forecasts++;
    }
  }
  assert.deepEqual([series, lines, forecasts], [38, 47, 7]);
  assert.equal(index.research.urls.length, 158);
  assert.match(index.research.situationTh, /คาดการณ์ของ/);
  assert.match(index.research.historyTh, /ไม่รวมข้ามแบรนด์/);
});

test('what stands near what: an observation with its numbers, a same-shop pair never its own neighbour', () => {
  const R = index.nearRule;
  assert.deepEqual([R.radiusM, R.minN, R.minNSmall, R.minLift, R.minShare, R.keep], [300, 50, 30, 1.25, 0.1, 8]);
  assert.equal(R.th, 'มักอยู่ใกล้กันมากกว่าที่คาด');
  assert.match(R.howTh, /เส้นตรง/);
  assert.match(R.howTh, /ไม่ใช่สาเหตุ/);
  let pairs = 0;
  for (const [id, d] of Object.entries(index.datasets)) {
    const street = d.near.filter(x => !x.mall);
    assert.ok(street.length <= 8, id);
    for (const x of d.near) {
      pairs++;
      const [ds, kind] = x.id.split('.');
      assert.ok(index.datasets[ds] && (!kind || index.datasets[ds].kinds[kind]), `${id} → ${x.id}`);
      assert.notEqual(ds, id);
      assert.ok(x.lift >= 1.25 && x.share >= 0.1 && x.share <= 1 && x.n >= 30, `${id} → ${x.id}`);
    }
    assert.ok(street.every((x, i) => i === 0 || x.lift <= street[i - 1].lift), `${id}: strongest first`);
    if (index.datasets[id].mode === 'base') assert.deepEqual(d.near, []);
  }
  assert.ok(pairs >= 40);
  const gold = index.datasets.goldshops.near.find(x => x.id === 'opticalshops');
  assert.ok(gold && gold.share > 0.5, 'gold shops and optical shops share the old town streets');
});

test('points: what a demo already shows with a coordinate, decoded inside the province; what is held back is counted, not shown', () => {
  const kkn = points('KKN'), frame = area('KKN');
  for (const [id, set] of Object.entries(kkn.sets)) {
    const list = pointsOf(set);
    assert.equal(set.xy.length, list.length * 2);
    assert.ok(list.every(p => p.lon > 101.6 && p.lon < 103.3 && p.lat > 15.6 && p.lat < 17.2), `${id}: inside Khon Kaen`);
    const kinds = Object.keys(index.datasets[id].kinds || {}).length;
    if (set.k) assert.ok(set.k.length === list.length && set.k.every(k => k >= 0 && k <= kinds), `${id}: kinds`);
    if (set.w) assert.equal(set.w.length, list.length);
    const cap = id === 'governmentoffice' ? frame.c['governmentoffice.office'] : frame.c[id];
    if (id !== 'restaurant') assert.ok(list.length <= cap, `${id}: ${list.length} points of ${cap} counted`);
  }
  assert.equal(pointsOf(kkn.sets.hotel).length, 513);
  for (const id of ['opticalshops', 'company', 'administrativearea', 'commercialdistrict', 'population', 'road', 'landexpropriation']) assert.ok(!kkn.sets[id], `${id} has no points here`);
  for (const [id, w] of Object.entries(index.withheld)) assert.equal(Object.values(w.why).reduce((a, b) => a + b, 0), w.points, id);
  assert.equal(index.withheld.temple.why.unverified, 6142);
  assert.equal(index.withheld.opticalshops.why.packed, 4157);
  // the places of the neighbours within three kilometres of the line stand apart: none is one of the province's own
  for (const c of ['KKN', 'BKK']) {
    const {sets, edge} = points(c), key = p => `${p.lon},${p.lat}`;
    assert.deepEqual([edge.m, edge.far], [3000, {industrialestate: 20000}]);
    for (const [id, set] of Object.entries(edge.sets)) {
      const list = pointsOf(set), own = new Set(sets[id] ? pointsOf(sets[id]).map(key) : []);
      assert.ok(list.length > 0 && list.filter(p => own.has(key(p))).length < list.length, `${c} ${id}`);
      if (sets[id]) assert.deepEqual(Object.keys(set), Object.keys(sets[id]), `${c} ${id}: the same columns`);
    }
  }
  const near = (c, id, at, m) => pointsOf(points(c).edge.sets[id]).filter(p => Math.hypot((p.lon - at[0]) * 111320 * Math.cos(at[1] * Math.PI / 180), (p.lat - at[1]) * 110574) <= m).length;
  assert.ok(near('BKK', 'grocery', [100.5133, 13.8425], 3000) > 5, 'a point on the line of Bangkok and Nonthaburi sees the shops of Nonthaburi');
  // neighbourhoods and centres ride along, each with its week
  assert.equal(codes.reduce((n, c) => n + points(c).hoods.length, 0), 1022);
  for (const h of kkn.hoods) assert.match(h[8], /^[1-5]{168}$/);
  const central = kkn.venues.find(v => v[0] === 'SC-002835');
  assert.ok(central && central[6] === Object.values(central[7]).reduce((a, b) => a + b, 0));
  // a register that names the centre of its shops is counted itself, and says what its own page says of the centre
  const paragon = points('BKK').venues.find(v => v[2] === 'Siam Paragon');
  assert.deepEqual([paragon[7].beautystores, paragon[7].nail], [36, 3]);
  // a household-income figure and every trend a dataset names can be reached by the name the index gives
  const trendFile = id => { try { return readJSON(`data/trend/${id}.json`); } catch { return null; } };
  assert.equal(trendFile(index.price.in.trend)?.measure.id, index.price.in.trend, 'price.in.trend names data/trend/<id>.json');
  const packed = readJSON('data/trend/population-pack/TH.json').measures;
  for (const id of ids) for (const t of index.datasets[id].trends) assert.ok(packed.includes(t) || trendFile(t)?.measure.id === t, `${id}: trend ${t}`);
  // a set's bytes are small: steps, not coordinates
  assert.ok(size(`${DIR}/points/BKK.json`) / pointsOf(points('BKK').sets.restaurant).length < 30);
});

test('no label of a point comes from a register of operators: a fuel station has its kind of place, no name and no id', () => {
  const uuid = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
  // the forms a registered business name is written in, Thai and English, put together so that this file names no company
  const j = (...parts) => parts.join(''), firm = new RegExp([j('บริ', 'ษัท'), j('ห้างหุ้น', 'ส่วน'), j('จำ', 'กัด'), j('หจ', 'ก'), j('บจ', '\\.'), j('บจ', 'ก'), j('\\bC', 'o\\b'), j('\\bLt', 'd\\b'), j('Limi', 'ted'), j('Partner', 'ship')].join('|'), 'i');
  const label = index.points.unnamed.labels.fuel;
  let fuel = 0, venues = 0;
  for (const c of codes) {
    const p = points(c);
    assert.ok(!uuid.test(JSON.stringify(p.venues)) && !uuid.test(JSON.stringify(p.hoods)), `${c}: no register id`);
    for (const v of p.venues) {
      venues++;
      if (v[3] === 'fuel') {
        fuel++;
        assert.deepEqual(v.slice(0, 3), [null, label.th, label.en], `${c}: a fuel station carries its kind of place only`);
        assert.ok(Number.isFinite(v[4]) && Number.isFinite(v[5]) && v[6] > 0, `${c}: its point and its shops stay`);
      } else {
        assert.ok(typeof v[0] === 'string' && v[0] && typeof v[1] === 'string' && v[1], `${c}: ${v[0]}`);
      }
      for (const name of [v[1], v[2]]) assert.ok(!name || !firm.test(name), `${c}: ${name}`);
    }
    for (const h of p.hoods) for (const name of [h[1], h[2]]) assert.ok(!name || !firm.test(name), `${c}: ${name}`);
    // the sets of points carry no label at all
    for (const set of Object.values(p.sets)) assert.deepEqual(Object.keys(set).filter(k => !['xy', 'k', 'w'].includes(k)), []);
  }
  assert.deepEqual([venues, fuel, index.points.unnamed.n.fuel], [770, 42, 42]);
  assert.match(index.points.unnamed.th, /ชื่อบุคคล/);
});

test('the words keep each figure in its place: modelled, inferred and assumed are said so; nothing private is in the files', () => {
  assert.equal(index.people.forecast.label.th, 'ประมาณการ');
  assert.match(index.spending.model.th, /^แบบจำลอง/);
  assert.equal(index.nearRule.label.th, 'ข้อสรุปจากข้อมูล (Inference)');
  assert.match(index.record.th, /ไม่ใช่ศูนย์/);
  assert.match(index.day.un.noteTh, /รายจังหวัด/);
  const files = [`${DIR}/index.json`, `${DIR}/TH.json`, ...['KKN', 'BKK', 'CMI'].flatMap(c => [`${DIR}/areas/${c}.json`, `${DIR}/points/${c}.json`]),
    ...readdirSync(join(ROOT, 'scripts/market')).filter(f => !f.startsWith('__')).map(f => `scripts/market/${f}`), 'scripts/build-market.py'];
  // the strings the family keeps out of its public files, put together here so that this file does not carry them either
  const j = (...parts) => parts.join('');
  const never = [new RegExp(j('the', 'shifters'), 'i'), new RegExp(j('server', '-spring/')), new RegExp(j('web', '-v3/')), new RegExp(j('yo', 'lk'), 'i'), new RegExp(j('citymeter-pages', '-deploy')),
    new RegExp(j('docs\\.goo', 'gle\\.com')), new RegExp(j('drive\\.goo', 'gle\\.com')), new RegExp(j('chat', 'gpt'), 'i'), new RegExp(j('open', 'ai\\.com')), new RegExp(j('ประกัน', 'สังคม')),
    new RegExp(j('api\\.lando', 'meter'), 'i'), /(?<!\d)0\d{1,2}[- ]\d{3}[- ]\d{4}(?!\d)/];
  for (const f of files) {
    const text = readFileSync(join(ROOT, f), 'utf8');
    for (const re of never) assert.ok(!re.test(text), `${f}: ${re}`);
  }
});
