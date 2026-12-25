/**
 * CityMETER · Administrative Area — Locale Insight of a unit, a province and the country, read with pictures first (0.2.0;
 * pure: HTML strings, no DOM, no map).
 *
 * Owner 2026-12-02 18:43 (VERBATIM): “ผมดูตัวอย่างใน web browsing แล้ว ไม่เอาแบบนี้ ควรให้มี section "Locale Insight" ในลักษณะเดียวกับ
 * demo web = Commercial district แต่ปรับให้เข้า อปท/แขวง และจังหวัด / เน้น visualization, charts, icon, symbol, images, colors
 * เพื่อลด text ให้กระชับเข้าใจง่าย ได้ aha moment และ user ได้ insight ที่สำคัญอย่างรวดเร็ว”.
 *
 * The parts and their looks are Commercial District's neighbourhood panel (montri-th/commercialdistrict 0.10.3): the head
 * card and its tiles, «เด่นเรื่อง», the five-step meter “ระดับเทียบ NN/100”, «ใครคือคนหลัก» with the week strips, and
 * «ความเป็นย่าน» as one triangle of อยู่ · เที่ยว · ค้าขาย. Here:
 *   a unit      — its place (a locator: the province with the unit drawn in it), its tiles, the layers where it stands in the
 *                 top tenth of its type nationwide, the profiles its counts suggest (js/personas.js), and its profile: every
 *                 layer with a record as a level among the units of its type (js/levels.js), by pillar;
 *   a province  — its tiles, its triangle (อยู่ = people in the civil register · เที่ยว = visitors in 12 months · ค้าขาย = GPP,
 *                 each a level among the 77 provinces), its figures as cards with their meters and small charts, the layers
 *                 where it ranks in the top tenth of the 77, and its local governments by type in counts and in area;
 *   the country — the first finding as two bars, and the provinces by the type of their triangle.
 * Rules kept: nothing is added across layers (JOIN-02) — a count of layers, never of records; a blank is never 0 (JOIN-03);
 * every rank names its peers; colours are the 41 samples of an LDS LUT, the same HEX on both themes (the level: `count`, the
 * family's exception D-V1d); every colour has a word, a number or a shape beside it; pictograms sit beside their words.
 */
import {L, isEnglish, inScope} from './measures.js';
import {areaKm2, areaRai, LAYER_GROUPS} from './model.js';
import {esc, num, pct, signed, compact, countWord, tg} from './format.js';
import {levelFill, levelStep, provinceLevels, midPctSorted} from './levels.js';
import {COUNT_SCALE} from './scales.js';
import {GROUPS, personasOf, clearWords, weekLevels, peakHours} from './personas.js';
import {cueMarkup} from './cues.js';

const EN = isEnglish();
const nw = html => `<span class="nw">${html}</span>`;
export const pic = (role, cls = '') => `<i class="${cls ? `${cls} ` : ''}pictogram pic-${esc(role)}" aria-hidden="true"></i>`;
const thai = text => (EN && /[ก-๙]/.test(String(text)) ? ` lang="th"` : '');

/** Layer → pictogram role (assets/icons/material-pictogram-300.json). */
export const LAYER_ICON = Object.freeze({
  hotel: 'hotel', shoppingcenter: 'venue', market: 'market', office: 'office', housingestate: 'housing', industrialestate: 'estate', condo: 'building',
  camera: 'camera', factory: 'factory', fitness: 'fitness', grocery: 'grocery', luxurybrands: 'brand', pharmacy: 'pharmacy', restaurant: 'restaurant',
  tourism: 'tour', fuel: 'fuel', bank: 'bank', gold: 'gold', optical: 'optical', apparel: 'apparel', beauty: 'beauty', sport: 'sport', furniture: 'furniture',
  hobby: 'hobby', clinic: 'clinic', massage: 'massage', salon: 'salon', nail: 'nail', pet: 'pet', car: 'car', playground: 'playground', cinema: 'cinema',
  misc: 'segment', school: 'school', hospital: 'hospital', university: 'university', temple: 'temple', arts: 'museum', park: 'park', rail: 'rail',
  srt: 'railway', intercity: 'busstation', air: 'flight', boat: 'boat', brt: 'bus', moto: 'moto',
});
export const layerIcon = key => LAYER_ICON[key] || 'dataset';
/** The codepoint of each layer role (assets/icons/material-pictogram-300.json; tests/insight.test.js keeps them equal), for CSS `content` on the map labels. */
export const ROLE_CODEPOINT = Object.freeze({"apparel": "EF7B", "bank": "E2EB", "beauty": "EF9D", "boat": "EFF5", "brand": "EAD5", "building": "EA40", "bus": "EFF6", "busstation": "E576", "camera": "E412", "car": "EA56", "cinema": "E404", "clinic": "E0A7", "estate": "EBB8", "factory": "EBBC", "fitness": "EB43", "flight": "E539", "fuel": "E546", "furniture": "EFED", "gold": "E8E0", "grocery": "E8CC", "hobby": "E7C8", "hospital": "E548", "hotel": "EFDF", "housing": "E58A", "market": "EA12", "massage": "EB4C", "moto": "E9F9", "museum": "EA36", "nail": "E764", "office": "F1D0", "optical": "F6EE", "park": "EA63", "pet": "E91D", "pharmacy": "E550", "playground": "EA52", "rail": "E570", "railway": "EFF8", "restaurant": "E56C", "salon": "E14E", "school": "E80C", "segment": "E72C", "sport": "EA26", "temple": "EAB3", "tour": "EF75", "university": "EA3E", "venue": "E54C"});
export const layerGlyph = key => { const cp = ROLE_CODEPOINT[layerIcon(key)]; return cp ? `"\\${cp}"` : 'none'; };

/** The CityMETER pillars and their series (the catalog's: Land 4 · Location 7 · Living 1, as Commercial District). */
export const PILLAR_SERIES = Object.freeze({Land: 4, Location: 7, Living: 1});
const PILLAR_WORDS = Object.freeze({Land: ['ที่ดินและอาคาร', 'Land and buildings'], Location: ['ร้านและบริการ', 'Shops and services'], Living: ['ชีวิตและการเดินทาง', 'Living and getting around']});

/** Peers of a level in words: “30 เทศบาลนคร” / “30 city municipalities”. */
const PEERS_EN = {city: 'city municipalities', town: 'town municipalities', 'subdistrict-municipality': 'subdistrict municipalities', sao: 'subdistrict administrative organisations',
  special: 'special local governments', pending: 'local governments under type review', khwaeng: 'khwaeng'};
const peers = (t, n) => L(`${num(n)} ${t.th}`, `${num(n)} ${PEERS_EN[t.id] || t.en.toLowerCase()}`);
const layerName = l => L(l.th, l.en);
const layerUnit = (l, n) => countWord(l.unitTh, l.unitEn, n);

/* ---------------- small charts ---------------- */

/** The 41 samples of the LDS `count` LUT as one gradient, in order (the key of the level dots). */
const SCALE_GRADIENT = `linear-gradient(90deg, ${COUNT_SCALE.lut.map((c, k) => `${c} ${((k / 40) * 100).toFixed(1)}%`).join(', ')})`;

/** The family's five-step meter (Commercial District people.js): the bars up to the level's step take its LDS sample. */
export function meter(level, {label = true} = {}) {
  if (level == null) return '';
  const step = levelStep(level), fill = levelFill(level), lv = Math.round(level);
  const bars = [1, 2, 3, 4, 5].map(k => `<i class="${k <= step ? 'on' : ''}"${k <= step ? ` style="background:${fill}"` : ''}></i>`).join('');
  return `<span class="li-meter" role="img" aria-label="${esc(L(`ระดับเทียบ ${lv} จาก 100`, `level ${lv} of 100`))}"><span class="li-meter-bars" aria-hidden="true">${bars}</span>${label ? `<span class="li-meter-text" aria-hidden="true">${esc(L('ระดับเทียบ', 'level'))} <b class="data-number">${lv}</b>/100</span>` : ''}</span>`;
}

/** A level on a 0–100 track: the middle half shaded, the middle marked, the dot in its LDS sample with an outline. */
export function track(level) {
  if (level == null) return '<span class="li-track is-empty" aria-hidden="true"></span>';
  const x = Math.max(0, Math.min(100, level));
  return `<svg class="li-track" viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect class="li-track-band" x="25" y="4" width="50" height="4" rx="2"/><rect class="li-track-line" x="0" y="5.25" width="100" height="1.5" rx=".75"/><rect class="li-track-mid" x="49.6" y="2" width=".8" height="8"/></svg><span class="li-dot" style="left:clamp(5.5px, ${x.toFixed(1)}%, calc(100% - 5.5px));background:${levelFill(level)}" aria-hidden="true"></span>`;
}

