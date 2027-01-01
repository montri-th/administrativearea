#!/usr/bin/env node
/**
 * (0.15.0 · VP-07) data/lens-cards.json — the evidence this page's panels file under opportunities, obstacles and risks:
 * the country, the 77 provinces, the 928 districts and the 7,954 units (7,774 อปท. and Bangkok's 180 แขวง).
 *
 *   node scripts/build-lens-cards.mjs --family <folder holding transit and landexpropriation> [--shopping ../shoppingcenter]
 *        [--built-on YYYY-MM-DD] [--check]
 *
 * At the owner's request of 25 Dec 2026 (09:27: point out opportunities, obstacles and risks, and let the three datasets relate
 * both ways, 1 > 2 > 3 and 3 > 2 > 1; 11:40 and again 13:55: use proxies from every dataset we hold, to the full). The
 * lenses are the Location Intelligence Profile's (LDS 0.9.7): categorical evidence, no score, no gradient, no
 * probability. A card is one measured, computed, modelled or projected fact of one CityMETER dataset, filed under a lens
 * by a fixed rule written on the card (DATA_METHOD §25).
 *
 * A card is written once, at the level it is about: a unit's own cards under `PTE/M/03130301`, its district's under
 * `PTE/D/1303`, its province's under `PTE` (the province's own panel) and, shortened, under `context.PTE` (what a unit's
 * panel shows of its province). js/area-cards.js puts the three together for a unit, the nearest area first where two
 * levels say the same thing (`nearest`).
 *
 * The rules for roads, rail, decrees, firms, the projection, the districts alike, household income and flooding are the family's
 * (Shopping Center's scripts/nearby-cards.mjs, the same bytes in Commercial District), so the three pages say them alike.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath, pathToFileURL} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d = '') => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const SHOPPING = path.resolve(ROOT, opt('--shopping', '../shoppingcenter'));
const FAMILY = path.resolve(opt('--family', path.join(ROOT, '../family')));
const OUT = path.join(ROOT, 'data/lens-cards.json');
process.chdir(ROOT);
const readJSON = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const prior = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
const builtOn = opt('--built-on') || (prior ? JSON.parse(prior).builtOn : new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10));
const sha = p => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');

const {nearbyRules, aheadRules, peerRules, incomeRules, tightRules, swingRules, accessRules, livingRules, floodRules, dayTh, dayEn} = await import(pathToFileURL(path.join(SHOPPING, 'scripts/nearby-cards.mjs')).href);
const {provinceLeads, validProvinceFigures} = await import('../js/province-context.js');
const {withoutLate} = await import('./late-figures.mjs');
const {direction, trendFromPack, periodLabel} = await import('../js/shell/trend.js');
const {midPctSorted} = await import('../js/levels.js');
const {decodeIndex, decodeMetrics} = await import('../js/model.js');
const {areaOf, valueOf, levelOf} = await import('./market/decode.mjs');

/* ---------- the fixed rule (DATA_METHOD §25) ---------- */
const TENTH = 0.1, HIGH = 80, LOW = 20, TOP_LEVEL = 90, MIN_PEERS = 10;
const PLACED = 0.85;                          // a layer speaks for units only where 85 % of its records found their unit
const DRAWS = ['hotel', 'housingestate', 'school', 'hospital', 'tourism', 'temple', 'intercity', 'air'];   // what brings or holds people
const SHOPS = ['market', 'grocery', 'fuel'];
/** The day each of these layers was read, in words; the build stops when the sheet's period changes. */
const LAYER_DAY = {
  hotel: ['ตรวจ 24 ต.ค.–8 พ.ย. 2569', 'ตรวจ 24 ต.ค.–8 พ.ย. 2569', 'checked 24 Oct–8 Nov 2026'], housingestate: ['{"readOn": "2026-11-18"}', '18 พ.ย. 2569', '18 Nov 2026'],
  school: ['2026-10-31', '31 ต.ค. 2569', '31 Oct 2026'], hospital: ['2026-11-01', '1 พ.ย. 2569', '1 Nov 2026'], tourism: ['{"checkedOn": "2026-11-27", "readOn": "2026-11-27"}', '27 พ.ย. 2569', '27 Nov 2026'],
  temple: ['2026-11-28', '28 พ.ย. 2569', '28 Nov 2026'], intercity: ['checked 2026-10-30', '30 ต.ค. 2569', '30 Oct 2026'], air: ['2026-10-29', '29 ต.ค. 2569', '29 Oct 2026'],
  market: ['ทะเบียนถึง 7 พ.ย. 2569 และรอบวิจัย VR-2026-11-24 (อ่านทะเบียนทั้งแท็บ 26 พ.ย. 2569)', '26 พ.ย. 2569', '26 Nov 2026'], grocery: ['2026-10-22', '22 ต.ค. 2569', '22 Oct 2026'], fuel: ['fuel-public-source-2026-09-26', '26 ก.ย. 2569', '26 Sep 2026'],
};
const PEERS_EN = {city: 'city municipalities', town: 'town municipalities', 'subdistrict-municipality': 'subdistrict municipalities', sao: 'subdistrict administrative organisations', special: 'special local governments', pending: 'local governments under type review', khwaeng: 'khwaeng'};
const CENTRE_GROUPS = ['mall', 'community', 'outlet', 'market', 'hoststore'];
const MAX_LIST = 5;

/* ---------- inputs ---------- */
const rawIndex = readJSON('data/index.json'), index = decodeIndex(rawIndex), metrics = decodeMetrics(readJSON('data/metrics.json'), index.n);
const u = index.units;
const members = readJSON('data/context/members.json');
const nearby = readJSON('data/context/nearby-proxies.json');
const flood = readJSON('data/context/flood.json');
const ground = readJSON('data/context/ground.json');
if (ground.schema !== 'citymeter-ground/1') throw new Error('ground: schema');
const income = readJSON('data/trend/household-income.json'), spending = readJSON('data/trend/household-spending.json'), survey = readJSON('data/market/TH.json').areas;
const allFigures = readJSON('data/context/province-figures.json');
if (!validProvinceFigures(allFigures)) throw new Error('province figures: schema');
// a source two rounds late before the next round ranks no province: its figure is in no card
const {figures, leftOut} = withoutLate(allFigures, readJSON('data/freshness.json'), builtOn);
const mindex = readJSON('data/market/index.json');
const cache = new Map(), lazy = f => { if (!cache.has(f)) cache.set(f, fs.existsSync(f) ? readJSON(f) : null); return cache.get(f); };
const marketOf = code => lazy(`data/market/areas/${code}.json`), packOf = code => lazy(`data/trend/population-pack/${code}.json`), projectionOf = code => lazy(`data/trend/population-projection/${code}.json`);
const transit = readJSON(path.join(FAMILY, 'transit/data/transit.json'));

/* ---------- words ---------- */
const labels = {};
const label = (key, th, en) => { labels[key] ??= en == null ? {th} : {th, en}; return key; };
label.unit = (key, unit, unitEn) => Object.assign(labels[key], {unit, unitEn});
const num = (v, k = 0) => Number(v).toLocaleString('en-US', {minimumFractionDigits: k, maximumFractionDigits: k});
const round1 = x => Math.round(x * 10) / 10;
const HERE = label('here', 'พื้นที่นี้', 'this area'), COUNTRY = label('TH', 'ประเทศไทย', 'Thailand');
const provinceNames = new Map(index.provinces.map(p => [p.id, p]));
const provinceLabel = code => { const p = provinceNames.get(code); return label(`p:${code}`, code === 'BKK' ? p.name : `จังหวัด${p.name}`, code === 'BKK' ? p.nameEn : `${p.nameEn} Province`); };
const districts = new Map();     // 4 digits → {at, th, en}
for (const code of provinceNames.keys()) for (const [at, a] of Object.entries(marketOf(code).areas)) if (at.includes('/D/')) districts.set(at.split('/').pop(), {at, th: a.n, en: a.e});
if (districts.size !== 928) throw new Error(`${districts.size} districts`);
const districtLabel = d => { const x = districts.get(d); return label(`d:${d}`, `${x.at.startsWith('BKK/') ? 'เขต' : 'อำเภอ'}${x.th}`, x.en ? `${x.en} District` : null); };
const typeLabel = t => label(`ty:${t.id}`, t.th, PEERS_EN[t.id]);
const months12 = d => label(`m12:${d.latest.end}`, `เฉลี่ย 12 เดือนถึง ${periodLabel(d.latest.end, 'th')} เทียบ 12 เดือนก่อนหน้า`, `the mean of the 12 months to ${periodLabel(d.latest.end, 'en')} against the 12 before`);

