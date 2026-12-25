/**
 * (0.15.0) Fourteen years of flooding seen by satellite: data/context/flood.json (scripts/build-flood.py) and js/flood-view.js.
 * A year without a figure is a year none was seen, never a dry year; the block says so wherever it is drawn.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {load, readJSON} from './helpers.js';
import {FLOOD_BLOCK, FLOOD_FILE, floodAround, floodBlock, floodReading, floodSentence, floodSource, floodTrend, validFlood} from '../js/flood-view.js';
import {TREND_BLOCKS, blocksAt, trendSection, incomeAgainst, TREND_FILES} from '../js/trend-view.js';

const doc = readJSON(FLOOD_FILE);
const text = html => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('the file: fourteen years, every area an address of this page, shares of the area, its source and date', () => {
  assert.ok(validFlood(doc));
  assert.deepEqual([doc.years.length, doc.years[0], doc.years.at(-1)], [14, 2011, 2024]);
  assert.match(doc.source.th, /GISTDA/);
  assert.match(doc.source.retrievedAt, /^2026-12-\d\dT/);
  assert.match(doc.source.sha256, /^[0-9a-f]{64}$/);
  assert.equal(doc.source.responses, 157, 'the span, two country files and two per province');
  const {index} = load();
  const districts = new Set(index.provinces.flatMap(p => Object.keys(readJSON(`data/market/areas/${p.id}.json`).areas).filter(at => at.includes('/D/'))));
  const count = {province: 0, district: 0, unit: 0};
  for (const [at, v] of Object.entries(doc.areas)) {
    assert.equal(v.length, 14, at);
    assert.ok(v.some(x => x != null), `${at}: an area without a year is left out, not written empty`);
    assert.ok(v.every(x => x === null || (Number.isInteger(x) && x >= 0 && x <= 10000)), at);
    const [province, kind, code] = at.split('/');
    if (at === 'TH') continue;
    if (!kind) { assert.ok(index.provinceById.has(at), at); count.province++; } else if (kind === 'D') { assert.ok(districts.has(at), at); count.district++; } else { assert.equal(index.units.province[index.byRef.get(`${kind}:${code}`)], province, at); count.unit++; }
  }
  assert.deepEqual(count, {province: doc.coverage.provincesWithFlood, district: doc.coverage.districtsWithFlood, unit: doc.coverage.unitsWithFlood});
  assert.equal(doc.coverage.units, index.n);
});

test('known floods read as they were: Pathum Thani in 2011, Phak Hai most years, Rangsit unseen between its buildings', () => {
  const pte = floodReading(doc, 'PTE');
  assert.deepEqual([pte.year, pte.seen, Math.round(pte.pct)], [2011, 4, 31]);
  assert.ok(floodReading(doc, 'AYA/D/1408').seen >= 8, 'Phak Hai, a district the Chao Phraya takes most years');
  const rangsit = floodReading(doc, 'PTE/M/03130301');
  assert.ok(rangsit.seen === 0 && rangsit.any === 1);
  assert.match(floodSentence(doc, 'PTE/M/03130301', {name: 'ทน.รังสิต'}), /พบ 1 ปี จาก 14 ปี \(2554–2567\) แต่ไม่ถึง 1% ของพื้นที่ในปีใด/);
  assert.match(floodAround(doc, [{at: 'PTE/D/1303', name: 'อำเภอธัญบุรี'}, {at: 'PTE', name: 'จังหวัดปทุมธานี'}]), /อำเภอธัญบุรี มากสุดปี 2554 ราว 18% ของพื้นที่ · จังหวัดปทุมธานี มากสุดปี 2554 ราว 31% ของพื้นที่/);
  assert.match(floodSentence(doc, 'BKK/S/100703', {name: 'ปทุมวัน'}), /ดาวเทียมไม่พบน้ำท่วมในปี 2554–2567 ไม่ได้แปลว่าไม่เคยท่วม/);
});

test('the block: bars where a year reaches 1 %, a sentence always, the limits always, English in English', () => {
  const t = floodTrend(doc, 'PTE').areas.PTE;
  assert.deepEqual([t[0], t[3]], [['2011', 30.8, 'measured'], ['2014', 0, 'measured_zero']]);
  const pte = floodBlock(FLOOD_BLOCK, doc, 'PTE', {nameOf: () => 'ปทุมธานี'});
  assert.match(pte, /class="trend-bar"/);
  assert.match(text(pte), /ไม่ใช่ระดับความเสี่ยงของทางการ/);
  const rangsit = floodBlock(FLOOD_BLOCK, doc, 'PTE/M/03130301', {nameOf: () => 'รังสิต', larger: [{at: 'PTE', name: 'จังหวัดปทุมธานี'}]});
  assert.ok(!rangsit.includes('trend-svg') && rangsit.includes('ดูเป็นตาราง'), 'an empty chart is not drawn; the table stays');
  assert.match(text(rangsit), /พื้นที่ใหญ่กว่าที่หน่วยนี้อยู่: จังหวัดปทุมธานี มากสุดปี 2554/);
  for (const at of ['PTE', 'PTE/M/03130301', 'BKK/S/100703']) assert.ok(!/[ก-๙]/.test(text(floodBlock(FLOOD_BLOCK, doc, at, {lang: 'en', nameOf: () => 'Here', larger: [{at: 'PTE', name: 'Pathum Thani'}]}))), at);
  // a local government has no English name: on the English page it stays Thai inside its own span, never loose in the sentence
  const named = floodBlock(FLOOD_BLOCK, doc, 'AYA/M/06140803', {lang: 'en', nameOf: () => 'อบต.กุฎี', larger: [{at: 'AYA/D/1408', name: 'อำเภอผักไห่'}]});
  assert.equal((named.match(/<p class="trend-summary[^"]*">[^<]*<span lang="th" translate="no">[^<]+<\/span>/g) || []).length, 2);
  assert.ok(!/[ก-๙]/.test(named.replace(/<span lang="th" translate="no">[^<]*<\/span>/g, '').replace(/<[^>]*>/g, m => m.replace(/[ก-๙.]/g, '')).split('trend-legend')[0].split('<svg')[0]));
  assert.ok(!/[ก-๙]/.test(floodSource(doc, 'en')));
  assert.equal(floodBlock(FLOOD_BLOCK, null, 'PTE'), '', 'without the file the block is left out');
});

test('a unit has one series of its own; a province’s other figures are never spread over it', () => {
  assert.deepEqual(blocksAt('PTE/M/03130301').map(b => b.key), ['flood']);
  assert.equal(blocksAt('PTE').length, TREND_BLOCKS.length);
  const html = trendSection({flood: doc}, 'PTE/M/03130301', {nameOf: () => 'ทน.รังสิต'});
  assert.match(text(html), /หน้านี้ไม่กระจายตัวเลขของจังหวัดลงหน่วยย่อย/);
  assert.equal((html.match(/class="trend-block"/g) || []).length, 1);
});

test('household income: five rounds side by side with two comparisons, no range to choose and no direction claimed', () => {
  const income = readJSON(TREND_FILES.income);
  assert.equal(incomeAgainst(income, 'PTE'), 'เทียบรอบก่อน ปี 2566: −13.3% · เทียบรอบแรก ปี 2560: −4.4%');
  assert.equal(incomeAgainst(income, 'PTE', 'en'), 'Against 2023, the round before: −13.3% · against 2017, the first round: −4.4%');
  const html = trendSection({income}, 'PTE', {nameOf: () => 'ปทุมธานี'});
  assert.match(text(html), /ไม่ปรับเงินเฟ้อ · ปีที่ไม่ได้สำรวจไม่มีแท่ง/);
  assert.ok(!html.includes('data-trend-chip'), 'no range chips for five rounds');
  assert.equal((html.match(/class="trend-bar"/g) || []).length, 5 + 1, 'one bar a round, and the swatch of the legend');
});