/** A small line of a monthly series, the last point marked (decorative: the card says the figures in words). */
function spark(series, {w = 120, h = 30} = {}) {
  const pts = (series || []).filter(r => Number.isFinite(r[1]));
  if (pts.length < 3) return '';
  const max = Math.max(...pts.map(r => r[1])), min = Math.min(...pts.map(r => r[1]));
  const x = k => (k / (pts.length - 1)) * (w - 4) + 2, y = v => h - 3 - ((v - min) / Math.max(max - min, 1)) * (h - 7);
  const d = pts.map((r, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)},${y(r[1]).toFixed(1)}`).join('');
  return `<svg class="li-spark" viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false"><path d="${d}"/><circle cx="${x(pts.length - 1).toFixed(1)}" cy="${y(pts.at(-1)[1]).toFixed(1)}" r="2.4"/></svg>`;
}

/** A trend in a word, a sign and a pictogram: ↑ +3.6% (the sign is the non-colour cue). */
function trend(v, {digits = 1, suffix = '%'} = {}) {
  if (!Number.isFinite(v)) return '';
  const role = v > 0.05 ? 'up' : v < -0.05 ? 'down' : 'flat';
  return `<span class="li-trend is-${role}">${pic(role)}<b class="data-number">${esc(signed(v, digits))}${esc(suffix)}</b></span>`;
}

/** Parts of a whole as one bar (each part labelled; the parts of one figure only, never across figures). */
function partsBar(parts, {label, show = null, caption = ''}) {
  const total = parts.reduce((s, p) => s + (p.value > 0 ? p.value : 0), 0);
  if (!(total > 0)) return '';
  const share = v => { const x = (100 * v) / total; return x > 0 && x < 0.05 ? L('<0.1%', '<0.1%') : pct(x, x < 1 ? 1 : 0); };
  const shown = p => (show ? show(p.value) : share(p.value));
  const kept = parts.filter(p => p.value > 0);
  const segs = kept.map(p => `<span class="li-part" style="flex:${(p.value / total).toFixed(4)};background:${p.color}" title="${esc(`${p.label} ${shown(p)}`)}"></span>`).join('');
  const keys = kept.map(p => `<span class="li-key"><i style="background:${p.color}" aria-hidden="true"></i>${esc(p.label)} <b class="data-number">${esc(shown(p))}</b></span>`).join('');
  const spoken = `${label}${caption ? ` (${caption})` : ''}: ${kept.map(p => `${p.label} ${shown(p)}`).join(', ')}`;
  return `<div class="li-parts" role="img" aria-label="${esc(spoken)}">${caption ? `<p class="li-parts-cap" aria-hidden="true">${esc(caption)}</p>` : ''}<div class="li-parts-bar" aria-hidden="true">${segs}</div><p class="li-keys" aria-hidden="true">${keys}</p></div>`;
}

/* ---------------- locator ---------------- */

/** An SVG path of a GeoJSON polygon or multipolygon in a frame (lon scaled by the cosine of the middle latitude). */
function pathOf(geom, fx, fy) {
  const polys = geom?.type === 'Polygon' ? [geom.coordinates] : geom?.type === 'MultiPolygon' ? geom.coordinates : [];
  let d = '';
  for (const poly of polys) for (const ring of poly) {
    let last = '';
    ring.forEach((c, k) => {
      const pt = `${fx(c[0]).toFixed(1)} ${fy(c[1]).toFixed(1)}`;
      if (pt === last) return;
      d += `${k ? 'L' : 'M'}${pt}`;
      last = pt;
    });
    d += 'Z';
  }
  return d;
}

/**
 * The locator: the province's outline with the unit drawn in it (its outline when the province's frame is loaded, else a
 * mark at its label point), north up. An image with a title; the head card says the same in words.
 */
export function locatorSVG({province, unitFeature = null, unitLabel = null, bbox = null, color = 'var(--text-primary)', title = '', size = 112}) {
  if (!province?.geometry) return '';
  const [w0, s0, e0, n0] = bbox || bboxOf(province.geometry);
  const k = Math.cos(((s0 + n0) / 2) * Math.PI / 180);
  const spanX = (e0 - w0) * k, spanY = n0 - s0;
  const scale = (size - 8) / Math.max(spanX, spanY);
  const ox = (size - spanX * scale) / 2, oy = (size - spanY * scale) / 2;
  const fx = lon => ox + (lon - w0) * k * scale, fy = lat => oy + (n0 - lat) * scale;
  const prov = pathOf(province.geometry, fx, fy);
  let unit = '';
  if (unitFeature?.geometry) unit = `<path class="li-loc-unit" d="${pathOf(unitFeature.geometry, fx, fy)}" style="fill:${color}"/>`;
  if (unitLabel) unit += `<circle class="li-loc-ring" cx="${fx(unitLabel[0]).toFixed(1)}" cy="${fy(unitLabel[1]).toFixed(1)}" r="7"/><circle class="li-loc-dot" cx="${fx(unitLabel[0]).toFixed(1)}" cy="${fy(unitLabel[1]).toFixed(1)}" r="2.6" style="fill:${color}"/>`;
  return `<svg class="li-locator" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="${esc(title)}"><path class="li-loc-prov" d="${prov}" fill-rule="evenodd"/>${unit}</svg>`;
}
function bboxOf(geom) {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
  for (const poly of polys) for (const ring of poly) for (const [x, y] of ring) { if (x < w) w = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y; }
  return [w, s, e, n];
}


/** A light outline of Thailand (every province, vertices decimated) with one province drawn in it; cached per session. */
let countryCache = null;
export function countryLocatorSVG(provincesGeo, code, {size = 112, color = 'var(--text-primary)', title = ''} = {}) {
  const feats = provincesGeo?.features || [];
  if (!feats.length) return '';
  if (!countryCache) {
    let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
    for (const f of feats) { const b = bboxOf(f.geometry); w = Math.min(w, b[0]); s = Math.min(s, b[1]); e = Math.max(e, b[2]); n = Math.max(n, b[3]); }
    const k = Math.cos(((s + n) / 2) * Math.PI / 180);
    const scale = (size - 6) / Math.max((e - w) * k, n - s);
    const ox = (size - (e - w) * k * scale) / 2, oy = (size - (n - s) * scale) / 2;
    const fx = lon => ox + (lon - w) * k * scale, fy = lat => oy + (n - lat) * scale;
    const thin = g => ({type: g.type, coordinates: g.type === 'Polygon' ? g.coordinates.map(r => r.filter((_, j) => j % 4 === 0 || j === r.length - 1)) : g.coordinates.map(pl => pl.map(r => r.filter((_, j) => j % 4 === 0 || j === r.length - 1)))});
    const paths = new Map(feats.map(f => [String(f.id ?? f.properties?.id), pathOf(thin(f.geometry), fx, fy)]));
    countryCache = {paths, all: [...paths.values()].join('')};
  }
  const mine = countryCache.paths.get(String(code));
  return `<svg class="li-locator" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="${esc(title)}"><path class="li-loc-prov" d="${countryCache.all}"/>${mine ? `<path class="li-loc-unit" d="${mine}" style="fill:${color}"/>` : ''}</svg>`;
}

/* ---------------- unit ---------------- */

const tile = (role, value, unit, sub = '') => `<div class="li-tile"><p class="li-tile-top">${pic(role)}<b class="data-number">${esc(value)}</b></p><p class="li-tile-label">${esc(unit)}</p>${sub ? `<p class="li-tile-sub">${esc(sub)}</p>` : ''}</div>`;

/**
 * The layers where a unit stands in the top tenth of its type nationwide (at least 10 peers with a record), as levels:
 * [{layer, value, level, rank, of}], best first.
 */
/** Highlights («เด่นเรื่อง»): the top tenth among at least 10 peers, read both ways — rank within the first 10% and level
 *  90 or more, so a count shared by many peers (ties counted at their middle) is not a highlight (DATA_METHOD.md §5). */
export const TOP_LEVEL = 90;
export const MIN_HIGHLIGHT_PEERS = 10;
export function unitHighlights(ctx, i, {levels, limit = 4}) {
  const {index, metrics} = ctx;
  if (metrics.noResult.has(i)) return [];
  const out = [];
  for (const l of metrics.layers) {
    const v = l.values[i];
    if (!Number.isFinite(v) || !inScope(l, index.units.province[i])) continue;
    const peersOf = levels.peers(l, i);
    if (peersOf.length < MIN_HIGHLIGHT_PEERS) continue;
    const level = midPctSorted(v, peersOf);
    const rank = peersOf.length - upperBound(peersOf, v) + 1;
    if (!(level >= TOP_LEVEL) || rank / peersOf.length > 0.1) continue;
    out.push({layer: l, value: v, level, rank, of: peersOf.length});
  }
  return out.sort((a, b) => b.level - a.level || b.value - a.value).slice(0, limit);
}
function upperBound(sorted, v) { let lo = 0, hi = sorted.length; while (lo < hi) { const m = (lo + hi) >> 1; if (sorted[m] <= v) lo = m + 1; else hi = m; } return lo; }