const LENSES = [
  {id: 'opportunity', th: 'โอกาส', en: 'Opportunities', cue: 'OP', shape: 'diamond', profile: 'li.opportunity',
    hint: {th: 'หลักฐานด้านบวก: ขนาดตลาด กำลังซื้อ แหล่งคน การเข้าถึง และทิศทางที่เพิ่มขึ้น', en: 'Evidence in favor: the size of the market, spending power, what holds people, access, and what is rising'}},
  {id: 'obstacle', th: 'อุปสรรค', en: 'Obstacles', cue: 'TH', shape: 'triangle', profile: 'li.threat',
    hint: {th: 'สภาพวันนี้ที่ขวางอยู่: ร้านและศูนย์หนาแน่น กำลังซื้อหรือตลาดเล็กกว่าที่อื่น', en: 'What stands in the way today: dense shops and centres, or a smaller market and less spending power than elsewhere'}},
  {id: 'risk', th: 'ความเสี่ยง', en: 'Risks', cue: 'TH', shape: 'triangle', profile: 'li.threat',
    hint: {th: 'สิ่งที่อาจกระทบภายหลัง: น้ำท่วมในอดีต เขตที่จะเวนคืน ตัวเลขที่ลดลง และศูนย์ที่กำลังมา', en: 'What may weigh later: past floods, land under an expropriation decree, figures that are falling, and centres on the way'}},
];
const STATES = {observed: {th: 'วัดได้จากแหล่ง', en: 'observed'}, derived: {th: 'คำนวณจากค่าที่วัดได้', en: 'derived from observed'}, modelled: {th: 'แบบจำลอง', en: 'modelled'}};

/* ---------- the family's rules ---------- */
const N = nearbyRules(nearby, {label, words: {
  th: 'พื้นที่', en: 'area',
  reach: {road: {th: 'ในพื้นที่หรือริมขอบไม่เกิน 50 ม.', en: 'in the area or within 50 m of its outline'}, junction: {th: 'ในพื้นที่หรือริมขอบไม่เกิน 50 ม.', en: 'in the area or within 50 m of its outline'},
    rail: {th: 'ในพื้นที่หรือห่างขอบไม่เกิน 1 กม.', en: 'in the area or within 1 km of its outline'}, coming: {th: 'ที่ผ่านพื้นที่นี้', en: 'that crosses this area'}, zone: {th: 'ผ่านพื้นที่นี้', en: 'that crosses this area'}},
  basis: {th: 'วัดจากขอบ อปท. และแขวงของ CityMETER', en: 'measured from CityMETER’s outlines of the local governments and khwaeng'},
  inZone: {th: 'เส้นร่างผ่านพื้นที่นี้', en: 'the drafted line crosses this area'},
  districts: {th: 'อำเภอและเขต', en: 'districts'},
}});
// a road being built is said to cross the area, not to be a distance away from it
const CROSSES = label('dm:0', 'ผ่านพื้นที่นี้', 'through this area');
N.rules['road-soon'] = {...N.rules['road-soon'], th: 'ถนนใหม่ที่กำลังสร้าง{1}: {0} · {2}', en: 'A new road being built {1}: {0} · {2}'};
const AHEAD = aheadRules(projectionOf, {label, sample: 'BKK'});
STATES.projected = AHEAD.projected;
const market = {index: mindex, packOf: marketOf, areaOf};
const PEERS = peerRules(market, {label}), PEERS_P = peerRules(market, {label, level: 'P'});
const INCOME = incomeRules(income, {label}), TIGHT = tightRules(income, spending), SWING = swingRules(readJSON('data/trend/visitors-year.json'), figures, {label});   // (0.19.0) a province that lives on visitors
const FLOOD = floodRules(flood, {label});
/* How much of a 3 km circle can drive to the middle place of an area (CityMETER Road Accessibility), and how close together its people live (CityMETER Resident; it has no อปท.). A unit is compared with its own type, a district with the districts. */
const atOf = i => `${u.province[i]}/${u.kind[i]}/${u.code[i]}`, unitAt = new Map(Array.from({length: index.n}, (_, i) => [atOf(i), i])), col = k => ground.columns.indexOf(k);
const groupOf = at => (at.includes('/D/') ? 'D' : at.startsWith('BKK/S/') ? 'S' : `t${u.type[unitAt.get(at)]}`);
const groupWords = g => (g === 'D' ? {th: 'อำเภอและเขต', en: 'districts'} : g === 'S' ? {th: 'แขวง', en: 'khwaeng'} : {th: index.types[Number(g.slice(1))].th, en: PEERS_EN[index.types[Number(g.slice(1))].id]});
const AT_DISTRICT = Object.keys(ground.areas).filter(at => at.includes('/D/'));
const ACCESS = accessRules(nearby.access, [...Array.from({length: index.n}, (_, i) => [atOf(i), nearby.places[u.id[i]]?.a]).filter(([, a]) => a), ...AT_DISTRICT.filter(at => ground.areas[at][col('reach3')] != null).map(at => [at, [ground.areas[at][col('reach3')], null]])],
  {label, groupOf, groups: groupWords, words: {point: false, boundary: {th: 'ขอบเขต: วงรัศมี 3 กม. รอบทุกจุดกว้างราว 380 ม. ที่มีถนนใน{0} แล้วใช้ค่ากลาง', en: 'boundary: the circle of 3 km round every place of about 380 m with a road in {0}, the middle value taken'}}});
const LIVING = livingRules(ground.sources.resident, Object.entries(ground.areas).filter(([at]) => at.includes('/')).map(([at, r]) => [at, {people: r[col('people')], halfKm2: r[col('halfKm2')]}]), {label, groupOf, groups: groupWords});
/** The projection's rules again for a province and for the country: the same text, another boundary. */
const swap = (o, a, b) => { if (!o.th.includes(a[0]) || !o.en.includes(a[1])) throw new Error('projection basis: other words'); return {th: o.th.replace(a[0], b[0]), en: o.en.replace(a[1], b[1])}; };
const AHEAD_P = Object.fromEntries(Object.entries(AHEAD.rules).map(([id, r]) => [`p-${id}`, {...r, id: `p-${id}`, basis: swap(r.basis, ['ขอบเขตอำเภอหรือเขตที่ตั้ง', 'boundary: the district it stands in'], ['ขอบเขต: {0}', 'boundary: {0}']),
  next: {th: r.next.th.replace('นอกอำเภอ', 'นอกพื้นที่'), en: r.next.en.replace('outside the district', 'outside the area')}}]));

