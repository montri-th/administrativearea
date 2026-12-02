/**
 * CityMETER · Administrative Area — the panel: the country, a province, a unit (อปท. or แขวง), and the table.
 *
 * Order in every view (MBB §3.7, the family's panels): what is measured → how it compares with peers that are named and
 * counted → what it may mean, then the one provenance line (dataset · source · date · boundary). Peers are always the
 * units of the same type (a แขวง with the 180 แขวง, a เทศบาลตำบล with the 2,247 เทศบาลตำบล); a unit without a counted
 * record of a layer is not ranked and is never shown as 0.
 */
import {L, isEnglish, unitWord, nameOf, provinceValue, unitValue, provenance, inScope, INDICATORS, GROUP_LABEL, thaiDate, englishDate, periodText, BANGKOK_ONLY} from './measures.js';
import {shortName, rankAmong, highlightsOf, areaKm2, areaRai, LAYER_GROUPS} from './model.js';
import {productionHref} from './shell/area-path.js';

export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const LOCALE = () => (isEnglish() ? 'en-GB' : 'th-TH');
export const num = (v, digits = 0) => (Number.isFinite(v) ? new Intl.NumberFormat(LOCALE(), {maximumFractionDigits: digits, minimumFractionDigits: 0}).format(v) : '—');
export const pct = (v, digits = 1) => (Number.isFinite(v) ? `${new Intl.NumberFormat(LOCALE(), {maximumFractionDigits: digits, minimumFractionDigits: digits}).format(v)}%` : '—');
const signed = (v, digits = 2) => (Number.isFinite(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${new Intl.NumberFormat(LOCALE(), {maximumFractionDigits: digits, minimumFractionDigits: digits}).format(Math.abs(v))}` : '—');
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
    return `${num(v, m?.decimals ?? (Number.isInteger(v) ? 0 : 1))} ${unitWord(m)}`;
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
  return `<p class="provenance hint">${esc(L('ชุดข้อมูล', 'Dataset'))}: ${part(p.dataset)} · ${esc(L('แหล่ง', 'Source'))}: ${part(p.source)} · ${esc(L('วันที่', 'Date'))}: ${part(p.date)} · ${esc(L('ขอบเขต', 'Boundary'))}: ${part(p.boundary)} · <button type="button" class="link-button" data-action="open-help" data-section="method">${esc(L('วิธีนับ', 'How it is counted'))}</button></p>`;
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
      actions: `<button type="button" class="btn" data-action="measure" data-id="l:restaurant">${esc(L('ดูร้านอาหารบนแผนที่', 'Map the restaurants'))}</button><button type="button" class="btn quiet" data-action="measure" data-id="l:school">${esc(L('ดูสถานศึกษา', 'Map the schools'))}</button>`,
    }));
  } else if (m.kind === 'layer') {
    const all = Array.from({length: index.n}, (_, i) => i).filter(i => inScope(m.layer, u.province[i]));
    const h = halfIn(m.layer.values, all);
    const top = topProvinces(ctx, 1)[0];
    parts.push(ahaBlock({
      eyebrow: L('ข้อค้นพบแรก', 'First finding'),
      number: num(h.k),
      headline: esc(L(`อปท./แขวง จาก ${num(h.of)} หน่วย รวม${m.layer.th}ที่นับได้ครึ่งหนึ่ง`, `of the ${num(h.of)} local governments and khwaeng hold half of the ${m.layer.en.toLowerCase()} counted`)),
      copy: esc(L(`นับได้ ${num(h.total)} ${m.layer.unitTh} ใน ${num(h.withValue)} หน่วย${top ? ` · จังหวัดที่มากที่สุด ${provinceName(top.p)} ${num(top.value)} ${m.layer.unitTh}` : ''}`,
        `${num(h.total)} ${m.layer.unitEn} counted in ${num(h.withValue)} units${top ? ` · most in ${provinceName(top.p)}: ${num(top.value)}` : ''}`)),
      actions: top ? `<button type="button" class="btn" data-action="open-province" data-id="${esc(top.p.id)}">${esc(L(`ดู${provinceName(top.p)}`, `Open ${provinceName(top.p)}`))}</button>` : '',
    }));
  } else {
    const ranked = topProvinces(ctx, 77);
    const top = ranked[0];
    const pos = m.scale === 'delta' ? ranked.filter(r => r.value > 0).length : null;
    parts.push(ahaBlock({
      eyebrow: L('ข้อค้นพบแรก', 'First finding'),
      number: top ? valueText(m, {value: top.value, state: 'measured'}) : '—',
      headline: esc(top ? L(`${provinceName(top.p)} มี${m.th}มากที่สุดใน ${num(ranked.length)} จังหวัดที่มีข้อมูล`, `${provinceName(top.p)} has the highest ${m.en.toLowerCase()} of the ${num(ranked.length)} provinces with data`) : ''),
      copy: esc(pos != null ? L(`เพิ่มขึ้น ${num(pos)} จังหวัด · ลดลงหรือเท่าเดิม ${num(ranked.length - pos)} จังหวัด · ${m.periodTh}`, `${num(pos)} provinces up · ${num(ranked.length - pos)} down or level · ${m.periodEn}`)
        : L(`${m.periodTh} · แหล่ง ${m.sourceTh}`, `${m.periodEn} · source ${m.sourceEn}`)),
      actions: top ? `<button type="button" class="btn" data-action="open-province" data-id="${esc(top.p.id)}">${esc(L(`ดู${provinceName(top.p)}`, `Open ${provinceName(top.p)}`))}</button>` : '',
    }));
  }
  const typeCounts = index.types.map((t, ti) => ({t, n: u.type.filter(x => x === ti).length})).filter(x => x.n);
  parts.push(`<section class="metrics compact" aria-label="${esc(L('ทั้งประเทศ', 'Thailand'))}">
    <div class="metric"><strong class="data-number">${num(index.provinces.length)}</strong><span>${esc(L('จังหวัด', 'provinces'))}</span></div>
    <div class="metric"><strong class="data-number">${num(lao)}</strong><span>${esc(L('อปท. ที่มีขอบ', 'local governments with an outline'))}</span></div>
    <div class="metric"><strong class="data-number">${num(khw)}</strong><span>${esc(L('แขวง กรุงเทพฯ', 'Bangkok khwaeng'))}</span></div>
    <div class="metric"><strong class="data-number">${num(metrics.layers.length)}</strong><span>${esc(L('ชั้นข้อมูลที่นับ', 'layers counted'))}</span></div></section>`);
  parts.push(typeSection(ctx, typeCounts, L('ชนิดพื้นที่ทั้งประเทศ', 'Area types in Thailand')));
  parts.push(rankSection(ctx, 'country'));
  parts.push(provenanceLine(m, {level: 'country', index}));
  return parts.join('');
}

/** Provinces ranked by the measure (measured only), most first. */
export function topProvinces(ctx, limit = 10) {
  const {index, measure: m} = ctx;
  return index.provinces.map(p => ({p, ...provinceValue(m, p.id, ctx)})).filter(r => r.state === 'measured')
    .sort((a, b) => b.value - a.value || a.p.name.localeCompare(b.p.name, 'th')).slice(0, limit);
}

function typeSection(ctx, typeCounts, title) {
  const rows = typeCounts.map(({t, n}) => `<li><i class="type-swatch" style="background:var(--series-${t.series}-fill)" aria-hidden="true"></i><span class="type-name">${esc(typeName(t))}</span><span class="data-number">${num(n)}</span></li>`).join('');
  return `<section class="section" aria-labelledby="types-title"><div class="section-heading"><h3 id="types-title">${esc(title)}</h3></div><ul class="type-list">${rows}</ul><p class="hint">${esc(L('อบจ. 76 แห่งและกรุงเทพมหานครเป็นหน่วยกำกับดูแลทั้งจังหวัด ไม่นับเป็นพื้นที่ในชั้นนี้', 'The 76 provincial administrative organisations and the Bangkok Metropolitan Administration govern whole provinces and are not areas of this layer'))}</p></section>`;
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
  const typeCounts = index.types.map((t, ti) => ({t, n: list.filter(i => u.type[i] === ti).length})).filter(x => x.n);
  const parts = [];
  parts.push(`<header class="place-head"><p class="eyebrow">${esc(L('จังหวัด', 'Province'))} · ${esc(p.code)}</p><h2>${esc(provinceName(p))}</h2>${EN ? '' : `<p class="subtle">${esc(p.nameEn)}</p>`}
    <p class="subtle">${esc(bkk ? L(`${num(list.length)} แขวง ใน ${num(p.districts || 50)} เขต`, `${num(list.length)} khwaeng in ${num(p.districts || 50)} districts`) : L(`อปท. ที่มีขอบ ${num(list.length)} หน่วย`, `${num(list.length)} local governments with an outline`))} · ${esc(L('พื้นที่', 'area'))} ${num(areaKm2(p.areaSqm))} ${esc(L('ตร.กม.', 'km²'))}</p></header>`);
  // finding for the measure in this province
  if (m.kind === 'layer') {
    if (!inScope(m.layer, code)) {
      parts.push(ahaBlock({eyebrow: L('ในจังหวัดนี้', 'In this province'), headline: esc(L(`${m.layer.th}มีเฉพาะกรุงเทพมหานคร`, `${m.layer.en} covers Bangkok only`))}));
    } else {
      const h = halfIn(m.layer.values, list);
      const ranked = list.filter(i => Number.isFinite(m.layer.values[i])).sort((a, b) => m.layer.values[b] - m.layer.values[a]);
      const pr = provinceRank(ctx, code);
      if (!h.total) {
        parts.push(ahaBlock({eyebrow: L('ในจังหวัดนี้', 'In this province'), headline: esc(L(`ไม่มี${m.layer.th}ที่นับได้ในรอบนี้`, `No ${m.layer.en.toLowerCase()} counted in this snapshot`)), copy: esc(L('ไม่ใช่การยืนยันว่าไม่มีในพื้นที่: จุดที่อยู่บนแนวขอบหรือยังไม่ผ่านการตรวจไม่ถูกนับ', 'This does not confirm there are none: points on an edge or not yet checked are not counted'))}));
      } else {
        const first = ranked[0];
        parts.push(ahaBlock({
          eyebrow: L('ในจังหวัดนี้', 'In this province'),
          number: `${num(h.total)} ${L(m.layer.unitTh, m.layer.unitEn)}`,
          headline: esc(L(`${m.layer.th}ที่นับได้ในจังหวัดนี้${pr ? ` · อันดับ ${num(pr.rank)} จาก ${num(pr.of)} จังหวัดที่มีระเบียน` : ''}`, `${m.layer.en} counted in this province${pr ? ` · ${ordinal(pr.rank)} of ${num(pr.of)} provinces with a record` : ''}`)),
          copy: `${esc(L(`ครึ่งหนึ่งอยู่ใน ${num(h.k)} จาก ${num(h.of)} ${bkk ? 'แขวง' : 'อปท.'}`, `Half are in ${num(h.k)} of the ${num(h.of)} ${bkk ? 'khwaeng' : 'local governments'}`))} · ${esc(L('มากที่สุด', 'most'))} <button type="button" class="link-button" data-action="open-unit" data-id="${first}"${thaiLang(unitName(index, first))}>${esc(unitName(index, first))}</button> ${esc(num(m.layer.values[first]))}`,
        }));
      }
    }
  } else if (m.kind === 'type' && bkk) {
    const bySize = list.slice().sort((a, b) => (u.areaSqm[b] || 0) - (u.areaSqm[a] || 0));
    const big = bySize[0], small = bySize.at(-1);
    parts.push(ahaBlock({
      eyebrow: L('ในจังหวัดนี้', 'In this province'),
      number: num(list.length),
      headline: esc(L(`แขวงใน ${num(p.districts || 50)} เขต`, `khwaeng in ${num(p.districts || 50)} districts`)),
      copy: `${esc(L('ใหญ่ที่สุด', 'Largest'))} <button type="button" class="link-button" data-action="open-unit" data-id="${big}">${esc(unitName(index, big))}</button> ${esc(num(areaKm2(u.areaSqm[big]), 1))} ${esc(L('ตร.กม.', 'km²'))} · ${esc(L('เล็กที่สุด', 'smallest'))} <button type="button" class="link-button" data-action="open-unit" data-id="${small}">${esc(unitName(index, small))}</button> ${esc(num(areaKm2(u.areaSqm[small]), 2))} ${esc(L('ตร.กม.', 'km²'))}`,
    }));
  } else if (m.kind === 'type') {
    const lead = typeCounts.slice().sort((a, b) => b.n - a.n)[0];
    const areaOf = ti => list.filter(i => u.type[i] === ti).reduce((s, i) => s + (u.areaSqm[i] || 0), 0);
    const totalArea = list.reduce((s, i) => s + (u.areaSqm[i] || 0), 0);
    const cityIdx = index.types.findIndex(t => t.id === 'city'), townIdx = index.types.findIndex(t => t.id === 'town');
    const urban = list.filter(i => u.type[i] === cityIdx || u.type[i] === townIdx);
    parts.push(ahaBlock({
      eyebrow: L('ในจังหวัดนี้', 'In this province'),
      number: num(lead?.n),
      headline: esc(L(`${typeName(lead?.t)} จาก ${num(list.length)} หน่วย มีพื้นที่ ${pct(100 * areaOf(index.types.indexOf(lead?.t)) / totalArea)} ของจังหวัด`, `${typeName(lead?.t)} of ${num(list.length)} units, covering ${pct(100 * areaOf(index.types.indexOf(lead?.t)) / totalArea)} of the province`)),
      copy: bkk ? '' : esc(L(`เทศบาลนครและเทศบาลเมือง ${num(urban.length)} แห่ง มีพื้นที่ ${pct(100 * urban.reduce((s, i) => s + (u.areaSqm[i] || 0), 0) / totalArea)} ของจังหวัด`, `${num(urban.length)} city and town municipalities cover ${pct(100 * urban.reduce((s, i) => s + (u.areaSqm[i] || 0), 0) / totalArea)} of the province`)),
    }));
  } else {
    const r = provinceValue(m, code, ctx);
    const pr = provinceRank(ctx, code);
    parts.push(ahaBlock({eyebrow: L('ตัวชี้วัดจังหวัด', 'Province indicator'), number: r.state === 'measured' ? valueText(m, r) : '', headline: esc(r.state === 'measured' ? `${nameOf(m)}${pr ? L(` · อันดับ ${num(pr.rank)} จาก ${num(pr.of)} จังหวัด`, ` · ${ordinal(pr.rank)} of ${num(pr.of)} provinces`) : ''}` : `${nameOf(m)}: ${stateText(r.state)}`),
      copy: esc(L(`${m.periodTh} · ตัวชี้วัดนี้มีเฉพาะระดับจังหวัด แผนที่จึงแสดงเพียงขอบ อปท./แขวง`, `${m.periodEn} · this indicator is province-level only, so the map shows the outlines of the units`))}));
  }
  parts.push(indicatorSection(pdata?.[code], code));
  parts.push(typeSection(ctx, typeCounts, bkk ? L('แขวงในกรุงเทพฯ', 'Khwaeng of Bangkok') : L('ชนิด อปท. ในจังหวัด', 'Local governments by type')));
  if (m.kind === 'layer' && inScope(m.layer, code)) parts.push(unitRankSection(ctx, list));
  parts.push(linksSection(ctx, {province: code}));
  parts.push(provenanceLine(m, {level: 'province', index}));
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
  return `<section class="section" aria-labelledby="unit-rank-title"><div class="section-heading"><h3 id="unit-rank-title">${esc(L(`มี${m.layer.th}มากที่สุด`, `Most ${m.layer.en.toLowerCase()}`))}</h3><button type="button" class="link-button" data-action="open-table">${esc(L(`ดูทั้ง ${num(list.length)} หน่วย`, `All ${num(list.length)} units`))}</button></div><ol class="bar-list">${rows}</ol><p class="hint">${esc(L(`${num(list.length - ranked.length)} หน่วยไม่มีระเบียนที่นับได้ในรอบนี้ ไม่ใช่ 0 ที่ยืนยันแล้ว`, `${num(list.length - ranked.length)} units have no admitted record in this snapshot — not a confirmed zero`))}</p></section>`;
}

function dl(rows) {
  return `<dl class="adm-facts">${rows.filter(Boolean).map(r => `<div><dt>${esc(r[0])}</dt><dd><span class="data-number">${esc(r[1])}</span>${r[2] ? `<span class="fact-note">${esc(r[2])}</span>` : ''}</dd></div>`).join('')}</dl>`;
}

function indicatorSection(d, code) {
  if (!d) return '';
  const outside = L('นอกขอบเขตของแหล่ง', 'outside the source’s scope');
  const rows = [
    [L('คนในทะเบียนราษฎร ต.ค. 2569', 'Registered population, Oct 2026'), `${num(d.population?.['2026-10'])} ${L('คน', 'people')}`, Number.isFinite(d.population?.yoyPct) ? L(`${signed(d.population.yoyPct)}% เทียบ ต.ค. 2568 · BORA`, `${signed(d.population.yoyPct)}% on Oct 2025 · BORA`) : 'BORA'],
    [L('ผู้เยี่ยมเยือน 12 เดือน', 'Visitors, 12 months'), `${num(d.visitors?.twelve)} ${L('คน', '')}`.trim(), L(`พ.ย. 2568–ต.ค. 2569 · ต.ค. 2569 ${num(d.visitors?.month)} คน (ไทย ${num(d.visitors?.thai)} · ต่างชาติ ${num(d.visitors?.foreign)}) · อัตราเข้าพัก ${pct(d.visitors?.occupancyPct)} · กระทรวงการท่องเที่ยวและกีฬา ตัวเลขเบื้องต้น`, `Nov 2025–Oct 2026 · Oct 2026 ${num(d.visitors?.month)} (Thai ${num(d.visitors?.thai)} · foreign ${num(d.visitors?.foreign)}) · occupancy ${pct(d.visitors?.occupancyPct)} · Ministry of Tourism and Sports, preliminary`)],
    [L('รถจดทะเบียนใหม่ รย.1–3', 'New vehicles registered (RY 1–3)'), `${num(d.cars?.janOct2026)} ${L('คัน', 'vehicles')}`, Number.isFinite(d.cars?.janOctYoyPct) ? L(`ม.ค.–ต.ค. 2569 · ${signed(d.cars.janOctYoyPct)}% เทียบช่วงเดียวกันปี 2568 · กรมการขนส่งทางบก ผ่าน thai-auto-data`, `Jan–Oct 2026 · ${signed(d.cars.janOctYoyPct)}% on the same months of 2025 · DLT via thai-auto-data`) : L('ม.ค.–ต.ค. 2569', 'Jan–Oct 2026')],
    [L('ผลิตภัณฑ์มวลรวมจังหวัด (GPP)', 'Gross provincial product (GPP)'), `${num(d.gpp?.million)} ${L('ล้านบาท', 'million baht')}`, L(`ปี 2567 ราคาประจำปี ตัวเลขเบื้องต้น · ต่อหัว ${num(d.gpp?.perCapita)} บาท · สศช.`, `2024, current prices, preliminary · ${num(d.gpp?.perCapita)} baht per person · NESDC`)],
    [L('รายได้ของ อปท. ในจังหวัด', 'Revenue of the local governments'), d.laoIncome?.status === 'outside_source_scope' ? outside : `${num(d.laoIncome?.fy2024Million, 0)} ${L('ล้านบาท', 'million baht')}`, d.laoIncome?.status === 'outside_source_scope' ? '' : L(`ปีงบประมาณ 2567 · ${num(d.laoIncome?.rows)} อปท. ในฐาน · CityMETER`, `Fiscal 2024 · ${num(d.laoIncome?.rows)} local governments in the base · CityMETER`)],
    [L('ถนนท้องถิ่นที่รายงาน', 'Local roads reported'), d.roads?.status === 'outside_source_scope' ? outside : `${num(d.roads?.km, 0)} ${L('กม.', 'km')}`, d.roads?.status === 'outside_source_scope' ? '' : L('ปี 2567 · สนข.', '2024 · OTP')],
    [L('สถานศึกษาและศูนย์พัฒนาเด็กเล็กในแหล่ง', 'Schools and child centres in the source'), `${num(d.schools?.rows)} ${L('ระเบียน', 'records')}`, L(`โรงเรียน ${num(d.schools?.schools)} · ศูนย์เด็กเล็ก ${num(d.schools?.childCentres)} · นักเรียนที่รายงาน ${num(d.schools?.students)} คนจาก ${num(d.schools?.studentsRows)} ระเบียน · ฐานปี 2569`, `schools ${num(d.schools?.schools)} · child centres ${num(d.schools?.childCentres)} · students reported ${num(d.schools?.students)} in ${num(d.schools?.studentsRows)} records · 2026 baseline`)],
    [L('สถานพยาบาลในแหล่ง', 'Health facilities in the source'), `${num(d.health?.citymeter)} ${L('ระเบียน', 'records')}`, L(`โรงพยาบาล ${num(d.health?.hospitals)} · เตียงที่รายงาน ${num(d.health?.beds)} จาก ${num(d.health?.bedsRows)} ระเบียน · HCODE เพิ่มเติม ${num(d.health?.hcode)} · 5 พ.ย. 2569`, `hospitals ${num(d.health?.hospitals)} · beds reported ${num(d.health?.beds)} in ${num(d.health?.bedsRows)} records · ${num(d.health?.hcode)} more in HCODE · 5 Nov 2026`)],
  ];
  const spark = sparkline(d.monthly?.visitors, L('ผู้เยี่ยมเยือนรายเดือน', 'Visitors per month'));
  return `<section class="section" aria-labelledby="ind-title"><div class="section-heading"><h3 id="ind-title">${esc(L('ตัวชี้วัดจังหวัด', 'Province indicators'))}</h3></div>${dl(rows)}${spark}<p class="hint">${esc(L('แต่ละบรรทัดมีหน่วยและช่วงเวลาของแหล่งเอง ไม่นำมารวมหรือหารกันในหน้านี้', 'Each line keeps its source’s unit and period; none is added to or divided by another here'))}</p></section>`;
}

/** A small line of a monthly series (24 points at most), with its first and last month as text. */
function sparkline(series, title) {
  const pts = (series || []).filter(r => Number.isFinite(r[1]));
  if (pts.length < 3) return '';
  const w = 260, h = 48, max = Math.max(...pts.map(r => r[1])), min = Math.min(...pts.map(r => r[1]));
  const x = k => (k / (pts.length - 1)) * (w - 4) + 2, y = v => h - 4 - ((v - min) / Math.max(max - min, 1)) * (h - 10);
  const d = pts.map((r, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)},${y(r[1]).toFixed(1)}`).join('');
  const first = pts[0], last = pts.at(-1);
  const label = `${title}: ${first[0]} ${num(first[1])} → ${last[0]} ${num(last[1])}`;
  return `<figure class="spark"><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}"><path d="${d}" fill="none" stroke="var(--text-secondary)" stroke-width="1.6"/><circle cx="${x(pts.length - 1).toFixed(1)}" cy="${y(last[1]).toFixed(1)}" r="2.6" fill="var(--text-primary)"/></svg><figcaption class="hint">${esc(title)} · ${esc(isEnglish() ? englishDate(first[0]) : thaiDate(first[0]))}–${esc(isEnglish() ? englishDate(last[0]) : thaiDate(last[0]))} · ${esc(L('สูงสุด', 'high'))} ${num(max)} · ${esc(L('ต่ำสุด', 'low'))} ${num(min)}</figcaption></figure>`;
}