export function unitInsight(ctx, i, {levels, locator = '', typeColor = 'var(--text-primary)'} = {}) {
  const {index, metrics} = ctx;
  const u = index.units;
  const t = index.types[u.type[i]];
  const code = u.province[i];
  const typePeers = index.peersOf(i).length;
  const inProv = (index.unitsByProvince.get(code) || []).filter(j => u.type[j] === u.type[i]).length;
  const withRecord = metrics.noResult.has(i) ? 0 : metrics.layers.filter(l => Number.isFinite(l.values[i])).length;
  const hlAll = unitHighlights(ctx, i, {levels, limit: Infinity});
  const hl = hlAll.slice(0, 4);
  const parts = [];
  // head tiles
  void locator;
  parts.push(`<div class="li-head"><div class="li-tiles">
    ${tile('area', num(areaKm2(u.areaSqm[i]), areaKm2(u.areaSqm[i]) < 10 ? 2 : 1), L('ตร.กม.', 'km²'), L(`${num(areaRai(u.areaSqm[i]))} ไร่`, `${num(areaRai(u.areaSqm[i]))} rai`))}
    ${tile('dataset', `${num(withRecord)}/${num(metrics.layers.length)}`, L('ชั้นที่มีระเบียน', 'layers with a record'))}
    ${tile('rank', num(hlAll.length), L('จุดเด่น', 'highlights'), L('10% แรกของชนิด', 'top tenth of the type'))}
    ${tile('segment', num(typePeers), L(`${tg(t.th)}ทั้งประเทศ`, `${PEERS_EN[t.id] || t.en} nationwide`), L(`ในจังหวัด ${num(inProv)}`, `${num(inProv)} in the province`))}
  </div></div>`);
  if (metrics.noResult.has(i)) {
    parts.push(`<p class="li-note">${pic('dataset')}${esc(L('ทะเบียนวิจัยยังไม่มีผลนับของหน่วยนี้ในรอบนี้', 'The research sheet has no count for this unit in this snapshot'))}</p>`);
    return `<section class="li" aria-label="Locale Insight">${parts.join('')}</section>`;
  }
  // highlights
  if (hl.length) {
    const cards = hl.map(h => `<li><button type="button" class="li-hl" data-action="measure" data-id="l:${esc(h.layer.key)}" aria-label="${esc(L(`${h.layer.th} ${num(h.value)} ${h.layer.unitTh} อันดับ ${h.rank} จาก ${h.of} ${t.th}`, `${h.layer.en} ${num(h.value)} ${h.layer.unitEn}, ${h.rank} of ${h.of} ${PEERS_EN[t.id] || t.en}`))}">
      <span class="li-hl-icon">${pic(layerIcon(h.layer.key))}</span><span class="li-hl-name">${esc(layerName(h.layer))}</span>
      <span class="li-hl-value"><b class="data-number">${esc(num(h.value))}</b> ${esc(layerUnit(h.layer, h.value))}</span>
      <span class="li-hl-rank">${meter(h.level, {label: false})}<span>${esc(L(`อันดับ ${num(h.rank)}/${num(h.of)}`, `${num(h.rank)} of ${num(h.of)}`))}</span></span></button></li>`).join('');
    parts.push(`<section class="li-block" aria-labelledby="li-hl-title"><h3 id="li-hl-title" class="li-title">${pic('rank')}${esc(L('เด่นเรื่อง', 'Stands out for'))} <small>${esc(L(`เทียบ${tg(t.th)}ทั้งประเทศ`, `among ${PEERS_EN[t.id] || t.en} nationwide`))}</small></h3><ul class="li-hl-grid">${cards}</ul></section>`);
  }
  // profiles
  const layerOf = key => metrics.byKey.get(key);
  const ps = personasOf(i, {layerOf, levels, noResult: metrics.noResult});
  if (ps.length) {
    const cards = ps.map(({p, score, ranked, uses}) => {
      const g = GROUPS.find(x => x.id === p.g);
      const [cTh, cEn] = clearWords(score);
      const lv = weekLevels(p.week);
      const strip = (d, k) => `<span class="ps-row"><span class="ps-day">${esc(k ? L('ส.–อา.', 'Sat–Sun') : L('จ.–ศ.', 'Mon–Fri'))}</span><span class="ps-cells">${d.map(c => `<i class="g${c}"></i>`).join('')}</span></span>`;
      const ticks = `<span class="ps-row ps-ticks"><span class="ps-day"></span><span class="ps-cells">${[0, 6, 12, 18].map(h => `<b>${String(h).padStart(2, '0')}</b>`).join('')}</span></span>`;
      const peak = [peakHours(lv[0]), peakHours(lv[1])];
      const peakText = [peak[0] ? `${L('จ.–ศ.', 'Mon–Fri')} ${peak[0]}` : '', peak[1] ? `${L('ส.–อา.', 'Sat–Sun')} ${peak[1]}` : ''].filter(Boolean).join(' · ');
      const why = uses.map(x => nw(`${pic(layerIcon(x.layer.key))}<b class="data-number">${esc(num(x.value))}</b> ${esc(layerUnit(x.layer, x.value))}<span class="sr-only"> ${esc(layerName(x.layer))}</span>`)).join('<span class="li-sep" aria-hidden="true">·</span>');
      return `<li class="li-persona"><p class="li-p-group">${pic(g.icon)}${esc(L(g.th, g.en))}</p>
        <h4>${pic(p.icon)}<span>${esc(L(p.th, p.en))}</span> <span class="li-chip">${esc(L(cTh, cEn))}${ranked ? '' : '*'}</span></h4>
        <p class="li-p-why">${why}</p>
        <div class="ps-week" role="img" aria-label="${esc(L(`ช่วงที่น่าจะอยู่ (สมมติฐาน): ${peakText}`, `Likely hours (hypothesis): ${peakText}`))}">${strip(lv[0], 0)}${strip(lv[1], 1)}${ticks}</div>
        <p class="li-p-do">${esc(L(p.doTh, p.doEn))}</p></li>`;
    }).join('');
    const star = ps.some(x => !x.ranked) ? `<span class="li-foot">${esc(L('* ชั้นนี้มีระเบียนในหน่วยชนิดเดียวกันไม่ถึง 10 หน่วย จึงไม่จัดระดับ', '* fewer than 10 units of the type have a record of this layer, so it has no level'))}</span>` : '';
    parts.push(`<section class="li-block" aria-labelledby="li-ps-title"><h3 id="li-ps-title" class="li-title">${pic('people')}${esc(L('ใครน่าจะอยู่ตรงนี้', 'Who is likely here'))} <span class="li-tag">${esc(L('อนุมานจากข้อมูล', 'inferred from the data'))}</span></h3><ul class="li-personas">${cards}</ul><p class="li-foot">${esc(L('ชัด = ชั้นหลักของกลุ่มอยู่ครึ่งบนของหน่วยชนิดเดียวกัน · ชัดมาก = 20% แรก · แถบเวลาเป็นสมมติฐาน ไม่ได้วัดคน', 'clear = the profile’s main layer in the upper half of the units of the type · very clear = the top fifth · the hours are a hypothesis; no people are measured'))}${star ? ` ${star}` : ''}</p></section>`);
  }
  // profile by pillar
  const pillars = LAYER_GROUPS.map(g => {
    const rows = [], none = [];
    for (const l of metrics.layers.filter(x => x.group === g && inScope(x, code))) {
      const v = l.values[i];
      if (!Number.isFinite(v)) { none.push(l); continue; }
      const enough = levels.peers(l, i).length >= 10;
      rows.push({l, v, level: enough ? levels.level(l, i) : null});
    }
    rows.sort((a, b) => (b.level ?? -1) - (a.level ?? -1) || b.v - a.v);
    const row = x => `<li><button type="button" class="li-row" data-action="measure" data-id="l:${esc(x.l.key)}">${pic(layerIcon(x.l.key))}<span class="li-row-name">${esc(layerName(x.l))}</span><span class="li-row-value"><b class="data-number">${esc(num(x.v))}</b> ${esc(layerUnit(x.l, x.v))}</span><span class="li-row-track">${track(x.level)}</span><span class="li-row-level data-number">${x.level == null ? '*' : Math.round(x.level)}</span></button></li>`;
    const head = `<h4 class="li-pillar">${cueMarkup(PILLAR_SERIES[g])}<span>${esc(g)}</span> <small>${esc(L(...PILLAR_WORDS[g]))} · ${esc(L(`มีระเบียน ${num(rows.length)} ชั้น`, `${num(rows.length)} with a record`))}</small></h4>`;
    const shown = rows.slice(0, 6).map(row).join(''), more = rows.slice(6).map(row).join('');
    const missing = none.length ? `<details class="li-none"><summary>${esc(L(`ยังไม่มีระเบียน ${num(none.length)} ชั้น`, `${num(none.length)} with no record yet`))}</summary><p>${none.map(l => `<span class="li-none-item">${pic(layerIcon(l.key))}${esc(layerName(l))}</span>`).join('')}</p></details>` : '';
    return `<div class="li-pillar-block">${head}${rows.length ? `<ul class="li-rows">${shown}</ul>${more ? `<details class="li-more"><summary>${esc(L(`อีก ${num(rows.length - 6)} ชั้น`, `${num(rows.length - 6)} more`))}</summary><ul class="li-rows">${more}</ul></details>` : ''}` : ''}${missing}</div>`;
  }).join('');
  parts.push(`<section class="li-block" aria-labelledby="li-pf-title"><h3 id="li-pf-title" class="li-title">${pic('compare')}${esc(L('เทียบ', 'Against'))} ${esc(peers(t, typePeers))} <small>${esc(L('ทั้งประเทศ', 'nationwide'))}</small></h3>
    <p class="li-scale" aria-hidden="true"><span>${esc(L('น้อยกว่า', 'fewer'))}</span><span class="li-scale-bar" style="background:${SCALE_GRADIENT}"></span><span>${esc(L('มากกว่า', 'more'))}</span></p>${pillars}
    <p class="li-foot">${esc(L(`จุดบนแถบ = ระดับเทียบ (0–100) ในหน่วยชนิดเดียวกันที่มีระเบียนของชั้นนั้น · เส้นกลางคือระดับกลาง · * มีระเบียนไม่ถึง 10 หน่วยจึงไม่จัดระดับ · ไม่มีระเบียน ≠ 0`, `dot = level (0–100) among the units of the type with a record of the layer · the middle line is the middle level · * fewer than 10 units have a record, so no level · no record ≠ 0`))}</p></section>`);
  return `<section class="li" aria-label="Locale Insight">${parts.join('')}</section>`;
}

