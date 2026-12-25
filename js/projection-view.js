/**
 * Administrative Area · the projection (time-series plan TS-50, gate G-T5): people with an age in the register, five
 * Decembers ahead, with the range the actual figure should fall in. Files: data/trend/population-projection/<CODE>.json
 * (schema citymeter-projection/1, `state: modelled`, `assumption_set_id`), built by scripts/build-projection.py; how the
 * method did on past years is data/trend/population-projection-backtest.json (starts since December 2020) and
 * population-projection-record.json (every start since December 2010).
 *
 * One block after the population block, in the country and province views, never in a unit's (a province figure is
 * never spread over its units). Its pieces: the label «ประมาณการ» with one sentence on what the range is, one sentence
 * with the figure, the chart — the actual Decembers (solid line, the series ink) then the projected ones (dashed line
 * over the range, on the projection's own ground) — and the table behind «ดูเป็นตาราง», with the Decembers that hold
 * people the system had not counted (`adjusted` in the file). Four views of the same file: all ages (default) and the
 * three age groups that add up to them.
 *
 * Words: everyday ones, the same as the Population page's — ตัวเลขจริง, ประมาณการ, ช่วงที่น่าจะเป็น, น่าจะอยู่ระหว่าง;
 * never «ช่วง 80%», «วัดจริง» or a statistical term. When the last actual figure lies inside the range, the sentence says
 * it is not clear whether the number will rise or fall.
 *
 * Rules: nothing after the last projected December (the method was tried five years ahead); a projected figure is printed
 * to three significant figures with «ราว» / “about”, an actual one in full; the projection is labelled as such wherever
 * it is printed. Colour: assets/theme.css `--proj-canvas` (the LDS `confidence` canvas of each theme), `--proj-band`
 * and `--proj-line` (its LUT samples 3 and 40, the same on both themes — js/scales.js CONFIDENCE_SCALE), checked by
 * scripts/check-lds-parity.mjs; no opacity; the line also differs by its dash, so colour is never the only cue.
 */
import {periodLabel, axisY, gridSvg, yAxisHtml, hitsSvg, plotAttrs, TIP_HTML, FRAME} from './shell/trend.js';

export const PROJECTION_SCHEMA = 'citymeter-projection/1';
/** The file of a place: the country alone (TH), or a province with its districts and the country. */
export const projectionFile = code => `data/trend/population-projection/${code || 'TH'}.json`;
const UNIT = Object.freeze(['คน', 'people']);
export const PROJECTION_BLOCK = Object.freeze({
  key: 'projection', icon: 'people', country: true, variants: Object.freeze([
    {id: 'tot', label: ['ทุกอายุ', 'All ages'], th: 'ประมาณการคนในทะเบียน', en: 'Registered people, projected', unit: UNIT},
    {id: 'g0_14', label: ['เด็ก 0–14 ปี', 'Aged 0–14'], th: 'ประมาณการเด็กอายุ 0–14 ปี', en: 'Children aged 0–14, projected', unit: UNIT},
    {id: 'g15_59', label: ['15–59 ปี', 'Aged 15–59'], th: 'ประมาณการคนอายุ 15–59 ปี', en: 'People aged 15–59, projected', unit: UNIT},
    {id: 'g60', label: ['60 ปีขึ้นไป', '60 and over'], th: 'ประมาณการคนอายุ 60 ปีขึ้นไป', en: 'People aged 60 and over, projected', unit: UNIT},
  ]),
});

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

/** A usable file: the contract, modelled, with its assumption set and both time axes. */
export const validProjection = doc => doc?.schema === PROJECTION_SCHEMA && doc.state === 'modelled' && !!doc.assumption_set_id
  && Array.isArray(doc.time?.history) && Array.isArray(doc.time?.projection) && !!doc.areas && typeof doc.areas === 'object';

