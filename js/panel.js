/**
 * CityMETER · Administrative Area — the panel: the country, a province, a unit (อปท. or แขวง), and the table.
 *
 * Order in every view (MBB §3.7, the family's panels): what is measured → how it compares with peers that are named and
 * counted → what it may mean, then the one provenance line (dataset · source · date · boundary). Peers are always the
 * units of the same type (a แขวง with the 180 แขวง, a เทศบาลตำบล with the 2,247 เทศบาลตำบล); a unit without a counted
 * record of a layer is not ranked and is never shown as 0.
 */
import {L, isEnglish, nameOf, provinceValue, unitValue, provenance, inScope, INDICATORS, GROUP_LABEL, thaiDate, englishDate, periodText, BANGKOK_ONLY} from './measures.js';
import {shortName, rankAmong, areaKm2, areaRai, LAYER_GROUPS} from './model.js';
import {productionHref} from './shell/area-path.js';
import {esc, num, pct, signed, tg, countWord} from './format.js';
import {unitInsight, provinceInsight, shareBars, locatorSVG, countryLocatorSVG, pic, countryInsight} from './insight.js';
import {unitMembersBlock, provinceMembersBlock} from './members.js';

export {esc, num, pct};

const EN = isEnglish();

/** Names: a province reads its English name on an English page; a unit name is Thai unless the data has English. */
export const provinceName = p => (p ? (EN && p.nameEn ? p.nameEn : p.name) : '');
export const unitName = (index, i) => (EN && index.units.nameEn[i] ? index.units.nameEn[i] : index.units.name[i]);
export const unitLabel = (index, i) => (EN && index.units.nameEn[i] ? index.units.nameEn[i] : shortName(index.units.name[i]));
const typeOf = (index, i) => index.types[index.units.type[i]];
export const typeName = t => (t ? L(t.th, t.en) : '');
/** The peers of a type in a sentence: “เทศบาลตำบล” / “subdistrict municipalities”. */
const PEERS_EN = {city: 'city municipalities', town: 'town municipalities', 'subdistrict-municipality': 'subdistrict municipalities', sao: 'subdistrict administrative organisations',
  special: 'special local governments', pending: 'local governments under type review', khwaeng: 'khwaeng'};
export const peerWord = t => (t ? L(t.th, PEERS_EN[t.id] || String(t.en).toLowerCase()) : '');
const areaWord = (index, i) => (index.units.kind[i] === 'S' ? L('เขต', 'District') : L('อำเภอ', 'District'));
const thaiLang = text => (EN && /[ก-๙]/.test(text) ? ' lang="th"' : '');
/** A text from a source that may be Thai on an English page: its own element, marked Thai (it stays as the source writes it). */
const part = text => (EN && /[ก-๙]/.test(String(text)) ? `<span lang="th">${esc(text)}</span>` : esc(text));
/** “อำเภอเมืองสมุทรปราการ” / “เขตคลองเตย”; in English “Khlong Toei District”, or the Thai name in its own element. */
function districtText(index, i) {
  const u = index.units;
  if (!EN) return esc(`${areaWord(index, i)}${u.district[i] || '—'}`);
  if (u.districtEn[i]) return esc(`${u.districtEn[i]} District`);
  return u.district[i] ? `${part(u.district[i])} ${esc('District')}` : '—';
}

/** Value text with the measure's unit, or the state in words. */
export function valueText(m, r) {
  if (!r || r.state === 'measured') {
    const v = r?.value;
    if (m?.scale === 'delta') return `${signed(v, m.decimals ?? 2)}%`;
    return `${num(v, m?.decimals ?? (Number.isInteger(v) ? 0 : 1))} ${m ? countWord(m.unitTh, m.unitEn, v) : ''}`;
  }
  return stateText(r.state);
}
export function stateText(state) {
  return {
    no_record: L('ไม่มีระเบียนที่นับได้ในรอบนี้', 'No admitted record in this snapshot'),
    out_of_scope: L('นอกขอบเขตของแหล่ง', 'Outside the source’s scope'),
    no_result: L('ยังไม่มีผลนับของหน่วยนี้ในรอบนี้', 'No count for this unit in this snapshot'),
    not_applicable: L('มีเฉพาะระดับจังหวัด', 'Province level only'),
  }[state] || '—';
}

