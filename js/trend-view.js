/**
 * Administrative Area · the province over time (time-series plan TS-12, TS-13 and TS-66), read with the shared trend
 * module (citymeter-shell 0.7.0, js/shell/trend.js) the way every demo reads a series.
 *
 * Five measures, each its own chart and unit, never on one axis (scripts/build-trend.py). A block can offer views of
 * its measure (`variants`, the first is the default), each its own file — never two series on one axis:
 *   population  data/trend/population-pack/<PROVINCE>.json  people in the civil register by month, the province against
 *               the country (TS-13: the shared context set other demos read too; TH.json for the country alone) — one
 *               pack per place holding five measures (citymeter-trend-pack/1, OD-T33 ข); this demo reads `population`
 *   visitors    data/trend/visitors.json                person-visits by month (MOTS) from January 2022, the latest 12
 *               months against the same months a year earlier; provinces only — a person who visits two provinces
 *               counts twice, so the provinces are never added into a national count
 *               data/trend/visitors-year.json           the same by calendar year from 2019 (the ministry's quarters
 *               to 2023, the months added up after), read against 2019, the year before COVID-19 (TS-66, OD-T16)
 *   vehicles    data/trend/vehicles-new.json            new registrations of vehicle types 1–3 by month, country + 77
 *               data/trend/vehicles-new-motorcycle.json new motorcycles (type 12) by month (TS-66)
 *               data/trend/vehicles-new-all.json        every Motor Vehicle Act type the DLT file lists, added up — the
 *               view says it holds motorcycles (TS-66)
 *   companies   data/trend/companies.json               businesses registered and dissolved by month (DBD), a flow:
 *               each part is read on its own, the chart keeps the net line (TS-66; P-T36: a percent of a net that
 *               changes sign says nothing)
 *               data/trend/companies-capital.json       the registered capital of the new businesses (TS-66)
 *   revenue     data/trend/local-revenue.json           revenue of the local governments in the province by fiscal
 *               year; Bangkok is outside the source, so there is no national sum either
 * TS-68 (research tabs 31–33 of the province sheet) adds the province beyond its population:
 *   births      data/trend/births-deaths.json           births and deaths in the civil register by year, 2011–2025, a
 *               flow read part by part (the chart keeps the natural change); country + 77
 *   moves       data/trend/moves.json                   moves into and out of house registers by year from 2021, a flow;
 *               provinces only — moves between provinces cancel out, so there is no national figure
 *   employment  data/trend/employment.json              people employed by year, the mean of the labour force survey's
 *               four quarters (thousand people, an estimate)
 *   electricity data/trend/electricity-residential.json electricity used by homes by year (GWh, PEA and MEA)
 *               data/trend/electricity-business.json    the same for businesses (small, medium, large, specific)
 * The condominiums (0.8.0; the monthly reports added 25 Dec 2026) end the section:
 *   condo       data/trend/condo-registrations.json             condominiums registered by year: to 2023 from the
 *               Department of Lands' page for each condominium, from 2024 from its monthly registration reports, a second
 *               segment that is never joined to the first
 *               data/trend/condo-registrations-month.json       the condominiums of each monthly report, January 2024
 *               on, by the month of the report (never the month of registration)
 *               data/trend/condo-registrations-month-units.json the homes in them, the same months
 *
 * 0.15.0 adds two:
 *   income      data/trend/household-income.json        average household income in the five survey rounds 2017–2025 (NSO,
 *               every second year, an estimate in the baht of each year): the bars stand at the years surveyed, the
 *               sentence sets the latest round beside the one before and the first, and claims no trend
 *               data/trend/household-spending.json      (0.17.0) what those households spend, the same rounds: its second view
 *   flood       data/context/flood.json                 the share of the area satellites saw under water each year
 *               2011–2024 (GISTDA; js/flood-view.js) — the only block a unit has of its own
 *
 * A province view shows every block; the country view leaves out those without a national figure and says where they are
 * read; a unit (อปท. or แขวง) shows its own flooding alone — a province figure is never spread over its units. Each block is the
 * module's own: the question, the sentence, the chart, the badge, the table behind “ดูเป็นตาราง” and the range chips
 * (each block keeps its own chip and view). The view keeps its one provenance line; `trendSources` is the part this
 * section adds.
 */
