/**
 * CityMETER · Administrative Area — the neighbourhoods and shopping centres inside a unit or a province (0.9.0, VP-06).
 *
 * The owner asked on 2026-12-25 (09:27) that Shopping Center, Commercial District and Administrative Area relate both
 * ways: a smaller place is a member of the larger (1 > 2 > 3) and the larger one is the context of the smaller
 * (3 > 2 > 1). data/context/members.json (schema citymeter-area-members/1, written only by scripts/build-members.py)
 * decides membership once, from the files the two demos publish at a named commit, so the three pages agree:
 *   a centre or retail place counts in the unit whose outline, as this page draws it, holds its point;
 *   a neighbourhood counts in the unit that holds its reference point (it may span several units).
 * The same run writes data/admin-units.json in Shopping Center and Commercial District, which link back here.
 *
 * On screen: a unit lists its neighbourhoods and its shopping centres, community malls and outlets by name — each a link
 * to its page in the other demo — and counts the other retail records by group; a province counts both and links to the
 * two demos' views of the province. The figures say whose data they are (release, date) because they can differ from
 * the layer «ศูนย์การค้าและตลาด» of the research sheet, read at an earlier date (the table below the block).
 * A count is the records the demo publishes, never footfall, sales or a market. Missing is never 0: a unit with no
 * member says so in words.
 */
import {L, isEnglish} from './measures.js';
import {esc, num} from './format.js';

export const MEMBERS_SCHEMA = 'citymeter-area-members/1';
export const membersFile = 'data/context/members.json';

/** A usable file: the contract, with its units, provinces, groups and the two sources it read. */
export const validMembers = doc => doc?.schema === MEMBERS_SCHEMA && !!doc.units && typeof doc.units === 'object'
  && !!doc.provinces && !!doc.groups && !!doc.sources?.shopping && !!doc.sources?.district;

const langQ = () => (isEnglish() ? '&lang=en' : '');
/** Links to the sibling demos on the same site (the family's convention: relative, same tab). */
export const venueHref = id => `../shoppingcenter/?d=shoppingCenter&e=venue:${encodeURIComponent(id)}${langQ()}`;
export const hoodHref = (id, province) => `../commercialdistrict/?at=${encodeURIComponent(province)}&f.neighborhood=${encodeURIComponent(id)}${langQ()}`;
export const shoppingProvinceHref = province => `../shoppingcenter/?d=shoppingCenter&at=${encodeURIComponent(province)}${langQ()}`;
export const districtProvinceHref = province => `../commercialdistrict/?at=${encodeURIComponent(province)}${langQ()}`;

const groupWord = (doc, g) => L(...(doc.groups[g] || [g, g]));
const thai = text => (isEnglish() && /[ก-๙]/.test(text) ? ' lang="th" translate="no"' : '');