/** The provenance line: dataset · source · date · boundary + “วิธีนับ”. */
export function provenanceLine(m, ctx) {
  const p = provenance(m, ctx);
  if (!p) return '';
  // Over time (TS-12, TS-13): the trend section's own sources join the source part, so the view keeps one line.
  const source = ctx?.trend ? `${p.source} · ${ctx.trend}` : p.source;
  return `<p class="provenance hint">${esc(L('ชุดข้อมูล', 'Dataset'))}: ${part(p.dataset)} · ${esc(L('แหล่ง', 'Source'))}: ${part(source)} · ${esc(L('วันที่', 'Date'))}: ${part(p.date)} · ${esc(L('ขอบเขต', 'Boundary'))}: ${part(p.boundary)} · <button type="button" class="link-button" data-action="open-help" data-section="method">${esc(L('วิธีนับ', 'How it is counted'))}</button></p>`;
}

/* ---------------- findings ---------------- */

/** The smallest number of units holding at least half of a layer's counted records (over `list`). */
export function halfIn(values, list) {
  const vals = list.map(i => values[i]).filter(Number.isFinite).sort((a, b) => b - a);
  const total = vals.reduce((s, v) => s + v, 0);
  let acc = 0, k = 0;
  for (const v of vals) { acc += v; k++; if (acc >= total / 2) break; }
  return {total, k, withValue: vals.length, of: list.length};
}

/** City and town municipalities against the rest, outside Bangkok: share of the outline area and of one layer. */
export function cityShare(index, layer) {
  const u = index.units;
  const city = new Set(['city', 'town']);
  let areaAll = 0, areaCity = 0, all = 0, inCity = 0, units = 0;
  for (let i = 0; i < index.n; i++) {
    if (u.kind[i] !== 'M') continue;
    const isCity = city.has(index.types[u.type[i]].id);
    areaAll += u.areaSqm[i] || 0;
    if (isCity) { areaCity += u.areaSqm[i] || 0; units++; }
    const v = layer?.values[i];
    if (Number.isFinite(v)) { all += v; if (isCity) inCity += v; }
  }
  return {units, areaShare: (100 * areaCity) / areaAll, all, inCity, share: all ? (100 * inCity) / all : null};
}

function ahaBlock({eyebrow, number, headline, copy = '', actions = ''}) {
  return `<section class="aha" aria-labelledby="aha-title"><p class="eyebrow">${esc(eyebrow)}</p><h2 id="aha-title">${number ? `<span class="aha-number">${esc(number)}</span>` : ''}<span class="aha-headline">${headline}</span></h2>${copy ? `<p class="aha-copy">${copy}</p>` : ''}${actions ? `<div class="aha-actions">${actions}</div>` : ''}</section>`;
}

/* ---------------- country ---------------- */