/* ---------------- unit ---------------- */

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
  parts.push(`<header class="place-head"><p class="eyebrow">${esc(typeName(t))} · ${esc(u.code[i])}</p><h2${thaiLang(name)}>${esc(name)}</h2>${EN && u.nameEn[i] ? `<p class="subtle" lang="th" data-i18n-skip>${esc(u.name[i])}</p>` : ''}
    <p class="subtle">${districtText(index, i)} · ${esc(provinceName(p))} · ${esc(L('พื้นที่', 'area'))} ${num(areaKm2(u.areaSqm[i]), 2)} ${esc(L('ตร.กม.', 'km²'))} (${num(areaRai(u.areaSqm[i]))} ${esc(L('ไร่', 'rai'))})</p>
    ${evidence ? `<p class="hint">${esc(L(`ประกาศล่าสุดระบุเป็น ${evidence.currentType}`, `The latest notice names it ${evidence.currentType}`))}${evidence.evidence ? ` · <a href="${esc(evidence.evidence)}" target="_blank" rel="noopener">${esc(L('หลักฐาน', 'evidence'))}</a>` : ''}</p>` : ''}</header>`);
  if (metrics.noResult.has(i)) {
    parts.push(`<section class="aha"><p class="eyebrow">${esc(L('ผลนับ', 'Counts'))}</p><h2><span class="aha-headline">${esc(stateText('no_result'))}</span></h2></section>`);
  } else {
    const hl = highlightsOf(metrics, index, i, {peers: peersAll});
    const rows = hl.map(h => `<li><button type="button" class="highlight-row" data-action="measure" data-id="l:${esc(h.layer.key)}"><span class="hl-name">${esc(L(h.layer.th, h.layer.en))}</span><span class="hl-value data-number">${esc(num(h.value))} ${esc(L(h.layer.unitTh, h.layer.unitEn))}</span><span class="hl-rank">${esc(L(`อันดับ ${num(h.rank)} จาก ${num(h.of)} ${t.th}ที่มีระเบียน`, `${ordinal(h.rank)} of ${num(h.of)} ${peerWord(t)} with a record`))}</span></button></li>`).join('');
    parts.push(`<section class="aha" aria-labelledby="hl-title"><p class="eyebrow">${esc(L('จุดเด่นเทียบพื้นที่ชนิดเดียวกันทั่วประเทศ', 'Stands out among units of its type nationwide'))}</p><h2 id="hl-title" class="sr-only">${esc(L('จุดเด่น', 'Highlights'))}</h2>${rows ? `<ol class="highlight-list">${rows}</ol>` : `<p class="aha-copy">${esc(L(`ยังไม่มีชั้นข้อมูลที่หน่วยนี้อยู่ใน 10% แรกของ${t.th}ทั่วประเทศ (${num(peersAll.length)} หน่วย)`, `No layer puts this unit in the top 10% of the ${num(peersAll.length)} ${peerWord(t)}`))}</p>`}<p class="hint">${esc(L(`เทียบกับ${t.th} ${num(peersAll.length)} หน่วย นับเฉพาะหน่วยที่มีระเบียนของชั้นนั้น อันดับไม่ใช่คะแนนคุณภาพ`, `Compared with the ${num(peersAll.length)} ${peerWord(t)} that have a record of the layer; a rank is not a quality score`))}</p></section>`);
  }
  if (m.kind === 'layer') {
    const r = unitValue(m, i, ctx);
    const rp = rankAmong(m.layer.values, i, peersProv), rn = rankAmong(m.layer.values, i, peersAll);
    parts.push(`<section class="section current-measure" aria-labelledby="cm-title"><div class="section-heading"><h3 id="cm-title">${esc(nameOf(m))}</h3></div><p class="big-value data-number">${esc(valueText(m, r))}</p>${rp ? `<p class="subtle">${esc(peersProv.length === peersAll.length
      ? L(`อันดับ ${num(rp.rank)} จาก ${num(rp.of)} ${t.th}ที่มีระเบียน`, `${ordinal(rp.rank)} of ${num(rp.of)} ${peerWord(t)} with a record`)
      : L(`อันดับ ${num(rp.rank)} จาก ${num(rp.of)} ${t.th}ในจังหวัดที่มีระเบียน · อันดับ ${num(rn.rank)} จาก ${num(rn.of)} ทั่วประเทศ`, `${ordinal(rp.rank)} of ${num(rp.of)} ${peerWord(t)} with a record in the province · ${ordinal(rn.rank)} of ${num(rn.of)} nationwide`))}</p>` : ''}</section>`);
  }
  parts.push(layerTable(ctx, i, peersProv));
  const locs = index.locales?.[String(i)] || [];
  if (locs.length) {
    const items = locs.map(([id, th, en]) => `<li><a href="${esc(productionHref('', {province: code, kind: 'L', code: id}))}" target="_blank" rel="noopener"${EN && en ? '' : ' lang="th"'}>${esc(EN && en ? en : th)}</a></li>`).join('');
    parts.push(`<section class="section" aria-labelledby="loc-title"><div class="section-heading"><h3 id="loc-title">${esc(L('ย่านของ CityMETER ในแขวงนี้', 'CityMETER locales in this khwaeng'))}</h3></div><ul class="link-list">${items}</ul><p class="hint">${esc(L('รายชื่อย่านที่กรอบอยู่ในแขวงนี้ทั้งกรอบ ใช้เป็นบริบทวางแผนและตรวจพื้นที่ ไม่ใช่ผล Locale Insight', 'Locales whose whole box lies in this khwaeng — context for planning and field checks, not a Locale Insight result'))}</p></section>`);
  }
  parts.push(linksSection(ctx, {province: code, unit: i}));
  parts.push(provenanceLine(m.kind === 'layer' ? m : {kind: 'type'}, {level: 'unit', index}));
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
      return `<tr${m.kind === 'layer' && m.layer.key === l.key ? ' class="is-selected"' : ''}><th scope="row"><button type="button" class="link-button" data-action="measure" data-id="l:${esc(l.key)}">${esc(L(l.th, l.en))}</button></th><td class="data-number">${has ? esc(num(v)) : '<span class="muted">—</span>'}</td><td class="hint">${has ? esc(L(l.unitTh, l.unitEn)) : ''}</td><td class="data-number hint">${r ? esc(`${num(r.rank)}/${num(r.of)}`) : ''}</td></tr>`;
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
    links.push(`<a class="btn quiet" href="../${esc(m.layer.demo)}/?at=${esc(demoAt)}${isEnglish() ? '&lang=en' : ''}">${esc(L(`เปิดเดโม${m.layer.th}ที่จังหวัดนี้`, `Open the ${m.layer.en} demo here`))}</a>`);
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
