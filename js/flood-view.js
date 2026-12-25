/**
 * CityMETER · Administrative Area — fourteen years of flooding seen by satellite (0.15.0). Pure: HTML strings.
 *
 * data/context/flood.json (schema citymeter-flood-history/1, scripts/build-flood.py): for the country, a province, a district and
 * a unit, the share of the area where satellites saw flooding in each year 2011–2024 (GISTDA, through CityMETER production).
 * One block among the trends, on the shared chart (js/shell/trend.js): the sentence with the years and the worst one, the
 * yearly bars, what the figure is not, and the table. It is the first yearly series a unit has of its own.
 *
 * Rules: a year without a figure is a year none was seen, drawn as nought on the axis and said so — never a dry year; a
 * satellite sees water in the open far better than between buildings, so a town can read far lower than it was. Never an
 * official risk rating, never a claim about one spot, no direction of change (floods are events). One year counts when 1 %
 * of the area or more was seen under water, the same line as the evidence cards (scripts/nearby-cards.mjs `floodRules`).
 */
import {chartHtml, tableHtml, TREND_SCHEMA, periodLabel} from './shell/trend.js';

export const FLOOD_SCHEMA = 'citymeter-flood-history/1';
export const FLOOD_FILE = 'data/context/flood.json';
export const FLOOD_BLOCK = Object.freeze({key: 'flood', icon: 'sea', country: true, unit: true, variants: Object.freeze([
  Object.freeze({id: 'flood-share', file: FLOOD_FILE, label: ['', ''], th: 'น้ำท่วมที่ดาวเทียมพบ รายปี', en: 'Flooding seen by satellite, by year', unit: ['% ของพื้นที่', '% of the area']}),
])});
/** Hundredths of a percent from which a year counts: 1 % of the area. */
export const SEEN = 100;

export const validFlood = doc => doc?.schema === FLOOD_SCHEMA && Array.isArray(doc.years) && doc.years.length > 5 && doc.measure?.per === 10000 && !!doc.areas && !!doc.source;

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
/** A sentence as HTML: on the English page a name that has no English (a local government) stays Thai and says so. */
const words = (text, lang) => (lang === 'en' ? esc(text).replace(/[\u0E00-\u0E7F]+(?:[.\s–-]*[\u0E00-\u0E7F]+)*/g, m => `<span lang="th" translate="no">${m}</span>`) : esc(text));
const say = (v, lang) => v.toLocaleString(lang === 'en' ? 'en-US' : 'th-TH', {maximumFractionDigits: v < 10 ? 1 : 0});

/** {years seen at 1 % or more, any year seen, the worst year and its percent} of an area; null when the file has no row for it. */
export function floodReading(doc, at) {
  const v = doc?.areas?.[at];
  if (!v) return null;
  const worst = Math.max(...v.map(x => x ?? -1));
  return {of: doc.years.length, seen: v.filter(x => x != null && x >= SEEN).length, any: v.filter(x => x != null).length, year: doc.years[v.lastIndexOf(worst)], pct: worst / 100};
}

/** The file read as one series of the shared chart: percent by year, a year none was seen as a nought of its own kind. */
export function floodTrend(doc, at) {
  const years = doc.years.map(String), v = doc.areas[at] || years.map(() => null);
  return {
    schema: TREND_SCHEMA,
    measure: {id: 'flood-share', th: doc.measure.th, en: doc.measure.en, unit: doc.measure.unit, unitEn: doc.measure.unitEn, kind: 'S1', additive: false},
    source: {name: doc.source.th, nameEn: doc.source.en, retrievedAt: doc.source.retrievedAt},
    time: {mode: 'YEAR', grain: 'year', start: years[0], end: years.at(-1), preliminaryFrom: null, calendar: 'gregorian'}, segments: [],
    areas: {[at]: years.map((y, i) => [y, v[i] == null ? 0 : Math.round(v[i] / 10) / 10, v[i] == null ? 'measured_zero' : 'measured'])},
    parents: {}, display: {chart: 'bars', transform: 'none', scale: 'landometer-series-10-v8'}, direction: {rule: 'none', flatPct: 2},
  };
}