import {summaryText, chartHtml, badgeHtml, tableHtml, chipsHtml, chipsOf, direction, dateLabel, isMeasured, TREND_SCHEMA} from './shell/trend.js';
import {PROJECTION_BLOCK, projectionFile, projectionBlock, projectionSource, validProjection} from './projection-view.js';
import {FLOOD_BLOCK, floodBlock, floodSource, validFlood} from './flood-view.js';

export const TREND_FILES = Object.freeze({
  visitors: 'data/trend/visitors.json', visitorsYear: 'data/trend/visitors-year.json',
  vehicles: 'data/trend/vehicles-new.json', vehiclesMotorcycle: 'data/trend/vehicles-new-motorcycle.json', vehiclesAll: 'data/trend/vehicles-new-all.json',
  companies: 'data/trend/companies.json', capital: 'data/trend/companies-capital.json',
  birthsDeaths: 'data/trend/births-deaths.json', moves: 'data/trend/moves.json', employment: 'data/trend/employment.json', income: 'data/trend/household-income.json', spending: 'data/trend/household-spending.json',
  electricityHome: 'data/trend/electricity-residential.json', electricityBusiness: 'data/trend/electricity-business.json',
  condo: 'data/trend/condo-registrations.json', condoMonth: 'data/trend/condo-registrations-month.json', condoMonthUnits: 'data/trend/condo-registrations-month-units.json',
  revenue: 'data/trend/local-revenue.json',
});
/**
 * The population pack of a province (the province, its districts and the country) or of the country alone: five
 * measures in one file (citymeter-trend-pack/1); the loader takes the block's measure out with trendFromPack.
 */
export const populationFile = code => `data/trend/population-pack/${code || 'TH'}.json`;

/**
 * The blocks in reading order: key, pictogram, whether the country view shows it, and its views — the measure id the
 * file must carry, the file, the switch label, the heading and the unit (th, en).
 */
