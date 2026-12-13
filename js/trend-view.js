/**
 * Administrative Area · the province over time (time-series plan TS-12 and TS-13), read with the shared trend module
 * (citymeter-shell 0.7.0, js/shell/trend.js) the way every demo reads a series.
 *
 * Four measures, each its own chart and unit, never on one axis (scripts/build-trend.py):
 *   population  data/trend/population/<PROVINCE>.json  people in the civil register by month, the province against the
 *               country (TS-13: the shared context file other demos read too; TH.json for the country alone)
 *   visitors    data/trend/visitors.json                person-visits by month (MOTS), the latest 12 months against the
 *               same months a year earlier; provinces only — a person who visits two provinces counts twice, so the
 *               provinces are never added into a national count
 *   vehicles    data/trend/vehicles-new.json            new registrations of vehicle types 1–3 by month, country + 77
 *   revenue     data/trend/local-revenue.json           revenue of the local governments in the province by fiscal
 *               year; Bangkok is outside the source, so there is no national sum either
 *
 * A province view shows the four; the country view shows population and vehicles and says where the other two are
 * read; a unit (อปท. or แขวง) shows none — a province figure is never spread over its units. Each block is the module's
 * own: the question, the sentence, the chart, the badge, the table behind “ดูเป็นตาราง” and the range chips (each
 * block keeps its own chip). The view keeps its one provenance line; `trendSources` is the part this section adds.
 */
import {summaryText, chartHtml, badgeHtml, tableHtml, chipsHtml, chipsOf, direction, dateLabel, isMeasured, TREND_SCHEMA} from './shell/trend.js';

export const TREND_FILES = Object.freeze({visitors: 'data/trend/visitors.json', vehicles: 'data/trend/vehicles-new.json', revenue: 'data/trend/local-revenue.json'});
/** The population file of a province (the province, its districts and the country) or of the country alone. */
export const populationFile = code => `data/trend/population/${code || 'TH'}.json`;

/** The blocks in reading order: key, the measure id the file must carry, pictogram, heading and unit (th, en). */
export const TREND_BLOCKS = Object.freeze([
  {key: 'population', id: 'population', icon: 'people', th: 'คนในทะเบียนรายเดือน', en: 'Registered population by month', unit: ['คน', 'people']},
  {key: 'visitors', id: 'visitors', icon: 'luggage', th: 'ผู้เยี่ยมเยือนรายเดือน', en: 'Visitors by month', unit: ['คน-ครั้ง', 'visits']},
  {key: 'vehicles', id: 'vehicles-new', icon: 'vehicle', th: 'รถจดทะเบียนใหม่รายเดือน', en: 'New vehicles by month', unit: ['คัน', 'vehicles']},
  {key: 'revenue', id: 'local-revenue', icon: 'wallet', th: 'รายได้ อปท. รายปีงบประมาณ', en: 'Local-government revenue by fiscal year', unit: ['ล้านบาท', 'million baht']},
]);

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

/** A file is usable when it is the contract and names the measure the block expects. */
export const validTrend = (doc, id) => doc?.schema === TREND_SCHEMA && doc.measure?.id === id && doc.areas && typeof doc.areas === 'object';

/** The reader's chip where this place offers it, else ten years where the file holds them, else everything. */
export function chipFor(doc, at, chip) {
  const ids = chipsOf(doc, at);
  if (chip && ids.includes(chip)) return chip;
  return ids.includes('10y') ? '10y' : 'all';
}

const has = (doc, at) => (doc?.areas?.[at] || []).some(p => isMeasured(p[2]));

/**
 * One block: heading with its unit, then the module's pieces. `pic` draws the page's pictogram; `lang` 'th' or 'en'.
 * Empty when the file holds no measured point for the place (the block is then left out, never drawn empty).
 */