/** The sentence: how many years, and the worst; or that none was seen. */
export function floodSentence(doc, at, {lang = 'th', name = ''} = {}) {
  const e = lang === 'en', r = floodReading(doc, at), a = doc.years[0], b = doc.years.at(-1);
  const span = e ? `${a}–${b}` : `${a + 543}–${b + 543}`;
  if (!r) return e ? `${name}: satellites saw no flooding here in ${span}. That is not proof it never flooded.` : `${name} · ดาวเทียมไม่พบน้ำท่วมในปี ${span} ไม่ได้แปลว่าไม่เคยท่วม`;
  const worst = e ? `the most in ${r.year}, about ${say(r.pct, lang)}% of the area` : `มากสุดปี ${r.year + 543} ราว ${say(r.pct, lang)}% ของพื้นที่`;
  if (!r.seen) return e ? `${name}: seen in ${r.any} of ${r.of} years (${span}), never over 1% of the area` : `${name} · พบ ${r.any} ปี จาก ${r.of} ปี (${span}) แต่ไม่ถึง 1% ของพื้นที่ในปีใด`;
  return e ? `${name}: 1% of the area or more in ${r.seen} of ${r.of} years (${span}) · ${worst}` : `${name} · พบตั้งแต่ 1% ของพื้นที่ ${r.seen} ปี จาก ${r.of} ปี (${span}) · ${worst}`;
}

export const FLOOD_LINE = Object.freeze({
  th: 'รวมทุกครั้งในปีเดียวกัน · ปีที่เป็น 0 คือไม่พบจากภาพดาวเทียม ซึ่งเห็นน้ำในที่โล่งได้ดีกว่าในเมือง · ไม่บอกว่าจุดใดท่วม และไม่ใช่ระดับความเสี่ยงของทางการ',
  en: 'Every flood of a year together · a year at 0 is a year satellites saw none; they see water in the open better than between buildings · it does not say which spot was under water, and it is not an official risk rating',
});

/** The larger areas a unit stands in, one worst year each: what a satellite missed between the unit's buildings may show around it. */
export function floodAround(doc, larger, lang = 'th') {
  const e = lang === 'en';
  const parts = larger.map(({at, name}) => ({name, r: floodReading(doc, at)})).filter(x => x.r?.seen).map(({name, r}) => (e ? `${name}: the most in ${r.year}, about ${say(r.pct, lang)}% of its area` : `${name} มากสุดปี ${r.year + 543} ราว ${say(r.pct, lang)}% ของพื้นที่`));
  return parts.length ? `${e ? 'Around it' : 'พื้นที่ใหญ่กว่าที่หน่วยนี้อยู่'}: ${parts.join(' · ')}` : '';
}

/**
 * The block of an area among the trends ('' without the file). The bars are drawn when at least one year reaches 1 % of the
 * area; below that the sentence and the table say it, and `larger` ([{at, name}]) what was seen in the areas around.
 */
export function floodBlock(block, doc, at, {lang = 'th', nameOf = a => a, t = '', pic = () => '', larger = []} = {}) {
  if (!validFlood(doc)) return '';
  const e = lang === 'en', v = block.variants[0], series = floodTrend(doc, at), line = `<p class="hint trend-define">${esc(e ? FLOOD_LINE.en : FLOOD_LINE.th)}</p>`;
  const head = `<h4 class="trend-head" id="trend-flood-title">${pic(block.icon)}<span>${esc(e ? v.en : v.th)}</span> <small>${esc(e ? v.unit[1] : v.unit[0])}</small></h4>`;
  const around = floodAround(doc, larger, lang), r = floodReading(doc, at);
  const chart = r
    ? `${r.seen ? chartHtml(series, at, {chip: 'all', lang, nameOf, t}) : ''}${line}<details class="trend-table-fold"><summary>${e ? 'Show as a table' : 'ดูเป็นตาราง'}</summary>${line}${tableHtml(series, at, {chip: 'all', lang, nameOf})}</details>`
    : line;
  return `<section class="trend-block" id="trend-flood" data-trend-key="flood" data-trend-view="flood-share" aria-labelledby="trend-flood-title">${head}<div class="trend" data-schema="${FLOOD_SCHEMA}" data-measure="flood-share" data-scale="landometer-series-10-v8"><p class="trend-summary">${words(floodSentence(doc, at, {lang, name: nameOf(at)}), lang)}</p>${around ? `<p class="trend-summary trend-against">${words(around, lang)}</p>` : ''}${chart}</div></section>`;
}

/** The part this block adds to the view's provenance line. */
export const floodSource = (doc, lang = 'th') => (lang === 'en' ? `GISTDA, repeated flooding ${doc.years[0]}–${doc.years.at(-1)} (CityMETER production), read ${periodDay(doc.source.retrievedAt, 'en')}` : `GISTDA น้ำท่วมซ้ำซาก ปี ${doc.years[0] + 543}–${doc.years.at(-1) + 543} (CityMETER production) อ่าน ${periodDay(doc.source.retrievedAt, 'th')}`);
const periodDay = (iso, lang) => `${Number(iso.slice(8, 10))} ${periodLabel(iso.slice(0, 7), lang)}`;