/** One group of one place: {history: [n …], projection: [[value, low, high] …]} when the file holds it whole. */
export function seriesOf(doc, at, key) {
  const s = doc?.areas?.[at]?.[key];
  if (!s || !Array.isArray(s.history) || !Array.isArray(s.projection)) return null;
  if (s.history.length !== doc.time.history.length || s.projection.length !== doc.time.projection.length) return null;
  if (!s.history.every(Number.isFinite) || !s.projection.every(r => r.length === 3 && r.every(Number.isFinite) && r[1] <= r[0] && r[0] <= r[2])) return null;
  return s;
}

/** Three significant figures: a projection is not precise to the person. */
export const round3 = v => {
  if (!Number.isFinite(v) || v === 0) return v;
  const step = 10 ** Math.max(0, Math.floor(Math.log10(Math.abs(v))) - 2);
  return Math.round(v / step) * step;
};
const locale = lang => (lang === 'en' ? 'en-GB' : 'th-TH');
const fmt = (v, lang, digits = 0) => new Intl.NumberFormat(locale(lang), {maximumFractionDigits: digits, minimumFractionDigits: digits}).format(v);
/** The scale a set of figures is read in: millions when the largest is, else the full number. */
const scaleOf = values => {
  const top = Math.max(...values.map(Math.abs));
  if (top < 1e6) return {div: 1, digits: 0, th: '', en: ''};
  return {div: 1e6, digits: top >= 1e8 ? 0 : top >= 1e7 ? 1 : 2, th: ' ล้าน', en: ' million'};
};
const inScale = (v, s, lang) => fmt(v / s.div, lang, s.digits);
/** A projected figure (rounded) or range in one scale, its word after: «1.70 ล้าน», «411,000», «1.69–1.71 ล้าน». */
export function projectedText(values, lang = 'th') {
  const r = values.map(round3);
  const s = scaleOf(r);
  return r.map(v => inScale(v, s, lang)).join('–') + (lang === 'en' ? s.en : s.th);
}
/** A measured figure in full, or in millions when it is one. */
export function measuredText(v, lang = 'th') {
  const s = scaleOf([v]);
  return s.div === 1 ? fmt(v, lang) : inScale(v, s, lang) + (lang === 'en' ? s.en : s.th);
}