export const TREND_BLOCKS = Object.freeze([
  {key: 'population', icon: 'people', country: true, variants: [
    {id: 'population', file: null, label: ['', ''], th: 'คนในทะเบียนรายเดือน', en: 'Registered population by month', unit: ['คน', 'people']},
  ]},
  PROJECTION_BLOCK, // TS-50: people with an age in the register five Decembers ahead (js/projection-view.js)
  {key: 'births', icon: 'family', country: true, variants: [
    {id: 'births-deaths', file: TREND_FILES.birthsDeaths, label: ['', ''], th: 'คนเกิดและคนตายรายปี', en: 'Births and deaths by year', unit: ['คน', 'people']},
  ]},
  {key: 'moves', icon: 'home', country: false, variants: [
    {id: 'moves', file: TREND_FILES.moves, label: ['', ''], th: 'การย้ายทะเบียนเข้าและออกรายปี', en: 'Registered moves in and out by year', unit: ['ครั้ง', 'moves']},
  ]},
  {key: 'visitors', icon: 'luggage', country: false, variants: [
    {id: 'visitors', file: TREND_FILES.visitors, label: ['รายเดือน', 'By month'], th: 'ผู้เยี่ยมเยือนรายเดือน', en: 'Visitors by month', unit: ['คน-ครั้ง', 'visits']},
    {id: 'visitors-year', file: TREND_FILES.visitorsYear, label: ['รายปี เทียบก่อนโควิด', 'By year, against before COVID'], th: 'ผู้เยี่ยมเยือนรายปี', en: 'Visitors by year', unit: ['คน-ครั้ง', 'visits']},
  ]},
  {key: 'vehicles', icon: 'vehicle', country: true, variants: [
    {id: 'vehicles-new', file: TREND_FILES.vehicles, label: ['รย.1–3', 'Types 1–3'], th: 'รถจดทะเบียนใหม่รายเดือน · รย.1–3', en: 'New vehicles by month · types 1–3', unit: ['คัน', 'vehicles']},
    {id: 'vehicles-new-motorcycle', file: TREND_FILES.vehiclesMotorcycle, label: ['จักรยานยนต์', 'Motorcycles'], th: 'รถจักรยานยนต์จดทะเบียนใหม่รายเดือน · รย.12', en: 'New motorcycles by month · type 12', unit: ['คัน', 'vehicles']},
    {id: 'vehicles-new-all', file: TREND_FILES.vehiclesAll, label: ['ทุกประเภท', 'Every type'], th: 'รถจดทะเบียนใหม่รายเดือน · ทุกประเภท รวมจักรยานยนต์', en: 'New vehicles by month · every type, motorcycles included', unit: ['คัน', 'vehicles']},
  ]},
  {key: 'companies', icon: 'work', country: true, variants: [
    {id: 'companies', file: TREND_FILES.companies, label: ['จดใหม่และเลิก', 'Registered and dissolved'], th: 'นิติบุคคลจดใหม่และเลิกรายเดือน', en: 'Businesses registered and dissolved by month', unit: ['ราย', 'businesses']},
    {id: 'companies-capital', file: TREND_FILES.capital, label: ['ทุนจดทะเบียน', 'Registered capital'], th: 'ทุนจดทะเบียนของนิติบุคคลจดใหม่รายเดือน', en: 'Registered capital of new businesses by month', unit: ['ล้านบาท', 'million baht']},
  ]},
  {key: 'employment', icon: 'office', country: true, variants: [
    {id: 'employment', file: TREND_FILES.employment, label: ['', ''], th: 'ผู้มีงานทำรายปี · เฉลี่ย 4 ไตรมาส', en: 'People employed by year · mean of four quarters', unit: ['พันคน', 'thousand people']},
  ]},
  {key: 'income', icon: 'wallet', country: true, variants: [
    {id: 'household-income', file: TREND_FILES.income, label: ['รายได้', 'Income'], th: 'รายได้เฉลี่ยของครัวเรือน · สำรวจทุกสองปี', en: 'Average household income · surveyed every second year', unit: ['บาทต่อเดือน', 'baht a month']},
    {id: 'household-spending', file: TREND_FILES.spending, label: ['รายจ่าย', 'Spending'], th: 'รายจ่ายเฉลี่ยของครัวเรือน · รอบเดียวกับรายได้', en: 'Average household spending · the same rounds as income', unit: ['บาทต่อเดือน', 'baht a month']},
  ]},
  {key: 'electricity', icon: 'services', country: true, variants: [
    {id: 'electricity-residential', file: TREND_FILES.electricityHome, label: ['บ้านอยู่อาศัย', 'Homes'], th: 'ไฟฟ้าที่บ้านอยู่อาศัยใช้รายปี', en: 'Electricity used by homes by year', unit: ['ล้านหน่วย', 'GWh']},
    {id: 'electricity-business', file: TREND_FILES.electricityBusiness, label: ['กิจการ', 'Businesses'], th: 'ไฟฟ้าที่กิจการใช้รายปี', en: 'Electricity used by businesses by year', unit: ['ล้านหน่วย', 'GWh']},
  ]},
  {key: 'revenue', icon: 'wallet', country: false, variants: [
    {id: 'local-revenue', file: TREND_FILES.revenue, label: ['', ''], th: 'รายได้ อปท. รายปีงบประมาณ', en: 'Local-government revenue by fiscal year', unit: ['ล้านบาท', 'million baht']},
  ]},
  {key: 'condo', icon: 'building', country: true, variants: [
    {id: 'condo-registrations', file: TREND_FILES.condo, label: ['รายปี', 'By year'], th: 'อาคารชุดจดทะเบียนใหม่รายปี', en: 'Condominiums registered by year', unit: ['แห่ง', 'condominiums']},
    {id: 'condo-registrations-month', file: TREND_FILES.condoMonth, label: ['รายเดือน', 'By month'], th: 'อาคารชุดในรายงานจดทะเบียนรายเดือน', en: 'Condominiums in the monthly registration reports', unit: ['แห่ง', 'condominiums']},
    {id: 'condo-registrations-month-units', file: TREND_FILES.condoMonthUnits, label: ['ห้องชุดรายเดือน', 'Homes by month'], th: 'ห้องชุดในอาคารชุดที่จดทะเบียน รายเดือน', en: 'Homes in the condominiums registered, by month', unit: ['ห้อง', 'homes']},
  ]},
  FLOOD_BLOCK, // 0.15.0: the share of the area satellites saw under water each year (js/flood-view.js)
]);

