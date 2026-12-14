/**
 * Administrative Area · the projection (time-series plan TS-50, gate G-T5): people with an age in the register, five
 * Decembers ahead, with the 80% band of the backtest. Files: data/trend/population-projection/<CODE>.json (schema
 * citymeter-projection/1, `state: modelled`, `assumption_set_id`), built by scripts/build-projection.py; the evidence
 * of the band and of the gate is data/trend/population-projection-backtest.json.
 *
 * One block after the population block, in the country and province views, never in a unit's (a province figure is
 * never spread over its units). Its pieces: the label «ประมาณการ» with one sentence on what the band is, one sentence
 * with the figure, the chart — the December values measured (solid line, the series ink) then projected (dashed line
 * over the band, on the projection's own ground) — and the table behind «ดูเป็นตาราง». Four views of the same file:
 * the people with an age in the register (default) and the three age groups that add up to them.
 *
 * Rules: nothing after the last projected December (the backtest tested five years); a projected figure is printed to
 * three significant figures with «ราว» / “about”, a measured one in full; the projection is labelled as such wherever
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
    {id: 'tot', label: ['ทุกอายุ', 'All ages'], th: 'ประมาณการคนที่มีอายุในทะเบียน', en: 'People with an age in the register, projected', unit: UNIT},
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
/** The sentence: the last projected December with its band, against the last measured one. */
export function projectionSentence(doc, at, key, lang = 'th') {
  const s = seriesOf(doc, at, key);
  if (!s) return '';
  const e = lang === 'en';
  const [v, lo, hi] = s.projection[s.projection.length - 1];
  const base = s.history[s.history.length - 1];
  const end = periodLabel(doc.time.projection[doc.time.projection.length - 1], lang);
  const start = periodLabel(doc.time.history[doc.time.history.length - 1], lang);
  const change = (v / base - 1) * 100;
  const signed = `${change > 0 ? '+' : change < 0 ? '−' : ''}${fmt(Math.abs(change), lang, 1)}%`;
  return e
    ? `${end}: about ${projectedText([v], lang)} people (80% band ${projectedText([lo, hi], lang)}), against ${measuredText(base, lang)} measured in ${start} (${signed})`
    : `${end} ราว ${people(projectedText([v], lang))} (ช่วง 80% ${projectedText([lo, hi], lang)}) เทียบกับที่วัดได้ ${people(measuredText(base, lang))} เมื่อ ${start} (${signed})`;
}

const {W, H, PAD} = FRAME;
/** The chart: measured Decembers then the projected ones over the band, on the projection's own ground. */
export function projectionChart(doc, at, key, lang = 'th') {
  const s = seriesOf(doc, at, key);
  if (!s) return '';
  const e = lang === 'en';
  const hist = s.history, proj = s.projection;
  const n = hist.length + proj.length;
  // the shared axis (citymeter-shell 0.7.3): round values on hairlines over the measured Decembers and the band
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
  // one column per December for a pointer, a tap or the arrow keys: measured in full, projected rounded with its band
  const half = (W - 2 * PAD) / (2 * (n - 1));
  const cells = [
    ...hist.map((v, i) => ({a: x(i) - half, b: x(i) + half, tip: [periodLabel(doc.time.history[i], lang), `${fmt(v, lang)} ${e ? UNIT[1] : UNIT[0]}`]})),
    ...proj.map(([v, low, high], j) => ({a: x(b + 1 + j) - half, b: x(b + 1 + j) + half, tip: [
      `${periodLabel(doc.time.projection[j], lang)} · ${e ? 'projected' : 'ประมาณการ'}`,
      e ? `about ${projectedText([v], lang)} people` : `ราว ${people(projectedText([v], lang))}`,
      `${e ? '80% band' : 'ช่วง 80%'} ${projectedText([low, high], lang)}`]})),
  ];
  const basePct = ((x(b) / W) * 100).toFixed(1);
  const legend = [
    `<li><svg class="trend-key trend-s1" viewBox="0 0 28 12" aria-hidden="true"><line class="trend-line" x1="2" y1="6" x2="26" y2="6"/></svg><span>${e ? 'measured, December' : 'วัดจริง เดือนธันวาคม'}</span></li>`,
    `<li><svg class="trend-key" viewBox="0 0 28 12" aria-hidden="true"><line class="proj-halo" x1="2" y1="6" x2="26" y2="6"/><line class="proj-line" x1="2" y1="6" x2="26" y2="6"/></svg><span>${e ? 'projected' : 'ประมาณการ'}</span></li>`,
    `<li><svg class="trend-key" viewBox="0 0 28 12" aria-hidden="true"><rect class="proj-band" x="2" y="1" width="24" height="10" rx="2"/></svg><span>${e ? '80% band' : 'ช่วง 80%'}</span></li>`,
  ].join('');
  return `<figure class="trend-figure proj-figure" data-chart="projection"><div ${plotAttrs(lang)}>${yAxisHtml(axis, lang)}`
    + `<svg class="trend-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}" focusable="false">${svg}${hitsSvg(cells)}</svg>${TIP_HTML}`
    + `<div class="proj-x" aria-hidden="true"><span class="proj-x-start">${esc(periodLabel(doc.time.history[0], lang))}</span>`
    + `<span class="proj-x-base" style="left:${basePct}%">${esc(periodLabel(doc.time.history[b], lang))}</span>`
    + `<span class="proj-x-end">${esc(periodLabel(doc.time.projection[proj.length - 1], lang))}</span></div></div>`
    + `<ul class="trend-legend">${legend}</ul></figure>`;
}