/** «1.70 ล้าน» → «1.70 ล้านคน»; «411,000» → «411,000 คน» (Thai writes the counting word straight after ล้าน). */
const people = text => (text.endsWith('ล้าน') ? `${text}คน ` : `${text} คน `).trimEnd();
/** A range in words: «1.69–1.72 ล้าน» · “1.69 and 1.72 million”. */
const between = (values, lang) => (lang === 'en' ? projectedText(values, lang).replace('–', ' and ') : projectedText(values, lang));
/** The sentence: the last projected December and its range, against the last actual one. */
export function projectionSentence(doc, at, key, lang = 'th') {
  const s = seriesOf(doc, at, key);
  if (!s) return '';
  const [v, lo, hi] = s.projection[s.projection.length - 1];
  const base = s.history[s.history.length - 1];
  const end = periodLabel(doc.time.projection[doc.time.projection.length - 1], lang);
  const start = periodLabel(doc.time.history[doc.time.history.length - 1], lang);
  const change = (v / base - 1) * 100, by = `${fmt(Math.abs(change), lang, 1)}%`;
  const unclear = lo <= base && base <= hi; // today's figure is a likely one too
  if (lang === 'en') {
    const about = `about ${projectedText([v], lang)} people (likely between ${between([lo, hi], lang)})`, was = `${measuredText(base, lang)} in ${start}`;
    return unclear ? `${end}: ${about}, too close to ${was} to say whether the number will rise or fall` : `${end}: ${change < 0 ? 'down' : 'up'} ${by} to ${about}, from ${was}`;
  }
  const about = `ราว ${people(projectedText([v], lang))} (น่าจะอยู่ระหว่าง ${between([lo, hi], lang)})`, was = `${people(measuredText(base, lang))}เมื่อ ${start}`;
  return unclear ? `${end} จะมี${about} ใกล้เคียง ${was} ยังไม่ชัดว่าเพิ่มหรือลด`
    : `${end} จะ${change < 0 ? 'เหลือ' : 'เพิ่มเป็น'}${about} ${change < 0 ? 'ลดลง' : 'เพิ่มขึ้น'} ${by} จาก ${was}`;
}
/** The Decembers that hold people the system had not counted, by the register's own files: «ธ.ค. 2560–2565 …» — '' when none does. */
export function filledNote(doc, at, lang = 'th') {
  const parts = (doc?.adjusted?.parts || []).filter(p => p.kind === 'missing' && p.to.includes(at));
  const months = [...new Set(parts.flatMap(p => Object.keys(p.people)))].sort();
  const per = months.map(m => [m, parts.reduce((n, p) => n + (p.people[m] || 0), 0)]).filter(([, n]) => n >= 10); // a handful is in the file, not in the note
  if (!per.length) return '';
  const e = lang === 'en', counts = per.map(([, n]) => n), lo = Math.min(...counts), hi = Math.max(...counts);
  const years = [per[0][0], per.at(-1)[0]].map(m => periodLabel(m, lang)), span = years[0] === years[1] ? years[0] : e ? `${years[0]} – ${years[1]}` : `${years[0]}–${years[1].split(' ').at(-1)}`;
  const many = lo === hi ? fmt(lo, lang) : `${fmt(lo, lang)}–${fmt(hi, lang)}`;
  return e ? `${span}: ${lo === hi ? 'includes' : 'each December includes'} ${many} people the system had not counted, from the Department of Provincial Administration's own files.`
    : `${span} รวมคนที่ระบบยังไม่ได้นับไว้แล้ว ${lo === hi ? '' : 'แต่ละปี '}${many} คน จากไฟล์ของกรมการปกครอง`;
}