/* ---------------- province ---------------- */

const CORNERS = Object.freeze([
  Object.freeze({key: 'pop', th: 'อยู่', en: 'Live', icon: 'home', of: ['คนในทะเบียนราษฎร', 'people in the civil register'], deg: -90}),
  Object.freeze({key: 'vis', th: 'เที่ยว', en: 'Visit', icon: 'luggage', of: ['ผู้เยี่ยมเยือน 12 เดือน', 'visitors in 12 months'], deg: 150}),
  Object.freeze({key: 'gpp', th: 'ค้าขาย', en: 'Trade', icon: 'trade', of: ['ผลิตภัณฑ์มวลรวมจังหวัด', 'gross provincial product'], deg: 30}),
]);
/** Commercial District's eight types, keyed by which corners reach the middle level (50). */
export const CHARACTER_TYPES = Object.freeze({
  111: ['ครบสามด้าน', 'All three'], 110: ['อยู่ + เที่ยว', 'Live + visit'], 101: ['อยู่ + ค้าขาย', 'Live + trade'], '011': ['เที่ยว + ค้าขาย', 'Visit + trade'],
  100: ['เด่นด้านอยู่', 'Mostly live'], '010': ['เด่นด้านเที่ยว', 'Mostly visit'], '001': ['เด่นด้านค้าขาย', 'Mostly trade'], '000': ['เบาบาง', 'Sparse'],
});
export const characterType = v => v.map(x => (Math.round(x) >= 50 ? '1' : '0')).join('');

/** The three corner figures of every province and their levels among the 77: {code → [pop, vis, gpp]}. */
export function provinceCharacter(pdata) {
  const fig = {pop: {}, vis: {}, gpp: {}};
  for (const [code, d] of Object.entries(pdata || {})) {
    fig.pop[code] = d?.population?.['2026-10'];
    fig.vis[code] = d?.visitors?.twelve;
    fig.gpp[code] = d?.gpp?.million;
  }
  const lv = {pop: provinceLevels(fig.pop), vis: provinceLevels(fig.vis), gpp: provinceLevels(fig.gpp)};
  const out = {};
  for (const code of Object.keys(pdata || {})) {
    const v = CORNERS.map(c => lv[c.key][code]);
    if (v.every(x => typeof x === 'number')) out[code] = v;
  }
  return out;
}

const f1 = v => +Number(v).toFixed(1);
const at = (v, deg) => [f1(v * Math.cos((deg * Math.PI) / 180)), f1(v * Math.sin((deg * Math.PI) / 180))];
const ring = v => `M${CORNERS.map(c => at(v, c.deg).join(' ')).join('L')}Z`;
/** One triangle (levels 0–100 in the corners' order), Commercial District's character.js triangleSVG. */
export function triangleSVG(v, {title = ''} = {}) {
  const pts = CORNERS.map((c, k) => at(Math.max(0, Math.min(100, v[k])), c.deg));
  const spokes = CORNERS.map(c => `M0 0L${at(100, c.deg).join(' ')}`).join('');
  const dots = pts.map(([x, y], k) => `<circle class="chr-dot" cx="${x}" cy="${y}" r="5" fill="${levelFill(v[k])}"/>`).join('');
  return `<svg class="chr-plot" viewBox="-94 -106 188 162" width="188" height="162" role="img" aria-label="${esc(title)}">`
    + `<path class="chr-band" d="${ring(75)}${ring(25)}" fill-rule="evenodd"/><path class="chr-ring" d="${ring(100)}"/><path class="chr-spoke" d="${spokes}"/>`
    + `<path class="chr-mid" d="${ring(50)}"/><path class="chr-me" d="M${pts.map(p => p.join(' ')).join('L')}Z"/>${dots}</svg>`;
}

function characterBlock(code, character) {
  const v = character[code];
  if (!v) return '';
  const type = characterType(v);
  const same = Object.values(character).filter(x => characterType(x) === type).length;
  const n = Object.keys(character).length;
  const [tTh, tEn] = CHARACTER_TYPES[type];
  const corner = (c, k, cls) => `<span class="chr-v ${cls}">${pic(c.icon)}<span>${esc(L(c.th, c.en))}</span> <b class="data-number">${Math.round(v[k])}</b></span>`;
  const title = L(`ระดับเทียบ ${n} จังหวัด: อยู่ (คนในทะเบียน) ${Math.round(v[0])} · เที่ยว (ผู้เยี่ยมเยือน 12 เดือน) ${Math.round(v[1])} · ค้าขาย (GPP) ${Math.round(v[2])} · แบบ “${tTh}”`,
    `Levels among ${n} provinces: live (registered people) ${Math.round(v[0])} · visit (visitors, 12 months) ${Math.round(v[1])} · trade (GPP) ${Math.round(v[2])} · “${tEn}”`);
  return `<section class="li-block" aria-labelledby="li-chr-title"><h3 id="li-chr-title" class="li-title">${pic('segment')}${esc(L('ลักษณะจังหวัด', 'What kind of province'))}</h3>
    <p class="chr-lead">${esc(L(`“${tTh}”`, `“${tEn}”`))} <span class="chr-count">${esc(L(`${num(same)} จาก ${num(n)} จังหวัดเป็นแบบนี้`, `${num(same)} of ${num(n)} provinces are like this`))}</span></p>
    <figure class="chr-figure"><p class="chr-top">${corner(CORNERS[0], 0, 'is-top')}</p><div class="chr-wrap">${triangleSVG(v, {title})}</div><p class="chr-bottom">${corner(CORNERS[1], 1, 'is-left')}${corner(CORNERS[2], 2, 'is-right')}</p>
    <figcaption class="li-foot">${esc(L(`อยู่ = คนในทะเบียนราษฎร ต.ค. 2569 · เที่ยว = ผู้เยี่ยมเยือน พ.ย. 2568–ต.ค. 2569 · ค้าขาย = GPP ปี 2567 · ตัวเลขคือระดับเทียบ ${n} จังหวัด · เส้นประคือระดับกลาง แถบเทาคือครึ่งกลาง · ไม่ใช่คะแนนน่าอยู่หรือน่าลงทุน`, `live = people in the civil register, Oct 2026 · visit = visitors, Nov 2025–Oct 2026 · trade = GPP 2024 · the numbers are levels among ${n} provinces · dashed = the middle level, grey band = the middle half · not a score of liveability or investment`))}</figcaption></figure></section>`;
}