/* ---------- words of the rules of this page ---------- */
const sheetOn = {th: dayTh(rawIndex.metadata.builtOn || readJSON('data/metrics.json').metadata.builtOn), en: dayEn(rawIndex.metadata.builtOn || readJSON('data/metrics.json').metadata.builtOn)};
const shopOn = members.sources.shopping;
const provinceBasis = {th: `ไฟล์ตัวเลขจังหวัดของหน้านี้ (${dayTh(figures.builtOn)}) · ช่วงเวลาและแหล่งของแต่ละตัวเลขอยู่ใน «จังหวัดนี้เทียบ 77 จังหวัด» · ขอบเขต: ทั้งจังหวัด`, en: `this page’s province figures (${dayEn(figures.builtOn)}); each figure’s period and source are in “This province among the 77 provinces”; boundary: the whole province`};
const layerBasis = {th: `ชีตวิจัย Administrative area (${sheetOn.th}) · {2} · นับจุดที่อยู่ในขอบของหน่วยและห่างขอบราว 30 ม. ขึ้นไป`, en: `research sheet “Administrative area” (${sheetOn.en}); {2}; points inside the unit’s outline and about 30 m or more from it`};
const layerWhen = {th: `ข้อที่หน้านี้แสดงใน «เด่นเรื่อง»: จำนวนอยู่ใน 10% แรกของหน่วยชนิดเดียวกันที่มีระเบียน (อย่างน้อย ${MIN_PEERS} หน่วย) เฉพาะชั้นที่วางตำแหน่งได้ตั้งแต่ ${100 * PLACED}% ของระเบียน ไม่เกิน ${MAX_LIST} ชั้น`, en: `what this page shows under “Stands out for”: a count in the first tenth of the units of its type with a record (${MIN_PEERS} units at least), only from layers that placed ${100 * PLACED}% of their records or more; ${MAX_LIST} layers at most`};
const peersNext = {th: 'สำหรับธุรกิจหมวดเดียวกันคือคู่แข่งที่กระจุกตัว สำหรับหมวดอื่นคือแรงดึงคนเข้าพื้นที่ ตรวจว่าธุรกิจของเราอยู่ฝั่งไหน', en: 'For a business of the same kind this is clustered competition, for another kind a draw into the area: check which side yours is on'};
const provinceNext = {th: 'เป็นตัวเลขของทั้งจังหวัด ไม่ใช่ของพื้นที่นี้ รายได้ครัวเรือนเป็นค่าประมาณจากการสำรวจ สัญญาณกำลังซื้ออื่นเป็นตัวชี้วัดแทน ไม่ใช่รายได้ของลูกค้าหรือยอดขาย', en: 'These describe the whole province, not this area; household income is a survey estimate, the other spending-power signals are proxies, not customers’ income or sales'};
// (0.17.0) what households spend: the survey's average spending × 12 × its households, for the country and each province
const surveyRead = income.source.retrievedAt.slice(0, 10), nation = {hhMkt: spending.areas.TH.at(-1)[1] * 12 * survey.TH.w.hh / 1e6};
const SES = {th: `การสำรวจภาวะเศรษฐกิจและสังคมของครัวเรือน สำนักงานสถิติแห่งชาติ ปี ${Number(spending.areas.TH.at(-1)[0]) + 543} (อ่าน ${dayTh(surveyRead)})`, en: `Household Socio-Economic Survey, National Statistical Office, ${spending.areas.TH.at(-1)[0]} (read ${dayEn(surveyRead)})`};
const spendBasis = {th: `${SES.th} · รายจ่ายเฉลี่ยต่อครัวเรือน × 12 เดือน × จำนวนครัวเรือน · ค่าประมาณจากการสำรวจ ทุกหมวด รวมค่าเช่าที่คิดเทียบให้บ้านของตนเอง · ขอบเขต: ทั้งจังหวัด`, en: `${SES.en}: the average spending of a household × 12 months × the number of households; a survey estimate of every kind of spending, with the rent an owned home would cost; boundary: the whole province`};
const powerNext = {th: 'รายได้ครัวเรือนเป็นค่าประมาณจากการสำรวจ ตัวเลขอื่นเป็นตัวชี้วัดแทนที่หารด้วยคนในทะเบียน จังหวัดที่คนอยู่จริงมากกว่าทะเบียนอ่านได้สูงกว่าจริง ตรวจกับราคาที่ลูกค้าเป้าหมายจ่ายจริง', en: 'Household income is a survey estimate; the others are proxies divided by registered people, so a province where more people live than are registered reads higher than it is: check them against what the target customers really pay'};
const topWhen = (th, en, end) => ({th: `ตัวเลขในกลุ่ม «${th}» ที่อันดับอยู่ใน 10% ${end ? 'แรก' : 'ท้าย'}ของจังหวัดที่มีค่า ไม่เกิน ${MAX_LIST} ตัว`, en: `figures of “${en}” ranked in the ${end ? 'first' : 'last'} tenth of the provinces with a value; ${MAX_LIST} at most`});
const groupName = id => figures.groups.find(g => g.id === id);
const [SIZE, POWER, PEOPLE, RETAIL] = ['size', 'power', 'people', 'retail'].map(groupName);
const districtBasis = {th: 'ทะเบียนราษฎรรายเดือน กรมการปกครอง ผ่าน CityMETER · ขอบเขตอำเภอหรือเขตที่หน่วยนี้สังกัด · นับตามทะเบียนบ้าน ไม่ใช่คนที่อยู่จริง', en: 'monthly civil registration, Department of Provincial Administration, through CityMETER; boundary: the district the unit belongs to; people registered there, not people living there'};
const trendRule = dir => ({th: `${dir > 0 ? 'เพิ่มขึ้น' : 'ลดลง'}เกิน 2% ตามกติกาแนวโน้มของหน้า: 12 เดือนล่าสุดเทียบ 12 เดือนก่อนหน้า`, en: `${dir > 0 ? 'up' : 'down'} by more than 2% under the page’s trend rule: the latest 12 months against the 12 before`});
const priceBasis = {
  th: `ชุดอ่านตลาดของหน้านี้ (${dayTh(mindex.builtOn)}): ห้องชุด ราคาประเมินกรมธนารักษ์ ${mindex.price.cm.asOf.replace(/\d{4}/g, y => Number(y) + 543)} · ที่พัก ราคาที่แหล่งบันทึก ไม่ทราบช่วงเวลา · โรงเรียน ปี ${Number(mindex.price.ps.asOf) + 543} · สำนักงาน ค่าเช่าที่ประกาศ ปี ${Number(mindex.price.or.asOf) + 543} · ขอบเขต: {0}`,
  en: `this page’s market packs (${dayEn(mindex.builtOn)}): condominiums, Treasury appraisals ${mindex.price.cm.asOf} · lodging, prices a source recorded, their period unknown · schools, ${mindex.price.ps.asOf} · offices, asking rents, ${mindex.price.or.asOf}; boundary: {0}`};
const priceWhen = top => ({th: `มีราคาหรือสัดส่วนอย่างน้อย 2 ด้านอยู่ในหนึ่งในห้า${top ? 'บนสุด' : 'ล่างสุด'}ของพื้นที่ระดับเดียวกันที่มีข้อมูล`, en: `two kinds of price or share at least in the ${top ? 'top' : 'bottom'} fifth of the areas of the same level with data`});
const shoppingBasis = {th: `ทะเบียนศูนย์การค้าของ CityMETER ${dayTh(shopOn.asOf)} (Shopping Center ${shopOn.release}) · นับในหน่วยที่ขอบครอบจุดของสถานที่`, en: `CityMETER’s shopping centre register, ${dayEn(shopOn.asOf)} (Shopping Center ${shopOn.release}); counted in the unit whose outline holds the place’s point`};
const plannedNext = {th: 'แผนโครงการไม่เท่ากับเปิดจริง ตรวจสถานะก่อสร้าง กำหนดเปิด และขนาดของโครงการ · ศูนย์ใหม่เพิ่มคนเข้าพื้นที่และเพิ่มคู่แข่งพร้อมกัน · ทะเบียนมีโครงการที่กำลังจะเปิดเพียงไม่กี่แห่ง การไม่พบจึงไม่ได้แปลว่าไม่มี', en: 'A plan is not an opening: check construction, the opening date and the size; a new centre brings people and competition at once; the register holds only a few planned projects, so finding none does not mean there are none'};
const railBasis = {th: `CityMETER Transit ${dayTh(nearby.rail.asOf)} จากรายงานความคืบหน้าของโครงการ · นับสถานีตามจังหวัดของแหล่ง`, en: `CityMETER Transit, ${dayEn(nearby.rail.asOf)}, from the projects’ own progress reports; stations by the source’s province`};
const landBasis = {th: `CityMETER Land Expropriation ${dayTh(nearby.land.asOf)} · พระราชกฤษฎีกาในราชกิจจานุเบกษา · เส้นเป็นร่างเพื่อการตรวจ ไม่ใช่แนวเขตตามกฎหมาย`, en: `CityMETER Land Expropriation, ${dayEn(nearby.land.asOf)}: decrees in the Royal Gazette; the lines are drafts for checking, not legal boundaries`};