/** “เลิก” as the source counts it, under every chart and table of the businesses (a definition, not a caveat). */
export const DISSOLVED_LINE = Object.freeze({
  th: 'เลิก = นิติบุคคลที่จดทะเบียนเลิกกับกรมพัฒนาธุรกิจการค้าในเดือนนั้น',
  en: 'Dissolved = businesses whose dissolution was registered with the Department of Business Development that month',
});
/** What a registered move is, under the chart and table of the moves (TS-68): a notification, not a person who lives there. */
export const MOVES_LINE = Object.freeze({
  th: 'ย้ายเข้า ย้ายออก = การแจ้งย้ายตามทะเบียนบ้าน ไม่ใช่จำนวนคนที่อยู่จริง',
  en: 'Moved in, moved out = moves notified to house registers, not the people who live there',
});
/** What a registration is, under the chart and table of the condominiums: one registration, not units for sale. */
export const CONDO_LINE = Object.freeze({
  th: 'จดทะเบียน = อาคารชุดที่จดทะเบียนกับกรมที่ดินในปีนั้น นับหนึ่งรายการต่อการจดทะเบียน ไม่ใช่จำนวนห้องชุดหรือโครงการที่เปิดขาย',
  en: 'Registered = condominiums registered with the Department of Lands that year, one per registration, not units or projects on sale',
});
/** The monthly views count by the month of the department's report, which is not the month of registration. */
export const CONDO_MONTH_LINE = Object.freeze({
  th: 'รายเดือน = อาคารชุดในรายงานการจดทะเบียนอาคารชุดของกรมที่ดินประจำเดือนนั้น นับตามเดือนของรายงาน ไม่ใช่เดือนที่จดทะเบียน และไม่ใช่โครงการที่เปิดขาย',
  en: 'By month = condominiums in the Department of Lands’ registration report of that month, counted by the month of the report, not the month of registration, and not projects on sale',
});
export const CONDO_UNITS_LINE = Object.freeze({
  th: 'ห้องชุด = จำนวนห้องที่จดทะเบียนในอาคารชุดของรายงานเดือนนั้น นับตามเดือนของรายงาน ไม่ใช่ห้องที่ขาย โอน หรือเปิดขาย',
  en: 'Homes = the homes registered in the condominiums of that month’s report, counted by the month of the report, not homes sold, transferred or on sale',
});
/** What the household survey is, under its chart and table (0.15.0): an estimate, every second year, in the baht of the year. */
export const INCOME_LINE = Object.freeze({
  th: 'ค่าประมาณจากการสำรวจตัวอย่างทั้งจังหวัด ตามราคาของปีที่สำรวจ ไม่ปรับเงินเฟ้อ · ปีที่ไม่ได้สำรวจไม่มีแท่ง · จังหวัดที่มีตัวอย่างน้อยแกว่งได้ระหว่างรอบ การเปลี่ยนแปลงรอบเดียวยังไม่ใช่แนวโน้ม',
  en: 'A survey estimate for the whole province in the baht of each year, not adjusted for prices · a year without a survey has no bar · a small sample swings between rounds, so one change is not a trend yet',
});
export const SPENDING_LINE = Object.freeze({
  th: `${INCOME_LINE.th} · รายจ่ายทุกหมวด รวมค่าเช่าที่คิดเทียบให้บ้านของตนเอง ภาษี เงินที่ให้คนนอกครัวเรือน และดอกเบี้ย ไม่ใช่ยอดขายของร้านในจังหวัด`,
  en: `${INCOME_LINE.en} · spending of every kind, with the rent an owned home would cost, taxes, money given outside the household and interest; not the sales of the province’s shops`,
});
/** The latest round beside the one before and the first (0.15.0): two comparisons, no direction claimed. */
export function incomeAgainst(doc, at, lang = 'th') {
  const v = (doc?.areas?.[at] || []).filter(p => isMeasured(p[2])), e = lang === 'en';
  if (v.length < 3) return '';
  const last = v.at(-1), prior = v.at(-2), first = v[0], y = p => (e ? p[0] : String(Number(p[0]) + 543));
  const pct = p => { const x = Math.round(1000 * (last[1] / p[1] - 1)) / 10; return `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(x).toFixed(1)}%`; };
  return e ? `Against ${y(prior)}, the round before: ${pct(prior)} · against ${y(first)}, the first round: ${pct(first)}` : `เทียบรอบก่อน ปี ${y(prior)}: ${pct(prior)} · เทียบรอบแรก ปี ${y(first)}: ${pct(first)}`;
}
/** The definition line a flow carries under its chart and table, by measure id. */
export const DEFINE_LINES = Object.freeze({'household-income': INCOME_LINE, 'household-spending': SPENDING_LINE, companies: DISSOLVED_LINE, moves: MOVES_LINE, 'condo-registrations': CONDO_LINE,
  'condo-registrations-month': CONDO_MONTH_LINE, 'condo-registrations-month-units': CONDO_UNITS_LINE});

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