export function trendBlock(block, doc, at, {chip = '', t = '', nameOf = a => a, lang = 'th', pic = () => ''} = {}) {
  if (!validTrend(doc, block.id) || !has(doc, at)) return '';
  const e = lang === 'en';
  const c = chipFor(doc, at, chip);
  const question = e ? doc.display?.questionEn : doc.display?.question;
  return `<section class="trend-block" id="trend-${block.key}" data-trend-key="${block.key}" aria-labelledby="trend-${block.key}-title">`
    + `<h4 class="trend-head" id="trend-${block.key}-title">${pic(block.icon)}<span>${esc(e ? block.en : block.th)}</span> <small>${esc(e ? block.unit[1] : block.unit[0])}</small></h4>`
    + `<div class="trend" data-schema="${TREND_SCHEMA}" data-measure="${esc(doc.measure.id)}" data-scale="${esc(doc.display?.scale || 'landometer-series-10-v8')}">`
    + (question ? `<p class="trend-question">${esc(question)}</p>` : '')
    + `<p class="trend-summary">${esc(summaryText(doc, at, {chip: c, lang, nameOf}))}</p>`
    + chartHtml(doc, at, {chip: c, lang, nameOf, t})
    + badgeHtml(direction(doc, at, {chip: c}), {lang})
    + `<details class="trend-table-fold"><summary>${e ? 'Show as a table' : 'ดูเป็นตาราง'}</summary>${tableHtml(doc, at, {chip: c, lang, nameOf})}</details>`
    + chipsHtml(doc, at, {chip: c, lang})
    + '</div></section>';
}

/**
 * The section of a view: the blocks the level shows, from the files loaded so far. `docs` = {population, visitors,
 * vehicles, revenue} (any may be missing); `at` = TH or a province code; `chips` = the chip of each block.
 */
export function trendSection(docs, at, {chips = {}, t = '', nameOf = a => a, lang = 'th', pic = () => ''} = {}) {
  const e = lang === 'en';
  const country = at === 'TH';
  const blocks = TREND_BLOCKS.filter(b => !country || b.key === 'population' || b.key === 'vehicles')
    .map(b => trendBlock(b, docs?.[b.key], at, {chip: chips[b.key], t, nameOf, lang, pic})).filter(Boolean);
  if (!blocks.length) return '';
  const note = country ? `<p class="hint trend-split">${esc(e ? 'Visitors and local-government revenue are read per province: a visitor to two provinces counts twice, and Bangkok is outside the revenue source, so neither has a national total.' : 'ผู้เยี่ยมเยือนและรายได้ อปท. ดูรายจังหวัด: คนเที่ยวสองจังหวัดนับสองครั้ง และกรุงเทพฯ อยู่นอกแหล่งรายได้ อปท. จึงไม่มียอดประเทศ')}</p>` : '';
  return `<section class="li-block trend-section" aria-labelledby="li-trend-title"><h3 id="li-trend-title" class="li-title">${pic('history')}${esc(e ? 'Over time' : 'แนวโน้ม')} <small>${esc(e ? 'each chart keeps its own unit' : 'แต่ละกราฟใช้หน่วยของตัวเอง')}</small></h3>${blocks.join('')}${note}</section>`;
}

/** The sources this section adds to the view's provenance line, in the page's language. */
export function trendSources(docs, {country = false, lang = 'th'} = {}) {
  const e = lang === 'en';
  const out = [];
  if (docs?.population) out.push(e ? `civil register (CityMETER production), read ${dateLabel(docs.population.source.retrievedAt, lang)}` : `ทะเบียนราษฎร (CityMETER production) อ่าน ${dateLabel(docs.population.source.retrievedAt, lang)}`);
  if (docs?.visitors && !country) out.push(e ? 'Ministry of Tourism and Sports' : 'กระทรวงการท่องเที่ยวและกีฬา');
  if (docs?.vehicles) out.push(e ? 'Department of Land Transport via thai-auto-data' : 'กรมการขนส่งทางบก ผ่าน thai-auto-data');
  if (docs?.revenue && !country) out.push(e ? 'Department of Local Administration' : 'กรมส่งเสริมการปกครองท้องถิ่น');
  return out.length ? (e ? `over time: ${out.join(' · ')}` : `แนวโน้ม: ${out.join(' · ')}`) : '';
}