export function renderCountry(ctx) {
  const {index, metrics, measure: m} = ctx;
  const u = index.units;
  const lao = u.kind.filter(k => k === 'M').length, khw = u.kind.length - lao;
  const parts = [];
  if (m.kind === 'type') {
    const rest = metrics.byKey.get('restaurant'), school = metrics.byKey.get('school');
    const a = cityShare(index, rest), b = cityShare(index, school);
    parts.push(ahaBlock({
      eyebrow: L('ข้อค้นพบแรก', 'First finding'),
      number: pct(a.share, 0),
      headline: esc(L(`ของร้านอาหารที่นับได้ใน อปท. อยู่ในเทศบาลนครและเทศบาลเมือง ${num(a.units)} แห่ง ซึ่งมีพื้นที่ ${pct(a.areaShare)} ของ อปท. ทั้งหมด`,
        `of the restaurants counted in local governments are in the ${num(a.units)} city and town municipalities, which cover ${pct(a.areaShare)} of their area`)),
      copy: esc(L(`ร้านอาหาร ${num(a.inCity)} จาก ${num(a.all)} ร้านที่นับได้ใน ${num(lao)} อปท. นอกกรุงเทพฯ · สถานศึกษาอยู่ในเทศบาลนครและเทศบาลเมือง ${pct(b.share, 0)} (${num(b.inCity)} จาก ${num(b.all)} แห่ง) จึงกระจายกว่ามาก`,
        `${num(a.inCity)} of ${num(a.all)} restaurants counted in the ${num(lao)} local governments outside Bangkok · schools: ${pct(b.share, 0)} (${num(b.inCity)} of ${num(b.all)}), spread far wider`)),
      actions: `${shareBars({recordsShare: a.share, areaShare: a.areaShare, recordsLabel: L('ร้านอาหาร', 'Restaurants'), areaLabel: L('พื้นที่', 'Area')})}${shareBars({recordsShare: b.share, areaShare: b.areaShare, recordsLabel: L('สถานศึกษา', 'Schools'), areaLabel: L('พื้นที่', 'Area')})}<div class="aha-buttons"><button type="button" class="btn" data-action="measure" data-id="l:restaurant">${pic('restaurant')}${esc(L('ดูร้านอาหารบนแผนที่', 'Map the restaurants'))}</button><button type="button" class="btn quiet" data-action="measure" data-id="l:school">${pic('school')}${esc(L('ดูสถานศึกษา', 'Map the schools'))}</button></div>`,
    }));
  } else if (m.kind === 'layer') {
    const all = Array.from({length: index.n}, (_, i) => i).filter(i => inScope(m.layer, u.province[i]));
    const h = halfIn(m.layer.values, all);
    const top = topProvinces(ctx, 1)[0];
    parts.push(ahaBlock({
      eyebrow: L('ข้อค้นพบแรก', 'First finding'),
      number: num(h.k),
      headline: esc(L(`อปท./แขวง จาก ${num(h.of)} หน่วย รวม${tg(m.layer.th)}ที่นับได้ครึ่งหนึ่ง`, `of the ${num(h.of)} local governments and khwaeng hold half of the ${m.layer.en.toLowerCase()} counted`)),
      copy: esc(L(`นับได้ ${num(h.total)} ${m.layer.unitTh} ใน ${num(h.withValue)} หน่วย${top ? ` · จังหวัดที่มากที่สุด ${provinceName(top.p)} ${num(top.value)} ${m.layer.unitTh}` : ''}`,
        `${num(h.total)} ${countWord(m.layer.unitTh, m.layer.unitEn, h.total)} counted in ${num(h.withValue)} units${top ? ` · most in ${provinceName(top.p)}: ${num(top.value)}` : ''}`)),
      actions: top ? `<button type="button" class="btn" data-action="open-province" data-id="${esc(top.p.id)}">${esc(L(`ดู${provinceName(top.p)}`, `Open ${provinceName(top.p)}`))}</button>` : '',
    }));
  } else {
    const ranked = topProvinces(ctx, 77);
    const top = ranked[0];
    const pos = m.scale === 'delta' ? ranked.filter(r => r.value > 0).length : null;
    parts.push(ahaBlock({
      eyebrow: L('ข้อค้นพบแรก', 'First finding'),
      number: top ? valueText(m, {value: top.value, state: 'measured'}) : '—',
      headline: esc(top ? L(`${provinceName(top.p)} มี${tg(m.th)}มากที่สุดใน ${num(ranked.length)} จังหวัดที่มีข้อมูล`, `${provinceName(top.p)} has the highest ${m.en.toLowerCase()} of the ${num(ranked.length)} provinces with data`) : ''),
      copy: esc(pos != null ? L(`เพิ่มขึ้น ${num(pos)} จังหวัด · ลดลงหรือเท่าเดิม ${num(ranked.length - pos)} จังหวัด · ${m.periodTh}`, `${num(pos)} provinces up · ${num(ranked.length - pos)} down or level · ${m.periodEn}`)
        : L(`${m.periodTh} · แหล่ง ${m.sourceTh}`, `${m.periodEn} · source ${m.sourceEn}`)),
      actions: top ? `<button type="button" class="btn" data-action="open-province" data-id="${esc(top.p.id)}">${esc(L(`ดู${provinceName(top.p)}`, `Open ${provinceName(top.p)}`))}</button>` : '',
    }));
  }
  parts.push(countryInsight(ctx, {character: ctx.character}));
  if (ctx.cards) parts.push(ctx.cards);   // (0.15.0 · VP-07) opportunities, obstacles and risks
  if (ctx.trend?.html) parts.push(ctx.trend.html);
  parts.push(rankSection(ctx, 'country'));
  parts.push(provenanceLine(m, {level: 'country', index, trend: ctx.trend?.sources}));
  return parts.join('');
}

/** Provinces ranked by the measure (measured only), most first. */
export function topProvinces(ctx, limit = 10) {
  const {index, measure: m} = ctx;
  return index.provinces.map(p => ({p, ...provinceValue(m, p.id, ctx)})).filter(r => r.state === 'measured')
    .sort((a, b) => b.value - a.value || a.p.name.localeCompare(b.p.name, 'th')).slice(0, limit);
}