/** A block's view by id, else its first (the default). */
export const variantOf = (block, id) => block.variants.find(v => v.id === id) || block.variants[0];
/** The file a block reads at a place in a view: the population file follows the place, the others are one file each. */
export const fileOf = (block, variant, at) => (block.key === 'population' ? populationFile(at === 'TH' ? '' : at)
  : block.key === 'projection' ? projectionFile(at === 'TH' ? '' : at) : variant.file);

/** A file is usable when it is the contract and names the measure the view expects. */
export const validTrend = (doc, id) => doc?.schema === TREND_SCHEMA && doc.measure?.id === id && doc.areas && typeof doc.areas === 'object';
/** The check a block's file must pass: the projection has its own contract (citymeter-projection/1, one file, four views). */
export const validFor = (key, doc, id) => (key === 'projection' ? validProjection(doc) : key === 'flood' ? validFlood(doc) : validTrend(doc, id));

/** The reader's chip where this place offers it, else ten years where the file holds them, else everything. */
export function chipFor(doc, at, chip) {
  const ids = chipsOf(doc, at);
  if (chip && ids.includes(chip)) return chip;
  return ids.includes('10y') ? '10y' : 'all';
}

const has = (doc, at) => (doc?.areas?.[at] || []).some(p => isMeasured(p[2]));

/** The parts of a file of flows (kind S3), each read on its own; null for a file of one series. */
const partsOf = doc => (doc.measure?.kind === 'S3' && Array.isArray(doc.measure.parts) ? doc.measure.parts : null);
/** The file as one part names itself: the sentence then says “จดใหม่” or “เลิก”, not the whole measure. */
const asPart = (doc, part) => ({...doc, measure: {...doc.measure, th: part.th, en: part.en}});