function kpiCards(code, d, character, levelsOf) {
  if (!d) return '';
  // Over time (TS-12): a card whose figure has a series in the panel's trend section links to its chart.
  const link = key => `<button type="button" class="link-button li-kpi-link" data-action="trend-jump" data-id="${key}">${esc(key === 'revenue' ? L('ดูกราฟรายปี', 'See it by year') : L('ดูกราฟรายเดือน', 'See it by month'))}</button>`;
  const card = ({role, label, value, unit, level, sub = '', chart = '', series = ''}) => `<li class="li-kpi">${pic(role)}<p class="li-kpi-label">${esc(label)}</p><p class="li-kpi-value"><b class="data-number">${esc(value)}</b> <span>${esc(unit)}</span></p>${meter(level)}${chart}${sub ? `<p class="li-kpi-sub">${sub}</p>` : ''}${series ? link(series) : ''}</li>`;
  const cards = [];
  cards.push(card({role: 'people', label: L('คนในทะเบียนราษฎร', 'Registered population'), value: compact(d.population?.['2026-10']), unit: L('คน', 'people'), level: levelsOf.pop[code],
    sub: `${trend(d.population?.yoyPct, {digits: 2})} ${esc(L('เทียบ ต.ค. 2568', 'on Oct 2025'))}`, series: 'population'}));
  const v = d.visitors || {};
  cards.push(card({role: 'luggage', label: L('ผู้เยี่ยมเยือน 12 เดือน', 'Visitors, 12 months'), value: compact(v.twelve), unit: L('คน', ''), level: levelsOf.vis[code],
    chart: `${spark(d.monthly?.visitors?.slice(-12))}${partsBar([{label: L('ไทย', 'Thai'), value: v.thai, color: 'var(--series-7-fill)'}, {label: L('ต่างชาติ', 'foreign'), value: v.foreign, color: 'var(--series-2-fill)'}], {label: L(`ผู้เยี่ยมเยือนไทยและต่างชาติ ไทย ${num(v.thai)} ต่างชาติ ${num(v.foreign)} คน`, `Thai and foreign visitors, Thai ${num(v.thai)}, foreign ${num(v.foreign)}`), caption: L('สัดส่วนเดือน ต.ค. 2569', 'split in Oct 2026')})}`,
    sub: `${trend(Number.isFinite(v.twelve) && v.twelvePrev ? (100 * (v.twelve - v.twelvePrev)) / v.twelvePrev : NaN)} ${esc(L('เทียบ 12 เดือนก่อนหน้า · ข้อมูลเบื้องต้น', 'on the 12 months before · preliminary'))}`, series: 'visitors'}));
  const c = d.cars || {};
  cards.push(card({role: 'vehicle', label: L('รถจดทะเบียนใหม่ ม.ค.–ต.ค.', 'New vehicles, Jan–Oct'), value: compact(c.janOct2026), unit: L('คัน', 'vehicles'), level: levelsOf.cars[code],
    chart: spark(d.monthly?.cars?.slice(-24)), sub: `${trend(c.janOctYoyPct)} ${esc(L('เทียบปี 2568', 'on 2025'))}`, series: 'vehicles'}));
  const g = d.gpp || {};
  cards.push(card({role: 'economy', label: L('GPP ปี 2567', 'GPP 2024'), value: compact(Number.isFinite(g.million) ? g.million * 1e6 : NaN), unit: L('บาท', 'baht'), level: levelsOf.gpp[code],
    sub: `${pic('people')}${esc(L(`ต่อหัว ${num(g.perCapita)} บาท`, `${num(g.perCapita)} baht per person`))}`}));
  const inc = d.laoIncome || {}, fy = inc.latestYear, fyTh = Number(fy) + 543, parts = inc.years?.[fy];
  if (inc.status === 'outside_source_scope') {
    cards.push(card({role: 'wallet', label: L('รายได้ อปท.', 'Local-government revenue'), value: '—', unit: '', level: null, sub: esc(L('นอกขอบเขตของแหล่ง', 'outside the source’s scope'))}));
  } else {
    const years = Object.entries(inc.years || {}).filter(([, y]) => Number.isFinite(y.total)).sort(([a], [b]) => a.localeCompare(b));
    const max = Math.max(...years.map(([, y]) => y.total), 1);
    const bars = years.length > 2 ? `<span class="li-cols" aria-hidden="true">${years.map(([yr, y]) => `<i style="height:${Math.max(6, (100 * y.total) / max).toFixed(0)}%" title="${esc(`${yr} ${num(y.total, 0)}`)}"></i>`).join('')}</span><span class="li-cols-axis" aria-hidden="true"><span>${esc(years[0][0])}</span><span>${esc(years.at(-1)[0])}</span></span>` : '';
    cards.push(card({role: 'wallet', label: L(`รายได้ อปท. ปีงบ ${fyTh}`, `Local-government revenue, FY${fy}`), value: compact(Number.isFinite(inc.latestMillion) ? inc.latestMillion * 1e6 : NaN), unit: L('บาท', 'baht'), level: levelsOf.inc[code], chart: bars,
      sub: partsBar([{label: L('จัดเก็บเอง', 'own'), value: parts?.self, color: 'var(--series-4-fill)'}, {label: L('รัฐจัดสรร', 'allocated'), value: parts?.allocated, color: 'var(--series-7-fill)'}, {label: L('เงินอุดหนุน', 'grants'), value: parts?.grants, color: 'var(--series-3-fill)'}], {label: L(`สัดส่วนรายได้ปีงบ ${fyTh}`, `Revenue parts, FY${fy}`)}), series: 'revenue'}));
  }
  const r = d.roads || {};
  if (r.status === 'outside_source_scope') {
    cards.push(card({role: 'road', label: L('ถนนท้องถิ่นที่รายงาน', 'Local roads reported'), value: '—', unit: '', level: null, sub: esc(L('นอกขอบเขตของแหล่ง', 'outside the source’s scope'))}));
  } else {
    cards.push(card({role: 'road', label: L('ถนนท้องถิ่นที่รายงาน', 'Local roads reported'), value: num(r.km, 0), unit: L('กม.', 'km'), level: levelsOf.roads[code],
      sub: partsBar([{label: L('คอนกรีต', 'concrete'), value: r.concrete, color: 'var(--series-9-fill)'}, {label: L('ลาดยาง', 'asphalt'), value: r.asphalt, color: 'var(--series-8-fill)'}, {label: L('ลูกรัง', 'gravel'), value: r.gravel, color: 'var(--series-2-fill)'}], {label: L('ผิวถนน', 'Surface')})}));
  }
  return `<section class="li-block" aria-labelledby="li-kpi-title"><h3 id="li-kpi-title" class="li-title">${pic('economy')}${esc(L('ตัวเลขสำคัญของจังหวัด', 'The province in figures'))} <small>${esc(L('ระดับเทียบ 77 จังหวัด', 'levels among the 77 provinces'))}</small></h3><ul class="li-kpis">${cards.join('')}</ul>
    <p class="li-foot">${esc(L('แต่ละการ์ดมีหน่วยและช่วงเวลาของแหล่งเอง ไม่รวมหรือหารข้ามการ์ด · กราฟเส้นคือรายเดือนล่าสุด · ที่มาอยู่ในวิธีนับ', 'Each card keeps its source’s unit and period; none is added to or divided by another · the lines are the latest months · sources in the method'))}</p></section>`;
}

/** Province levels of the figures on the cards, among the 77. */
export function provinceFigureLevels(pdata) {
  const pick = f => provinceLevels(Object.fromEntries(Object.entries(pdata || {}).map(([code, d]) => [code, f(d)])));
  return {
    pop: pick(d => d?.population?.['2026-10']), vis: pick(d => d?.visitors?.twelve), cars: pick(d => d?.cars?.janOct2026), gpp: pick(d => d?.gpp?.million),
    inc: pick(d => (d?.laoIncome?.status === 'outside_source_scope' ? NaN : d?.laoIncome?.latestMillion)), roads: pick(d => (d?.roads?.status === 'outside_source_scope' ? NaN : d?.roads?.km)),
  };
}

/** The layers where a province ranks in the top tenth of the provinces with a record (by its counted total). */
export function provinceHighlights(ctx, code, {limit = 6} = {}) {
  const {metrics} = ctx;
  const out = [];
  for (const l of metrics.layers) {
    if (!inScope(l, code)) continue;
    const totals = Object.entries(l.province || {}).filter(([, v]) => v > 0);
    const mine = l.province?.[code];
    if (!(mine > 0) || totals.length < MIN_HIGHLIGHT_PEERS) continue;
    const level = provinceLevels(Object.fromEntries(totals))[code];
    const rank = totals.filter(([, v]) => v > mine).length + 1;
    if (!(level >= TOP_LEVEL) || rank / totals.length > 0.1) continue;
    out.push({layer: l, value: mine, level, rank, of: totals.length});
  }
  return out.sort((a, b) => b.level - a.level || b.value - a.value).slice(0, limit);
}

/**
 * Each type of the province's units opens the list of its units (owner 2026-12-17 16:25: a chart's parts open the areas
 * they count): a disclosure per type, its swatch and count beside its name, the units by name, each a button that opens
 * the unit. The list is the reading of the parts bar that is not a picture.
 */