function rankSection(ctx, level) {
  const {index, measure: m} = ctx;
  if (level === 'country') {
    const top = topProvinces(ctx, 10);
    if (!top.length) return '';
    const max = top[0].value;
    const rows = top.map((r, k) => barRow({id: r.p.id, action: 'open-province', rank: k + 1, name: provinceName(r.p), value: r.value, max, m, diverging: m.scale === 'delta'})).join('');
    return `<section class="section" aria-labelledby="rank-title"><div class="section-heading"><h3 id="rank-title">${esc(L(`จังหวัดที่${m.kind === 'type' ? 'มีหน่วยพื้นที่' : `มี${nameOf(m)}`}มากที่สุด`, `Provinces with the most ${m.kind === 'type' ? 'units' : nameOf(m).toLowerCase()}`))}</h3><button type="button" class="link-button" data-action="open-table">${esc(L('ดูทั้ง 77 จังหวัด', 'All 77 provinces'))}</button></div><ol class="bar-list">${rows}</ol></section>`;
  }
  return '';
}

function barRow({id, action, rank, name, value, max, m, sub = '', selected = false, diverging = false, thai = false}) {
  const width = diverging ? Math.min(100, (Math.abs(value) / Math.max(Math.abs(max), 1e-9)) * 100) : Math.max(2, (value / max) * 100);
  return `<li><button type="button" class="bar-row${selected ? ' is-selected' : ''}" data-action="${action}" data-id="${esc(id)}"><span class="bar-rank data-number">${num(rank)}</span><span class="bar-name"${thai ? ' lang="th"' : ''}>${esc(name)}${sub ? `<span class="bar-sub">${esc(sub)}</span>` : ''}</span><span class="bar-value data-number">${esc(valueText(m, {value, state: 'measured'}))}</span><span class="bar-track" aria-hidden="true"><span class="bar-fill" style="width:${width.toFixed(1)}%"></span></span></button></li>`;
}

/* ---------------- province ---------------- */