/** The sentences and the badges of a block: one of each, or, for flows, one of each per part (P-T36). */
export function readings(doc, at, {chip, lang = 'th', nameOf = a => a} = {}) {
  const parts = partsOf(doc);
  if (!parts) return {summary: `<p class="trend-summary">${esc(summaryText(doc, at, {chip, lang, nameOf}))}</p>`, badge: badgeHtml(direction(doc, at, {chip}), {lang})};
  const e = lang === 'en';
  return {
    summary: parts.map(p => `<p class="trend-summary" data-part="${esc(p.id)}">${esc(summaryText(asPart(doc, p), at, {chip, part: p.id, lang, nameOf}))}</p>`).join(''),
    badge: `<div class="trend-part-badges">${parts.map(p => `<div class="trend-part-badge" data-part="${esc(p.id)}"><span class="trend-part-name">${esc(e ? p.en : p.th)}</span>${badgeHtml(direction(doc, at, {chip, part: p.id}), {lang})}</div>`).join('')}</div>`,
  };
}

/** The switch between a block's views; nothing for a block of one view. */
export function variantsHtml(block, variant, lang = 'th') {
  if (block.variants.length < 2) return '';
  const e = lang === 'en';
  return `<div class="trend-variants" role="group" aria-label="${e ? 'Show' : 'แสดง'}">${block.variants.map(v => `<button type="button" class="trend-chip" data-trend-variant="${esc(v.id)}" aria-pressed="${v.id === variant.id}">${esc(e ? v.label[1] : v.label[0])}</button>`).join('')}</div>`;
}

/**
 * One block: heading with its unit, the switch of its views, then the module's pieces. `pic` draws the page's
 * pictogram; `lang` 'th' or 'en'. Empty when the default view's file holds no measured point for the place (the block
 * is then left out, never drawn empty); another view says it is loading, that it could not be loaded or that it has no
 * figure for the place, so the switch back is always there.
 */
export function trendBlock(block, doc, at, {variant: id = '', chip = '', t = '', nameOf = a => a, lang = 'th', pic = () => '', pending = false, larger = []} = {}) {
  if (block.key === 'projection') return projectionBlock(block, doc, at, {variant: id, lang, pic, pending, variantsHtml});
  if (block.key === 'flood') return floodBlock(block, doc, at, {lang, pic, nameOf, t, larger});
  const variant = variantOf(block, id);
  const e = lang === 'en';
  const usable = validTrend(doc, variant.id) && has(doc, at);
  if (!usable && variant === block.variants[0]) return '';
  const head = `<h4 class="trend-head" id="trend-${block.key}-title">${pic(block.icon)}<span>${esc(e ? variant.en : variant.th)}</span> <small>${esc(e ? variant.unit[1] : variant.unit[0])}</small></h4>`
    + variantsHtml(block, variant, lang);
  const open = `<section class="trend-block" id="trend-${block.key}" data-trend-key="${block.key}" data-trend-view="${esc(variant.id)}" aria-labelledby="trend-${block.key}-title">`;
  if (!usable) {
    const line = pending ? (e ? 'Loading…' : 'กำลังโหลด…')
      : doc ? (e ? 'No figure for this place in this view' : 'มุมมองนี้ไม่มีตัวเลขของพื้นที่นี้')
        : (e ? 'This view could not be loaded' : 'โหลดมุมมองนี้ไม่สำเร็จ');
    return `${open}${head}<p class="hint trend-wait" role="status">${line}</p></section>`;
  }
  const rounds = /^household-/.test(doc.measure?.id || '');       // five survey rounds: always all of them, no range to choose
  const c = rounds ? 'all' : chipFor(doc, at, chip);
  const question = questionAt(e ? doc.display?.questionEn : doc.display?.question, at);
  const line = DEFINE_LINES[doc.measure?.id];
  const define = line ? `<p class="hint trend-define">${esc(e ? line.en : line.th)}</p>` : '';
  const read = readings(doc, at, {chip: c, lang, nameOf});
  return open + head
    + `<div class="trend" data-schema="${TREND_SCHEMA}" data-measure="${esc(doc.measure.id)}" data-scale="${esc(doc.display?.scale || 'landometer-series-10-v8')}">`
    + (question ? `<p class="trend-question">${esc(question)}</p>` : '')
    + read.summary
    + (rounds ? `<p class="trend-summary trend-against">${esc(incomeAgainst(doc, at, lang))}</p>` : '')
    + chartHtml(doc, at, {chip: c, lang, nameOf, t})
    + define
    + read.badge
    + `<details class="trend-table-fold"><summary>${e ? 'Show as a table' : 'ดูเป็นตาราง'}</summary>${define}${tableHtml(doc, at, {chip: c, lang, nameOf})}</details>`
    + (rounds ? '' : chipsHtml(doc, at, {chip: c, lang}))
    + '</div></section>';
}