function typeLists(u, list, types, color) {
  const title = i => (EN && u.nameEn[i] ? u.nameEn[i] : u.name[i]);
  const thaiOnly = i => (EN && !u.nameEn[i] ? ' lang="th" translate="no"' : '');
  return `<div class="li-type-lists">${types.map(x => {
    const ids = list.filter(i => u.type[i] === x.ti).sort((a, b) => title(a).localeCompare(title(b), EN ? 'en' : 'th'));
    const names = ids.map(i => `<button type="button" class="link-button" data-action="open-unit" data-id="${i}"${thaiOnly(i)}>${esc(title(i))}</button>`).join(', ');
    return `<details class="li-mix-more li-type-list"><summary><i class="li-type-swatch" style="background:${color(x.t)}" aria-hidden="true"></i>${esc(L(`${x.t.th} ${num(x.n)} แห่ง · ดูรายชื่อ`, `${x.t.en}: ${num(x.n)} · see the list`))}</summary><span class="li-mix-eg">${names}</span></details>`;
  }).join('')}</div>`;
}

export function provinceInsight(ctx, code, {character, figureLevels, locator = ''} = {}) {
  const {index, metrics, pdata} = ctx;
  const p = index.provinceById.get(code);
  const u = index.units;
  const list = index.unitsByProvince.get(code) || [];
  const bkk = code === 'BKK';
  const d = pdata?.[code];
  const parts = [];
  void locator;
  parts.push(`<div class="li-head"><div class="li-tiles">
    ${tile('people', num((d?.population?.['2026-10'] ?? NaN) / 1e6, 2), L('ล้านคน', 'million people'), L('ทะเบียนราษฎร ต.ค. 2569', 'civil register, Oct 2026'))}
    ${tile('area', num(areaKm2(p.areaSqm)), L('ตร.กม.', 'km²'), L(`${num(areaRai(p.areaSqm) / 1e6, 2)} ล้านไร่`, `${num(areaRai(p.areaSqm) / 1e6, 2)} million rai`))}
    ${tile('gov', num(list.length), bkk ? L('แขวง', 'khwaeng') : L('อปท.', 'local govts'), bkk ? L(`${num(p.districts || 50)} เขต`, `${num(p.districts || 50)} districts`) : L('ที่มีขอบ', 'with an outline'))}
    ${tile('dataset', num(metrics.layers.filter(l => l.province?.[code] > 0).length), L('ชั้นที่มีระเบียน', 'layers with a record'), L(`จาก ${metrics.layers.length}`, `of ${metrics.layers.length}`))}
  </div></div>`);
  // composition: units by type, in counts and in area
  const types = index.types.map((t, ti) => ({t, ti, n: list.filter(i => u.type[i] === ti).length, area: list.filter(i => u.type[i] === ti).reduce((s, i) => s + (u.areaSqm[i] || 0), 0)})).filter(x => x.n);
  if (types.length > 1) {
    const color = t => `var(--series-${t.series}-fill)`;
    parts.push(`<section class="li-block" aria-labelledby="li-cmp-title"><h3 id="li-cmp-title" class="li-title">${pic('gov')}${esc(bkk ? L('แขวงในจังหวัด', 'Khwaeng of the province') : L('อปท. ในจังหวัด', 'Local governments in the province'))}</h3>
      <p class="li-sub">${esc(L('จำนวน', 'By count'))}</p>${partsBar(types.map(x => ({label: L(x.t.th, x.t.en), value: x.n, color: color(x.t)})), {label: L('จำนวนตามชนิด', 'Count by type'), show: v => num(v)})}
      <p class="li-sub">${esc(L('พื้นที่', 'By area'))}</p>${partsBar(types.map(x => ({label: L(x.t.th, x.t.en), value: x.area, color: color(x.t)})), {label: L('พื้นที่ตามชนิด', 'Area by type')})}${typeLists(u, list, types, color)}</section>`);
  }
  parts.push(characterBlock(code, character));
  parts.push(kpiCards(code, d, character, figureLevels));
  const hl = provinceHighlights(ctx, code);
  if (hl.length) {
    const cards = hl.map(h => `<li><button type="button" class="li-hl" data-action="measure" data-id="l:${esc(h.layer.key)}"><span class="li-hl-icon">${pic(layerIcon(h.layer.key))}</span><span class="li-hl-name">${esc(layerName(h.layer))}</span><span class="li-hl-value"><b class="data-number">${esc(num(h.value))}</b> ${esc(layerUnit(h.layer, h.value))}</span><span class="li-hl-rank">${meter(h.level, {label: false})}<span>${esc(L(`อันดับ ${num(h.rank)}/${num(h.of)}`, `${num(h.rank)} of ${num(h.of)}`))}</span></span></button></li>`).join('');
    parts.push(`<section class="li-block" aria-labelledby="li-phl-title"><h3 id="li-phl-title" class="li-title">${pic('rank')}${esc(L('เด่นเรื่อง', 'Stands out for'))} <small>${esc(L('10% แรกของจังหวัดที่มีระเบียน', 'top tenth of the provinces with a record'))}</small></h3><ul class="li-hl-grid">${cards}</ul></section>`);
  }
  return `<section class="li" aria-label="Locale Insight">${parts.join('')}</section>`;
}

/* ---------------- country ---------------- */

/** The first finding as two bars: the share of a layer's records and the share of the area, side by side. */
export function shareBars({recordsShare, areaShare, recordsLabel, areaLabel}) {
  const bar = (v, cls, label) => `<div class="li-share ${cls}"><span class="li-share-label">${esc(label)}</span><span class="li-share-track" aria-hidden="true"><span style="width:${Math.max(1, Math.min(100, v)).toFixed(1)}%"></span></span><b class="data-number">${esc(pct(v, v < 10 ? 1 : 0))}</b></div>`;
  return `<div class="li-shares" role="img" aria-label="${esc(`${recordsLabel} ${pct(recordsShare, 0)} · ${areaLabel} ${pct(areaShare, 1)}`)}">${bar(recordsShare, 'is-records', recordsLabel)}${bar(areaShare, 'is-area', areaLabel)}</div>`;
}

/** The provinces by the type of their triangle: eight chips with their counts (a province list opens the province). */
export function characterMix(index, character) {
  const by = {};
  for (const [code, v] of Object.entries(character)) (by[characterType(v)] ||= []).push(code);
  const order = ['111', '110', '101', '011', '100', '010', '001', '000'];
  const name = code => { const p = index.provinceById.get(code); return p ? (EN && p.nameEn ? p.nameEn : p.name) : code; };
  const rows = order.filter(k => by[k]?.length).map(k => {
    const [th, en] = CHARACTER_TYPES[k];
    const marks = CORNERS.map((c, j) => `<i class="${k[j] === '1' ? 'on' : ''}" title="${esc(L(c.th, c.en))}">${pic(c.icon)}</i>`).join('');
    // every province of the type, the first four in view and the rest behind “อีก N จังหวัด” (owner 2026-12-02 21:56)
    const link = code => `<button type="button" class="link-button" data-action="open-province" data-id="${esc(code)}">${esc(name(code))}</button>`;
    const all = by[k].sort((a, b) => name(a).localeCompare(name(b), EN ? 'en' : 'th'));
    const first = all.slice(0, 4).map(link).join(', ');
    const rest = all.slice(4);
    const more = rest.length ? `<details class="li-mix-more"><summary>${esc(L(`อีก ${num(rest.length)} จังหวัด`, `${num(rest.length)} more`))}</summary><span class="li-mix-eg">${rest.map(link).join(', ')}</span></details>` : '';
    return `<li><span class="li-mix-marks" aria-hidden="true">${marks}</span><span class="li-mix-name">${esc(L(th, en))}</span><b class="data-number">${num(by[k].length)}</b><span class="li-mix-eg">${first}</span>${more}</li>`;
  }).join('');
  return `<section class="li-block" aria-labelledby="li-mix-title"><h3 id="li-mix-title" class="li-title">${pic('segment')}${esc(L('จังหวัดแบบไหน', 'What kind of province'))} <small>${esc(L('อยู่ · เที่ยว · ค้าขาย เทียบ 77 จังหวัด', 'live · visit · trade among the 77'))}</small></h3><ul class="li-mix">${rows}</ul><p class="li-foot">${esc(L('ไอคอนเข้ม = ด้านที่ถึงระดับกลาง (50) ขึ้นไป · อยู่ = คนในทะเบียน · เที่ยว = ผู้เยี่ยมเยือน 12 เดือน · ค้าขาย = GPP', 'a dark icon = the side at or above the middle level (50) · live = registered people · visit = visitors, 12 months · trade = GPP'))}</p></section>`;
}

/* ---------------- Thailand (0.3.0) ---------------- */

/**
 * The country's Locale Insight (owner 2026-12-02 21:56: the Thailand view should have the Locale Insight visuals too).
 * Figures are the sums of the provinces' own figures, same field and period, labelled “รวม 77 จังหวัด” (76 where Bangkok
 * is outside a source's scope); a visitor who visits several provinces is counted in each, and the card says so. Nothing
 * is divided by another figure. Concentration = the share of the sum held by the first province, the next four and the
 * rest (DATA_METHOD.md §14).
 */