const {W, H, PAD} = FRAME;
/** The chart: the actual Decembers then the projected ones over the range, on the projection's own ground. */
export function projectionChart(doc, at, key, lang = 'th') {
  const s = seriesOf(doc, at, key);
  if (!s) return '';
  const e = lang === 'en';
  const hist = s.history, proj = s.projection;
  const n = hist.length + proj.length;
  // the shared axis (citymeter-shell 0.7.3): round values on hairlines over the actual Decembers and the range
  const axis = axisY([...hist, ...proj.flat()], {integer: true});
  const {y} = axis;
  const x = i => PAD + (i * (W - 2 * PAD)) / (n - 1);
  const b = hist.length - 1;
  const pt = (i, v) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`;
  const measured = hist.map((v, i) => pt(i, v)).join(' ');
  const ahead = [pt(b, hist[b]), ...proj.map((r, j) => pt(b + 1 + j, r[0]))].join(' ');
  const band = [pt(b, hist[b]), ...proj.map((r, j) => pt(b + 1 + j, r[1])), ...proj.map((r, j) => pt(b + 1 + j, r[2])).reverse()].join(' ');
  const zone = `<rect class="proj-zone" x="${x(b).toFixed(1)}" y="0" width="${(W - x(b)).toFixed(1)}" height="${H}"/>`;
  const svg = zone + gridSvg(axis)
    + `<polygon class="proj-band" points="${band}"/>`
    + `<line class="proj-base" x1="${x(b).toFixed(1)}" y1="0" x2="${x(b).toFixed(1)}" y2="${H}"/>`
    + `<g class="trend-s1"><polyline class="trend-line" points="${measured}"/>${hist.map((v, i) => `<circle class="trend-marker" cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="3"/>`).join('')}</g>`
    + `<polyline class="proj-halo" points="${ahead}"/><polyline class="proj-line" points="${ahead}"/>`;
  const label = projectionSentence(doc, at, key, lang);
  // one column per December for a pointer, a tap or the arrow keys: actual in full, projected rounded with its range
  const half = (W - 2 * PAD) / (2 * (n - 1));
  const cells = [
    ...hist.map((v, i) => ({a: x(i) - half, b: x(i) + half, tip: [`${periodLabel(doc.time.history[i], lang)} · ${e ? 'actual' : 'ตัวเลขจริง'}`, `${fmt(v, lang)} ${e ? UNIT[1] : UNIT[0]}`]})),
    ...proj.map(([v, low, high], j) => ({a: x(b + 1 + j) - half, b: x(b + 1 + j) + half, tip: [
      `${periodLabel(doc.time.projection[j], lang)} · ${e ? 'projected' : 'ประมาณการ'}`,
      e ? `about ${projectedText([v], lang)} people` : `ราว ${people(projectedText([v], lang))}`,
      `${e ? 'likely between' : 'น่าจะอยู่ระหว่าง'} ${between([low, high], lang)}`]})),
  ];
  const basePct = ((x(b) / W) * 100).toFixed(1);
  const legend = [
    `<li><svg class="trend-key trend-s1" viewBox="0 0 28 12" aria-hidden="true"><line class="trend-line" x1="2" y1="6" x2="26" y2="6"/></svg><span>${e ? 'actual, December' : 'ตัวเลขจริง เดือนธันวาคม'}</span></li>`,
    `<li><svg class="trend-key" viewBox="0 0 28 12" aria-hidden="true"><line class="proj-halo" x1="2" y1="6" x2="26" y2="6"/><line class="proj-line" x1="2" y1="6" x2="26" y2="6"/></svg><span>${e ? 'projected' : 'ประมาณการ'}</span></li>`,
    `<li><svg class="trend-key" viewBox="0 0 28 12" aria-hidden="true"><rect class="proj-band" x="2" y="1" width="24" height="10" rx="2"/></svg><span>${e ? 'likely range' : 'ช่วงที่น่าจะเป็น'}</span></li>`,
  ].join('');
  return `<figure class="trend-figure proj-figure" data-chart="projection"><div ${plotAttrs(lang)}>${yAxisHtml(axis, lang)}`
    + `<svg class="trend-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}" focusable="false">${svg}${hitsSvg(cells)}</svg>${TIP_HTML}`
    + `<div class="proj-x" aria-hidden="true"><span class="proj-x-start">${esc(periodLabel(doc.time.history[0], lang))}</span>`
    + `<span class="proj-x-base" style="left:${basePct}%">${esc(periodLabel(doc.time.history[b], lang))}</span>`
    + `<span class="proj-x-end">${esc(periodLabel(doc.time.projection[proj.length - 1], lang))}</span></div></div>`
    + `<ul class="trend-legend">${legend}</ul></figure>`;
}

/** The table behind «ดูเป็นตาราง»: every December, the actual ones in full, the projected ones rounded with their range. */
export function projectionTable(doc, at, key, lang = 'th') {
  const s = seriesOf(doc, at, key);
  if (!s) return '';
  const e = lang === 'en';
  const head = e ? ['December', 'People', 'Likely range', ''] : ['ธันวาคม', 'คน', 'ช่วงที่น่าจะเป็น', ''];
  const rows = s.history.map((v, i) => `<tr><th scope="row">${esc(periodLabel(doc.time.history[i], lang))}</th><td data-state="measured">${esc(fmt(v, lang))}</td><td>—</td><td>${e ? 'actual' : 'ตัวเลขจริง'}</td></tr>`)
    .concat(s.projection.map(([v, low, high], j) => `<tr data-state="modelled"><th scope="row">${esc(periodLabel(doc.time.projection[j], lang))}</th>`
      + `<td data-state="modelled">${esc(fmt(round3(v), lang))}</td><td data-state="modelled">${esc(`${fmt(round3(low), lang)}–${fmt(round3(high), lang)}`)}</td><td>${e ? 'projected' : 'ประมาณการ'}</td></tr>`));
  return `<table class="trend-table proj-table"><caption>${e ? 'People in December of each year who have an age in the register · projections are rounded' : 'คนที่ระบุอายุในทะเบียน ณ ธ.ค. ของแต่ละปี · ตัวเลขประมาณการปัดให้อ่านง่าย'}</caption>`
    + `<thead><tr>${head.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

/**
 * The block, in the trend section's shape (heading with its unit, the switch of its views, the pieces). Empty when the
 * default view has no figure for the place; another view says it is loading, failed or has no figure.
 */
export function projectionBlock(block, doc, at, {variant: id = '', lang = 'th', pic = () => '', pending = false, variantsHtml = () => ''} = {}) {
  const variant = block.variants.find(v => v.id === id) || block.variants[0];
  const e = lang === 'en';
  const usable = validProjection(doc) && !!seriesOf(doc, at, variant.id);
  if (!usable && variant === block.variants[0]) return '';
  const end = doc && validProjection(doc) ? periodLabel(doc.time.projection[doc.time.projection.length - 1], lang) : '';
  const head = `<h4 class="trend-head" id="trend-${block.key}-title">${pic(block.icon)}<span>${esc(e ? variant.en : variant.th)}${end ? ` ${e ? 'to' : 'ถึง'} ${esc(end)}` : ''}</span> <small>${esc(e ? variant.unit[1] : variant.unit[0])}</small></h4>`
    + variantsHtml(block, variant, lang);
  const open = `<section class="trend-block proj-block" id="trend-${block.key}" data-trend-key="${block.key}" data-trend-view="${esc(variant.id)}" aria-labelledby="trend-${block.key}-title">`;
  if (!usable) {
    const line = pending ? (e ? 'Loading…' : 'กำลังโหลด…')
      : doc ? (e ? 'No figure for this place in this view' : 'มุมมองนี้ไม่มีตัวเลขของพื้นที่นี้')
        : (e ? 'This view could not be loaded' : 'โหลดมุมมองนี้ไม่สำเร็จ');
    return `${open}${head}<p class="hint trend-wait" role="status">${line}</p></section>`;
  }
  const note = filledNote(doc, at, lang);
  return open + head
    + `<div class="trend proj" data-schema="${PROJECTION_SCHEMA}" data-state="modelled" data-assumption="${esc(doc.assumption_set_id)}" data-measure="${esc(variant.id)}">`
    + `<p class="proj-label"><span class="proj-tag">${e ? 'Projection' : 'ประมาณการ'}</span><span>${e ? 'not an actual figure · the shaded range is the likely one: tried on the years since 2010, it held the actual figure 8 times in 10' : 'ยังไม่ใช่ตัวเลขจริง · แถบสีคือช่วงที่น่าจะเป็น: ลองทายอดีตตั้งแต่ปี 2553 ตัวเลขจริงอยู่ในช่วงนี้ 8 ใน 10 ครั้ง'}</span></p>`
    + `<p class="trend-summary">${esc(projectionSentence(doc, at, variant.id, lang))}</p>`
    + projectionChart(doc, at, variant.id, lang)
    + `<details class="trend-table-fold"><summary>${e ? 'Show as a table' : 'ดูเป็นตาราง'}</summary>${projectionTable(doc, at, variant.id, lang)}${note ? `<p class="hint">${esc(note)}</p>` : ''}</details>`
    + '</div></section>';
}

/** The part this block adds to the view's provenance line. */
export function projectionSource(doc, lang = 'th') {
  if (!validProjection(doc)) return '';
  const base = periodLabel(doc.method?.base || doc.time.history[doc.time.history.length - 1], lang);
  return lang === 'en'
    ? `projection by CityMETER from the people of each age in ${base}, tried on past years since 2010`
    : `ประมาณการโดย CityMETER จากคนแต่ละวัยเมื่อ ${base} ลองทายอดีตตั้งแต่ปี 2553 แล้ว`;
}