/** A file's question speaks of “this province”; on the country view (0.15.0) it asks about the country. */
export const questionAt = (text, at) => (at !== 'TH' || !text ? text : text
  .replace(/ในจังหวัดนี้|^จังหวัดนี้/g, 'ทั้งประเทศ').replace(/\bthis province\b/g, 'the country').replace(/\bregistered here\b/g, 'registered in the country'));

/** The blocks a level shows: the country those with a national figure, a province all of them, a unit (`PTE/M/03130301`) its own. */
export const blocksAt = at => TREND_BLOCKS.filter(b => (String(at).includes('/') ? b.unit : at !== 'TH' || b.country));

/**
 * The section of a view: the blocks the level shows, from the files loaded so far. `docs` = {population, visitors,
 * vehicles, companies, revenue}, each the file of the block's current view (any may be missing); `at` = TH or a
 * province code; `chips` and `variants` = each block's chip and view; `pending` = the keys whose file is loading;
 * `larger` = the areas a unit stands in, [{at, name}], whose flooding is read beside its own.
 */
export function trendSection(docs, at, {chips = {}, variants = {}, pending = new Set(), t = '', nameOf = a => a, lang = 'th', pic = () => '', larger = []} = {}) {
  const e = lang === 'en';
  const country = at === 'TH';
  const blocks = blocksAt(at)
    .map(b => trendBlock(b, docs?.[b.key], at, {variant: variants[b.key], chip: chips[b.key], t, nameOf, lang, pic, pending: pending.has(b.key), larger})).filter(Boolean);
  if (!blocks.length) return '';
  const unitNote = String(at).includes('/') ? `<p class="hint trend-split">${esc(e ? 'People, income, vehicles and businesses over time are read per province or district: no source counts them for a local government or khwaeng, and a province’s figure is never spread over its units.' : 'คน รายได้ รถ และธุรกิจย้อนหลังดูที่หน้าจังหวัด: ยังไม่มีแหล่งที่นับรายปีในขอบ อปท. หรือแขวง และหน้านี้ไม่กระจายตัวเลขของจังหวัดลงหน่วยย่อย')}</p>` : '';
  const note = unitNote || (country ? `<p class="hint trend-split">${esc(e ? 'Visitors, registered moves and local-government revenue are read per province: a visitor to two provinces counts twice, moves between provinces cancel out, and Bangkok is outside the revenue source, so none has a national total.' : 'ผู้เยี่ยมเยือน การย้ายทะเบียน และรายได้ อปท. ดูรายจังหวัด: คนเที่ยวสองจังหวัดนับสองครั้ง การย้ายระหว่างจังหวัดหักกันเอง และกรุงเทพฯ อยู่นอกแหล่งรายได้ อปท. จึงไม่มียอดประเทศ')}</p>` : '');
  return `<section class="li-block trend-section" aria-labelledby="li-trend-title"><h3 id="li-trend-title" class="li-title">${pic('history')}${esc(e ? 'Over time' : 'แนวโน้ม')} <small>${esc(e ? 'each chart keeps its own unit' : 'แต่ละกราฟใช้หน่วยของตัวเอง')}</small></h3>${blocks.join('')}${note}</section>`;
}