const CONC = [COUNT_SCALE.lut[34], COUNT_SCALE.lut[20], COUNT_SCALE.lut[6]];
export function countryFigures(pdata, index) {
  const codes = Object.keys(pdata || {});
  const name = code => { const p = index?.provinceById.get(code); return p ? (EN && p.nameEn ? p.nameEn : p.name) : code; };
  const series = f => codes.map(c => [c, f(pdata[c])]).filter(([, v]) => Number.isFinite(v));
  const sum = rows => rows.reduce((s, [, v]) => s + v, 0);
  const spread = rows => {
    const sorted = [...rows].sort((a, b) => b[1] - a[1]);
    const total = sum(sorted);
    return {total, n: sorted.length, top: sorted[0] ? {code: sorted[0][0], name: name(sorted[0][0]), value: sorted[0][1]} : null, next4: sum(sorted.slice(1, 5)), rest: sum(sorted.slice(5))};
  };
  const monthly = key => {
    const byMonth = new Map();
    for (const c of codes) for (const [ym, v] of pdata[c]?.monthly?.[key] || []) if (Number.isFinite(v)) { const m = byMonth.get(ym) || {s: 0, n: 0}; m.s += v; m.n += 1; byMonth.set(ym, m); }
    return [...byMonth].filter(([, m]) => m.n === codes.length).sort(([a], [b]) => a.localeCompare(b)).map(([ym, m]) => [ym, m.s]);
  };
  const scoped = (d, key) => d?.[key]?.status !== 'outside_source_scope';
  const years = {};
  for (const c of codes) {
    if (!scoped(pdata[c], 'laoIncome')) continue;
    for (const [yr, y] of Object.entries(pdata[c]?.laoIncome?.years || {})) if (Number.isFinite(y.total)) { const t = years[yr] || {total: 0, self: 0, allocated: 0, grants: 0, n: 0}; t.total += y.total; t.self += y.self || 0; t.allocated += y.allocated || 0; t.grants += y.grants || 0; t.n += 1; years[yr] = t; }
  }
  const incomeProvinces = codes.filter(c => scoped(pdata[c], 'laoIncome')).length;
  return {
    provinces: codes.length,
    pop: {now: spread(series(d => d?.population?.['2026-10'])), before: sum(series(d => d?.population?.['2025-10']))},
    vis: {now: spread(series(d => d?.visitors?.twelve)), before: sum(series(d => d?.visitors?.twelvePrev)), thai: sum(series(d => d?.visitors?.thai)), foreign: sum(series(d => d?.visitors?.foreign)), monthly: monthly('visitors')},
    cars: {now: spread(series(d => d?.cars?.janOct2026)), before: sum(series(d => d?.cars?.janOct2025)), monthly: monthly('cars')},
    gpp: {now: spread(series(d => d?.gpp?.million))},
    inc: {now: spread(series(d => (scoped(d, 'laoIncome') ? d?.laoIncome?.latestMillion : NaN))), years: Object.entries(years).filter(([, t]) => t.n === incomeProvinces).sort(([a], [b]) => a.localeCompare(b)), provinces: incomeProvinces},
    roads: {now: spread(series(d => (scoped(d, 'roads') ? d?.roads?.km : NaN))), parts: {concrete: sum(series(d => (scoped(d, 'roads') ? d?.roads?.concrete : NaN))), asphalt: sum(series(d => (scoped(d, 'roads') ? d?.roads?.asphalt : NaN))), gravel: sum(series(d => (scoped(d, 'roads') ? d?.roads?.gravel : NaN)))}},
  };
}

/**
 * Where a layer's places sit: the first province's share of the national count and how many provinces hold half.
 * Point layers only (places counted by their point): an extent layer is an area estimate in its own grain (parks in
 * ไร่ from 40 m cells, industrial estates by outline) and Bangkok-only layers have no national spread.
 */
