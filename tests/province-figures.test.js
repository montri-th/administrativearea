/**
 * (0.11.0 · 0.13.0 · VP-01) data/context/province-figures.json: every province figure this demo holds against the 77 provinces,
 * for the other demos' «จังหวัดนี้เทียบ 77 จังหวัด» (Shopping Center and Commercial District read it by URL). The file must
 * be what the build writes; the cards' figures keep the cards' levels; a per-head figure is its numerator over the
 * registered people of the same period, recomputed here from the files the page's own trend blocks read.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {provinceFigureLevels} from '../js/insight.js';
import {areaOf} from '../scripts/market/decode.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = f => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const doc = read('data/context/province-figures.json');
const pdata = read('data/provinces-data.json').provinces;
const OK = new Set(['measured', 'measured_zero']);
const series = (name, code, part = '') => new Map(read(`data/trend/${name}.json`).areas[code].filter(r => OK.has(r[2]) && (part ? r[3] === part : !r[3])).map(r => [r[0], r[1]]));
const pack = (code, measure) => new Map(read(`data/trend/population-pack/${code}.json`).docs[measure].areas[code].filter(r => OK.has(r[2])).map(r => [r[0], r[1]]));
const yearMean = (s, y) => { const v = [...s].filter(([p]) => p.startsWith(`${y}-`)).map(([, x]) => x); return v.reduce((a, b) => a + b, 0) / v.length; };
const near = (a, b, msg) => assert.ok(Math.abs(a - b) <= 0.006, `${msg}: ${a} against ${b}`);

test('the file is what the build writes, in six groups, and every figure names its period, unit and source', () => {
  assert.equal(doc.schema, 'citymeter-province-figures/2');
  const out = execFileSync(process.execPath, ['scripts/build-province-figures.mjs', '--check'], {cwd: ROOT, encoding: 'utf8'});
  assert.match(out, /^same /);
  assert.equal(Object.keys(doc.provinces).length, 77);
  assert.deepEqual(doc.groups.map(g => g.id), ['size', 'power', 'people', 'retail', 'land', 'trend']);
  assert.deepEqual(doc.fields, ['value', 'level', 'rank', 'of', 'ties']);
  const groups = new Set(doc.groups.map(g => g.id));
  for (const m of doc.measures) {
    for (const k of ['th', 'en', 'period', 'periodEn', 'unit', 'unitEn', 'fmt']) assert.ok(m[k], `${m.id}.${k}`);
    assert.ok(groups.has(m.group), `${m.id} has a group`);
    assert.ok(m.by?.th && m.by?.en, `${m.id} names who the figure is from`);
    assert.ok(m.sources?.length && m.sources.every(Boolean), `${m.id} names its sources`);
    if (m.lead) assert.ok(m.short?.th && m.short?.en, `${m.id} has short words for the lead`);
    if (/ต่อ/.test(m.unit) && !['gppPc'].includes(m.id)) assert.ok(m.den?.th && m.den?.en, `${m.id} names its denominator`);
    assert.ok(m.n >= 76, `${m.id}: ${m.n} provinces`);
  }
  assert.equal(doc.measures.length, 65);
  assert.deepEqual(doc.groups.map(g => doc.measures.filter(m => m.group === g.id).length), [15, 12, 11, 13, 5, 9]);
  assert.match(doc.rule.th, /ร้านและบริการต่อประชากรนับรายการที่ชุดข้อมูลของ CityMETER เก็บ ไม่ใช่สำมะโนและไม่ใช่ยอดขาย/);
  assert.match(doc.rule.th, /ตัวชี้วัดแทน ไม่ใช่รายได้ รายจ่าย หรือยอดขาย/);
  assert.match(doc.rule.th, /คนอยู่จริงมากกว่าทะเบียน/);
});

test('the cards’ figures keep the cards’ values and levels; ranks and ties count the provinces with a value', () => {
  const cards = provinceFigureLevels(pdata);
  for (const [id, card] of Object.entries({pop: 'pop', vis: 'vis', cars: 'cars', gpp: 'gpp', inc: 'inc'})) {
    assert.ok(doc.measures.find(m => m.id === id).card, `${id} is a card figure`);
    for (const [code, p] of Object.entries(doc.provinces)) {
      const v = p[id];
      if (!Array.isArray(v)) { assert.ok(v === 'outside' || v === null, `${code}.${id}`); continue; }
      assert.equal(v[1], Math.round(cards[card][code] * 10) / 10, `${code}.${id} level`);
    }
  }
  assert.equal(doc.provinces.PTE.pop[0], pdata.PTE.population['2026-10']);
  assert.equal(doc.provinces.PTE.gppPc[0], pdata.PTE.gpp.perCapita);
  for (const m of doc.measures) {
    const rows = Object.values(doc.provinces).map(p => p[m.id]).filter(Array.isArray);
    assert.equal(rows.length, m.n, m.id);
    // ranks and ties are counted on the unrounded values: a whole-number figure can be recounted from the file, and
    // every figure keeps its order (a larger printed value never has a later rank)
    const whole = rows.every(v => Number.isInteger(v[0]));
    for (const v of rows) {
      if (whole) {
        assert.equal(v[2], rows.filter(w => w[0] > v[0]).length + 1, `${m.id} rank`);
        assert.equal(v[4], rows.filter(w => w[0] === v[0]).length, `${m.id} ties`);
      }
      assert.ok(rows.every(w => !(w[0] > v[0] && w[2] > v[2])), `${m.id} order`);
      assert.ok(v[2] >= 1 && v[2] <= m.n && v[4] >= 1, `${m.id} rank in range`);
      assert.equal(v[3], m.n, `${m.id} of`);
      assert.ok(v[1] >= 0 && v[1] <= 100, `${m.id} level`);
    }
  }
});

test('per-head figures are the numerator over the registered people of the same period (Pathum Thani and Chiang Mai)', () => {
  const co12 = ['2025-12', ...Array.from({length: 11}, (_, i) => `2026-${String(i + 1).padStart(2, '0')}`)];
  for (const code of ['PTE', 'CMI']) {
    const p = doc.provinces[code];
    const pop = pack(code, 'population');
    near(p.elecResPc[0], (series('electricity-residential', code).get('2023') * 1e6) / yearMean(pop, 2023), `${code} electricity per person`);
    const coNew = series('companies', code, 'new');
    near(p.coNewPk[0], (1000 * co12.reduce((a, m) => a + coNew.get(m), 0)) / pop.get('2026-11'), `${code} businesses per 1,000`);
    near(p.empRatio[0], (100 * 1000 * series('employment', code).get('2025')) / yearMean(pack(code, 'population-age-15-59'), 2025), `${code} employed per 100`);
    near(p.docPk[0], (1e4 * series('health-doctors', code).get('2024')) / yearMean(pop, 2024), `${code} doctors per 10,000`);
    near(p.netMoves[0], (1000 * (series('moves', code, 'in').get('2025') - series('moves', code, 'out').get('2025'))) / yearMean(pop, 2025), `${code} net moves`);
    const ages = ['population-age-0-14', 'population-age-15-59', 'population-age-60-plus'].map(m => pack(code, m).get('2026-11'));
    near(p.age60[0], (100 * ages[2]) / (ages[0] + ages[1] + ages[2]), `${code} aged 60 and over`);
  }
});

test('what the family’s demos count comes from the market packs: the number on each demo’s own page, over the register', () => {
  const market = read('data/market/index.json'), nation = areaOf(market, read('data/market/TH.json'), 'TH');
  const codes = Object.keys(doc.provinces), counted = Object.fromEntries(codes.map(c => [c, areaOf(market, read(`data/market/areas/${c}.json`), c)]));
  const SETS = {centrePk: 'shoppingcenter', restPk: 'restaurant.chain', grocPk: 'grocery', pharmPk: 'pharmacy', bankPk: 'bank', autoPk: 'carservice', furnPk: 'furniture', optPk: 'opticalshops', beautyPk: 'beautystores', apparelPk: 'apparel', goldPk: 'goldshops', hobbyPk: 'hobbystores', cinemaPk: 'cinematheatre'};
  assert.deepEqual(doc.measures.filter(m => m.group === 'retail').map(m => m.id).sort(), Object.keys(SETS).sort());
  const pop = code => pack(code, 'population').get('2026-11');
  for (const [id, set] of Object.entries({...SETS, bizPk: 'company'})) {
    const m = doc.measures.find(x => x.id === id), k = id === 'bizPk' ? 1000 : 1e5, whole = nation.c[set], known = codes.reduce((n, c) => n + counted[c].c[set], 0);
    assert.match(market.datasets[set.split('.')[0]].grade, /^[AB]$/, `${id}: a register that does not reach the whole country is never ranked`);
    assert.ok(known <= whole && (whole - known) / whole <= 0.1, `${id}: more than one record in ten without a province`);
    if (whole > known) assert.ok(m.note.th.includes(`${(whole - known).toLocaleString('en-US')} จาก ${whole.toLocaleString('en-US')} รายการยังไม่รู้จังหวัด`), `${id} says how many records count in no province`);
    assert.ok(m.note.th && m.note.en && !m.lead && /ต่อ(แสน|พัน)คน$/.test(m.unit) && m.by.th.startsWith('CityMETER '), id);
    assert.match(m.sources[0], /^CityMETER .+ ข้อมูลถึง .+ · ชุดอ่านตลาดของ Administrative Area 26 ธ\.ค\. 2569$/, id);
    assert.match(market.sources.find(x => x.demo === set.split('.')[0]).commit, /^[0-9a-f]{40}$/, `${id}: the packs keep the demo’s commit`);
    for (const code of ['BKK', 'PTE', 'PKT', 'MSN']) near(doc.provinces[code][id][0], (k * counted[code].c[set]) / pop(code), `${code} ${id}`);
  }
  assert.ok(!JSON.stringify([doc.measures, doc.rule, doc.groups]).includes('montri-th/'), 'a source is named in words, never by its repository');
  assert.ok(!doc.measures.some(m => /^(sportPk|clinicPk|luxPk)$/.test(m.id)), 'grade C, or a register in half of the provinces, is never ranked');
  for (const [id, key, k] of [['facWk', 'fw', 0], ['facPk', 'fw', 1000], ['roomsPk', 'rm', 1000], ['uniPk', 'un', 1000]]) for (const code of ['PTE', 'PKT']) {
    near(doc.provinces[code][id][0], k ? (k * counted[code].d[key]) / pop(code) : counted[code].d[key], `${code} ${id}`);
  }
  // the household survey: the trend file's 2025 round, and the market pack's households
  const income = read('data/trend/household-income.json').areas, survey = read('data/market/TH.json').areas;
  for (const code of ['BKK', 'PTE', 'CMI']) {
    assert.equal(doc.provinces[code].hhInc[0], income[code].find(r => r[0] === '2025')[1], `${code} household income`);
    assert.equal(doc.provinces[code].hh[0], survey[code].w.hh, `${code} households`);
  }
  assert.match(doc.measures.find(m => m.id === 'hhInc').period, /ค่าประมาณจากการสำรวจ/);
  // (0.17.0) what households spend: the average, the whole province in a year, and against income, all from the same survey
  const spending = read('data/trend/household-spending.json').areas, at25 = (areas, code) => areas[code].find(r => r[0] === '2025')[1];
  for (const code of ['BKK', 'PTE', 'CBI']) {
    assert.equal(doc.provinces[code].hhExp[0], at25(spending, code), `${code} household spending`);
    near(doc.provinces[code].hhMkt[0], (at25(spending, code) * 12 * survey[code].w.hh) / 1e6, `${code} all households in a year`);
    near(doc.provinces[code].hhExpShare[0], (100 * at25(spending, code)) / at25(income, code), `${code} spending against income`);
  }
  const share = doc.measures.find(m => m.id === 'hhExpShare');
  assert.ok(!share.lead && /ไม่ใช่กำลังซื้อมาก/.test(share.note.th), 'spending most of an income is never a lead');
  assert.match(doc.measures.find(m => m.id === 'hhMkt').note.th, /ไม่ใช่ยอดขายของร้านในจังหวัด/);
  for (const code of ['PTE', 'PKT']) {
    near(doc.provinces[code].rcptPv[0], (1e6 * pdata[code].visitors.twelveReceiptsMillion) / pdata[code].visitors.twelve, `${code} receipts per visit`);
  }
  for (const m of doc.measures.filter(x => x.group === 'retail')) assert.ok(m.den && /ต่อแสนคน$/.test(m.unit), m.id);
});

test('outside a source’s scope is said, never 0; the vehicles say how they are counted', () => {
  for (const id of ['inc', 'incPc', 'incYoy']) assert.equal(doc.provinces.BKK[id], 'outside', id);
  const cars = doc.measures.find(m => m.id === 'cars');
  assert.match(cars.th, /จดทะเบียนในจังหวัดนี้/);
  assert.equal(cars.basis.th, 'นับตามจังหวัดที่จดทะเบียน');
  assert.ok(!cars.lead, 'a figure with a known basis problem never leads');
  // the vehicles in the register (0.17.0): one file, one date, the count and the battery share with their basis, never per person
  const stock = read('data/context/vehicle-stock.json');
  assert.equal(Object.keys(stock.provinces).length, 77);
  stock.columns.forEach((name, i) => assert.equal(Object.values(stock.provinces).reduce((s, v) => s + v[i], 0), stock.TH[i], name));
  for (const id of ['carStock', 'bevShare']) { const m = doc.measures.find(x => x.id === id); assert.equal(m.basis.th, 'นับตามจังหวัดที่จดทะเบียน'); assert.ok(!m.lead && !m.den, id); assert.match(m.note.th, /ปริมณฑลจึงอ่านได้ต่ำกว่าที่ใช้จริง/); }
  assert.equal(doc.provinces.PTE.carStock[0], stock.provinces.PTE[0]);
  assert.equal(doc.provinces.PTE.bevShare[0], Math.round(1e4 * stock.provinces.PTE[5] / stock.provinces.PTE[0]) / 100);
  const lists = JSON.stringify(read('data/lens-cards.json').labels);
  assert.ok(!/รถยนต์นั่งที่จดทะเบียนไว้|รถไฟฟ้าล้วนในรถยนต์นั่ง/.test(lists), 'never in a list of first or last ranks');
  assert.ok(!doc.measures.some(m => /carsPk|intl|coCapAvg/.test(m.id)), 'no per-head vehicles, no unverified school flag, no average capital');
  assert.equal(doc.provinces.MSN.condo5y[0], 0, 'a measured zero is a value');
});
