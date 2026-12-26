/**
 * Over time (time-series plan TS-12 and TS-13): the trend files and the section that reads them.
 *   files    citymeter-trend/1 · every province and district of production placed by code · districts add up to the
 *            province and provinces to the country where production holds them · missing is null, never 0 · the cards
 *            print the figures the files hold · the plan's acceptance
 *   section  six blocks for a province (TS-50 adds the projection, tests/projection.test.js), four and a note for the
 *            country, none for a unit; one provenance line
 *   TS-66    visitors from 2022 and by year, motorcycles and every type, businesses registered and dissolved and their
 *            capital; the views of a block; a flow read part by part
 *   TS-68    births and deaths, registered moves, people employed and electricity from research tabs 31–33: the
 *            contract, the years, the places, DOPA's published totals, the gaps the source has, the chip each block
 *            opens on, the definition line of each flow, the country without the moves, the sources
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {load, readJSON, popDoc, popPacks} from './helpers.js';
import {TREND_FILES, TREND_BLOCKS, populationFile, trendSection, trendSources, trendBlock, validTrend, chipFor, DISSOLVED_LINE, MOVES_LINE, questionAt} from '../js/trend-view.js';
import {direction, summaryText, TREND_SCHEMA, TREND_PACK_SCHEMA} from '../js/shell/trend.js';
import {renderProvince, renderCountry, renderUnit} from '../js/panel.js';
import {resolveMeasure, DEFAULT_MEASURE} from '../js/measures.js';
import {provinceCharacter, provinceFigureLevels} from '../js/insight.js';
import {unitLevels} from '../js/levels.js';
import {projectionFile} from '../js/projection-view.js';

const text = html => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ');
const visitors = readJSON(TREND_FILES.visitors), vehicles = readJSON(TREND_FILES.vehicles), revenue = readJSON(TREND_FILES.revenue);
const visitorsYear = readJSON(TREND_FILES.visitorsYear), motorcycles = readJSON(TREND_FILES.vehiclesMotorcycle), allTypes = readJSON(TREND_FILES.vehiclesAll);
const companies = readJSON(TREND_FILES.companies), capital = readJSON(TREND_FILES.capital);
const birthsDeaths = readJSON(TREND_FILES.birthsDeaths), moves = readJSON(TREND_FILES.moves), employment = readJSON(TREND_FILES.employment);
const homes = readJSON(TREND_FILES.electricityHome), business = readJSON(TREND_FILES.electricityBusiness);
const POP_IDS = ['population', 'population-age-0-14', 'population-age-15-59', 'population-age-60-plus', 'population-female-15-59'];
/** Every measure of every place, [`<CODE> <measure id>`, trend file]: 78 packs × 5 (OD-T33 ข). */
const popAll = popPacks().flatMap(([code, pack]) => pack.measures.map(id => [`${code} ${id}`, pack.docs[id]]));
const value = (doc, at, p) => doc.areas[at].find(x => x[0] === p);

test('the files: 78 places × 5 measures of population in one pack per place, three province series, the contract', () => {
  const packs = popPacks();
  assert.equal(packs.length, 78, 'one pack per place: the country and 77 provinces (OD-T33 ข)');
  for (const [code, pack] of packs) {
    assert.deepEqual([pack.schema, pack.area, pack.measures, Object.keys(pack.docs)], [TREND_PACK_SCHEMA, code, POP_IDS, POP_IDS], code);
    assert.equal(populationFile(code), `data/trend/population-pack/${code}.json`);
  }
  assert.equal(popAll.length, 78 * 5);
  for (const [f, doc] of popAll) assert.equal(doc.schema, TREND_SCHEMA, f);
  for (const [doc, id] of [[visitors, 'visitors'], [vehicles, 'vehicles-new'], [revenue, 'local-revenue']]) assert.ok(validTrend(doc, id), id);
  const ids = new Set(popAll.map(([, doc]) => doc.measure.id));
  assert.deepEqual([...ids].sort(), POP_IDS);
  for (const [f, doc] of popAll) assert.equal(doc.measure.id, f.split(' ')[1], `${f}: a measure sits under its own id`);
});

test('population: every province file holds the country, the province and its districts, placed by code', () => {
  const {index} = load();
  let districts = 0;
  for (const p of index.provinces) {
    const doc = popDoc(p.id);
    const keys = Object.keys(doc.areas);
    assert.equal(keys[0], 'TH');
    assert.equal(keys[1], p.id);
    assert.ok(keys.slice(2).every(k => k.startsWith(`${p.id}/D/`)), p.id);
    districts += keys.length - 2;
    for (const k of keys.slice(1)) assert.equal(doc.parents[k], k.includes('/') ? p.id : 'TH');
    assert.ok(!doc.source.endpoint.includes('://'), 'the route without its host');
  }
  assert.equal(districts, 928);
});