export function renderProvince(ctx, code) {
  const {index, metrics, measure: m, pdata} = ctx;
  const p = index.provinceById.get(code);
  if (!p) return '';
  const u = index.units;
  const list = index.unitsByProvince.get(code) || [];
  const bkk = code === 'BKK';
  const parts = [];
  const locator = ctx.provincesGeo ? countryLocatorSVG(ctx.provincesGeo, code, {title: L(`${provinceName(p)} ในประเทศไทย`, `${provinceName(p)} in Thailand`)}) : '';
  parts.push(`<header class="place-head${locator ? ' has-loc' : ''}"><div><p class="eyebrow">${esc(L('จังหวัด', 'Province'))} · ${esc(p.code)}</p><h2>${esc(provinceName(p))}</h2>${EN ? '' : `<p class="subtle">${esc(p.nameEn)}</p>`}
    <p class="subtle">${esc(bkk ? L(`${num(list.length)} แขวง ใน ${num(p.districts || 50)} เขต`, `${num(list.length)} khwaeng in ${num(p.districts || 50)} districts`) : L(`อปท. ที่มีขอบ ${num(list.length)} หน่วย`, `${num(list.length)} local governments with an outline`))} · ${esc(L('พื้นที่', 'area'))} ${num(areaKm2(p.areaSqm))} ${esc(L('ตร.กม.', 'km²'))}</p></div>${locator ? `<figure class="li-loc">${locator}</figure>` : ''}</header>`);
  // finding for the measure in this province
  if (m.kind === 'layer') {
    if (!inScope(m.layer, code)) {
      parts.push(ahaBlock({eyebrow: L('ในจังหวัดนี้', 'In this province'), headline: esc(L(`${tg(m.layer.th)}มีเฉพาะกรุงเทพมหานคร`, `${m.layer.en} covers Bangkok only`))}));
    } else {
      const h = halfIn(m.layer.values, list);
      const ranked = list.filter(i => Number.isFinite(m.layer.values[i])).sort((a, b) => m.layer.values[b] - m.layer.values[a]);
      const pr = provinceRank(ctx, code);
      if (!h.total) {
        parts.push(ahaBlock({eyebrow: L('ในจังหวัดนี้', 'In this province'), headline: esc(L(`ไม่มี${tg(m.layer.th)}ที่นับได้ในรอบนี้`, `No ${m.layer.en.toLowerCase()} counted in this snapshot`)), copy: esc(L('ไม่ใช่การยืนยันว่าไม่มีในพื้นที่: จุดที่อยู่บนแนวขอบหรือยังไม่ผ่านการตรวจไม่ถูกนับ', 'This does not confirm there are none: points on an edge or not yet checked are not counted'))}));
      } else {
        const first = ranked[0];
        parts.push(ahaBlock({
          eyebrow: L('ในจังหวัดนี้', 'In this province'),
          number: `${num(h.total)} ${countWord(m.layer.unitTh, m.layer.unitEn, h.total)}`,
          headline: esc(L(`${tg(m.layer.th)}ที่นับได้ในจังหวัดนี้${pr ? ` · อันดับ ${num(pr.rank)} จาก ${num(pr.of)} จังหวัดที่มีระเบียน` : ''}`, `${m.layer.en} counted in this province${pr ? ` · ${ordinal(pr.rank)} of ${num(pr.of)} provinces with a record` : ''}`)),
          copy: `${esc(L(`ครึ่งหนึ่งอยู่ใน ${num(h.k)} จาก ${num(h.of)} ${bkk ? 'แขวง' : 'อปท.'}`, `Half are in ${num(h.k)} of the ${num(h.of)} ${bkk ? 'khwaeng' : 'local governments'}`))} · ${esc(L('มากที่สุด', 'most'))} <button type="button" class="link-button" data-action="open-unit" data-id="${first}"${thaiLang(unitName(index, first))}>${esc(unitName(index, first))}</button> ${esc(num(m.layer.values[first]))}`,
        }));
      }
    }
  } else if (m.kind !== 'type') {
    const r = provinceValue(m, code, ctx);
    const pr = provinceRank(ctx, code);
    parts.push(ahaBlock({eyebrow: L('ตัวชี้วัดจังหวัด', 'Province indicator'), number: r.state === 'measured' ? valueText(m, r) : '', headline: esc(r.state === 'measured' ? `${nameOf(m)}${pr ? L(` · อันดับ ${num(pr.rank)} จาก ${num(pr.of)} จังหวัด`, ` · ${ordinal(pr.rank)} of ${num(pr.of)} provinces`) : ''}` : `${nameOf(m)}: ${stateText(r.state)}`),
      copy: esc(L(`${m.periodTh} · ตัวชี้วัดระดับจังหวัด: แผนที่ระบายสีทุกจังหวัด จังหวัดนี้มีเส้นขอบเข้ม`, `${m.periodEn} · a province indicator: the map colours every province, this one outlined`))}));
  }
  if (m.kind === 'layer' && inScope(m.layer, code)) parts.push(unitRankSection(ctx, list));
  parts.push(provinceInsight(ctx, code, {character: ctx.character || {}, figureLevels: ctx.figureLevels || {}}));
  // (0.15.0 · VP-07, VP-01) what the province's data says for and against, then every figure among the 77 provinces
  if (ctx.cards) parts.push(ctx.cards);
  if (ctx.figures) parts.push(ctx.figures);
  // (0.9.0 · VP-06) how many neighbourhoods and shopping centres stand in the province, with the two demos' views of it
  const mb = ctx.members || {};
  parts.push(provinceMembersBlock(mb.doc, code, {pending: mb.state === 'loading' || mb.state === 'idle', failed: mb.state === 'error'}));
  if (ctx.trend?.html) parts.push(ctx.trend.html);
  parts.push(linksSection(ctx, {province: code}));
  parts.push(provenanceLine(m, {level: 'province', index, trend: ctx.trend?.sources}));
  return parts.join('');
}

export const ordinal = n => {
  const s = ['th', 'st', 'nd', 'rd'], v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
};

function provinceRank(ctx, code) {
  const all = topProvinces(ctx, 77);
  const k = all.findIndex(r => r.p.id === code);
  return k >= 0 ? {rank: all.findIndex(r => r.value === all[k].value) + 1, of: all.length} : null;
}

function unitRankSection(ctx, list) {
  const {index, measure: m} = ctx;
  const ranked = list.filter(i => Number.isFinite(m.layer.values[i])).sort((a, b) => m.layer.values[b] - m.layer.values[a] || index.units.name[a].localeCompare(index.units.name[b], 'th'));
  if (!ranked.length) return '';
  const max = m.layer.values[ranked[0]];
  const rows = ranked.slice(0, 10).map((i, k) => barRow({id: i, action: 'open-unit', rank: k + 1, name: unitLabel(index, i), sub: typeName(typeOf(index, i)), value: m.layer.values[i], max, m, thai: EN && !index.units.nameEn[i]})).join('');
  return `<section class="section" aria-labelledby="unit-rank-title"><div class="section-heading"><h3 id="unit-rank-title">${esc(L(`มี${tg(m.layer.th)}มากที่สุด`, `Most ${m.layer.en.toLowerCase()}`))}</h3><button type="button" class="link-button" data-action="open-table">${esc(L(`ดูทั้ง ${num(list.length)} หน่วย`, `All ${num(list.length)} units`))}</button></div><ol class="bar-list">${rows}</ol><p class="hint">${esc(L(`${num(list.length - ranked.length)} หน่วยไม่มีระเบียนที่นับได้ในรอบนี้ ไม่ใช่ 0 ที่ยืนยันแล้ว`, `${num(list.length - ranked.length)} units have no admitted record in this snapshot — not a confirmed zero`))}</p></section>`;
}