const RULES = [
  // the country: where in it
  {id: 'th-market', lens: 'opportunity', state: 'derived', args: ['label'], th: 'จังหวัดที่ครัวเรือนใช้จ่ายรวมกันมากที่สุดต่อปี และส่วนแบ่งของทั้งประเทศ: {0}', en: 'Provinces whose households spend most in a year, and their share of the country: {0}', basis: spendBasis,
    when: {th: `รายจ่ายรวมมากที่สุด ${MAX_LIST} จังหวัด ทั้งประเทศราว ${num(nation.hhMkt / 1e6, 2)} ล้านล้านบาทต่อปี`, en: `the ${MAX_LIST} largest totals; about ${num(nation.hhMkt / 1e6, 2)} trillion baht a year in the whole country`},
    next: {th: 'เป็นรายจ่ายของครัวเรือนที่อยู่ในจังหวัด ทุกหมวด ไม่ใช่ยอดขายของร้าน และไม่รวมผู้มาเยือน ดูว่าหมวดของเราเป็นส่วนเท่าไรของรายจ่าย และคู่แข่งถืออยู่เท่าไร', en: 'What the households living there spend on everything, not the sales of shops, and without visitors: see what share your category takes and how much of it competitors already hold'}},
  {id: 'th-income-up', lens: 'opportunity', state: 'derived', args: ['label'], th: 'จังหวัดที่รายได้เฉลี่ยของครัวเรือนเพิ่มมากที่สุดตั้งแต่ปี 2560 และสูงกว่ารอบก่อน: {0}', en: 'Provinces where average household income rose most since 2017 and is above the round before: {0}',
    basis: INCOME.rules['inc-up'].basis, when: {th: `${INCOME.rules['inc-up'].when.th} · เรียงจากเพิ่มมาก ไม่เกิน ${MAX_LIST} จังหวัด`, en: `${INCOME.rules['inc-up'].when.en}; the largest rises first, ${MAX_LIST} at most`}, next: INCOME.rules['inc-up'].next},
  {id: 'th-ahead-up', lens: 'opportunity', state: 'projected', args: ['label'], th: 'จังหวัดที่คนในทะเบียนคาดว่าเพิ่มมากที่สุดใน 5 ปี: {0}', en: 'Provinces whose registered people are projected to grow most in five years: {0}',
    basis: AHEAD_P['p-ahead-up'].basis, when: {th: `${AHEAD_P['p-ahead-up'].when.th} · เรียงจากเพิ่มมาก ไม่เกิน ${MAX_LIST} จังหวัด`, en: `${AHEAD_P['p-ahead-up'].when.en}; the largest rises first, ${MAX_LIST} at most`}, next: AHEAD_P['p-ahead-up'].next},
  // a province's own figures
  {id: 'lead-size', lens: 'opportunity', state: 'derived', args: ['label', 'label'], th: 'ขนาดตลาดของ{0}อยู่ใน 10% แรกของ 77 จังหวัด: {1}', en: 'The size of the market in {0} is in the first tenth of the 77 provinces: {1}', basis: provinceBasis, when: topWhen(SIZE.th, SIZE.en, true),
    next: {th: 'เป็นยอดรวมทั้งจังหวัด ดูว่าตลาดกระจุกอยู่ใน อปท. หรืออำเภอใด และหักส่วนที่คู่แข่งถืออยู่แล้ว', en: 'Totals of the whole province: see which local governments or districts hold the market, and what competitors already have'}},
  {id: 'lead-power', lens: 'opportunity', state: 'derived', args: ['label', 'label'], th: 'สัญญาณกำลังซื้อของ{0}อยู่ใน 10% แรกของ 77 จังหวัด: {1}', en: 'Spending-power signals of {0} are in the first tenth of the 77 provinces: {1}', basis: provinceBasis, when: topWhen(POWER.th, POWER.en, true), next: powerNext},
  {id: 'lead-people', lens: 'opportunity', state: 'derived', args: ['label', 'label'], th: 'คนใน{0}มีลักษณะเด่นใน 10% แรกของ 77 จังหวัด: {1}', en: 'Who is in {0}, in the first tenth of the 77 provinces: {1}', basis: provinceBasis, when: topWhen(PEOPLE.th, PEOPLE.en, true),
    next: {th: 'บอกว่ากลุ่มคนใดหนากว่าที่อื่น ไม่ได้บอกจำนวนลูกค้า เลือกสินค้า เวลาเปิด และช่องทางให้ตรงกลุ่มก่อน', en: 'It says which people are thicker here than elsewhere, not how many customers: match the offer, the hours and the channel to them first'}},
  // a unit's own ground
  {id: 'draws', lens: 'opportunity', state: 'observed', args: ['label', 'list', 'label'], th: 'แหล่งคนในพื้นที่ที่มีมากใน 10% แรกของ{0}ทั่วประเทศ: {1}', en: 'What holds people here, in the first tenth of the country’s {0}: {1}', basis: layerBasis, when: layerWhen,
    next: {th: 'เป็นจำนวนสถานที่ ไม่ใช่จำนวนคน ตรวจขนาดของแต่ละแห่ง เวลาที่คนเข้าออก และทางเดินจากที่เหล่านั้นถึงร้าน', en: 'These are places, not people: check the size of each, the hours people come and go, and the way from them to the shop'}},
  {id: 'rail-in', lens: 'opportunity', state: 'observed', args: ['int', 'label'], th: 'มีสถานีรถไฟฟ้าที่เปิดแล้วในพื้นที่ {0} สถานี: {1}', en: '{0} rail stations in service in this area: {1}',
    basis: {th: `CityMETER Transit ${dayTh(nearby.rail.asOf)} จากรายชื่อสถานีปัจจุบันของผู้ให้บริการ · จุดสถานีอยู่ในขอบของหน่วย · สถานีของสองสายนับสองครั้ง`, en: `CityMETER Transit, ${dayEn(nearby.rail.asOf)}, from the operators’ current station lists; the station’s point is inside the outline; a station of two lines counts twice`},
    when: {th: 'มีสถานีที่เปิดให้บริการอย่างน้อย 1 สถานีในขอบของหน่วย', en: 'at least one station in service inside the outline'},
    next: {th: 'ตรวจทางเดินจากสถานีถึงที่ตั้ง และจำนวนผู้โดยสารของสถานีใน CityMETER Transit', en: 'Check the walk from the station to the site, and the station’s ridership in CityMETER Transit'}},
  N.rules['rail-soon'],
  LIVING.rules['live-tight'],
  ACCESS.rules['drive-high'],
  N.rules['road-high'],
  N.rules['junction-high'],
  N.rules['road-up'],
  N.rules['road-soon'],
  {id: 'p-rail', lens: 'opportunity', state: 'observed', args: ['label', 'list'], th: 'สถานีรางที่กำลังสร้างใน{0}: {1}', en: 'Rail stations being built in {0}: {1}', basis: railBasis,
    when: {th: 'มีสถานีของสายที่กำลังก่อสร้างในพื้นที่', en: 'a station of a line under construction in the area'},
    next: {th: 'กำหนดเปิดเป็นเป้าหมายของโครงการ ดูความคืบหน้าและตำแหน่งสถานีใน CityMETER Transit ก่อนจองที่', en: 'An opening is the project’s target: see the progress and the station sites in CityMETER Transit before taking a site'}},
  {id: 'p-road', lens: 'opportunity', state: 'observed', args: ['label', 'int', 'label'], th: 'ถนนใหม่ที่กำลังสร้างใน{0} {1} สาย: {2}', en: 'New roads being built in {0}, {1}: {2}', basis: landBasis,
    when: {th: 'ถนนตามพระราชกฤษฎีกาที่มีรายงานว่ากำลังสร้างหรือแผนที่เห็นงานก่อสร้าง และเส้นร่างผ่านพื้นที่', en: 'a road under a decree that is reported or mapped as being built, whose drafted line crosses the area'},
    next: {th: 'ดูแนวและกำหนดที่ควรเผื่อใน CityMETER Land Expropriation ทางใหม่ย้ายรถและย้ายทำเลที่ดี ไม่ใช่เพิ่มทุกที่', en: 'See the line and the time to allow in CityMETER Land Expropriation: a new road moves traffic and moves the good sites, it does not lift every place'}},
  {id: 'price-high', lens: 'opportunity', state: 'derived', args: ['label', 'label'], th: 'ราคาที่บันทึกใน{0}อยู่ในหนึ่งในห้าบนสุด: {1}', en: 'Prices on record in {0} are in the top fifth: {1}', basis: priceBasis, when: priceWhen(true),
    next: {th: 'เป็นราคาของสถานที่ ไม่ใช่รายได้ของคน และมักมาพร้อมค่าเช่าพื้นที่สูง ตรวจกับยอดซื้อต่อบิลของร้านระดับเดียวกันในพื้นที่', en: 'These are prices of places, not incomes, and they tend to come with high rents: check them against the bill size of shops at the same level here'}},
  INCOME.rules['inc-up'],
  {id: 'dist-pop-up', lens: 'opportunity', state: 'observed', args: ['label', 'pct', 'label', 'int', 'int'], th: 'คนในทะเบียนของ{0}เพิ่มขึ้น {1} ({2}: {3} → {4} คน)', en: 'Registered population of {0}: up {1} ({2}: {3} → {4})', basis: districtBasis, when: trendRule(1),
    next: {th: 'ดูกราฟคนในทะเบียนของจังหวัด และตรวจว่าเพิ่มจากบ้านใหม่หรือจากการย้ายทะเบียน', en: 'See the province’s population chart, and check whether the rise is new homes or moved registrations'}},
  AHEAD_P['p-ahead-up'], AHEAD_P['p-ahead-work-up'],
  AHEAD.rules['ahead-up'], AHEAD.rules['ahead-work-up'],
  PEERS_P.rules['p-few'],
  PEERS.rules['peers-few'],
  N.rules['biz-dense'],
  N.rules['biz-up'],
  {id: 'top-shops', lens: 'opportunity', state: 'observed', args: ['label', 'list', 'label'], th: 'ร้านและตลาดในพื้นที่ที่มีมากใน 10% แรกของ{0}ทั่วประเทศ: {1}', en: 'Shops and markets here, in the first tenth of the country’s {0}: {1}', basis: layerBasis, when: layerWhen, next: peersNext},
  {id: 'prov-lead', lens: 'opportunity', state: 'derived', args: ['label', 'label'], th: '{0}อยู่ใน 10% แรกของ 77 จังหวัด: {1}', en: '{0} is in the first tenth of the 77 provinces: {1}', basis: provinceBasis,
    when: {th: 'ตัวเลขที่ไฟล์จังหวัดตั้งให้เป็นตัวนำได้ และอันดับอยู่ใน 10% แรกของจังหวัดที่มีค่า ไม่เกิน 4 ตัว', en: 'figures the province file allows to lead, ranked in the first tenth of the provinces with a value; four at most'}, next: provinceNext},
  {id: 'prov-up', lens: 'opportunity', state: 'derived', args: ['label', 'label'], th: 'ทิศทางของ{0}เทียบปีก่อนอยู่ใน 10% แรกของจังหวัด: {1}', en: 'The direction of {0} against the year before is in the first tenth of the provinces: {1}', basis: provinceBasis,
    when: {th: 'ตัวเลขกลุ่ม «ทิศทางเทียบปีก่อน» ที่เป็นร้อยละ มีค่าบวก และอันดับอยู่ใน 10% แรกของจังหวัดที่มีค่า', en: 'percentage figures of “The direction against the year before” that are positive and rank in the first tenth of the provinces with a value'},
    next: {th: 'เป็นการเปลี่ยนแปลงหนึ่งปีของทั้งจังหวัด ดูหลายปีในส่วนแนวโน้มของหน้าจังหวัดก่อนสรุป', en: 'A one-year change of the whole province: read several years in the trends of the province’s panel before concluding'}},

  {id: 'ctr-high', lens: 'obstacle', state: 'observed', args: ['int', 'label'], th: 'ศูนย์การค้า ตลาด และไฮเปอร์มาร์เก็ตในพื้นที่ {0} แห่ง มากอยู่ในหนึ่งในห้าบนสุดของ{1}ที่มีอย่างน้อยหนึ่งแห่ง', en: '{0} shopping centres, markets and hypermarkets in this area, in the top fifth of the {1} that hold any', basis: shoppingBasis,
    when: {th: `ศูนย์การค้า คอมมูนิตี้มอลล์ เอาท์เล็ต ตลาด และไฮเปอร์หรือซูเปอร์มาร์เก็ตที่มีร้านเช่า รวมกันอยู่ในหนึ่งในห้าบนสุดของหน่วยชนิดเดียวกันที่มีอย่างน้อยหนึ่งแห่ง (อย่างน้อย ${MIN_PEERS} หน่วย)`, en: `shopping centres, community malls, outlets, markets and hyper- or supermarkets with shops together, in the top fifth of the units of the same type that hold any (${MIN_PEERS} units at least)`},
    next: {th: 'แยกคู่แข่งโดยตรงออกจากตัวหนุนที่ทำให้พื้นที่เป็นจุดหมาย ตามประเภท ขนาด และกลุ่มลูกค้าของแต่ละแห่ง รายชื่ออยู่ใน «ย่านการค้าและศูนย์การค้าในพื้นที่นี้»', en: 'Tell direct competitors from the places that make the area a destination, by each one’s type, size and customers: they are listed under “Neighbourhoods and shopping centres here”'}},
  LIVING.rules['live-spread'],
  ACCESS.rules['drive-low'],
  ACCESS.rules['one-way'],
  {id: 'price-low', lens: 'obstacle', state: 'derived', args: ['label', 'label'], th: 'ราคาที่บันทึกใน{0}อยู่ในหนึ่งในห้าล่างสุด: {1}', en: 'Prices on record in {0} are in the bottom fifth: {1}', basis: priceBasis, when: priceWhen(false),
    next: {th: 'ราคาต่ำอาจแปลว่าต้นทุนพื้นที่ต่ำด้วย ตรวจราคาขายที่ลูกค้าเป้าหมายจ่ายจริง และรูปแบบร้านที่ใช้ปริมาณแทนราคา', en: 'Low prices can also mean low site costs: check what the target customers really pay, and formats that work on volume'}},
  {id: 'low-power', lens: 'obstacle', state: 'derived', args: ['label', 'label'], th: 'สัญญาณกำลังซื้อของ{0}อยู่ใน 10% ท้ายของ 77 จังหวัด: {1}', en: 'Spending-power signals of {0} are in the last tenth of the 77 provinces: {1}', basis: provinceBasis, when: topWhen(POWER.th, POWER.en, false), next: powerNext},
  {id: 'low-size', lens: 'obstacle', state: 'derived', args: ['label', 'label'], th: 'ขนาดตลาดของ{0}อยู่ใน 10% ท้ายของ 77 จังหวัด: {1}', en: 'The size of the market in {0} is in the last tenth of the 77 provinces: {1}', basis: provinceBasis, when: topWhen(SIZE.th, SIZE.en, false),
    next: {th: 'ตลาดเล็กรับสาขาได้น้อย ตรวจว่าทั้งจังหวัดพึ่งเมืองเดียวหรือไม่ และเลือกขนาดร้านกับรอบส่งของให้พอดี', en: 'A small market holds few branches: check whether the province leans on one town, and fit the store size and the deliveries to it'}},
  TIGHT.rules.tight,
  {id: 'dense-retail', lens: 'obstacle', state: 'derived', args: ['label', 'label'], th: 'ร้านและบริการต่อคนในทะเบียนแสนคนของ{0}อยู่ใน 10% แรกของ 77 จังหวัด: {1}', en: 'Shops and services per 100,000 registered people in {0} are in the first tenth of the 77 provinces: {1}', basis: provinceBasis, when: topWhen(RETAIL.th, RETAIL.en, true),
    next: {th: 'หนาแน่นแปลว่าแข่งขันสูง และอาจแปลว่ามีผู้มาเยือนหรือคนนอกทะเบียนมาใช้ ดูผู้เยี่ยมเยือนต่อคนในทะเบียนคู่กัน', en: 'Dense means competition, and it can mean visitors or people registered elsewhere use them: read it with the visits per registered person'}},
  PEERS_P.rules['p-many'],
  PEERS.rules['peers-many'],
  N.rules['biz-thin'],

  SWING.rules['visit-swing'],
  FLOOD.rules['flood-seen'],
  {id: 'th-flood', lens: 'risk', state: 'derived', args: ['label'], th: 'จังหวัดที่ดาวเทียมพบน้ำท่วมเป็นสัดส่วนของพื้นที่มากที่สุด เฉลี่ยต่อปี 2554–2567: {0}', en: 'Provinces with the largest share of their area seen under water by satellites, mean of 2011–2024: {0}',
    basis: {th: FLOOD.rules['flood-seen'].basis.th.replace('{0}', 'ทั้งจังหวัด'), en: FLOOD.rules['flood-seen'].basis.en.replace('{0}', 'the whole province')}, when: {th: `สัดส่วนเฉลี่ย 14 ปีสูงสุด ${MAX_LIST} จังหวัด`, en: `the ${MAX_LIST} provinces with the largest 14-year mean`}, next: FLOOD.rules['flood-seen'].next},
  N.rules.zone,
  {id: 'p-zone', lens: 'risk', state: 'derived', args: ['label', 'int', 'label'], th: 'เขตที่ดินที่จะเวนคืนซึ่งยังมีผลใน{0} {1} ฉบับ: {2}', en: 'Expropriation decrees in term in {0}, {1}: {2}', basis: landBasis,
    when: {th: `พระราชกฤษฎีกาที่ยังไม่หมดอายุ (${num(nearby.land.inTerm)} ฉบับทั่วประเทศ) และเส้นร่างผ่านพื้นที่`, en: `a decree whose term has not run out (${num(nearby.land.inTerm)} in the country) whose drafted line crosses the area`}, next: N.rules.zone.next},
  N.rules['road-down'],
  {id: 'th-income-down', lens: 'risk', state: 'derived', args: ['label'], th: 'จังหวัดที่รายได้เฉลี่ยของครัวเรือนต่ำกว่าทั้งปี 2560 และรอบก่อน: {0}', en: 'Provinces where average household income is below both 2017 and the round before: {0}',
    basis: INCOME.rules['inc-down'].basis, when: INCOME.rules['inc-down'].when, next: INCOME.rules['inc-down'].next},
  INCOME.rules['inc-down'],
  {id: 'dist-pop-down', lens: 'risk', state: 'observed', args: ['label', 'pct', 'label', 'int', 'int'], th: 'คนในทะเบียนของ{0}ลดลง {1} ({2}: {3} → {4} คน)', en: 'Registered population of {0}: down {1} ({2}: {3} → {4})', basis: districtBasis, when: trendRule(-1),
    next: {th: 'ดูกราฟคนในทะเบียนของจังหวัด และตรวจว่าคนย้ายไปที่ใดหรือกลุ่มอายุใดที่ลด', en: 'See the province’s population chart, and check where people moved or which ages fell'}},
  {id: 'dist-work-down', lens: 'risk', state: 'observed', args: ['label', 'pct', 'label', 'int', 'int'], th: 'คนวัย 15–59 ปีในทะเบียนของ{0}ลดลง {1} ({2}: {3} → {4} คน)', en: 'Registered people aged 15–59 in {0}: down {1} ({2}: {3} → {4})', basis: districtBasis, when: trendRule(-1),
    next: {th: 'คนวัยทำงานในทะเบียนลดไม่ได้แปลว่าคนทำงานในพื้นที่ลด ตรวจกับจำนวนผู้มีงานทำของจังหวัดและที่ทำงานในพื้นที่', en: 'Fewer registered working-age people does not mean fewer workers here: check against the province’s employment and the workplaces here'}},
  {id: 'th-ahead-down', lens: 'risk', state: 'projected', args: ['label'], th: 'จังหวัดที่คนในทะเบียนคาดว่าลดมากที่สุดใน 5 ปี: {0}', en: 'Provinces whose registered people are projected to fall most in five years: {0}',
    basis: AHEAD_P['p-ahead-down'].basis, when: {th: `${AHEAD_P['p-ahead-down'].when.th} · เรียงจากลดมาก ไม่เกิน ${MAX_LIST} จังหวัด`, en: `${AHEAD_P['p-ahead-down'].when.en}; the largest falls first, ${MAX_LIST} at most`}, next: AHEAD_P['p-ahead-down'].next},
  AHEAD_P['p-ahead-down'], AHEAD_P['p-ahead-work-down'],
  AHEAD.rules['ahead-down'], AHEAD.rules['ahead-work-down'],
  N.rules['biz-down'],
  N.rules['biz-closed'],
  {id: 'close-rate', lens: 'risk', state: 'derived', args: ['label', 'int', 'int'], th: 'นิติบุคคลใน{0}เลิก {1} รายต่อจดใหม่ 100 ราย มากอันดับ {2} จาก 77 จังหวัด', en: 'In {0}, {1} businesses were dissolved for every 100 registered, rank {2} of the 77 provinces', basis: provinceBasis,
    when: {th: 'อัตราเลิกต่อจดใหม่ 12 เดือนอยู่ใน 10% แรกของจังหวัด', en: 'the 12-month ratio of dissolutions to registrations is in the first tenth of the provinces'},
    next: {th: 'การจดทะเบียนเลิกอาจตามหลังการปิดจริงหลายเดือน ดูประเภทธุรกิจที่เลิกใน CityMETER Company', en: 'A dissolution can follow the real closing by months: see which kinds of business in CityMETER Company'}},
  {id: 'planned', lens: 'risk', state: 'observed', args: ['label', 'int', 'label'], th: 'ศูนย์ที่ทะเบียนระบุว่ากำลังจะเปิดใน{0} {1} แห่ง: {2}', en: 'Planned shopping centres in {0}, {1} in the register: {2}', basis: shoppingBasis,
    when: {th: 'มีศูนย์การค้า คอมมูนิตี้มอลล์ หรือเอาท์เล็ตสถานะกำลังจะเปิดอย่างน้อย 1 แห่ง', en: 'at least one shopping centre, community mall or outlet with the status planned'}, next: plannedNext},
  {id: 'prov-down', lens: 'risk', state: 'derived', args: ['label', 'label'], th: 'ทิศทางของ{0}เทียบปีก่อนอยู่ใน 10% ท้ายของจังหวัด: {1}', en: 'The direction of {0} against the year before is in the last tenth of the provinces: {1}', basis: provinceBasis,
    when: {th: 'ตัวเลขกลุ่ม «ทิศทางเทียบปีก่อน» ที่เป็นร้อยละ มีค่าลบ และอันดับอยู่ใน 10% ท้ายของจังหวัดที่มีค่า', en: 'percentage figures of “The direction against the year before” that are negative and rank in the last tenth of the provinces with a value'},
    next: {th: 'เป็นการเปลี่ยนแปลงหนึ่งปีของทั้งจังหวัด ดูหลายปีในส่วนแนวโน้มของหน้าจังหวัดก่อนสรุป', en: 'A one-year change of the whole province: read several years in the trends of the province’s panel before concluding'}},
];