/** The table behind «ดูเป็นตาราง»: every December, measured in full, projected rounded with its band. */
export function projectionTable(doc, at, key, lang = 'th') {
  const s = seriesOf(doc, at, key);
  if (!s) return '';
  const e = lang === 'en';
  const head = e ? ['December', 'People', '80% band, low', 'high', ''] : ['ธันวาคม', 'คน', 'ช่วง 80% ต่ำ', 'สูง', ''];
  const rows = s.history.map((v, i) => `<tr><th scope="row">${esc(periodLabel(doc.time.history[i], lang))}</th><td data-state="measured">${esc(fmt(v, lang))}</td><td>—</td><td>—</td><td>${e ? 'measured' : 'วัดจริง'}</td></tr>`)
    .concat(s.projection.map((r, j) => `<tr data-state="modelled"><th scope="row">${esc(periodLabel(doc.time.projection[j], lang))}</th>`
      + r.map(v => `<td data-state="modelled">${esc(fmt(round3(v), lang))}</td>`).join('') + `<td>${e ? 'projected' : 'ประมาณการ'}</td></tr>`));
  return `<table class="trend-table proj-table"><caption>${e ? 'December of each year · people · projected figures rounded to three significant figures' : 'เดือนธันวาคมของแต่ละปี · คน · ค่าประมาณการปัดเป็นเลขนัยสำคัญสามตัว'}</caption>`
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
  return open + head
    + `<div class="trend proj" data-schema="${PROJECTION_SCHEMA}" data-state="modelled" data-assumption="${esc(doc.assumption_set_id)}" data-measure="${esc(variant.id)}">`
    + `<p class="proj-label"><span class="proj-tag">${e ? 'Projection' : 'ประมาณการ'}</span><span>${e ? 'not a measured figure; the band is where the actual value fell 8 times in 10 when the method was tested on past years' : 'ไม่ใช่ค่าที่วัดได้ · แถบคือช่วงที่ค่าจริงตก 8 ใน 10 ครั้งเมื่อทดสอบวิธีนี้กับปีที่ผ่านมา'}</span></p>`
    + `<p class="trend-summary">${esc(projectionSentence(doc, at, variant.id, lang))}</p>`
    + projectionChart(doc, at, variant.id, lang)
    + `<details class="trend-table-fold"><summary>${e ? 'Show as a table' : 'ดูเป็นตาราง'}</summary>${projectionTable(doc, at, variant.id, lang)}</details>`
    + '</div></section>';
}

/** The part this block adds to the view's provenance line. */
export function projectionSource(doc, lang = 'th') {
  if (!validProjection(doc)) return '';
  const base = periodLabel(doc.method?.base || doc.time.history[doc.time.history.length - 1], lang);
  return lang === 'en'
    ? `projection by CityMETER's cohort model (base ${base}, tested on past years)`
    : `ประมาณการจากแบบจำลองกลุ่มรุ่นอายุของ CityMETER (ฐาน ${base} ทดสอบกับปีที่ผ่านมาแล้ว)`;
}