function dl(rows) {
  return `<dl class="adm-facts">${rows.filter(Boolean).map(r => `<div><dt>${esc(r[0])}</dt><dd><span class="data-number">${esc(r[1])}</span>${r[2] ? `<span class="fact-note">${esc(r[2])}</span>` : ''}</dd></div>`).join('')}</dl>`;
}

/* ---------------- unit ---------------- */


/** The locator of a unit: its province with the unit's outline when the province's frame is loaded, else its label point. */
export function unitLocator(ctx, i) {
  const {index} = ctx;
  const u = index.units;
  const prov = ctx.provinceFeature?.(u.province[i]);
  if (!prov) return '';
  const frame = ctx.frameOf?.(u.province[i]);
  const feature = frame?.features?.find(f => f.id === i) || null;
  const t = index.types[u.type[i]];
  return locatorSVG({province: prov, unitFeature: feature, unitLabel: feature ? null : u.label[i], color: `var(--series-${t.series}-fill)`,
    title: L(`ตำแหน่งของ${u.name[i]}ใน${index.provinceById.get(u.province[i])?.name || ''}`, `Where it lies in ${provinceName(index.provinceById.get(u.province[i]))}`)});
}

export function renderUnit(ctx, i) {
  const {index, metrics, measure: m} = ctx;
  const u = index.units;
  const code = u.province[i];
  const p = index.provinceById.get(code);
  const t = typeOf(index, i);
  const peersAll = index.peersOf(i);
  const peersProv = (index.unitsByProvince.get(code) || []).filter(j => u.type[j] === u.type[i]);
  const parts = [];
  const name = unitName(index, i);
  const evidence = index.typeEvidence[String(i)];
  const locator = unitLocator(ctx, i);
  parts.push(`<header class="place-head${locator ? ' has-loc' : ''}"><div><p class="eyebrow"><i class="type-swatch" style="background:var(--series-${t.series}-fill)" aria-hidden="true"></i>${esc(typeName(t))} · ${esc(u.code[i])}</p><h2${thaiLang(name)}>${esc(name)}</h2>${EN && u.nameEn[i] ? `<p class="subtle" lang="th" data-i18n-skip>${esc(u.name[i])}</p>` : ''}
    <p class="subtle">${districtText(index, i)} · ${esc(provinceName(p))} · ${esc(L('พื้นที่', 'area'))} ${num(areaKm2(u.areaSqm[i]), 2)} ${esc(L('ตร.กม.', 'km²'))} (${num(areaRai(u.areaSqm[i]))} ${esc(L('ไร่', 'rai'))})</p>
    ${evidence ? `<p class="hint">${esc(L(`ประกาศล่าสุดระบุเป็น ${evidence.currentType}`, `The latest notice names it a ${String((index.types || []).find(x => x.th === evidence.currentType)?.en || evidence.currentType).toLowerCase()}`))}${evidence.evidence ? ` · <a href="${esc(evidence.evidence)}" target="_blank" rel="noopener">${esc(L('หลักฐาน', 'evidence'))}</a>` : ''}</p>` : ''}</div>${locator ? `<figure class="li-loc" data-locator>${locator}</figure>` : ''}</header>`);
  parts.push(unitInsight(ctx, i, {levels: ctx.levels}));
  if (ctx.cards) parts.push(ctx.cards);   // (0.15.0 · VP-07) the unit's own cards with its district's and its province's
  // (0.9.0 · VP-06) the neighbourhoods and shopping centres whose points stand in this unit, from the two demos' files
  const mb = ctx.members || {};
  const sheetLayer = ctx.metrics?.byKey?.get('shoppingcenter');
  parts.push(unitMembersBlock(mb.doc, u.id[i], code, {pending: mb.state === 'loading' || mb.state === 'idle', failed: mb.state === 'error',
    sheetCount: sheetLayer && !ctx.metrics.noResult.has(i) && Number.isFinite(sheetLayer.values[i]) ? sheetLayer.values[i] : null}));
  if (m.kind === 'layer') {
    const r = unitValue(m, i, ctx);
    const rp = rankAmong(m.layer.values, i, peersProv), rn = rankAmong(m.layer.values, i, peersAll);
    parts.push(`<section class="section current-measure" aria-labelledby="cm-title"><div class="section-heading"><h3 id="cm-title">${esc(nameOf(m))}</h3></div><p class="big-value data-number">${esc(valueText(m, r))}</p>${rp ? `<p class="subtle">${esc(peersProv.length === peersAll.length
      ? L(`อันดับ ${num(rp.rank)} จาก ${num(rp.of)} ${tg(t.th)}ที่มีระเบียน`, `${ordinal(rp.rank)} of ${num(rp.of)} ${peerWord(t)} with a record`)
      : L(`อันดับ ${num(rp.rank)} จาก ${num(rp.of)} ${tg(t.th)}ในจังหวัดที่มีระเบียน · อันดับ ${num(rn.rank)} จาก ${num(rn.of)} ทั่วประเทศ`, `${ordinal(rp.rank)} of ${num(rp.of)} ${peerWord(t)} with a record in the province · ${ordinal(rn.rank)} of ${num(rn.of)} nationwide`))}</p>` : ''}</section>`);
  }
  if (ctx.trend?.html) parts.push(ctx.trend.html);   // (0.15.0) the unit's one yearly series: flooding seen by satellite
  parts.push(`<details class="li-table-fold"><summary>${esc(L('ตารางทุกชั้นข้อมูลของหน่วยนี้', 'Every layer of this unit as a table'))}</summary>${layerTable(ctx, i, peersProv)}</details>`);
  const locs = index.locales?.[String(i)] || [];
  if (locs.length) {
    const items = locs.map(([id, th, en]) => `<li><a href="${esc(productionHref('', {province: code, kind: 'L', code: id}))}" target="_blank" rel="noopener"${EN && en ? '' : ' lang="th"'}>${esc(EN && en ? en : th)}</a></li>`).join('');
    parts.push(`<section class="section" aria-labelledby="loc-title"><div class="section-heading"><h3 id="loc-title">${esc(L('ย่านของ CityMETER ในแขวงนี้', 'CityMETER locales in this khwaeng'))}</h3></div><ul class="link-list">${items}</ul><p class="hint">${esc(L('รายชื่อย่านที่กรอบอยู่ในแขวงนี้ทั้งกรอบ ใช้เป็นบริบทวางแผนและตรวจพื้นที่ ไม่ใช่ผล Locale Insight', 'Locales whose whole box lies in this khwaeng — context for planning and field checks, not a Locale Insight result'))}</p></section>`);
  }
  if (ctx.figures) parts.push(ctx.figures);   // (0.15.0 · VP-01) its province among the 77: what is counted by province is the unit's context
  parts.push(linksSection(ctx, {province: code, unit: i}));
  parts.push(provenanceLine(m.kind === 'layer' ? m : {kind: 'type'}, {level: 'unit', index, trend: ctx.trend?.sources}));
  return parts.join('');
}