const RULE = Object.fromEntries(RULES.map(r => [r.id, r])), ORDER = new Map(RULES.map((r, i) => [r.id, i]));
if (ORDER.size !== RULES.length) throw new Error('two rules share an id');
const inOrder = cards => cards.sort((a, b) => ORDER.get(a[0]) - ORDER.get(b[0]));

/* ---------- a province ---------- */
const DIGITS = {int: 0, d1: 1, d2: 2, pct: 1, spct: 1, spct2: 2, sd1: 1}, SIGNED = new Set(['spct', 'spct2', 'sd1']);
/** A value with its unit; a name that already says “per person” is not told twice. */
const unitOf = (m, en) => { const unit = en ? m.unitEn : m.unit, said = nameOf(m, en); return m.group === 'retail' || (en ? / per /.test(said) : /ต่อ/.test(said)) ? unit.split(en ? /\s?\bper / : 'ต่อ')[0] : unit; };
const figText = (m, v, en) => { const k = DIGITS[m.fmt] ?? 0, unit = unitOf(m, en); return `${v < 0 ? '−' : SIGNED.has(m.fmt) ? '+' : ''}${num(Math.abs(v), k)}${unit === '%' ? '%' : unit ? ` ${unit}` : ''}`; };
const nameOf = (m, en) => { const n = en ? m.short?.en || m.en : m.short?.th || m.th; return m.group === 'retail' ? n.replace(en ? / per 100,000 people$/ : /ต่อคนแสนคน$/, '') : n; };
/** Figures that never stand in a list of first or last ranks: vehicles count where they are registered, often where the lender is, one large company moves the capital, and the change of income and what is left after spending have cards of their own. */
const NEVER = new Set(['cars', 'carStock', 'bevShare', 'coCap', 'hhIncChg', 'hhExpShare']);
const bottomRank = v => v[3] - v[2] - v[4] + 2;                // how many provinces read lower, and one: ties stand together
function provinceCards(code) {
  const row = figures.provinces[code], name = provinceLabel(code), out = [], context = [];
  const inGroup = id => figures.measures.filter(m => m.group === id && !NEVER.has(m.id)).map(m => ({m, v: row[m.id]})).filter(x => Array.isArray(x.v));
  const list = (xs, rankOf, key, en) => xs.slice(0, MAX_LIST).map(({m, v}) => `${nameOf(m, en)} ${figText(m, v[0], en)} (${en ? 'rank' : 'อันดับ'} ${rankOf(v)}${key === 'low' ? (en ? ' from the last' : ' จากท้าย') : ''})`).join(' · ');
  const push = (rule, group, low) => {
    const rankOf = low ? bottomRank : v => v[2];
    const xs = inGroup(group).filter(x => rankOf(x.v) / x.v[3] <= TENTH).sort((a, b) => rankOf(a.v) - rankOf(b.v));
    if (xs.length) out.push([rule, name, label(`${rule}:${code}`, list(xs, rankOf, low ? 'low' : '', false), list(xs, rankOf, low ? 'low' : '', true))]);
  };
  push('lead-size', 'size'); push('lead-power', 'power'); push('lead-people', 'people');
  push('dense-retail', 'retail'); push('low-power', 'power', true); push('low-size', 'size', true);
  if (Array.isArray(row.coDis) && row.coDis[2] / row.coDis[3] <= TENTH) out.push(['close-rate', name, row.coDis[0], row.coDis[2]]);
  // the direction against the year before: the same card on the province's panel and under a unit
  const trend = figures.measures.filter(m => m.group === 'trend' && m.unit === '%').map(m => ({m, v: row[m.id]})).filter(x => Array.isArray(x.v));
  const said = (xs, en) => xs.map(({m, v}) => `${en ? m.en : m.th} ${figText(m, v[0], en)} (${en ? m.periodEn : m.period} · ${en ? `rank ${v[2]} of ${v[3]}` : `อันดับ ${v[2]} จาก ${v[3]}`})`).join(' · ');
  const up = trend.filter(({v}) => v[0] > 0 && v[2] / v[3] <= TENTH).sort((a, b) => a.v[2] / a.v[3] - b.v[2] / b.v[3]), down = trend.filter(({v}) => v[0] < 0 && (v[3] - v[2] + 1) / v[3] <= TENTH).sort((a, b) => b.v[2] / b.v[3] - a.v[2] / a.v[3]);
  const both = [];
  if (up.length) both.push(['prov-up', name, label(`pu:${code}`, said(up, false), said(up, true))]);
  if (down.length) both.push(['prov-down', name, label(`pd:${code}`, said(down, false), said(down, true))]);
  both.push(...INCOME.cardsOf(code, name), ...TIGHT.cardsOf(code, name));
  const leads = provinceLeads(figures, code, {max: 4});
  if (leads.length) context.push(['prov-lead', name, label(`pl:${code}`, leads.map(({m, v}) => `${m.short?.th || m.th} อันดับ ${v[2]}`).join(' · '), leads.map(({m, v}) => `${m.short?.en || m.en} rank ${v[2]}`).join(' · '))]);
  out.push(...both); context.push(...both.map(c => [...c]));
  // the projection, prices, the provinces alike, flooding
  const wet = FLOOD.cardsOf(code, name);
  out.push(...SWING.cardsOf(code, name));
  out.push(...AHEAD.cardsOf(code, name).map(([id, ...v]) => [`p-${id}`, ...v]), ...priceCards(code, name), ...PEERS_P.cardsOf(code, name), ...wet);
  context.push(...wet.map(c => [...c]));      // a satellite sees little water in a town: a unit without a card of its own reads its district's, then its province's (js/area-cards.js)
  // rail and roads being built, decrees in term, planned centres
  const rail = new Map();
  for (const s of transit.stations) if (s.status === 'construction' && s.provinceCode === code) for (const id of s.lineIds) rail.set(id, (rail.get(id) || 0) + 1);
  if (rail.size) out.push(['p-rail', name, [...rail].sort((a, b) => b[1] - a[1]).slice(0, MAX_LIST).map(([id, n]) => [lineLabel(id), n])]);
  const units = index.unitsByProvince.get(code) || [], ways = new Set(), zones = new Set(), planned = [];
  for (const i of units) {
    const p = nearby.places[u.id[i]];
    for (const [d] of p?.w || []) ways.add(d);
    for (const [d] of p?.z || []) zones.add(d);
    for (const c of members.units[u.id[i]]?.c || []) if (c[4] === 'planned') planned.push(c);
  }
  if (ways.size) out.push(['p-road', name, ways.size, namesLabel(`pw:${code}`, [...ways].map(d => [nearby.ways[d].name, null]))]);
  if (zones.size) out.push(['p-zone', name, zones.size, namesLabel(`pz:${code}`, [...zones].sort((a, b) => (nearby.zones[a].end < nearby.zones[b].end ? -1 : 1)).map(d => [nearby.zones[d].name, null]))]);
  if (planned.length) out.push(['planned', name, planned.length, namesLabel(`pc:${code}`, planned.map(c => [c[1], c[2]]))]);
  return {out: inOrder(out), context: inOrder(context), ways, zones};
}
const lineLabel = id => { const l = transit.lines.find(x => x.id === id); const k = label(`ln:${id}`, l.name, String(l.nameEn || '').replace(/ — under construction$/, '')); label.unit(k, 'สถานี', 'stations'); return k; };
/** Up to three names, and how many more; a name without English stays Thai on an English page, so the label then has none. */
function namesLabel(key, names) {
  const first = names.slice(0, 3), rest = names.length - first.length;
  const th = first.map(n => n[0]).join(' · ') + (rest ? ` และอีก ${rest}` : '');
  const en = first.every(n => n[1]) ? first.map(n => n[1]).join(' · ') + (rest ? ` and ${rest} more` : '') : null;
  return label(key, th, en);
}
const READINGS = [
  ['condo_median', v => [`ห้องชุด ราคาประเมินกลาง ${num(v)} บาท/ตร.ม.`, `condominiums, median appraisal ${num(v)} baht/m²`]],
  ['hotel_median', v => [`ที่พัก ราคากลาง ${num(v)} บาท/คืน`, `lodging, median ${num(v)} baht a night`]],
  ['private_share', v => [`นักเรียนโรงเรียนเอกชนและนานาชาติ ${num(v)}%`, `students in private and international schools ${num(v)}%`]],
  ['office_rent', v => [`สำนักงาน ค่าเช่าที่ประกาศ ${num(v)} บาท/ตร.ม./เดือน`, `offices, asking rent ${num(v)} baht/m² a month`]],
];
function priceCards(at, name) {
  const area = areaOf(mindex, marketOf(at.split('/')[0]), at);
  if (!area) return [];
  const read = READINGS.map(([f, say]) => ({f, say, v: valueOf(mindex, area, f), p: levelOf(mindex, area, f)})).filter(r => r.v != null && r.p != null);
  const make = (rule, xs) => (xs.length >= 2 ? [[rule, name, label(`${rule}:${at}`, xs.map(r => r.say(r.v)[0]).join(' · '), xs.map(r => r.say(r.v)[1]).join(' · '))]] : []);
  return [...make('price-high', read.filter(r => r.p >= HIGH)), ...make('price-low', read.filter(r => r.p < LOW && r.v > 0))];
}
/* ---------- a district ---------- */
function districtCards(d) {
  const {at} = districts.get(d), name = districtLabel(d), pack = packOf(at.split('/')[0]), out = [];
  for (const [measure, upRule, downRule] of [['population', 'dist-pop-up', 'dist-pop-down'], ['population-age-15-59', null, 'dist-work-down']]) {
    const doc = trendFromPack(pack, measure);
    if (!doc?.areas?.[at]) continue;
    const r = direction(doc, at);
    if (!Number.isFinite(r.pct) || (r.state !== 'up' && r.state !== 'down')) continue;
    const rule = r.state === 'up' ? upRule : downRule;
    if (rule) out.push([rule, name, round1(Math.abs(r.pct)), months12(r), Math.round(r.base.value), Math.round(r.latest.value)]);
  }
  out.push(...AHEAD.cardsOf(at, name), ...PEERS.cardsOf(at, name), ...N.cardsOf(d, name), ...priceCards(at, name), ...LIVING.cardsOf(at, name), ...ACCESS.cardsAt(at, name), ...FLOOD.cardsOf(at, name));
  return inOrder(out);
}