test('population: districts add up to the province and provinces to the country, where production holds them', () => {
  const {index} = load();
  for (const suffix of ['population', 'population-age-60-plus', 'population-female-15-59']) {
    const th = popDoc('TH', suffix);
    const months = th.areas.TH.map(p => p[0]);
    const sum = Object.fromEntries(months.map(m => [m, 0]));
    for (const p of index.provinces) {
      const doc = popDoc(p.id, suffix);
      const ds = Object.keys(doc.areas).filter(k => k.includes('/D/'));
      for (const m of months) {
        const pv = value(doc, p.id, m);
        if (pv[2] === 'no_data') { assert.ok(ds.every(d => value(doc, d, m)[2] === 'no_data'), `${p.id} ${m}`); continue; }
        sum[m] += pv[1];
        if (ds.some(d => value(doc, d, m)[2] === 'suppressed')) continue;
        assert.equal(ds.reduce((s, d) => s + (value(doc, d, m)[1] ?? 0), 0), pv[1], `${suffix} ${p.id} ${m}`);
      }
    }
    for (const m of months) {
      const tv = value(th, 'TH', m);
      if (tv[2] === 'suppressed') continue;
      assert.equal(sum[m], tv[1], `${suffix} TH ${m}`);
    }
  }
});

test('population: missing is null, never 0 · incomplete national months withheld · the acceptance', () => {
  const th = popDoc('TH');
  for (const m of ['2018-06', '2018-08', '2018-11']) assert.deepEqual(value(th, 'TH', m), [m, null, 'suppressed']);
  const narathiwat = popDoc('NWT');
  assert.deepEqual(value(narathiwat, 'NWT', '2018-06'), ['2018-06', null, 'no_data']);
  assert.equal(value(th, 'TH', '2026-11')[1], 65627487);
  assert.equal(value(popDoc('KKN', 'population-age-60-plus'), 'KKN', '2026-11')[1], 408363);
  const bkk = popDoc('BKK');
  assert.deepEqual(bkk.segments.map(s => [s.from, s.to]), [['2013-01', '2015-09'], ['2015-10', '2017-09'], ['2017-10', bkk.time.end]],
    'the total breaks in October 2015, and Bangkok again where production holds all 50 districts');
  assert.deepEqual(popDoc('BKK', 'population-age-60-plus').segments.map(s => s.from), ['2013-01', '2017-10'], 'an age group has no October 2015 break');
  assert.deepEqual(th.segments.map(s => s.from), ['2013-01', '2015-10']);
  // a province counted short that month is withheld, whatever the cause
  assert.deepEqual(value(popDoc('UTI'), 'UTI', '2018-06'), ['2018-06', null, 'suppressed'], 'Uthai Thani holds 4 of 8 districts');
  assert.deepEqual(value(popDoc('PCT'), 'PCT', '2018-11'), ['2018-11', null, 'suppressed'], 'Phichit holds 6 of 12 districts');
  assert.deepEqual(value(popDoc('KPT'), 'KPT', '2018-08'), ['2018-08', null, 'suppressed'], 'Kamphaeng Phet dips 7.5 % for one month');
  for (const [f, doc] of popAll) {
    assert.equal(doc.measure.stock, true, `${f}: a level, read by its averages`);
    for (const seg of doc.segments) {
      assert.ok(seg.definitionEn && !/[\u0E00-\u0E7F]/.test(seg.definitionEn), `${f} ${seg.id}: an English definition`);
      assert.doesNotMatch(seg.definition + seg.definitionEn, /production|`/, `${f} ${seg.id}: a reader's words`);
    }
  }
  for (const [f, doc] of popAll) for (const pts of Object.values(doc.areas)) for (const p of pts) if (p[1] === 0) assert.equal(p[2], 'measured_zero', f);
});

test('the province series equal the figures the cards print', () => {
  const {pdata} = load();
  for (const [code, d] of Object.entries(pdata)) {
    const pop = popDoc(code);
    for (const m of ['2025-10', '2026-10']) assert.equal(value(pop, code, m)[1], d.population[m], `${code} population ${m}`);
    const v = visitors.areas[code];
    assert.equal(v.slice(-12).reduce((s, p) => s + p[1], 0), d.visitors.twelve, `${code} visitors`);
    assert.equal(value(vehicles, code, '2026-10')[1], d.cars.oct2026, `${code} vehicles`);
    if (d.laoIncome.status === 'outside_source_scope') assert.ok(revenue.areas[code].every(p => p[2] === 'out_of_scope'), code);
    else assert.equal(value(revenue, code, d.laoIncome.latestYear)[1], d.laoIncome.latestMillion, `${code} revenue`);
  }
  assert.equal('TH' in visitors.areas, false, 'visitors are never added into a national count');
  assert.equal('TH' in revenue.areas, false, 'no national revenue while Bangkok is outside the source');
});

test('Bangkok visitors: 57,287,071 in the latest 12 months against 56,834,195, flat within ±2 %', () => {
  const d = direction(visitors, 'BKK');
  assert.deepEqual([d.state, d.latest.value, d.base.value, d.steps.up], ['flat', 57287071, 56834195, 7]);
  assert.match(summaryText(visitors, 'BKK', {lang: 'th', nameOf: () => 'กรุงเทพมหานคร'}), /ทรงตัว/);
});

function ctxFor(level, province = '', unit = -1, docs = {}) {
  const {index, metrics, pdata} = load();
  const at = level === 'province' ? province : 'TH';
  const html = trendSection(docs, at, {lang: 'th'});
  return {index, metrics, pdata, measure: resolveMeasure(DEFAULT_MEASURE, metrics), level, province, unit, levels: unitLevels(index, metrics),
    character: provinceCharacter(pdata), figureLevels: provinceFigureLevels(pdata), provincesGeo: null, provinceFeature: () => null, frameOf: () => null,
    trend: level === 'unit' ? null : (html ? {html, sources: trendSources(docs, {country: at === 'TH', lang: 'th'})} : null)};
}

test('a province shows thirteen blocks (TS-50 adds the projection, TS-68 four more, the condominiums one, 0.15.0 income and flooding), each its own unit, the cards link to them, one provenance line', () => {
  const docs = {population: popDoc('KKN'), projection: readJSON(projectionFile('KKN')), visitors, vehicles, companies, revenue,
    births: birthsDeaths, moves, employment, electricity: homes, condo: readJSON(TREND_FILES.condo), income: readJSON(TREND_FILES.income), flood: readJSON('data/context/flood.json')};
  const html = renderProvince(ctxFor('province', 'KKN', -1, docs), 'KKN');
  for (const b of TREND_BLOCKS) assert.ok(html.includes(`id="trend-${b.key}"`), b.key);
  for (const key of ['population', 'visitors', 'vehicles', 'revenue']) assert.ok(html.includes(`data-action="trend-jump" data-id="${key}"`), key);
  assert.equal((html.match(/class="provenance hint"/g) || []).length, 1);
  assert.match(text(html), /แนวโน้ม: ทะเบียนราษฎร \(CityMETER production\)/);
  assert.equal((html.match(/class="trend-source"/g) || []).length, 0, 'the module’s own source line is not drawn');
});

test('the country shows population, vehicles and businesses with a note; a unit without its flooding file shows none', () => {
  const docs = {population: popDoc(''), vehicles, companies};
  const html = renderCountry(ctxFor('country', '', -1, docs));
  assert.ok(html.includes('id="trend-population"') && html.includes('id="trend-vehicles"') && html.includes('id="trend-companies"'));
  assert.ok(!html.includes('id="trend-visitors"') && !html.includes('id="trend-revenue"'));
  assert.match(text(html), /ไม่มียอดประเทศ/);
  const {index} = load();
  const unit = index.unitsByProvince.get('KKN')[0];
  assert.ok(!renderUnit(ctxFor('unit', 'KKN', unit), unit).includes('trend-block'));
});

test('the country view asks about the country: no question of a file still says “this province” there', () => {
  let asked = 0;
  for (const f of Object.values(TREND_FILES).filter(x => typeof x === 'string' && x.endsWith('.json'))) {
    const doc = readJSON(f);
    if (!doc.areas?.TH || !doc.display?.question) continue;
    const th = questionAt(doc.display.question, 'TH'), en = questionAt(doc.display.questionEn, 'TH');
    assert.doesNotMatch(th, /จังหวัดนี้/, f);
    assert.doesNotMatch(en, /this province|registered here/, f);
    assert.equal(questionAt(doc.display.question, 'PTE'), doc.display.question, `${f}: a province keeps the file’s words`);
    asked++;
  }
  assert.ok(asked >= 10, `${asked} files`);
});

test('English: the section speaks English and years are Christian era', () => {
  const html = trendSection({population: popDoc('KKN'), visitors, vehicles, companies, revenue}, 'KKN', {lang: 'en', nameOf: a => (a === 'TH' ? 'Thailand' : 'Khon Kaen')});
  assert.match(text(html), /Over time/);
  assert.ok(!/[ก-๙]/.test(text(html).replace(/Khon Kaen/g, '')), 'no Thai left in the English section');
});

test('condominiums: registrations by year from the land department, the open year not yet, the definition under the chart, the country holds the unnamed', () => {
  const condo = readJSON(TREND_FILES.condo);
  assert.ok(validTrend(condo, 'condo-registrations'));
  assert.equal(condo.measure.kind, 'S1');
  assert.ok(!condo.measure.stock, 'a flow: years are summed, never averaged');
  assert.deepEqual(condo.areas.TH.at(-1), ['2026', null, 'not_yet'], 'the year of the latest registration read is not complete');
  // two sources, two segments: the department's page for each condominium to 2023, its monthly reports from 2024
  assert.deepEqual(condo.segments.map(g => [g.id, g.from, g.to]), [['dol-condominium-pages', '1980', '2023'], ['dol-monthly-registration-reports', '2024', '2026']]);
  assert.deepEqual(['2020', '2021', '2022', '2023', '2024', '2025'].map(y => condo.areas.TH.find(q => q[0] === y)[1]), [206, 130, 149, 186, 148, 128]);
  assert.equal(condo.source.reads.length, 3, 'the read of the pages and the two of the monthly reports');
  assert.match(condo.source.nameEn, /^Department of Lands · /, 'the source has an English name too');
  const provinces = y => Object.keys(condo.parents).reduce((n, c) => n + condo.areas[c].find(q => q[0] === y)[1], 0);
  assert.ok(condo.areas.TH.find(q => q[0] === '2020')[1] >= provinces('2020'), 'to 2023 a page can name no province: the country holds it alone');
  for (const y of ['2024', '2025']) assert.equal(condo.areas.TH.find(q => q[0] === y)[1], provinces(y), `${y}: every report row names its province`);
  assert.deepEqual(condo.areas.KKN.slice(-3), [['2024', 3, 'measured'], ['2025', 4, 'measured'], ['2026', null, 'not_yet']]);
  assert.equal(direction(condo, 'TH', {chip: 'all'}).base.start, '2024', 'a reading never crosses the change of source');
  const block = TREND_BLOCKS.find(b => b.key === 'condo');
  assert.ok(block.country, 'the country view shows it too');
  const th = text(trendBlock(block, condo, 'KKN', {}));
  assert.match(th, /จดทะเบียน = อาคารชุดที่จดทะเบียนกับกรมที่ดินในปีนั้น/);
  const en = text(trendBlock(block, condo, 'KKN', {lang: 'en', nameOf: () => 'Khon Kaen'}));
  assert.match(en, /Registered = condominiums registered with the Department of Lands/);
  assert.ok(!/[ก-๙]/.test(en), 'no Thai left in the English block');
  assert.match(trendSources({condo}, {lang: 'th'}), /กรมที่ดิน ข้อมูลอาคารชุดรายแห่ง \(ถึงปี 2566\) และรายงานการจดทะเบียนอาคารชุดรายเดือน อ่าน/);
  assert.ok(!/[ก-๙]/.test(trendSources({condo}, {country: true, lang: 'en'})), 'the English provenance part is English');
});

test('condominiums by month: the department’s monthly reports from January 2024, counted by the month of the report, with the homes in them', () => {
  const month = readJSON(TREND_FILES.condoMonth), units = readJSON(TREND_FILES.condoMonthUnits);
  assert.ok(validTrend(month, 'condo-registrations-month') && validTrend(units, 'condo-registrations-month-units'));
  const block = TREND_BLOCKS.find(b => b.key === 'condo');
  assert.deepEqual(block.variants.map(v => v.id), ['condo-registrations', 'condo-registrations-month', 'condo-registrations-month-units'], 'the yearly view stays the default');
  for (const doc of [month, units]) {
    assert.deepEqual([doc.time.start, doc.time.end, doc.areas.TH.length], ['2024-01', '2026-11', 35]);
    assert.equal(doc.direction.rule, 'monthly-12v12');
    assert.ok(Object.values(doc.areas).every(list => list.length === 35 && list.every(q => q[2] === 'measured' || q[2] === 'measured_zero')), 'a month without a registration is a measured 0, never a gap');
    for (const q of doc.areas.TH) assert.equal(q[1], Object.keys(doc.parents).reduce((n, c) => n + doc.areas[c].find(x => x[0] === q[0])[1], 0), `${q[0]}: the provinces add up to the country`);
  }
  const sum = doc => doc.areas.TH.reduce((n, q) => n + q[1], 0);
  // one registration is one (name, province, date, number): 391 rows of the reports, six printed again in a later report
  assert.deepEqual([sum(month), sum(units)], [385, 150534]);
  // a month with a row printed again counts it in its first report only, so it is below the department’s printed total
  assert.deepEqual(['2024-10', '2024-11', '2025-01', '2025-09', '2025-10'].map(m => month.areas.TH.find(q => q[0] === m)[1]), [14, 12, 11, 8, 17]);
  assert.equal(units.areas.TH.find(q => q[0] === '2025-09')[1], 2640);
  for (const doc of [month, units]) assert.match(doc.source.nameEn, /^Department of Lands · monthly condominium registration reports/);
  assert.deepEqual(month.areas.KKN.at(-1), ['2026-11', 0, 'measured_zero']);
  assert.deepEqual([month.areas.TH.at(-1)[1], units.areas.TH.at(-1)[1]], [12, 3488]);
  const th = text(trendBlock(block, month, 'BKK', {variant: 'condo-registrations-month'}));
  assert.match(th, /อาคารชุดในรายงานจดทะเบียนรายเดือน/);
  assert.match(th, /นับตามเดือนของรายงาน ไม่ใช่เดือนที่จดทะเบียน/);
  assert.match(text(trendBlock(block, units, 'BKK', {variant: 'condo-registrations-month-units'})), /ห้องชุด = จำนวนห้องที่จดทะเบียนในอาคารชุดของรายงานเดือนนั้น/);
  const html = trendBlock(block, month, 'BKK', {variant: 'condo-registrations-month', lang: 'en', nameOf: () => 'Bangkok'});
  assert.equal((html.match(/data-trend-variant=/g) || []).length, 3, 'the switch between the three views');
  assert.match(text(html), /counted by the month of the report, not the month of registration/);
  assert.ok(!/[ก-๙]/.test(text(html)), 'no Thai left in the English block');
  assert.match(trendSources({condo: month}, {lang: 'th'}), /กรมที่ดิน รายงานการจดทะเบียนอาคารชุดรายเดือน อ่าน/);
  assert.match(trendSources({condo: units}, {lang: 'en'}), /Department of Lands monthly condominium registration reports, read/);
});

test('household income: five survey rounds two years apart, no year filled in and no direction claimed', () => {
  const income = readJSON('data/trend/household-income.json');
  assert.equal(income.schema, TREND_SCHEMA);
  assert.equal(income.measure.id, 'household-income');
  assert.equal(income.measure.additive, false, 'an average is never added up');
  assert.equal(Object.keys(income.areas).length, 78);
  for (const list of Object.values(income.areas)) assert.deepEqual(list.map(q => q[0]), ['2017', '2019', '2021', '2023', '2025']);
  assert.deepEqual(income.areas.TH.map(q => q[1]), [26946, 26018, 27352, 29030, 28308]);
  assert.equal(income.direction.rule, 'none', 'a sample survey every second year: one jump is not called a trend');
  assert.equal(direction(income, 'KKN').state, 'none');
  assert.ok(income.notes.some(n => n.includes('ค่าประมาณจากการสำรวจ')));
  assert.match(income.source.nameEn, /^National Statistical Office, Household Socio-Economic Survey/);
});

test('household spending (0.17.0): the same five rounds as income, a second view of the same block', () => {
  const spending = readJSON(TREND_FILES.spending), income = readJSON(TREND_FILES.income);
  assert.deepEqual([spending.schema, spending.measure.id, spending.measure.additive, spending.direction.rule, Object.keys(spending.areas).length], [TREND_SCHEMA, 'household-spending', false, 'none', 78]);
  assert.deepEqual(spending.areas.TH.map(q => q[1]), [21437, 20742, 21616, 23695, 22420]);
  for (const [a, list] of Object.entries(spending.areas)) assert.deepEqual(list.map(q => q[0]), income.areas[a].map(q => q[0]), a);
  assert.match(spending.segments[0].definition, /ค่าเช่าที่คิดเทียบให้บ้านของตนเอง/);
  const block = TREND_BLOCKS.find(b => b.key === 'income');
  assert.deepEqual(block.variants.map(v => v.id), ['household-income', 'household-spending'], 'income stays the default view');
  const th = trendBlock(block, spending, 'PTE', {variant: 'household-spending', nameOf: () => 'ปทุมธานี'}), en = trendBlock(block, spending, 'PTE', {variant: 'household-spending', lang: 'en', nameOf: () => 'Pathum Thani'});
  assert.equal((th.match(/data-trend-variant=/g) || []).length, 2, 'the switch between income and spending');
  assert.match(text(th), /ไม่ใช่ยอดขายของร้านในจังหวัด/);
  assert.match(text(th), /เทียบรอบแรก ปี 2560/);
  assert.ok(!th.includes('data-trend-chip'), 'five rounds, no range to choose');
  assert.ok(!/[ก-๙]/.test(text(en)), 'no Thai left in the English block');
});

const measured = q => q[2] === 'measured' || q[2] === 'measured_zero';
const at = (doc, a, p, part) => doc.areas[a].find(q => q[0] === p && (!part || q[3] === part));

test('TS-66 files: the contract, the ids, the months and the places', () => {
  for (const [doc, id, start, end, places] of [[visitors, 'visitors', '2022-01', '2026-10', 77], [visitorsYear, 'visitors-year', '2019', '2026', 77],
    [motorcycles, 'vehicles-new-motorcycle', '2022-01', '2026-10', 78], [allTypes, 'vehicles-new-all', '2022-01', '2026-10', 78],
    [companies, 'companies', '2020-01', '2026-11', 78], [capital, 'companies-capital', '2020-01', '2026-11', 78]]) {
    assert.ok(validTrend(doc, id), id);
    assert.deepEqual([doc.time.start, doc.time.end, Object.keys(doc.areas).length], [start, end, places], id);
    for (const seg of doc.segments) assert.ok(seg.definitionEn && !/[฀-๿]/.test(seg.definitionEn), `${id}: an English definition`);
    assert.ok(!JSON.stringify(doc.source).includes('docs.google.com'), `${id}: no private sheet link`);
  }
  assert.deepEqual(companies.measure.parts.map(p => [p.id, p.sign]), [['new', 1], ['dissolved', -1]]);
  assert.equal(companies.measure.kind, 'S3');
});

test('TS-66 visitors: from January 2022, the latest 24 months as before, the years agree with the months', () => {
  assert.ok(Object.values(visitors.areas).every(row => row.length === 58 && row.every(measured)), 'every province every month');
  assert.equal(at(visitors, 'BKK', '2024-11')[1], 4990842);
  for (const [a, row] of Object.entries(visitorsYear.areas)) {
    for (const y of ['2022', '2023', '2024', '2025']) {
      const months = visitors.areas[a].filter(q => q[0].startsWith(y));
      assert.equal(at(visitorsYear, a, y)[1], months.reduce((s, q) => s + q[1], 0), `${a} ${y}: the year = its months`);
    }
    assert.deepEqual(row.at(-1), ['2026', null, 'not_yet'], `${a}: 2026 is not a whole year yet`);
    assert.ok(row.slice(0, -1).every(measured), a);
  }
  assert.deepEqual(['2019', '2020', '2021', '2025'].map(y => at(visitorsYear, 'BKK', y)[1]), [66966562, 23637361, 13706439, 56940639]);
  const d = direction(visitorsYear, 'PKT');
  assert.deepEqual([d.state, d.base.value, d.latest.value], ['down', 14576466, 14248853], 'Phuket 2025 against 2019');
});

test('TS-66 vehicles: motorcycles and every type, the country the sum of the provinces, every month measured', () => {
  for (const doc of [motorcycles, allTypes]) {
    const provinces = Object.keys(doc.areas).filter(a => a !== 'TH');
    doc.areas.TH.forEach((q, i) => {
      const rows = provinces.map(a => doc.areas[a][i]);
      if (rows.every(measured)) assert.equal(q[1], rows.reduce((s, r) => s + r[1], 0), `${doc.measure.id} ${q[0]}`);
      else assert.equal(q[2], 'no_data', `${doc.measure.id} ${q[0]}`);
    });
    assert.ok(doc.areas.TH.every(measured), doc.measure.id);
    assert.ok(doc.notes.some(n => /ก\.ค\. 2567 · มี\.ค\.–ต\.ค\. 2569: .*ฐานข้อมูล CityMETER/.test(n)), `${doc.measure.id}: the months from the CityMETER database are named`);
  }
  // July 2024 and March–October 2026 come from the CityMETER database (the DLT's open files lack them)
  assert.deepEqual([at(allTypes, 'TH', '2024-07'), at(motorcycles, 'TH', '2024-07')], [['2024-07', 200405, 'measured'], ['2024-07', 143966, 'measured']]);
  assert.deepEqual([at(allTypes, 'TH', '2026-10'), at(motorcycles, 'TH', '2026-10')], [['2026-10', 196315, 'measured'], ['2026-10', 139877, 'measured']]);
  for (const [a, row] of Object.entries(allTypes.areas)) {
    row.forEach((q, i) => { if (measured(q) && measured(motorcycles.areas[a][i])) assert.ok(q[1] >= motorcycles.areas[a][i][1], `${a} ${q[0]}: every type holds the motorcycles`); });
  }
  const year = (doc, y) => doc.areas.TH.filter(q => q[0].startsWith(y)).reduce((s, q) => s + q[1], 0);
  assert.deepEqual([year(motorcycles, '2025'), year(allTypes, '2025'), year(vehicles, '2025')], [1735366, 2388621, 600373]);
});

test('TS-66 businesses: parts per month, the country the sum of the provinces, the department’s published figures', () => {
  const provinces = Object.keys(companies.areas).filter(a => a !== 'TH');
  for (const part of ['new', 'dissolved']) {
    for (const q of companies.areas.TH.filter(r => r[3] === part)) {
      const rows = provinces.map(a => at(companies, a, q[0], part));
      if (rows.every(measured)) assert.equal(q[1], rows.reduce((s, r) => s + r[1], 0), `${part} ${q[0]}`);
      else assert.equal(q[2], 'no_data', `${part} ${q[0]}`);
    }
  }
  assert.deepEqual(at(companies, 'PTN', '2024-03', 'dissolved').slice(0, 3), ['2024-03', null, 'no_data'], 'a blank in the source is no_data, never 0');
  assert.deepEqual(at(companies, 'TH', '2024-03', 'dissolved').slice(0, 3), ['2024-03', null, 'no_data']);
  // April 2023: the values of 46 provinces had stood in each other's rows (corrected 2026-12-25)
  assert.deepEqual(['CBI', 'PKT', 'KSN', 'SRN'].map(a => at(companies, a, '2023-04', 'new')[1]), [511, 338, 19, 32]);
  assert.equal(at(companies, 'TH', '2023-04', 'new')[1], 6041);
  // as the Department of Business Development published them (monthly and yearly releases)
  const th = (p, part) => at(companies, 'TH', p, part)[1];
  assert.deepEqual([th('2024-12', 'new'), th('2025-01', 'new'), th('2025-11', 'new'), th('2025-12', 'new'), th('2025-12', 'dissolved'), th('2024-12', 'dissolved')],
    [4377, 8862, 5554, 5187, 6112, 6065]);
  const year = (doc, part, y) => doc.areas.TH.filter(q => q[0].startsWith(y) && (!part || q[3] === part)).reduce((s, q) => s + q[1], 0);
  assert.deepEqual([year(companies, 'new', '2025'), year(companies, 'dissolved', '2025'), year(companies, 'dissolved', '2023')], [85251, 22783, 23380]);
  assert.equal(Math.round(year(capital, null, '2025')), 264237);
});

test('TS-66 views: a block switches between its files, says when a view is loading or failed, and never loses the switch', () => {
  const block = TREND_BLOCKS.find(b => b.key === 'vehicles');
  const all = trendBlock(block, allTypes, 'KKN', {variant: 'vehicles-new-all'});
  assert.match(text(all), /ทุกประเภท รวมจักรยานยนต์/);
  assert.equal((all.match(/data-trend-variant=/g) || []).length, 3);
  assert.match(all, /data-trend-variant="vehicles-new-all" aria-pressed="true"/);
  assert.match(all, /data-trend-variant="vehicles-new" aria-pressed="false"/);
  assert.match(text(trendBlock(block, undefined, 'KKN', {variant: 'vehicles-new-motorcycle', pending: true})), /กำลังโหลด/);
  assert.match(text(trendBlock(block, undefined, 'KKN', {variant: 'vehicles-new-motorcycle'})), /โหลดมุมมองนี้ไม่สำเร็จ/);
  assert.equal(trendBlock(block, undefined, 'KKN', {}), '', 'the default view without its file is left out');
  assert.equal(trendBlock(block, motorcycles, 'KKN', {variant: 'vehicles-new'}), '', 'a file of another view is never drawn under this one');
  const visitorsBlock = trendBlock(TREND_BLOCKS.find(b => b.key === 'visitors'), visitorsYear, 'PKT', {variant: 'visitors-year'});
  assert.match(text(visitorsBlock), /ผู้เยี่ยมเยือนรายปี/);
  assert.match(text(visitorsBlock), /2562/, 'Buddhist-era years on a Thai page');
  assert.equal(trendBlock(TREND_BLOCKS.find(b => b.key === 'population'), popDoc('KKN'), 'KKN', {}).includes('data-trend-variant'), false, 'one view, no switch');
});

test('TS-66 businesses are read part by part: a sentence and a badge per part, the definition of “เลิก”, no percent of the net', () => {
  const block = TREND_BLOCKS.find(b => b.key === 'companies');
  const html = trendBlock(block, companies, 'TH', {nameOf: () => 'ประเทศไทย'});
  assert.equal((html.match(/class="trend-summary" data-part=/g) || []).length, 2);
  assert.equal((html.match(/class="trend-part-badge"/g) || []).length, 2);
  assert.equal(html.split(DISSOLVED_LINE.th).length - 1, 2, 'under the chart and in the table');
  assert.ok(!/สุทธิ \(/.test(text(html)) && !/\(สุทธิ\)/.test(text(html)), 'no sentence about the net');
  const capitalBlock = trendBlock(block, capital, 'TH', {variant: 'companies-capital', nameOf: () => 'ประเทศไทย'});
  assert.match(text(capitalBlock), /ทุนจดทะเบียนของนิติบุคคลจดใหม่รายเดือน ล้านบาท/);
  const en = trendBlock(block, companies, 'KKN', {lang: 'en', nameOf: () => 'Khon Kaen'});
  assert.ok(!/[ก-๙]/.test(text(en).replace(/Khon Kaen/g, '')), 'no Thai left in English');
  assert.match(text(en), /Dissolved = businesses/);
});

test('TS-66 sources: the provenance part names each source of the views shown', () => {
  assert.match(trendSources({vehicles: allTypes, companies}, {country: true}), /กรมการขนส่งทางบก อ่าน .* · กรมพัฒนาธุรกิจการค้า อ่าน /);
  assert.match(trendSources({vehicles}, {country: true}), /กรมการขนส่งทางบก ผ่าน thai-auto-data/);
  assert.match(trendSources({visitors: visitorsYear}, {country: false, lang: 'en'}), /Ministry of Tourism and Sports/);
});

/* ---------- TS-68 ---------- */
test('TS-68 files: the contract, the ids, the years and the places', () => {
  for (const [doc, id, start, end, country] of [[birthsDeaths, 'births-deaths', '2011', '2025', true], [moves, 'moves', '2012', '2025', false],
    [employment, 'employment', '2020', '2025', true], [homes, 'electricity-residential', '2018', '2023', true], [business, 'electricity-business', '2018', '2023', true]]) {
    assert.ok(validTrend(doc, id), id);
    assert.deepEqual([doc.time.grain, doc.time.start, doc.time.end], ['year', start, end], id);
    const provinces = Object.keys(doc.areas).filter(a => a !== 'TH');
    assert.equal(provinces.length, 77, id);
    assert.equal('TH' in doc.areas, country, `${id}: national figure`);
    assert.ok(doc.areas[provinces[0]].every(q => q[1] === null || Number.isFinite(q[1])), id);
  }
});

test('TS-68 births and deaths: DOPA’s published national totals, the country the sum of the provinces, every province every year', () => {
  const at = (a, y, part) => birthsDeaths.areas[a].find(q => q[0] === y && q[3] === part)[1];
  assert.deepEqual([at('TH', '2021', 'births'), at('TH', '2021', 'deaths'), at('TH', '2024', 'births'), at('TH', '2024', 'deaths')], [544570, 563650, 462240, 571646]);
  const provinces = Object.keys(birthsDeaths.areas).filter(a => a !== 'TH');
  for (const y of ['2011', '2019', '2025']) for (const part of ['births', 'deaths']) {
    assert.equal(provinces.reduce((sum, a) => sum + at(a, y, part), 0), at('TH', y, part), `${y} ${part}`);
  }
  assert.ok(provinces.every(a => birthsDeaths.areas[a].every(q => q[2] === 'measured')), 'no gap in births or deaths');
  const d = direction(birthsDeaths, 'TH', {chip: '10y', part: 'births'});
  assert.deepEqual([d.state, d.base.value, d.latest.value], ['down', 736352, 416574]);
});

test('TS-68 moves: no national figure, from 2012 with moves-in for 2019–2020 from the Excel tables, every year read', () => {
  for (const a of Object.keys(moves.areas)) assert.ok(moves.areas[a].every(q => q[2] === 'measured' || q[2] === 'measured_zero'), a);
  assert.match(moves.notes.join(' '), /ย้ายเข้าปี 2562–2563 นำมาจากตารางนั้น/);
  assert.equal(chipFor(moves, 'KKN', ''), '10y', 'fourteen years open on ten');
  assert.equal(chipFor(birthsDeaths, 'KKN', ''), '10y');
  assert.equal(chipFor(employment, 'KKN', ''), 'all');
  for (const part of ['in', 'out']) assert.notEqual(direction(moves, 'KKN', {chip: 'all', part}).state, 'insufficient', part);
});

test('TS-68 employment: the mean of four quarters, every year whole to 2025, an estimate; electricity: homes and businesses', () => {
  const kkn = employment.areas.KKN;
  assert.deepEqual(kkn.map(q => q[2]), ['measured', 'measured', 'measured', 'measured', 'measured', 'measured']);
  const provinces = Object.keys(employment.areas).filter(a => a !== 'TH');
  for (const y of ['2020', '2024', '2025']) {
    const sum = provinces.reduce((s, a) => s + employment.areas[a].find(q => q[0] === y)[1], 0);
    assert.equal(sum, employment.areas.TH.find(q => q[0] === y)[1], y);
  }
  assert.match(employment.notes.join(' '), /ค่าประมาณจากการสำรวจตัวอย่าง/);
  for (const doc of [homes, business]) {
    assert.ok(Object.values(doc.areas).every(pts => pts.every(q => q[2] === 'measured')), doc.measure.id);
    assert.match(doc.notes.join(' '), /ไม่รวมไฟสาธารณะ/);
  }
});

test('TS-68 blocks: births and moves read part by part, each with its own definition line; the country leaves the moves out', () => {
  const births = TREND_BLOCKS.find(b => b.key === 'births'), moveBlock = TREND_BLOCKS.find(b => b.key === 'moves');
  const b = trendBlock(births, birthsDeaths, 'KKN', {nameOf: a => (a === 'TH' ? 'ประเทศไทย' : 'ขอนแก่น')});
  assert.equal((b.match(/class="trend-summary" data-part=/g) || []).length, 2);
  assert.ok(!b.includes(DISSOLVED_LINE.th) && !b.includes(MOVES_LINE.th), 'births carry no definition line of another flow');
  const m = trendBlock(moveBlock, moves, 'KKN', {nameOf: a => (a === 'TH' ? 'ประเทศไทย' : 'ขอนแก่น')});
  assert.equal(m.split(MOVES_LINE.th).length - 1, 2, 'under the chart and in the table');
  const country = trendSection({population: popDoc(''), births: birthsDeaths, moves, employment, electricity: homes}, 'TH', {lang: 'th'});
  assert.ok(country.includes('id="trend-births"') && country.includes('id="trend-employment"') && country.includes('id="trend-electricity"'));
  assert.ok(!country.includes('id="trend-moves"'));
  assert.match(text(country), /การย้ายระหว่างจังหวัดหักกันเอง/);
  const en = trendSection({births: birthsDeaths, moves, employment, electricity: business}, 'KKN', {lang: 'en', nameOf: a => (a === 'TH' ? 'Thailand' : 'Khon Kaen')});
  assert.ok(!/[ก-๙]/.test(text(en).replace(/Khon Kaen/g, '')), 'no Thai left in English');
});

test('TS-68 sources: the provenance part names the register, the survey and the ministry', () => {
  const line = trendSources({births: birthsDeaths, employment, electricity: homes}, {country: false});
  assert.match(line, /กรมการปกครอง ผ่านสำนักงานสถิติแห่งชาติ อ่าน .* · สำนักงานสถิติแห่งชาติ การสำรวจภาวะการทำงาน · สำนักงานปลัดกระทรวงพลังงาน/);
  assert.match(trendSources({moves}, {country: false, lang: 'en'}), /Department of Provincial Administration via the National Statistical Office/);
  assert.equal(trendSources({moves}, {country: true}), '', 'the country does not show the moves');
});