export function layerConcentration(metrics, index) {
  const out = [];
  for (const l of metrics.layers) {
    if (l.kind !== 'point' || !inScope(l, 'CMI')) continue;
    const rows = Object.entries(l.province || {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    const total = rows.reduce((s, [, v]) => s + v, 0);
    if (total < 50) continue;
    let acc = 0, half = 0;
    for (const [, v] of rows) { acc += v; half += 1; if (acc >= total / 2) break; }
    const p = index.provinceById.get(rows[0][0]);
    out.push({layer: l, total, top: {code: rows[0][0], name: p ? (EN && p.nameEn ? p.nameEn : p.name) : rows[0][0], value: rows[0][1]}, share: (100 * rows[0][1]) / total, half, provinces: rows.length});
  }
  return out.sort((a, b) => b.share - a.share);
}

export function countryInsight(ctx, {character} = {}) {
  const {index, metrics, pdata} = ctx;
  const u = index.units;
  const f = countryFigures(pdata, index);
  const lao = u.kind.filter(k => k === 'M').length, khw = u.kind.length - lao;
  const areaSqm = index.provinces.reduce((s, p) => s + (p.areaSqm || 0), 0);
  const parts = [];
  parts.push(`<div class="li-head"><div class="li-tiles">
    ${tile('people', num(f.pop.now.total / 1e6, 1), L('ล้านคน', 'million people'), L(`ทะเบียนราษฎร ต.ค. 2569 · รวม ${num(f.pop.now.n)} จังหวัด`, `civil register, Oct 2026 · ${num(f.pop.now.n)} provinces`))}
    ${tile('area', num(areaKm2(areaSqm)), L('ตร.กม.', 'km²'), L(`${num(areaRai(areaSqm) / 1e6, 1)} ล้านไร่ · 77 จังหวัด`, `${num(areaRai(areaSqm) / 1e6, 1)} million rai · 77 provinces`))}
    ${tile('gov', num(lao), L('อปท. ที่มีขอบ', 'local govts with an outline'), L(`และแขวง ${num(khw)}`, `and ${num(khw)} khwaeng`))}
    ${tile('dataset', num(metrics.layers.length), L('ชั้นข้อมูล', 'layers'), 'Land · Location · Living')}
  </div></div>`);
  if (character) parts.push(characterMix(index, character));
  parts.push(countryCards(f));
  parts.push(concentrationBlock(layerConcentration(metrics, index)));
  // the units by type, nationwide, in counts and in area (the province view's bars)
  const types = index.types.map((t, ti) => {
    let n = 0, area = 0;
    for (let i = 0; i < index.n; i++) if (u.type[i] === ti) { n += 1; area += u.areaSqm[i] || 0; }
    return {t, n, area};
  }).filter(x => x.n);
  const color = t => `var(--series-${t.series}-fill)`;
  parts.push(`<section class="li-block" aria-labelledby="li-ccmp-title"><h3 id="li-ccmp-title" class="li-title">${pic('gov')}${esc(L('อปท. และแขวงทั้งประเทศ', 'Local governments and khwaeng'))}</h3>
    <p class="li-sub">${esc(L('จำนวน', 'By count'))}</p>${partsBar(types.map(x => ({label: L(x.t.th, x.t.en), value: x.n, color: color(x.t)})), {label: L('จำนวนตามชนิด', 'Count by type'), show: v => num(v)})}
    <p class="li-sub">${esc(L('พื้นที่', 'By area'))}</p>${partsBar(types.map(x => ({label: L(x.t.th, x.t.en), value: x.area, color: color(x.t)})), {label: L('พื้นที่ตามชนิด', 'Area by type')})}
    <p class="li-foot">${esc(L('อบจ. 76 แห่งและกรุงเทพมหานครเป็นหน่วยกำกับดูแลทั้งจังหวัด ไม่นับเป็นพื้นที่ในชั้นนี้', 'The 76 provincial administrative organisations and Bangkok govern whole provinces and are not areas of this layer'))}</p></section>`);
  return `<section class="li" aria-label="Locale Insight">${parts.join('')}</section>`;
}

function concentrationBars(s, {label}) {
  if (!s?.top || !(s.total > 0)) return '';
  const others = s.n - 5;
  return partsBar([
    {label: s.top.name, value: s.top.value, color: CONC[0]},
    {label: L('อีก 4 จังหวัด', 'next 4'), value: s.next4, color: CONC[1]},
    {label: L(`อีก ${num(others)} จังหวัด`, `other ${num(others)}`), value: s.rest, color: CONC[2]},
  ], {label});
}

function countryCards(f) {
  const card = ({role, label, value, unit, sub = '', chart = ''}) => `<li class="li-kpi">${pic(role)}<p class="li-kpi-label">${esc(label)}</p><p class="li-kpi-value"><b class="data-number">${esc(value)}</b> <span>${esc(unit)}</span></p>${chart}${sub ? `<p class="li-kpi-sub">${sub}</p>` : ''}</li>`;
  const change = (now, before) => (now > 0 && before > 0 ? (100 * (now - before)) / before : NaN);
  const cards = [];
  cards.push(card({role: 'people', label: L(`คนในทะเบียนราษฎร · รวม ${num(f.pop.now.n)} จังหวัด`, `Registered population · ${num(f.pop.now.n)} provinces`), value: compact(f.pop.now.total), unit: L('คน', 'people'),
    chart: concentrationBars(f.pop.now, {label: L('คนในทะเบียนตามจังหวัด', 'Registered people by province')}),
    sub: `${trend(change(f.pop.now.total, f.pop.before), {digits: 2})} ${esc(L('เทียบ ต.ค. 2568', 'on Oct 2025'))}`}));
  cards.push(card({role: 'luggage', label: L(`ผู้เยี่ยมเยือน 12 เดือน · รวม ${num(f.vis.now.n)} จังหวัด`, `Visitors, 12 months · ${num(f.vis.now.n)} provinces`), value: compact(f.vis.now.total), unit: L('คน', 'people'),
    chart: `${spark(f.vis.monthly.slice(-12))}${concentrationBars(f.vis.now, {label: L('ผู้เยี่ยมเยือนตามจังหวัด', 'Visitors by province')})}${partsBar([{label: L('ไทย', 'Thai'), value: f.vis.thai, color: 'var(--series-7-fill)'}, {label: L('ต่างชาติ', 'foreign'), value: f.vis.foreign, color: 'var(--series-2-fill)'}], {label: L('ผู้เยี่ยมเยือนไทยและต่างชาติ', 'Thai and foreign visitors'), caption: L('สัดส่วนเดือน ต.ค. 2569', 'split in Oct 2026')})}`,
    sub: `${trend(change(f.vis.now.total, f.vis.before))} ${esc(L('เทียบ 12 เดือนก่อนหน้า · คนที่เที่ยวหลายจังหวัดนับทุกจังหวัด · ข้อมูลเบื้องต้น', 'on the 12 months before · a visitor to several provinces counts in each · preliminary'))}`}));
  cards.push(card({role: 'vehicle', label: L(`รถจดทะเบียนใหม่ ม.ค.–ต.ค. · รวม ${num(f.cars.now.n)} จังหวัด`, `New vehicles, Jan–Oct · ${num(f.cars.now.n)} provinces`), value: compact(f.cars.now.total), unit: L('คัน', 'vehicles'),
    chart: `${spark(f.cars.monthly.slice(-24))}${concentrationBars(f.cars.now, {label: L('รถจดทะเบียนใหม่ตามจังหวัด', 'New vehicles by province')})}`,
    sub: `${trend(change(f.cars.now.total, f.cars.before))} ${esc(L('เทียบ ม.ค.–ต.ค. 2568', 'on Jan–Oct 2025'))}`}));
  cards.push(card({role: 'economy', label: L(`GPP ปี 2567 · รวม ${num(f.gpp.now.n)} จังหวัด`, `GPP 2024 · ${num(f.gpp.now.n)} provinces`), value: compact(f.gpp.now.total * 1e6), unit: L('บาท', 'baht'),
    chart: concentrationBars(f.gpp.now, {label: L('GPP ตามจังหวัด', 'GPP by province')}), sub: esc(L('ข้อมูลเบื้องต้น', 'preliminary'))}));
  const years = f.inc.years;
  const max = Math.max(...years.map(([, y]) => y.total), 1);
  const cols = years.length > 2 ? `<span class="li-cols" aria-hidden="true">${years.map(([yr, y]) => `<i style="height:${Math.max(6, (100 * y.total) / max).toFixed(0)}%" title="${esc(`${yr} ${num(y.total, 0)}`)}"></i>`).join('')}</span><span class="li-cols-axis" aria-hidden="true"><span>${esc(years[0][0])}</span><span>${esc(years.at(-1)[0])}</span></span>` : '';
  const [fy, last] = years.at(-1) || [], fyTh = Number(fy) + 543;
  cards.push(card({role: 'wallet', label: L(`รายได้ อปท. ปีงบ ${fyTh} · รวม ${num(f.inc.provinces)} จังหวัด`, `Local-government revenue, FY${fy} · ${num(f.inc.provinces)} provinces`), value: compact(f.inc.now.total * 1e6), unit: L('บาท', 'baht'),
    chart: `${cols}${last ? partsBar([{label: L('จัดเก็บเอง', 'own'), value: last.self, color: 'var(--series-4-fill)'}, {label: L('รัฐจัดสรร', 'allocated'), value: last.allocated, color: 'var(--series-7-fill)'}, {label: L('เงินอุดหนุน', 'grants'), value: last.grants, color: 'var(--series-3-fill)'}], {label: L(`สัดส่วนรายได้ปีงบ ${fyTh}`, `Revenue parts, FY${fy}`)}) : ''}`,
    sub: esc(L('กรุงเทพฯ นอกขอบเขตของแหล่ง', 'Bangkok is outside the source’s scope'))}));
  cards.push(card({role: 'road', label: L(`ถนนท้องถิ่นที่รายงาน · รวม ${num(f.roads.now.n)} จังหวัด`, `Local roads reported · ${num(f.roads.now.n)} provinces`), value: num(f.roads.now.total, 0), unit: L('กม.', 'km'),
    chart: partsBar([{label: L('คอนกรีต', 'concrete'), value: f.roads.parts.concrete, color: 'var(--series-9-fill)'}, {label: L('ลาดยาง', 'asphalt'), value: f.roads.parts.asphalt, color: 'var(--series-8-fill)'}, {label: L('ลูกรัง', 'gravel'), value: f.roads.parts.gravel, color: 'var(--series-2-fill)'}], {label: L('ผิวถนน', 'Surface')}),
    sub: esc(L('กรุงเทพฯ นอกขอบเขตของแหล่ง', 'Bangkok is outside the source’s scope'))}));
  return `<section class="li-block" aria-labelledby="li-ckpi-title"><h3 id="li-ckpi-title" class="li-title">${pic('economy')}${esc(L('ตัวเลขสำคัญของประเทศ', 'Thailand in figures'))} <small>${esc(L('ผลรวมของจังหวัด', 'sums of the provinces'))}</small></h3><ul class="li-kpis">${cards.join('')}</ul>
    <p class="li-foot">${esc(L('แต่ละการ์ดคือผลรวมของจังหวัดในช่องและช่วงเวลาเดียวกัน ไม่รวมหรือหารข้ามการ์ด · แถบสีบอกว่าจังหวัดแรก 4 จังหวัดถัดไป และที่เหลือ ถือส่วนเท่าไร · กราฟเส้นคือรายเดือนล่าสุด', 'Each card sums the provinces’ figure for the same field and period; none is added to or divided by another · the bar shows the share of the first province, the next four and the rest · the lines are the latest months'))}</p></section>`;
}

function concentrationBlock(list) {
  if (!list.length) return '';
  const cards = list.slice(0, 6).map(c => `<li><button type="button" class="li-hl" data-action="measure" data-id="l:${esc(c.layer.key)}"><span class="li-hl-icon">${pic(layerIcon(c.layer.key))}</span><span class="li-hl-name">${esc(layerName(c.layer))}</span><span class="li-hl-value"><b class="data-number">${esc(pct(c.share, 0))}</b> ${esc(L(`อยู่ที่${c.top.name}`, `in ${c.top.name}`))}</span><span class="li-hl-rank"><span>${esc(L(`ครึ่งหนึ่งอยู่ใน ${num(c.half)} จังหวัด`, `half in ${num(c.half)} ${c.half === 1 ? 'province' : 'provinces'}`))}</span></span></button></li>`).join('');
  const even = [...list].sort((a, b) => a.share - b.share).slice(0, 3);
  const evenText = even.map(c => L(`${layerName(c.layer)} (จังหวัดแรก ${pct(c.share, 0)})`, `${layerName(c.layer)} (first province ${pct(c.share, 0)})`)).join(' · ');
  return `<section class="li-block" aria-labelledby="li-conc-title"><h3 id="li-conc-title" class="li-title">${pic('rank')}${esc(L('กระจุกตัวที่ไหน', 'Where things concentrate'))} <small>${esc(L('ส่วนของจังหวัดที่มีมากที่สุด', 'the share of the first province'))}</small></h3><ul class="li-hl-grid li-conc-grid">${cards}</ul>
    <p class="li-foot">${esc(L(`กระจายที่สุด: ${evenText}`, `Most spread: ${evenText}`))} · ${esc(L('นับจากชั้นจุดที่มีอย่างน้อย 50 ระเบียน ไม่รวมชั้นพื้นที่ (สวนสาธารณะเป็นไร่ นิคมอุตสาหกรรม) และชั้นที่มีเฉพาะกรุงเทพฯ', 'point layers with at least 50 records; area layers (parks in rai, estates) and Bangkok-only layers left out'))}</p></section>`;
}