/* ---------- a unit ---------- */
const layerOf = key => metrics.byKey.get(key);
for (const key of [...DRAWS, ...SHOPS]) {
  const l = layerOf(key), placed = ((l.matchedLao || 0) + (l.matchedKhwaeng || 0)) / l.inputRecords;
  if (!(placed >= PLACED)) throw new Error(`${key}: only ${(100 * placed).toFixed(1)} % of its records found a unit`);
  if (String(l.period) !== LAYER_DAY[key]?.[0]) throw new Error(`${key}: the sheet's period changed to ${l.period}`);
}
const sorted = new Map();           // layer|type → the sorted counts of the units of the type with a record
const peersOf = (l, ti) => { const k = `${l.key}|${ti}`; if (!sorted.has(k)) sorted.set(k, Float64Array.from(Array.from({length: index.n}, (_, i) => i).filter(i => u.type[i] === ti && !metrics.noResult.has(i) && Number.isFinite(l.values[i])).map(i => l.values[i])).sort()); return sorted.get(k); };
const centresIn = i => { const m = members.units[u.id[i]]; return m ? (m.c || []).filter(c => c[4] !== 'planned' && CENTRE_GROUPS.includes(c[3])).length + CENTRE_GROUPS.reduce((s, g) => s + (m.k?.[g] || 0), 0) : 0; };
const centres = Array.from({length: index.n}, (_, i) => centresIn(i));
const centrePeers = index.types.map((t, ti) => Float64Array.from(centres.filter((n, i) => n > 0 && u.type[i] === ti)).sort());
// stations in service, by the unit whose outline holds the point
const inRing = (p, r) => { let on = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < ((r[j][0] - r[i][0]) * (p[1] - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) on = !on; return on; };
const stations = new Map();
const open = transit.stations.filter(s => s.status === 'operating' && Number.isFinite(s.lat));
for (const code of new Set(open.map(s => s.provinceCode))) {
  const feats = readJSON(`data/frames/${code}.json`).units.features.map(f => ({i: f.id, box: u.bbox[f.id], polys: f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates}));
  for (const s of open.filter(x => x.provinceCode === code)) {
    const p = [s.lng, s.lat], f = feats.find(x => p[0] >= x.box[0] && p[0] <= x.box[2] && p[1] >= x.box[1] && p[1] <= x.box[3] && x.polys.some(([o, ...h]) => inRing(p, o) && !h.some(r => inRing(p, r))));
    if (f) { if (!stations.has(f.i)) stations.set(f.i, []); stations.get(f.i).push(s); }
  }
}
function unitCards(i) {
  const id = u.id[i], ti = u.type[i], t = index.types[ti], out = [];
  if (!metrics.noResult.has(i)) for (const [rule, keys] of [['draws', DRAWS], ['top-shops', SHOPS]]) {
    const top = keys.map(layerOf).map(l => ({l, v: l.values[i], peers: peersOf(l, ti)})).filter(x => Number.isFinite(x.v) && x.peers.length >= MIN_PEERS)
      .map(x => ({...x, p: midPctSorted(x.v, x.peers), rank: x.peers.filter(w => w > x.v).length + 1})).filter(x => x.p >= TOP_LEVEL && x.rank / x.peers.length <= TENTH).sort((a, b) => b.p - a.p || b.v - a.v).slice(0, MAX_LIST);
    if (!top.length) continue;
    const items = top.map(({l, v}) => { const k = label(`ly:${l.key}`, l.th, l.en); label.unit(k, l.unitTh, l.unitEn); return [k, v]; });
    const keysSaid = top.map(x => x.l.key).sort(), basis = label(`lb:${keysSaid.join('+')}`, keysSaid.map(k => `${layerOf(k).th} ${LAYER_DAY[k][1]}`).join(' · '), keysSaid.map(k => `${layerOf(k).en} ${LAYER_DAY[k][2]}`).join(' · '));
    out.push([rule, typeLabel(t), items, basis]);
  }
  const here = stations.get(i);
  if (here) { const lines = [...new Set(here.flatMap(s => s.lineIds))].map(x => transit.lines.find(l => l.id === x)); out.push(['rail-in', here.reduce((s, x) => s + x.lineIds.length, 0), label(`ls:${lines.map(l => l.id).join('+')}`, lines.map(l => l.name).join(' · '), lines.map(l => l.nameEn).join(' · '))]); }
  for (const c of N.cardsAt(id)) out.push(c[0] === 'road-soon' ? [c[0], c[1], CROSSES, c[3]] : c);
  const n = centres[i], peers = centrePeers[ti];
  if (n > 0 && peers.length >= MIN_PEERS && midPctSorted(n, peers) >= HIGH) out.push(['ctr-high', n, typeLabel(t)]);
  const planned = (members.units[id]?.c || []).filter(c => c[4] === 'planned');
  if (planned.length) out.push(['planned', HERE, planned.length, namesLabel(`pl:${id}`, planned.map(c => [c[1], c[2]]))]);
  out.push(...LIVING.cardsOf(atOf(i), HERE), ...ACCESS.cardsAt(atOf(i), HERE), ...FLOOD.cardsOf(atOf(i), HERE));
  return inOrder(out);
}

/* ---------- the country ---------- */
const places = {}, context = {};
const provinceOut = new Map([...provinceNames.keys()].sort().map(code => [code, provinceCards(code)]));
{
  const out = [], bare = code => { const p = provinceNames.get(code); return [p.name, p.nameEn]; };
  const list = (key, rows, say) => label(key, rows.map(r => `${bare(r.code)[0]} ${say(r)}`).join(' · '), rows.map(r => `${bare(r.code)[1]} ${say(r)}`).join(' · '));
  const pick = (rule, k) => [...provinceOut].map(([code, x]) => ({code, c: x.out.find(c => c[0] === rule)})).filter(x => x.c).map(x => ({code: x.code, v: x.c[k]})).sort((a, b) => b.v - a.v).slice(0, MAX_LIST);
  const plus = r => `+${num(r.v, 1)}%`, minus = r => `−${num(r.v, 1)}%`;
  const up = pick('inc-up', 2), down = pick('inc-down', 2), more = pick('p-ahead-up', 2), fewer = pick('p-ahead-down', 2);
  const market = [...provinceNames.keys()].map(code => ({code, v: figures.provinces[code].hhMkt[0]})).sort((a, b) => b.v - a.v).slice(0, MAX_LIST);
  const share = r => `${num(100 * r.v / nation.hhMkt, 1)}%`;
  out.push(['th-market', label('th:mk', market.map(r => `${bare(r.code)[0]} ${num(r.v)} ล้านบาท (${share(r)})`).join(' · '), market.map(r => `${bare(r.code)[1]} ${num(r.v)} million baht (${share(r)})`).join(' · '))]);
  if (up.length) out.push(['th-income-up', list('th:iu', up, plus)]);
  if (down.length) out.push(['th-income-down', list('th:id', down, minus)]);
  if (more.length) out.push(['th-ahead-up', list('th:au', more, plus)]);
  if (fewer.length) out.push(['th-ahead-down', list('th:ad', fewer, minus)]);
  const wet = [...provinceNames.keys()].map(code => ({code, v: (flood.areas[code] || []).reduce((s, x) => s + (x ?? 0), 0) / flood.years.length / 100})).sort((a, b) => b.v - a.v).slice(0, MAX_LIST);
  out.push(['th-flood', list('th:fl', wet, r => `${num(r.v, 1)}%`)]);
  out.push(...AHEAD.cardsOf('TH', COUNTRY).map(([id, ...v]) => [`p-${id}`, ...v]));
  const rail = new Map();
  for (const s of transit.stations) if (s.status === 'construction') for (const id of s.lineIds) rail.set(id, (rail.get(id) || 0) + 1);
  out.push(['p-rail', COUNTRY, [...rail].sort((a, b) => b[1] - a[1]).map(([id, n]) => [lineLabel(id), n])]);
  places.TH = inOrder(out);
}
for (const [code, x] of provinceOut) { places[code] = x.out; if (x.context.length) context[code] = x.context; }
for (const d of [...districts.keys()].sort()) { const c = districtCards(d); if (c.length) places[districts.get(d).at] = c; }
for (let i = 0; i < index.n; i++) { const c = unitCards(i); if (c.length) places[`${u.province[i]}/${u.kind[i]}/${u.code[i]}`] = c; }

/* ---------- write ---------- */
const count = {}, level = {country: 0, province: 0, district: 0, unit: 0};
for (const [at, cards] of Object.entries(places)) for (const c of cards) {
  if (!RULE[c[0]] || c.length - 1 !== RULE[c[0]].args.length || c.some(v => v == null || (typeof v === 'number' && !Number.isFinite(v)))) throw new Error(`${at}: ${JSON.stringify(c)}`);
  count[c[0]] = (count[c[0]] || 0) + 1;
  level[at === 'TH' ? 'country' : !at.includes('/') ? 'province' : at.includes('/D/') ? 'district' : 'unit']++;
}
const used = new Set();
for (const cards of [...Object.values(places), ...Object.values(context)]) for (const c of cards) RULE[c[0]].args.forEach((type, k) => { if (type === 'label') used.add(c[k + 1]); if (type === 'list') for (const x of c[k + 1]) used.add(x[0]); });
const files = ['data/index.json', 'data/metrics.json', 'data/context/members.json', 'data/context/nearby-proxies.json', 'data/context/flood.json', 'data/context/ground.json', 'data/context/province-figures.json', 'data/market/index.json', 'data/market/TH.json', 'data/trend/household-income.json', 'data/trend/household-spending.json'];
const doc = {
  schema: 'citymeter-lens-cards/1',
  builtOn,
  target: 'area',
  reader: {
    th: 'อ่านจากมุมของกิจการค้าปลีกและบริการที่ตั้งอยู่หรือจะเข้ามาในพื้นที่นี้ · ธุรกิจต่างประเภท และหน่วยงานของพื้นที่เอง อาจอ่านหลักฐานเดียวกันต่างกัน',
    en: 'Read for retail and service businesses in or coming to this area; another kind of business, or the area’s own government, may read the same evidence differently'},
  rule: {
    th: 'แต่ละข้อคือข้อเท็จจริงหนึ่งข้อจากชุดข้อมูลหนึ่งของ CityMETER (ของหน้านี้หรือเดโมอื่น) จัดเข้ามุมมองด้วยเกณฑ์คงที่ที่เขียนไว้ใต้ข้อ · แผงของ อปท. และแขวงรวมข้อของหน่วยเอง ของอำเภอ และของจังหวัด โดยบอกชื่อพื้นที่ในข้อ · ไม่มีคะแนน ไม่มีน้ำหนัก ไม่ใช่ความน่าจะเป็น และไม่นำข้อมาบวกกัน · การจัดเข้ามุมมองเป็นข้อสรุปของ CityMETER (Inference) ไม่ใช่คำตัดสินของแหล่งข้อมูล · ข้อมูลที่ไม่มีไม่ถูกนับเป็นอุปสรรคหรือความเสี่ยง · ไม่พบข้อในมุมมองใดไม่ได้แปลว่าไม่มี',
    en: 'Each card is one fact of one CityMETER dataset (this page’s or another demo’s), filed under a lens by the fixed rule written under it. A unit’s panel puts its own cards, its district’s and its province’s together, and the card names the area. No score, no weight, no probability, and cards are never added up. Filing a fact under a lens is CityMETER’s inference, not the source’s verdict. Missing data is never counted as an obstacle or a risk; a lens without cards does not mean there are none'},
  line: {
    th: `CityMETER Administrative Area · ชั้นข้อมูลของชีตวิจัย ตัวเลขจังหวัด ชุดอ่านตลาด ทะเบียนราษฎรและประมาณการ น้ำท่วมจากดาวเทียม ที่อยู่ของคน ถนนและการเข้าถึงทางถนน รถไฟฟ้า เขตเวนคืน ธุรกิจ และทะเบียนศูนย์การค้า · ไฟล์ ${dayTh(builtOn)} · แหล่ง วันที่ และขอบเขตของแต่ละข้ออยู่ในข้อนั้น`,
    en: `CityMETER Administrative Area · the research sheet’s layers, the province figures, the market packs, the civil register and its projection, flooding seen by satellite, where people live, roads and access by road, rail, expropriation, firms and the shopping centre register · file of ${dayEn(builtOn)} · each card carries its own source, date and boundary`},
  lenses: LENSES, states: STATES, rules: RULES.filter(r => count[r.id] || Object.values(context).some(c => c.some(x => x[0] === r.id))),
  nearest: ['flood-seen', 'live-tight', 'live-spread', 'drive-high', 'drive-low'],
  labels: Object.fromEntries([...used].sort().map(k => [k, labels[k]])),
  places, context,
  counts: {units: index.n, unitsWithCards: Object.keys(places).filter(at => /\/[MS]\//.test(at)).length, districtsWithCards: Object.keys(places).filter(at => at.includes('/D/')).length, provinces: provinceNames.size, cards: Object.values(level).reduce((a, b) => a + b, 0), byLevel: level, byRule: Object.fromEntries(RULES.map(r => [r.id, count[r.id] || 0]))},
  source: {
    leftOut,                         // sources two rounds late before the next round, and the figures no card ranks by
    files: Object.fromEntries(files.map(f => [f, sha(f)])),
    packs: crypto.createHash('sha256').update([...provinceNames.keys()].sort().flatMap(c => [`data/market/areas/${c}.json`, `data/trend/population-pack/${c}.json`, `data/trend/population-projection/${c}.json`]).map(f => `${f}:${sha(f)}`).join('\n')).digest('hex'),
    transit: {repo: 'montri-th/transit', sha256: sha(path.join(FAMILY, 'transit/data/transit.json')), asOf: nearby.rail.asOf},
    rules: {repo: 'montri-th/shoppingcenter', file: 'scripts/nearby-cards.mjs', sha256: sha(path.join(SHOPPING, 'scripts/nearby-cards.mjs'))},
    projection: AHEAD.source, market: PEERS.source,
  },
};

const text = `${JSON.stringify(doc)}\n`;
if (args.includes('--check')) {
  console.log(`data/lens-cards.json: ${text === prior ? 'same' : 'differs from a fresh build'}`);
  process.exit(text === prior ? 0 : 1);
}
fs.writeFileSync(OUT, text);
console.log(`data/lens-cards.json: ${text.length.toLocaleString('en-US')} characters`, JSON.stringify(doc.counts));