function layerTable(ctx, i, peersProv) {
  const {index, metrics, measure: m} = ctx;
  const code = index.units.province[i];
  const groups = LAYER_GROUPS.map(g => {
    const rows = metrics.layers.filter(l => l.group === g && inScope(l, code)).map(l => {
      const v = l.values[i];
      const has = Number.isFinite(v) && !metrics.noResult.has(i);
      const r = has ? rankAmong(l.values, i, peersProv) : null;
      return `<tr${m.kind === 'layer' && m.layer.key === l.key ? ' class="is-selected"' : ''}><th scope="row"><button type="button" class="link-button" data-action="measure" data-id="l:${esc(l.key)}">${esc(L(l.th, l.en))}</button></th><td class="data-number">${has ? esc(num(v)) : '<span class="muted">—</span>'}</td><td class="hint">${has ? esc(countWord(l.unitTh, l.unitEn, v)) : ''}</td><td class="data-number hint">${r ? esc(`${num(r.rank)}/${num(r.of)}`) : ''}</td></tr>`;
    }).join('');
    return `<tbody><tr class="group-row"><th colspan="4" scope="colgroup">${esc(L(GROUP_LABEL[g].th, GROUP_LABEL[g].en))}</th></tr>${rows}</tbody>`;
  }).join('');
  return `<section class="section" aria-labelledby="layers-title"><div class="section-heading"><h3 id="layers-title">${esc(L('ทุกชั้นข้อมูลในหน่วยนี้', 'Every layer in this unit'))}</h3></div><div class="table-scroll"><table class="layer-table"><thead><tr><th scope="col">${esc(L('ชั้นข้อมูล', 'Layer'))}</th><th scope="col">${esc(L('จำนวน', 'Count'))}</th><th scope="col">${esc(L('หน่วย', 'Unit'))}</th><th scope="col">${esc(L('อันดับในจังหวัด', 'Rank in province'))}</th></tr></thead>${groups}</table></div><p class="hint">${esc(L('— = ไม่มีระเบียนที่นับได้ในรอบนี้ (ไม่ใช่ 0) · อันดับเทียบหน่วยชนิดเดียวกันในจังหวัดที่มีระเบียน · แต่ละชั้นนับในหน่วยของตัวเอง ไม่รวมข้ามชั้น', '— = no admitted record in this snapshot (not 0) · rank among units of the same type in the province that have a record · each layer counts in its own unit and is never added to another'))}</p></section>`;
}