/** The sources this section adds to the view's provenance line, in the page's language. */
export function trendSources(docs, {country = false, lang = 'th'} = {}) {
  const e = lang === 'en';
  const out = [];
  if (docs?.population) out.push(e ? `civil register (CityMETER production), read ${dateLabel(docs.population.source.retrievedAt, lang)}` : `ทะเบียนราษฎร (CityMETER production) อ่าน ${dateLabel(docs.population.source.retrievedAt, lang)}`);
  if (docs?.projection) out.push(projectionSource(docs.projection, lang));
  if (docs?.visitors && !country) out.push(e ? 'Ministry of Tourism and Sports' : 'กระทรวงการท่องเที่ยวและกีฬา');
  if (docs?.vehicles) {
    const viaThaiAuto = docs.vehicles.measure?.id === 'vehicles-new';
    out.push(e ? `Department of Land Transport${viaThaiAuto ? ' via thai-auto-data' : `, read ${dateLabel(docs.vehicles.source.retrievedAt, lang)}`}` : `กรมการขนส่งทางบก${viaThaiAuto ? ' ผ่าน thai-auto-data' : ` อ่าน ${dateLabel(docs.vehicles.source.retrievedAt, lang)}`}`);
  }
  if (docs?.companies) out.push(e ? `Department of Business Development, read ${dateLabel(docs.companies.source.retrievedAt, lang)}` : `กรมพัฒนาธุรกิจการค้า อ่าน ${dateLabel(docs.companies.source.retrievedAt, lang)}`);
  if (docs?.births || (docs?.moves && !country)) out.push(e ? `Department of Provincial Administration via the National Statistical Office, read ${dateLabel((docs.births || docs.moves).source.retrievedAt, lang)}` : `กรมการปกครอง ผ่านสำนักงานสถิติแห่งชาติ อ่าน ${dateLabel((docs.births || docs.moves).source.retrievedAt, lang)}`);
  if (docs?.employment) out.push(e ? 'National Statistical Office labour force survey' : 'สำนักงานสถิติแห่งชาติ การสำรวจภาวะการทำงาน');
  if (docs?.electricity) out.push(e ? 'Ministry of Energy (PEA and MEA)' : 'สำนักงานปลัดกระทรวงพลังงาน (ฐาน กฟภ. และ กฟน.)');
  if (docs?.income) out.push(e ? 'National Statistical Office household socio-economic survey' : 'สำนักงานสถิติแห่งชาติ การสำรวจภาวะเศรษฐกิจและสังคมของครัวเรือน');
  if (docs?.revenue && !country) out.push(e ? 'Department of Local Administration' : 'กรมส่งเสริมการปกครองท้องถิ่น');
  if (docs?.condo) {
    const yearly = docs.condo.measure?.id === 'condo-registrations', read = dateLabel(docs.condo.source.retrievedAt, lang);
    out.push(e ? `Department of Lands ${yearly ? 'condominium pages (to 2023) and monthly registration reports' : 'monthly condominium registration reports'}, read ${read}`
      : `กรมที่ดิน ${yearly ? 'ข้อมูลอาคารชุดรายแห่ง (ถึงปี 2566) และรายงานการจดทะเบียนอาคารชุดรายเดือน' : 'รายงานการจดทะเบียนอาคารชุดรายเดือน'} อ่าน ${read}`);
  }
  if (docs?.flood) out.push(floodSource(docs.flood, lang));
  return out.length ? (e ? `over time: ${out.join(' · ')}` : `แนวโน้ม: ${out.join(' · ')}`) : '';
}