/** «Shopping Center 0.22.0 (ทะเบียน 14 ธ.ค. 2569) · Commercial District 0.16.4» — whose data the block reads. */
export function membersSource(doc) {
  const s = doc.sources.shopping, d = doc.sources.district;
  const day = v => (v ? new Date(`${v}T00:00:00Z`).toLocaleDateString(isEnglish() ? 'en-GB' : 'th-TH', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'}) : '');
  return L(`Shopping Center ${s.release} (ทะเบียน ${day(s.asOf)}) · Commercial District ${d.release} (สร้าง ${day(d.builtOn)}) · จับคู่ตำแหน่ง ${day(doc.builtOn)}`,
    `Shopping Center ${s.release} (registry of ${day(s.asOf)}) · Commercial District ${d.release} (built ${day(d.builtOn)}) · placed ${day(doc.builtOn)}`);
}

function centreItems(doc, list) {
  return list.map(([id, th, en, g, status]) => {
    const name = isEnglish() && en ? en : th;
    const tag = status === 'planned' ? ` <span class="mb-tag">${esc(L('กำลังจะเปิด', 'planned'))}</span>` : '';
    return `<li><a href="${esc(venueHref(id))}"${thai(name)}>${esc(name)}</a> <span class="mb-kind">${esc(groupWord(doc, g))}</span>${tag}</li>`;
  }).join('');
}

/**
 * The unit's block: «ย่านการค้าและศูนย์การค้าในพื้นที่นี้». `unitId` is the unit's stable id (`TH-LAO-…`, `TH-KHW-…`).
 * `pending` = the file is still loading; `failed` = it could not be read (the block says so once and the panel goes on).
 */
export function unitMembersBlock(doc, unitId, province, {pending = false, failed = false, sheetCount = null} = {}) {
  const head = `<h3 id="mb-title" class="li-title"><i class="pictogram pic-venue" aria-hidden="true"></i>${esc(L('ย่านการค้าและศูนย์การค้าในพื้นที่นี้', 'Neighbourhoods and shopping centres here'))}</h3>`;
  if (failed) return `<section class="li-block mb" aria-labelledby="mb-title">${head}<p class="hint">${esc(L('โหลดรายชื่อย่านและศูนย์ไม่สำเร็จ ส่วนอื่นของแผงยังครบ', 'The list of neighbourhoods and centres could not be loaded; the rest of the panel is complete'))}</p></section>`;
  if (pending || !doc) return `<section class="li-block mb" aria-labelledby="mb-title">${head}<p class="hint" role="status">${esc(L('กำลังโหลดรายชื่อ…', 'Loading the list…'))}</p></section>`;
  const x = doc.units[unitId] || {c: [], n: []};
  const hoods = x.n || [], centres = x.c || [], counts = x.k || {};
  const hoodList = hoods.length
    ? `<ul class="mb-list">${hoods.map(([id, name]) => `<li><a href="${esc(hoodHref(id, province))}" lang="th" translate="no">${esc(name)}</a></li>`).join('')}</ul>`
    : `<p class="hint">${esc(L('ไม่มีย่านการค้าที่จุดอ้างอิงอยู่ในพื้นที่นี้', 'No neighbourhood has its reference point here'))}</p>`;
  const centreList = centres.length
    ? `<ul class="mb-list">${centreItems(doc, centres)}</ul>`
    : `<p class="hint">${esc(L('ไม่มีศูนย์การค้า คอมมูนิตี้มอลล์ หรือเอาท์เล็ตในพื้นที่นี้', 'No shopping centre, community mall or outlet here'))}</p>`;
  const others = Object.entries(counts).filter(([, n]) => n > 0);
  const otherLine = others.length
    ? `<p class="mb-others">${others.map(([g, n]) => `<span class="mb-count"><b class="data-number">${esc(num(n))}</b> ${esc(groupWord(doc, g))}</span>`).join(' <span class="li-sep" aria-hidden="true">·</span> ')}</p>`
    : '';
  const sheet = Number.isFinite(sheetCount) ? L(` · ชั้น «ศูนย์การค้าและตลาด» ในตารางด้านล่างมาจากชีตวิจัย (ทะเบียนถึง 7 พ.ย. 2569) นับได้ ${num(sheetCount)} แห่ง จึงอาจต่างจากรายชื่อนี้`,
    ` · the layer «shopping centres and markets» in the table below comes from the research sheet (registry to 7 Nov 2026) and counts ${num(sheetCount)}, so it may differ from this list`) : '';
  return `<section class="li-block mb" aria-labelledby="mb-title">${head}
    <div class="mb-cols">
      <div class="mb-col"><h4 class="mb-sub">${esc(L(`ย่านการค้า ${num(hoods.length)} ย่าน`, `${num(hoods.length)} neighbourhood${hoods.length === 1 ? '' : 's'}`))}</h4>${hoodList}</div>
      <div class="mb-col"><h4 class="mb-sub">${esc(L(`ศูนย์การค้า คอมมูนิตี้มอลล์ เอาท์เล็ต ${num(centres.length)} แห่ง`, `${num(centres.length)} shopping centre${centres.length === 1 ? '' : 's'}, community malls and outlets`))}</h4>${centreList}</div>
    </div>${otherLine}
    <p class="li-foot">${esc(membersSource(doc))}${esc(sheet)} · ${esc(L(doc.rule.th, doc.rule.en))}</p></section>`;
}

/** The province's block: counts of both, with links to the two demos' views of the province. */
export function provinceMembersBlock(doc, province, {pending = false, failed = false} = {}) {
  const head = `<h3 id="mbp-title" class="li-title"><i class="pictogram pic-venue" aria-hidden="true"></i>${esc(L('ย่านการค้าและศูนย์การค้าในจังหวัด', 'Neighbourhoods and shopping centres in the province'))}</h3>`;
  if (failed) return `<section class="li-block mb" aria-labelledby="mbp-title">${head}<p class="hint">${esc(L('โหลดรายชื่อย่านและศูนย์ไม่สำเร็จ ส่วนอื่นของแผงยังครบ', 'The list of neighbourhoods and centres could not be loaded; the rest of the panel is complete'))}</p></section>`;
  if (pending || !doc) return `<section class="li-block mb" aria-labelledby="mbp-title">${head}<p class="hint" role="status">${esc(L('กำลังโหลดรายชื่อ…', 'Loading the list…'))}</p></section>`;
  const p = doc.provinces[province] || {c: {}, n: 0, planned: 0};
  const named = (doc.named || []).reduce((s, g) => s + (p.c[g] || 0), 0);
  const tile = (value, label, href, linkText) => `<li class="mb-tile"><p class="mb-tile-value"><b class="data-number">${esc(num(value))}</b></p><p class="mb-tile-label">${esc(label)}</p><a class="mb-tile-link" href="${esc(href)}">${esc(linkText)}</a></li>`;
  const rest = Object.entries(p.c).filter(([g, n]) => n > 0 && !(doc.named || []).includes(g));
  return `<section class="li-block mb" aria-labelledby="mbp-title">${head}
    <ul class="mb-tiles">
      ${tile(p.n, L('ย่านการค้าที่มีขอบ', 'neighbourhoods with an outline'), districtProvinceHref(province), L('เปิดใน Commercial District', 'Open in Commercial District'))}
      ${tile(named, L('ศูนย์การค้า คอมมูนิตี้มอลล์ เอาท์เล็ต', 'shopping centres, community malls, outlets'), shoppingProvinceHref(province), L('เปิดใน Shopping Center', 'Open in Shopping Center'))}
    </ul>
    ${rest.length ? `<p class="mb-others">${rest.map(([g, n]) => `<span class="mb-count"><b class="data-number">${esc(num(n))}</b> ${esc(groupWord(doc, g))}</span>`).join(' <span class="li-sep" aria-hidden="true">·</span> ')}</p>` : ''}
    ${p.planned ? `<p class="hint">${esc(L(`ในจำนวนนี้กำลังจะเปิด ${num(p.planned)} แห่ง`, `${num(p.planned)} of them are planned`))}</p>` : ''}
    <p class="li-foot">${esc(membersSource(doc))} · ${esc(L('แต่ละ อปท. หรือแขวงมีรายชื่อในแผงของหน่วยนั้น', 'Each local government or khwaeng lists them in its own panel'))}</p></section>`;
}