function linksSection(ctx, {province, unit = null}) {
  const {index, measure: m} = ctx;
  const u = index.units;
  const at = unit != null ? {province, kind: u.kind[unit], code: u.code[unit]} : {province, kind: 'P'};
  const links = [`<a class="btn quiet" href="${esc(productionHref('', at))}" target="_blank" rel="noopener">${esc(L('ดูใน CityMETER', 'Open in CityMETER'))}</a>`];
  if (m.kind === 'layer' && m.layer.demo) {
    const demoAt = province;
    links.push(`<a class="btn quiet" href="../${esc(m.layer.demo)}/?at=${esc(demoAt)}${isEnglish() ? '&lang=en' : ''}">${esc(L(`เปิดเดโม${tg(m.layer.th)}ที่จังหวัดนี้`, `Open the ${m.layer.en} demo here`))}</a>`);
  }
  if (unit != null) links.push(`<button type="button" class="btn quiet" data-action="open-province" data-id="${esc(province)}">${esc(L('กลับไปทั้งจังหวัด', 'Back to the province'))}</button>`);
  return `<section class="section links-row">${links.join('')}</section>`;
}

/* ---------------- table ---------------- */

/** Rows of the table for the open level: provinces (country) or the units of the open province. */
export function tableRows(ctx) {
  const {index, measure: m, level, province} = ctx;
  if (level === 'country') {
    return index.provinces.map(p => ({id: p.id, action: 'open-province', name: provinceName(p), sub: p.code, value: provinceValue(m, p.id, ctx)}))
      .sort(byValue);
  }
  const list = index.unitsByProvince.get(province) || [];
  return list.map(i => ({id: String(i), action: 'open-unit', name: unitName(index, i), thai: EN && !index.units.nameEn[i], sub: `${typeName(typeOf(index, i))} · ${EN && index.units.districtEn[i] ? index.units.districtEn[i] : index.units.district[i]}`,
    value: m.kind === 'layer' ? unitValue(m, i, ctx) : m.kind === 'type' ? {value: index.units.areaSqm[i] / 1e6, state: 'measured', area: true} : {value: null, state: 'not_applicable'}}))
    .sort(byValue);
}
const byValue = (a, b) => {
  const av = a.value.state === 'measured' ? a.value.value : -Infinity, bv = b.value.state === 'measured' ? b.value.value : -Infinity;
  return bv - av || a.name.localeCompare(b.name, 'th');
};

export function renderTable(ctx, rows, {page = 0, size = 50} = {}) {
  const {measure: m} = ctx;
  const slice = rows.slice(page * size, page * size + size);
  let rank = 0, prev = null, k = page * size;
  return slice.map(r => {
    k++;
    const measured = r.value.state === 'measured';
    if (measured && r.value.value !== prev) { rank = k; prev = r.value.value; }
    const text = r.value.area ? `${num(r.value.value, 2)} ${L('ตร.กม.', 'km²')}` : valueText(m, r.value);
    return `<tr><td class="data-number">${measured ? num(rank) : ''}</td><th scope="row"><button type="button" class="link-button" data-action="${r.action}" data-id="${esc(r.id)}"${r.thai ? ' lang="th"' : ''}>${esc(r.name)}</button><span class="table-sub">${esc(r.sub)}</span></th><td class="data-number">${esc(text)}</td></tr>`;
  }).join('');
}
