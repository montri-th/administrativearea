/**
 * CityMETER · Administrative Area — application orchestration.
 *
 * Three levels, one address (citymeter-shell js/shell/url.js, the production grammar):
 *   country    the 77 provinces, filled by the measure                                  (no `at`)
 *   province   the units of one province: its อปท. (Bangkok: its 180 แขวง), filled by the measure   at=CODE
 *   unit       one อปท. (at=CODE/M/<lao_code>) or one แขวง (at=BKK/S/<khwaeng code>) inside its province
 * Opening a level adds a browser history entry, so the back button goes up a level. The measure is `m`
 * (js/measures.js): the units themselves (`type`, default), one layer of points (`l:<layer>`) or a province
 * indicator (`p:<indicator>`). Colours: the measure's LDS family on the 41 samples, by rank among the areas being read
 * (the 77 provinces, or the units of the open province); the type of a unit takes its series colour.
 *
 * Map clicks: a unit of the open province → the unit; another province → that province (its units load from
 * data/frames/{CODE}.json). The table, the search and the panel lists open the same levels.
 */
import {THAILAND, MIN_ZOOM, thailandShift} from './bounds.js';
import {registerDataNames} from './lang.js';
import {decodeIndex, decodeMetrics, searchUnits, shortName} from './model.js';
import {measureList, resolveMeasure, DEFAULT_MEASURE, GROUP_LABEL, provinceValue, unitValue, L, isEnglish, nameOf, unitWord, inScope} from './measures.js';
import {renderCountry, renderProvince, renderUnit, unitLocator, tableRows, renderTable, esc, num, valueText, stateText, provinceName, unitName, unitLabel, typeName} from './panel.js';
import {unitLevels} from './levels.js';
import {provinceCharacter, provinceFigureLevels, layerGlyph} from './insight.js';
import {rampFor, rampLegendHTML, inkFor} from './scales.js';
import {installLayers, setUnitOutlines, paintStates, flag, installAreaLabels, cssVar, SOURCES, LAYERS, UNIT_LABEL_MIN_ZOOM} from './maplayers.js';
import {loadMapLibrary} from './shell/vendors.js';
import {buildMapStyle} from './shell/map-style.js';
import {guardRetainedTiles, guardElevationFreeze, mapBudget, budgetPixelRatio, watchContext, mapTrouble} from './shell/maplibre-guard.js';
import {buildBreadcrumb, renderBreadcrumb} from './shell/breadcrumb.js';
import {createCodec, createNavigator, parseTime} from './shell/url.js';
import {blocksAt, variantOf, fileOf, trendSection, trendSources, validFor} from './trend-view.js';
import {trendFromPack} from './shell/trend.js';
import {pic} from './insight.js';
import {membersFile, validMembers} from './members.js';
import {LENS_CARDS_FILE, validAreaCards, areaCardsHTML, districtCode} from './area-cards.js';
import {validProvinceFigures, provinceFiguresHTML} from './province-context.js';
import {pageTitle} from './shell/title.js';
import {installFinder} from './shell/finder.js';
import * as FIND from './find.js';
import {createMarket} from './shell/market.js';
import {pageFreshness} from './shell/fresh-line.js';
import {roomier} from './shell/camera.js';

const freshness = pageFreshness();        // which source waits for its next round (data/freshness.json)

const $ = id => document.getElementById(id);
const RELEASE = (() => { try { return new URL(import.meta.url).searchParams.get('v') || ''; } catch { return ''; } })();
const THEME_KEY = 'citymeter-administrativearea-theme';
const PAGE_SIZE = 50;
const EN = isEnglish();
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobilePortrait = () => matchMedia('(max-width: 760px) and (orientation: portrait)').matches;

const state = {
  index: null, metrics: null, pdata: null, provincesGeo: null, measures: [],
  measure: DEFAULT_MEASURE, level: 'country', province: '', unit: -1,
  frames: new Map(), framesLoading: new Map(), shownFrame: '',
  map: null, loaded: false, mapTheme: '', view3d: false, budget: mapBudget(),
  provinceLabels: null, unitLabels: null, hoverProvince: null, hoverUnit: null, selProvince: null, selUnit: null, openProvince: null,
  tableOpen: false, page: 0, lastFit: '',
  // Over time (TS-12, TS-13): trend files by name, loaded the first time a view shows them; the range chip of each block;
  // `t`, the period the address names (yyyy or yyyy-mm, Christian era), kept in the address and marked on the charts.
  trend: {docs: new Map(), loading: new Set(), failed: new Set()}, trendChips: {}, trendVariants: {}, t: '',
  // (0.9.0 · VP-06) the neighbourhoods and shopping centres in each unit and province, loaded the first time a province
  // or a unit opens (data/context/members.json, js/members.js)
  members: {doc: null, state: 'idle'},
  // (0.15.0 · VP-07, VP-01) the evidence cards of every area and the province figures, each read once, when a panel first asks
  evidence: {doc: null, state: 'idle'}, figures: {doc: null, state: 'idle'},
};

/* ---------- address ---------- */
const nav = createNavigator(createCodec({
  dataset: '', levels: ['P', 'S', 'M'], place: {province: 'province', S: 'khwaeng', M: 'lao'}, filters: [],
  provinceOf: (code, kind) => {
    const i = state.index?.byRef.get(`${kind}:${code}`);
    return i == null ? '' : state.index.units.province[i];
  },
}), {onPop: own => { restore(own); update({fit: true, fromHistory: true}); }});

function ownParams() {
  const p = new URLSearchParams();
  if (state.province) p.set('province', state.province);
  if (state.unit >= 0) p.set(state.index.units.kind[state.unit] === 'S' ? 'khwaeng' : 'lao', state.index.units.code[state.unit]);
  if (state.measure !== DEFAULT_MEASURE) p.set('metric', state.measure);
  if (state.view3d) p.set('view3d', '1');
  if (state.tableOpen) p.set('view', 'table');
  if (state.t) p.set('t', state.t);
  return p;
}
function save() { nav.commit(ownParams()); }

function restore(own) {
  const u = state.index.units;
  const lao = own.get('lao'), khw = own.get('khwaeng');
  let unit = -1;
  if (lao) unit = state.index.byRef.get(`M:${lao}`) ?? -1;
  if (unit < 0 && khw) unit = state.index.byRef.get(`S:${khw}`) ?? -1;
  const byCode = khw && unit < 0 ? state.index.provinces.find(p => String(p.code) === khw.slice(0, 2))?.id || '' : '';      // the first two digits of a subdistrict are its province
  const province = unit >= 0 ? u.province[unit] : (state.index.provinceById.has(own.get('province')) ? own.get('province') : byCode);
  state.unit = unit;
  state.province = province;
  state.level = unit >= 0 ? 'unit' : province ? 'province' : 'country';
  const m = own.get('metric');
  state.measure = m && resolveMeasure(m, state.metrics) ? m : DEFAULT_MEASURE;
  state.view3d = own.get('view3d') === '1';
  state.tableOpen = own.get('view') === 'table';
  state.t = own.get('t') && parseTime(own.get('t')) ? own.get('t') : '';
  state.page = 0;
}

/* ---------- context ---------- */
const measure = () => resolveMeasure(state.measure, state.metrics);
const ctx = () => ({index: state.index, metrics: state.metrics, pdata: state.pdata, measure: measure(), level: state.level, province: state.province, unit: state.unit,
  levels: state.levels, character: state.character, figureLevels: state.figureLevels, provincesGeo: state.provincesGeo,
  provinceFeature: code => state.provinceFeatures?.get(code) || null, frameOf: code => state.frames.get(code) || null, trend: trendCtx(), members: membersCtx(), cards: cardsBlock(), figures: figuresBlock()});

/**
 * (0.9.0 · VP-06) The members file, read once when a province or a unit is open; a failure is said once (`members`)
 * and the panel goes on without the list.
 */
function membersCtx() {
  const m = state.members;
  if (state.level === 'country') return m;
  if (m.state === 'idle') {
    m.state = 'loading';
    fetchJSON(`${membersFile}${RELEASE ? `?v=${RELEASE}` : ''}`, {timeout: 60000})
      .then(json => { if (!validMembers(json)) throw new Error('Invalid members file'); m.doc = json; m.state = 'ready'; })
      .catch(e => { m.state = 'error'; partial('members'); console.warn('members', e); })
      .finally(() => { if (state.level !== 'country') renderPanelView(); });
  }
  return m;
}

/** The production address of the open view: `TH`, `PTE`, `PTE/M/03130301`, `BKK/S/100703`. */
function viewAt() {
  if (state.level === 'country') return 'TH';
  const u = state.index.units;
  return state.level === 'province' ? state.province : `${state.province}/${u.kind[state.unit]}/${u.code[state.unit]}`;
}
/** The district and the province a unit stands in, for the reading of what is counted around it. */
function largerAreas() {
  if (state.level !== 'unit') return [];
  const u = state.index.units, i = state.unit, p = state.index.provinceById.get(state.province), code = districtCode(u.kind[i], u.code[i]), at = `${state.province}/D/${code}`;
  // the index has no English name for the district of an อปท.: the evidence file names nearly all of them, else the Thai name stands
  const th = u.district[i] ? `${u.kind[i] === 'S' ? 'เขต' : 'อำเภอ'}${u.district[i]}` : '';
  const d = !EN ? th : u.districtEn[i] ? `${u.districtEn[i]} District` : state.evidence.doc?.labels?.[`d:${code}`]?.en || th;
  return [...(d ? [{at, name: d}] : []), {at: state.province, name: EN ? p.nameEn || p.name : state.province === 'BKK' ? p.name : `จังหวัด${p.name}`}];
}
/** A context file read once: its document when it is here; a failure is said once and the panel goes on without the block. */
function once(slot, file, valid, key) {
  if (slot.state === 'idle') {
    slot.state = 'loading';
    fetchJSON(`${file}${RELEASE ? `?v=${RELEASE}` : ''}`, {timeout: 90000})
      .then(json => { if (!valid(json)) throw new Error(`Invalid ${key}`); slot.doc = json; slot.state = 'ready'; })
      .catch(e => { slot.state = 'error'; partial(key); console.warn(key, e); })
      .finally(() => renderPanelView());
  }
  return slot.doc;
}
/** (0.15.0 · VP-07) «โอกาส อุปสรรค ความเสี่ยง»: data/lens-cards.json through js/area-cards.js; a unit's block carries its district's and its province's cards too. */
function cardsBlock() {
  const doc = once(state.evidence, LENS_CARDS_FILE, validAreaCards, 'lens-cards');
  const hint = {country: L('แต่ละเรื่องอยู่จังหวัดไหน', 'where in the country'), province: L('จากข้อมูลทั้งจังหวัด', 'from the data of the whole province'), unit: L('จากข้อมูลในพื้นที่ อำเภอ และจังหวัด', 'from the data of the area, its district and its province')}[state.level];
  return doc ? areaCardsHTML(freshness.cards(doc), viewAt(), {lang: EN ? 'en' : 'th', hint}) : '';
}
/** (0.15.0 · VP-01) «จังหวัดนี้เทียบ 77 จังหวัด»: the page's own province figures, the block Shopping Center and Commercial District show. */
function figuresBlock() {
  if (state.level === 'country') return '';
  const doc = once(state.figures, 'data/context/province-figures.json', validProvinceFigures, 'province-figures');
  const p = state.index.provinceById.get(state.province);
  return doc && p ? provinceFiguresHTML(freshness.figures(doc), state.province, {lang: EN ? 'en' : 'th', name: EN ? p.nameEn || p.name : state.province === 'BKK' ? p.name : `จังหวัด${p.name}`}) : '';
}

/* ---------- over time (TS-12, TS-13, TS-66) ---------- */
/**
 * The trend files a level reads, one per block in the block's current view: the country reads population (TH),
 * vehicles and companies; a province every one; a unit its own flooding (0.15.0).
 */
function trendNeeds() {
  if (!state.index) return null;
  const at = viewAt();
  const files = {};
  for (const block of blocksAt(at)) {
    const variant = variantOf(block, state.trendVariants[block.key]);
    files[block.key] = {file: fileOf(block, variant, at), id: variant.id};
  }
  return {at, files};
}
/** The name a trend area reads under: ประเทศไทย / Thailand, or the province. */
function trendName(at) {
  if (at === 'TH') return L('ประเทศไทย', 'Thailand');
  const unit = at.includes('/') ? state.index.byRef.get(at.split('/').slice(1).join(':')) : null;
  if (unit != null) return unitLabel(state.index, unit);
  const p = state.index.provinceById.get(at.split('/')[0]);
  return p ? provinceName(p) : at;
}
/** The section of the view and its sources for the provenance line; starts the loads it still needs. */
function trendCtx() {
  const need = trendNeeds();
  if (!need) return null;
  const docs = {};
  const pending = new Set();
  for (const [key, {file, id}] of Object.entries(need.files)) {
    const doc = state.trend.docs.get(file);
    if (doc) docs[key] = doc;
    else if (!state.trend.failed.has(file)) { pending.add(key); loadTrend(file, id, key); }
  }
  const html = trendSection(docs, need.at, {larger: largerAreas(), chips: state.trendChips, variants: state.trendVariants, pending, t: state.t, nameOf: trendName, lang: EN ? 'en' : 'th', pic});
  return html ? {html, sources: trendSources(docs, {country: need.at === 'TH', lang: EN ? 'en' : 'th'})} : null;
}
/** Fetch one file once; a failure is said once (`trend`) and the views go on without that block. */
function loadTrend(file, id, key) {
  const t = state.trend;
  if (t.docs.has(file) || t.loading.has(file) || t.failed.has(file)) return;
  t.loading.add(file);
  fetchJSON(`${file}${RELEASE ? `?v=${RELEASE}` : ''}`, {timeout: 90000})
    .then(json => {
      const doc = trendFromPack(json, id);   // the population pack holds five measures; any other file is itself
      if (!validFor(key, doc, id)) throw new Error(`Invalid trend file ${file}`);
      t.docs.set(file, doc);
      renderPanelView();
    })
    .catch(e => { t.failed.add(file); partial('trend'); console.warn('trend', e); renderPanelView(); })
    .finally(() => t.loading.delete(file));
}
/** The folds of the panel by where they are and what they say (block, class, heading, which one of the same): a block that arrives above never moves them. */
function foldsOf(view) {
  const seen = new Map(), folds = new Map();
  for (const el of view.querySelectorAll('details')) {
    const word = `${el.closest('[id]')?.id || ''}|${el.className}|${(el.querySelector('summary')?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 120)}`;
    const n = (seen.get(word) || 0) + 1;
    seen.set(word, n);
    folds.set(`${word}|${n}`, el);
  }
  return folds;
}
/**
 * Redraw the panel alone (a trend file arrived, a range chip or a view was pressed), keeping its scroll position, the folds
 * a reader has open and the fold that holds the keyboard (0.15.0: a card opened while the charts still load stays open).
 */
// Reading the market (shared shell, js/shell/market.js): the area on screen, or the whole country without one.
const market = createMarket({fetchJSON, dataset: 'administrativearea'});
/** The page files its own cards at every level: the section answers only without their file, and leaves the way to 2573 to the page where it draws it, in the country and a province. A local government has no pack: the district that holds it is read, from the four digits of its official code (its province, where the code names another). */
function marketView() {
  const {level, province, unit} = state, u = state.index.units, code = level === 'unit' ? u.code[unit] : '', d = code.slice(2, 6), answer = state.evidence.state === 'error';
  if (code) return {answer, code: u.kind[unit] === 'S' ? `${province}/S/${code}` : d.startsWith(state.index.provinceById.get(province)?.code) && d.slice(2) !== '00' ? `${province}/D/${d}` : province};
  return {answer, skip: ['change'], code: level === 'province' ? province : 'TH'};
}

function renderPanelView(focusChip) {
  const view = $('panel-view');
  const before = [...foldsOf(view)];
  const open = before.filter(([, el]) => el.open).map(([key]) => key), held = before.find(([, el]) => el.querySelector('summary') === document.activeElement)?.[0];
  const scroller = view.closest('.panel-scroll') || view.parentElement;
  const top = scroller?.scrollTop;
  const c = ctx();
  view.innerHTML = state.level === 'unit' ? renderUnit(c, state.unit) : state.level === 'province' ? renderProvince(c, state.province) : renderCountry(c);
  if (open.length || held) {
    const folds = foldsOf(view);
    for (const key of open) { const el = folds.get(key); if (el) el.open = true; }
    if (held) folds.get(held)?.querySelector('summary')?.focus({preventScroll: true});
  }
  market.mount(view, marketView(), {before: '.provenance', after: '.aha, .place-head'});
  if (scroller && top != null) scroller.scrollTop = top;
  if (focusChip?.chip) view.querySelector(`[data-trend-key="${CSS.escape(focusChip.key)}"] [data-trend-chip="${CSS.escape(focusChip.chip)}"]`)?.focus({preventScroll: true});
  if (focusChip?.variant) view.querySelector(`[data-trend-key="${CSS.escape(focusChip.key)}"] [data-trend-variant="${CSS.escape(focusChip.variant)}"]`)?.focus({preventScroll: true});
}
/** A card's “ดูกราฟ” link: open the block in the panel (loading it first when needed). */
function jumpToTrend(key) {
  const go = () => document.getElementById(`trend-${key}`)?.scrollIntoView?.({block: 'start', behavior: reduced() ? 'auto' : 'smooth'});
  if (document.getElementById(`trend-${key}`)) { go(); return; }
  const wait = setInterval(() => { if (document.getElementById(`trend-${key}`)) { clearInterval(wait); go(); } }, 200);
  setTimeout(() => clearInterval(wait), 15000);
}

/* ---------- theme ---------- */
const theme = () => document.documentElement.dataset.theme;
function applyTheme() {
  const value = $('theme').value;
  const next = value === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : value;
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem(THEME_KEY, value); } catch {}
  if (state.map && next !== state.mapTheme) {
    state.loaded = false;
    state.mapTheme = next;
    state.map.setStyle(buildMapStyle(next), {diff: false});
  }
}

/* ---------- levels ---------- */
function openCountry() {
  state.level = 'country'; state.province = ''; state.unit = -1; state.page = 0;
  update({fit: true});
}
function openProvince(code) {
  if (!state.index.provinceById.has(code)) return;
  state.level = 'province'; state.province = code; state.unit = -1; state.page = 0;
  update({fit: true});
  openMobilePanel();
}
function openUnit(i) {
  i = Number(i);
  if (!(i >= 0 && i < state.index.n)) return;
  state.level = 'unit'; state.unit = i; state.province = state.index.units.province[i]; state.page = 0;
  update({fit: true});
  openMobilePanel();
}
function setMeasure(key) {
  if (!resolveMeasure(key, state.metrics)) return;
  const before = nationwide();
  state.measure = key; state.page = 0;
  $('measure').value = key;
  update({fit: before !== nationwide()});
}

/* ---------- render ---------- */
function update({fit = false, fromHistory = false} = {}) {
  const m = measure();
  const c = ctx();
  renderCrumbs();
  const view = $('panel-view');
  view.innerHTML = state.level === 'unit' ? renderUnit(c, state.unit) : state.level === 'province' ? renderProvince(c, state.province) : renderCountry(c);
  market.mount(view, marketView(), {before: '.provenance', after: '.aha, .place-head'});
  $('measure').value = state.measure;
  renderTablePanel();
  document.title = pageTitle(state.level === 'unit' ? unitName(state.index, state.unit) : state.level === 'province' ? provinceName(state.index.provinceById.get(state.province)) : 'Administrative Area');
  announce();
  if (!fromHistory) save();
  if (state.level !== 'country') ensureFrame(state.province);
  paintMap({fit});
}

function renderCrumbs() {
  const index = state.index;
  const p = state.province ? index.provinceById.get(state.province) : null;
  let sel = {province: state.province};
  if (state.level === 'unit') {
    const u = index.units, i = state.unit;
    if (u.kind[i] === 'S') sel = {province: state.province, sub: {id: u.code[i], name: unitName(index, i), province: 'BKK', district: u.code[i].slice(0, 4), districtName: EN && u.districtEn[i] ? `${u.districtEn[i]} District` : u.district[i]}};
    else sel = {province: state.province, unit: {id: u.code[i], name: unitName(index, i), province: state.province, kind: 'M'}};
  }
  const crumbs = buildBreadcrumb(sel, {dataset: '', provinceByCode: code => {
    const q = index.provinceById.get(code);
    return q ? {code: q.id, th: provinceName(q)} : null;
  }, areaWord: () => L('เขต', ''), subWord: () => L('แขวง', '')});
  if (EN) crumbs[0].label = 'Thailand';
  $('crumbs').innerHTML = renderBreadcrumb(crumbs);
  void p;
}

function announce() {
  const index = state.index;
  const text = state.level === 'unit' ? unitName(index, state.unit) : state.level === 'province' ? provinceName(index.provinceById.get(state.province)) : L('ทั้งประเทศ', 'Thailand');
  $('announcement').textContent = `${text} · ${nameOf(measure())}`;
}

/* ---------- table ---------- */
function renderTablePanel() {
  const results = $('results');
  results.hidden = !state.tableOpen;
  $('open-table').setAttribute('aria-expanded', String(state.tableOpen));
  if (!state.tableOpen) return;
  const c = ctx();
  const rows = tableRows({...c, level: nationwide() ? 'country' : 'province'});
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  state.page = Math.min(state.page, pages - 1);
  $('results-title').textContent = nationwide() ? L('77 จังหวัด', '77 provinces') : `${provinceName(state.index.provinceById.get(state.province))} · ${state.province === 'BKK' ? L('แขวง', 'khwaeng') : L('อปท.', 'local governments')}`;
  const m = c.measure;
  $('col-value').textContent = m.kind === 'type' ? (nationwide() ? L('อปท./แขวงที่มีขอบ', 'Units with an outline') : L('พื้นที่', 'Area')) : nameOf(m);
  $('result-rows').innerHTML = renderTable(c, rows, {page: state.page, size: PAGE_SIZE});
  $('page-label').textContent = `${num(state.page + 1)} / ${num(pages)}`;
  $('prev-page').disabled = state.page === 0;
  $('next-page').disabled = state.page >= pages - 1;
  $('table-hint').textContent = m.kind === 'indicator' && state.level !== 'country'
    ? L('ตัวชี้วัดระดับจังหวัด: ตารางเรียง 77 จังหวัดเหมือนแผนที่', 'A province indicator: the table ranks the 77 provinces, as the map does')
    : L('เรียงจากมากไปน้อย · ช่องที่ไม่มีระเบียนอยู่ท้ายตาราง ไม่ใช่ 0 · กดชื่อเพื่อเปิด', 'Most first · rows without a record come last and are not 0 · press a name to open it');
}

/* ---------- legend ---------- */
let legendModel = null;
function renderLegend() {
  const m = measure();
  const host = $('legend-body');
  const title = $('legend-title');
  if (state.level !== 'country' && m.kind === 'type') {
    const list = state.index.unitsByProvince.get(state.province) || [];
    const counts = new Map();
    for (const i of list) counts.set(state.index.units.type[i], (counts.get(state.index.units.type[i]) || 0) + 1);
    title.textContent = state.province === 'BKK' ? L('แขวง', 'Khwaeng') : L('ชนิด อปท.', 'Local government type');
    host.innerHTML = `<span class="type-legend">${[...counts].sort((a, b) => a[0] - b[0]).map(([t, n]) => `<span class="legend-step"><i class="type-swatch" style="background:var(--series-${state.index.types[t].series}-fill)" aria-hidden="true"></i>${esc(typeName(state.index.types[t]))} <span class="data-number">${num(n)}</span></span>`).join('')}</span>`;
    return;
  }
  const model = legendModel;
  const scopeWord = nationwide(m) ? L('จังหวัด', 'Provinces') : state.province === 'BKK' ? L('แขวง', 'Khwaeng') : L('อปท.', 'Local governments');
  title.textContent = `${scopeWord} · ${m.kind === 'type' ? L('จำนวน อปท./แขวงที่มีขอบ', 'units with an outline') : nameOf(m)} (${unitWord(m)})`;
  const noData = `<span class="legend-step" title="${esc(stateText('no_record'))}"><i class="legend-hatch" aria-hidden="true"></i>${esc(L('ไม่มีระเบียนที่นับได้', 'No admitted record'))}</span>`;
  host.innerHTML = model?.levels?.length ? `${rampLegendHTML(model)}${m.kind === 'layer' || m.kind === 'indicator' ? noData : ''}` : `<span class="hint">${esc(L('ไม่มีค่าที่นับได้ในพื้นที่ที่แสดง', 'No counted value in the areas shown'))}</span>${noData}`;
}

/* ---------- map ---------- */
const TYPE_FILL = series => cssVar(`--series-${series}-fill`, '#8AA4AA');

/** The map reads all 77 provinces in the country view and, from any level, for a province indicator (owner
 *  2026-12-02 21:56: a province indicator chosen inside a province shows the choropleth of every province). */
const nationwide = (m = measure()) => state.level === 'country' || m.kind === 'indicator';

function provinceFills() {
  const m = measure();
  const fills = new Map();
  if (!nationwide(m)) { legendModel = null; return fills; }
  const c = ctx();
  const values = new Map(state.index.provinces.map(p => [p.id, provinceValue(m, p.id, c)]));
  const fmt = m.scale === 'delta' ? null : v => num(v, m.decimals ?? (Number.isInteger(v) ? 0 : 1));
  legendModel = rampFor([...values.values()].filter(r => r.state === 'measured').map(r => r.value), {scaleId: m.scale, unit: unitWord(m), format: fmt});
  const byValue = new Map(legendModel.levels.map(l => [l.value, l]));
  for (const [code, r] of values) {
    if (r.state === 'measured') fills.set(code, {fill: (byValue.get(r.value) || legendModel.levels.at(-1))?.fill || null});
    else if (r.state === 'no_record') fills.set(code, {nodata: true});
  }
  return fills;
}

function unitFills() {
  const m = measure();
  const fills = new Map();
  const list = state.index.unitsByProvince.get(state.province) || [];
  if (nationwide(m)) return fills; // the provinces carry the colour (and the legend)
  if (m.kind === 'type') {
    for (const i of list) fills.set(i, {fill: TYPE_FILL(state.index.types[state.index.units.type[i]].series)});
    legendModel = null;
    return fills;
  }
  if (m.kind !== 'layer') { legendModel = null; return fills; }
  const c = ctx();
  const vals = list.map(i => [i, unitValue(m, i, c)]);
  legendModel = rampFor(vals.filter(([, r]) => r.state === 'measured').map(([, r]) => r.value), {scaleId: 'count', unit: unitWord(m), format: v => num(v)});
  const byValue = new Map(legendModel.levels.map(l => [l.value, l]));
  for (const [i, r] of vals) {
    if (r.state === 'measured') fills.set(i, {fill: byValue.get(r.value)?.fill || null});
    else if (r.state === 'no_record' || r.state === 'no_result') fills.set(i, {nodata: true});
  }
  return fills;
}

function paintMap({fit = false} = {}) {
  // fills are computed even before the map is ready: the legend reads the same model
  const pf = provinceFills();
  const uf = unitFills();
  state.unitFill = uf;
  renderLegend();
  if (!state.map || !state.loaded) return;
  const map = state.map;
  paintStates(map, SOURCES.provinces, state.index.provinces.map(p => p.id), pf);
  const frame = state.level !== 'country' ? state.frames.get(state.province) : null;
  if (frame && state.shownFrame !== state.province) {
    setUnitOutlines(map, frame);
    state.shownFrame = state.province;
    state.selUnit = null; state.hoverUnit = null;
  } else if (!frame && state.shownFrame) {
    setUnitOutlines(map, null);
    state.shownFrame = '';
    state.selUnit = null; state.hoverUnit = null;
  }
  if (frame) paintStates(map, SOURCES.units, frame.features.map(f => f.id), uf);
  flag(map, SOURCES.provinces, 'open', state.level !== 'country' ? state.province : null, state.openProvince);
  state.openProvince = state.level !== 'country' ? state.province : null;
  if (frame) {
    flag(map, SOURCES.units, 'selected', state.unit >= 0 ? state.unit : null, state.selUnit);
    state.selUnit = state.unit >= 0 ? state.unit : null;
  }
  renderLabels();
  if (fit) fitView();
}

function fitView() {
  if (!state.map) return;
  let bounds = THAILAND;
  if (nationwide()) {
    // the whole country: the open province stays outlined
  } else if (state.level === 'unit') {
    const b = state.index.units.bbox[state.unit];
    const pad = Math.max(0.004, Math.max(b[2] - b[0], b[3] - b[1]) * 0.08);
    bounds = [[b[0] - pad, b[1] - pad], [b[2] + pad, b[3] + pad]];
  } else if (state.level === 'province') {
    const b = state.index.provinceById.get(state.province)?.bbox;
    if (b) bounds = [[b[0], b[1]], [b[2], b[3]]];
  }
  const key = JSON.stringify(bounds) + state.view3d;
  state.lastFit = key;
  const pad = state.view3d ? cameraPadding() : roomier(state.map, bounds, cameraPadding());      // over the key or beside it, whichever shows the area larger
  // the zoom floor: the whole country fits (a phone's open sheet leaves a short strip of map), and not much further
  const whole = state.map.cameraForBounds?.(THAILAND, {padding: pad});
  if (whole && Number.isFinite(whole.zoom)) {
    const floor = Math.max(2, Math.min(MIN_ZOOM, whole.zoom - 0.6));
    if (Math.abs(floor - state.map.getMinZoom()) > 0.01) state.map.setMinZoom(floor);
  }
  state.map.fitBounds(bounds, {padding: pad, maxZoom: nationwide() ? 12.5 : state.level === 'unit' ? 15.5 : 12.5, pitch: state.view3d ? 45 : 0, bearing: 0, duration: reduced() ? 0 : 700});
}

function cameraPadding() {
  const el = $('map');
  const h = el.clientHeight, w = el.clientWidth;
  const dock = (mobilePortrait() ? $('map-dock') : $('map-legend'))?.getBoundingClientRect(), box = el.getBoundingClientRect();
  const bottom = dock && dock.height ? Math.min(h * 0.45, box.bottom - dock.top + 12) : 24;
  const sheet = mobilePortrait() && $('panel').classList.contains('is-open') ? $('panel').getBoundingClientRect().height : 0;
  return {top: Math.min(72, h * 0.12), bottom: Math.max(bottom, sheet + 12), left: Math.min(32, w * 0.06), right: Math.min(64, w * 0.1)};
}

function renderLabels() {
  if (!state.provinceLabels || !state.unitLabels) return;
  const m = measure();
  // the layer's pictogram before every count on the map's labels (the words of the legend say which layer)
  $('map').closest('.map-panel')?.style.setProperty('--label-glyph', m.kind === 'layer' ? layerGlyph(m.layer.key) : 'none');
  const c = ctx();
  if (nationwide(m)) {
    const items = state.index.provinces.map(p => {
      const r = provinceValue(m, p.id, c);
      return {id: p.id, name: provinceName(p), value: r.state === 'measured' ? (m.scale === 'delta' ? valueText(m, r).replace(/\s*%$/, '%') : num(r.value, m.decimals ?? (Number.isInteger(r.value) ? 0 : 1))) : '', title: `${provinceName(p)} · ${valueText(m, r)}`, center: p.label, state: r.state === 'measured' ? 'measured' : 'zero', rank: r.state === 'measured' ? r.value : -Infinity};
    }).sort((a, b) => b.rank - a.rank);
    state.provinceLabels.update(items);
    state.unitLabels.update([]);
    return;
  }
  state.provinceLabels.update([]);
  const list = state.index.unitsByProvince.get(state.province) || [];
  const u = state.index.units;
  const items = list.map(i => {
    const r = m.kind === 'layer' ? unitValue(m, i, c) : null;
    const value = r?.state === 'measured' ? num(r.value) : '';
    const rankKey = r?.state === 'measured' ? r.value : m.kind === 'type' ? -u.type[i] * 1e12 + (u.areaSqm[i] || 0) : u.areaSqm[i] || 0;
    const name = unitLabel(state.index, i);
    return {id: i, name, lang: EN && !u.nameEn[i] ? 'th' : '', value, title: `${unitName(state.index, i)} · ${typeName(state.index.types[u.type[i]])}${r ? ` · ${valueText(m, r)}` : ''}`, center: u.label[i], selected: i === state.unit,
      state: r && r.state !== 'measured' ? 'zero' : 'measured', swatch: state.unitFill?.get(i)?.fill || '', rank: i === state.unit ? Infinity : rankKey};
  }).sort((a, b) => b.rank - a.rank);
  state.unitLabels.update(items);
}

/* ---------- frames ---------- */
async function ensureFrame(code) {
  if (!code || state.frames.has(code)) return state.frames.get(code);
  if (state.framesLoading.has(code)) return state.framesLoading.get(code);
  const task = fetchJSON(`data/frames/${code}.json${RELEASE ? `?v=${RELEASE}` : ''}`, {timeout: 30000}).then(json => {
    const fc = json?.units;
    if (!fc || !Array.isArray(fc.features)) throw new Error('Invalid frame');
    state.frames.set(code, fc);
    state.framesLoading.delete(code);
    if (state.province === code) paintMap({fit: false});
    if (state.level === 'unit' && state.province === code) {
      const slot = document.querySelector('#panel-view [data-locator]');
      if (slot) slot.innerHTML = unitLocator(ctx(), state.unit);
    }
    return fc;
  }).catch(e => {
    state.framesLoading.delete(code);
    partial('frames');
    console.warn('Unit outlines unavailable', code, e);
  });
  state.framesLoading.set(code, task);
  return task;
}

/* ---------- map events ---------- */
const MAP_LOCALE = {
  'Map.Title': L('แผนที่พื้นที่ปกครอง', 'Map of administrative areas'), 'NavigationControl.ZoomIn': L('ซูมเข้า', 'Zoom in'), 'NavigationControl.ZoomOut': L('ซูมออก', 'Zoom out'),
  'NavigationControl.ResetBearing': L('หมุนกลับทิศเหนือ (ลากเพื่อหมุนหรือเอียง)', 'Reset bearing (drag to rotate or tilt)'), 'Popup.Close': L('ปิด', 'Close'), 'AttributionControl.ToggleAttribution': L('แสดงหรือซ่อนที่มาของแผนที่', 'Show or hide the map credits'),
};

function initMap() {
  state.mapTheme = theme();
  state.budget = mapBudget();
  const map = new maplibregl.Map({container: 'map', bounds: THAILAND, fitBoundsOptions: {padding: 24}, pitch: 0, maxPitch: 70, minZoom: MIN_ZOOM, renderWorldCopies: false, attributionControl: {compact: true, customAttribution: L('ขอบเขต: CityMETER', 'Boundaries: CityMETER')},
    locale: MAP_LOCALE, style: buildMapStyle(state.mapTheme), pixelRatio: budgetPixelRatio(state.budget), maxTileCacheZoomLevels: state.budget.cacheZoomLevels, dragRotate: true});
  state.map = map;
  guardRetainedTiles(map, maplibregl.version);
  guardElevationFreeze(map, maplibregl.version);
  map.addControl(new maplibregl.NavigationControl({showCompass: true, visualizePitch: true}), 'top-right');
  // The legend and the toolbar are avoided chip by chip (installAreaLabels `chrome`); below them only the map's credits.
  const reserved = () => {
    if (!mobilePortrait()) return 28;
    const d = $('map-dock').getBoundingClientRect();
    return d.height ? Math.max(0, $('map').getBoundingClientRect().bottom - d.top + 4) : 28;
  };
  state.provinceLabels = installAreaLabels(map, $('map'), {className: 'province-label', hostId: 'province-labels', hostLabel: L('จังหวัดบนแผนที่', 'Provinces on the map'), verb: L('กดเพื่อดูจังหวัด', 'press to open the province'), onSelect: openProvince, reservedBottom: reserved, maxLabels: 77, maxZoom: 9});
  state.unitLabels = installAreaLabels(map, $('map'), {className: 'neighborhood-label', hostId: 'unit-labels', hostLabel: L('อปท. และแขวงบนแผนที่', 'Local governments and khwaeng on the map'), verb: L('กดเพื่อเปิด', 'press to open'), onSelect: openUnit, reservedBottom: reserved, maxLabels: 30, minZoom: UNIT_LABEL_MIN_ZOOM});
  map.on('style.load', () => {
    installLayers(map, {provinces: state.provincesGeo});
    state.loaded = true;
    state.shownFrame = ''; state.selUnit = null; state.hoverUnit = null; state.openProvince = null; state.hoverProvince = null;
    paintMap({fit: false});
  });
  map.on('load', () => { if (!state.lastFit) fitView(); window.dispatchEvent(new CustomEvent('citymeter:map-ready')); });
  map.on('moveend', keepThailandInView);
  map.on('click', onMapClick);
  map.on('mousemove', onMapMove);
  map.on('mouseout', clearHover);
  map.on('error', e => console.warn('Map resource', e.error?.message || e));
  watchContext(map, () => { window.dispatchEvent(new CustomEvent('citymeter:map-trouble', {detail: {kind: 'context-lost'}})); });
}

/* Thailand stays on screen (owner 2026-12-02 21:56 point 3). Not a hard maxBounds: on a phone the open sheet needs the
   camera's centre far south of the country, which maxBounds would forbid. After a move the reader made (drag, wheel,
   keys, pinch: the event carries `originalEvent`; the page's own camera moves always frame Thailand or a part of it),
   a view that keeps less than 60% of its span (or of Thailand's, when the view is larger) over Thailand's box eases
   back by the shortest move (js/bounds.js). The check runs after MapLibre has finished its event, never inside it: an
   ease started inside `moveend` while MapLibre is stopping another one leaves an orphaned frame that stops the render
   loop (“_onEaseFrame is not a function”, then “already running” on every frame — found by the layout audit, 0.3.0). */
let boundsCheck = 0;
function keepThailandInView(e) {
  if (!e?.originalEvent) return;
  clearTimeout(boundsCheck);
  boundsCheck = setTimeout(() => {
    const map = state.map;
    if (!map || map.isMoving?.()) return;
    const b = map.getBounds();
    const [dx, dy] = thailandShift({west: b.getWest(), south: b.getSouth(), east: b.getEast(), north: b.getNorth()});
    if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return;
    const c = map.getCenter();
    map.easeTo({center: [c.lng + dx, Math.max(-60, Math.min(60, c.lat + dy))], duration: reduced() ? 0 : 300});
  }, 0);
}

function hitUnit(point) {
  if (!state.shownFrame) return null;
  const f = state.map.queryRenderedFeatures(point, {layers: [LAYERS.unitFill, LAYERS.unitHatch]})[0];
  return f ? Number(f.id) : null;
}
function hitProvince(point) {
  const f = state.map.queryRenderedFeatures(point, {layers: [LAYERS.provinceFill, LAYERS.provinceHatch]})[0];
  return f ? String(f.id) : null;
}

function onMapClick(e) {
  if (!state.loaded) return;
  const unit = hitUnit(e.point);
  if (unit != null && state.index.units.province[unit] === state.province) { openUnit(unit); return; }
  const code = hitProvince(e.point);
  if (code && (state.level === 'country' || code !== state.province)) openProvince(code);
}

function onMapMove(e) {
  if (!state.loaded) return;
  const unit = hitUnit(e.point);
  const code = unit == null ? hitProvince(e.point) : null;
  flag(state.map, SOURCES.units, 'hover', unit, state.hoverUnit);
  state.hoverUnit = unit;
  const provinceHover = code && (state.level === 'country' || code !== state.province) ? code : null;
  flag(state.map, SOURCES.provinces, 'hover', provinceHover, state.hoverProvince);
  state.hoverProvince = provinceHover;
  state.map.getCanvas().style.cursor = unit != null || provinceHover ? 'pointer' : '';
  const tip = $('map-tip');
  const m = measure();
  if (unit != null) {
    const c = ctx();
    const r = m.kind === 'layer' ? unitValue(m, unit, c) : null;
    const pr = m.kind === 'indicator' ? provinceValue(m, state.index.units.province[unit], c) : null;
    const pn = pr ? `${provinceName(state.index.provinceById.get(state.index.units.province[unit]))} ${valueText(m, pr)}` : '';
    tip.innerHTML = `<strong${EN && !state.index.units.nameEn[unit] ? ' lang="th"' : ''}>${esc(unitName(state.index, unit))}</strong><span>${esc(typeName(state.index.types[state.index.units.type[unit]]))}${r ? ` · ${esc(valueText(m, r))}` : ''}${pn ? ` · ${esc(pn)}` : ''}</span>`;
  } else if (provinceHover) {
    const p = state.index.provinceById.get(provinceHover);
    const r = provinceValue(m, provinceHover, ctx());
    const open = L('กดเพื่อเปิดจังหวัดนี้', 'Press to open this province');
    tip.innerHTML = `<strong>${esc(provinceName(p))}</strong><span>${esc(state.level === 'country' ? valueText(m, r) : nationwide(m) ? `${valueText(m, r)} · ${open}` : open)}</span>`;
  }
  if (unit != null || provinceHover) {
    tip.hidden = false;
    const w = $('map').clientWidth;
    tip.style.left = `${Math.min(e.point.x + 14, w - tip.offsetWidth - 8)}px`;
    tip.style.top = `${Math.max(e.point.y - tip.offsetHeight - 10, 52)}px`;
  } else tip.hidden = true;
}
function clearHover() {
  if (!state.map || !state.loaded) return;
  flag(state.map, SOURCES.units, 'hover', null, state.hoverUnit); state.hoverUnit = null;
  flag(state.map, SOURCES.provinces, 'hover', null, state.hoverProvince); state.hoverProvince = null;
  $('map-tip').hidden = true;
}

/* ---------- panel and controls ---------- */
function openMobilePanel() {
  if (!mobilePortrait()) return;
  $('panel').classList.add('is-open');
  $('mobile-panel').setAttribute('aria-expanded', 'true');
}
function closeMobilePanel() {
  $('panel').classList.remove('is-open');
  $('mobile-panel').setAttribute('aria-expanded', 'false');
}
/* The table: on a phone the open sheet would cover it, so the sheet closes, as in Commercial District and Tourism. */
function openTable() {
  state.tableOpen = true; state.page = 0;
  renderTablePanel();
  closeMobilePanel();
  $('results').scrollIntoView?.({block: 'nearest'});
  $('toggle-table').focus({preventScroll: true});
  save();
}
function closeTable() {
  state.tableOpen = false;
  renderTablePanel();
  $('open-table').focus({preventScroll: true});
  save();
}

function fillMeasureSelect() {
  const sel = $('measure');
  const groups = new Map();
  for (const x of state.measures) {
    if (!groups.has(x.group)) groups.set(x.group, []);
    groups.get(x.group).push(x);
  }
  sel.innerHTML = [...groups].map(([g, list]) => `<optgroup label="${esc(L(GROUP_LABEL[g].th, GROUP_LABEL[g].en))}">${list.map(x => `<option value="${esc(x.key)}">${esc(L(x.th, x.en))}</option>`).join('')}</optgroup>`).join('');
  sel.value = state.measure;
}

function onAction(e) {
  const view = e.target.closest('[data-trend-variant]');
  if (view) {
    const key = view.closest('[data-trend-key]')?.dataset.trendKey;
    if (key) { state.trendVariants[key] = view.dataset.trendVariant; renderPanelView({key, variant: view.dataset.trendVariant}); }
    return;
  }
  const chip = e.target.closest('[data-trend-chip]');
  if (chip) {
    const key = chip.closest('[data-trend-key]')?.dataset.trendKey;
    if (key) { state.trendChips[key] = chip.dataset.trendChip; renderPanelView({key, chip: chip.dataset.trendChip}); }
    return;
  }
  const b = e.target.closest('[data-action]');
  if (!b) return;
  const id = b.dataset.id;
  switch (b.dataset.action) {
    case 'open-province': openProvince(id); break;
    case 'open-unit': openUnit(id); break;
    case 'measure': setMeasure(id); break;
    case 'open-table': openTable(); break;
    case 'open-help': openHelp(b.dataset.section); break;
    case 'trend-jump': jumpToTrend(id); break;
    case 'crumb-country': openCountry(); break;
    case 'crumb-province': openProvince(id); break;
    case 'crumb-area': openProvince(state.province); break;
    case 'crumb-unit': case 'crumb-sub': break;
    case 'crumb-expand': b.closest('.crumbs')?.classList.add('is-expanded'); break;
    default: break;
  }
}

function openHelp(section) {
  const d = $('usage-help');
  if (!d.open) d.showModal?.();
  if (section) d.querySelector(`#help-${section}`)?.scrollIntoView?.({block: 'start'});
}

function wireSearch() {
  const input = $('search'), list = $('search-results');
  const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); };
  const run = () => {
    const q = input.value;
    const hits = searchUnits(state.index, q, {limit: 12});
    if (!q.trim()) { close(); return; }
    list.innerHTML = hits.length ? hits.map((h, k) => {
      if (h.kind === 'P') {
        const p = state.index.provinceById.get(h.id);
        return `<li role="option" id="hit-${k}"><button type="button" data-action="open-province" data-id="${esc(h.id)}">${esc(provinceName(p))}<span class="hint">${esc(L('จังหวัด', 'Province'))}</span></button></li>`;
      }
      const u = state.index.units, i = h.i;
      return `<li role="option" id="hit-${k}"><button type="button" data-action="open-unit" data-id="${i}"><span${EN && !u.nameEn[i] ? ' lang="th"' : ''}>${esc(unitName(state.index, i))}</span><span class="hint">${esc(typeName(state.index.types[u.type[i]]))} · ${esc(provinceName(state.index.provinceById.get(u.province[i])))}</span></button></li>`;
    }).join('') : `<li class="hint">${esc(L('ไม่พบชื่อนี้', 'No match'))}</li>`;
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  };
  input.addEventListener('input', run);
  input.addEventListener('keydown', e => {
    if (e.key === 'Escape') { close(); return; }
    if (e.key === 'Enter') { e.preventDefault(); list.querySelector('button')?.click(); }
    if (e.key === 'ArrowDown') { e.preventDefault(); list.querySelector('button')?.focus(); }
  });
  list.addEventListener('click', e => { if (e.target.closest('button')) { close(); input.value = ''; } });
  list.addEventListener('keydown', e => {
    const items = [...list.querySelectorAll('button')], k = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); items[Math.min(k + 1, items.length - 1)]?.focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); (k <= 0 ? input : items[k - 1]).focus(); }
    if (e.key === 'Escape') { close(); input.focus(); }
  });
  $('filters').addEventListener('submit', e => e.preventDefault());
}

function wireEvents() {
  document.body.addEventListener('click', onAction);
  $('measure').addEventListener('change', e => setMeasure(e.target.value));
  $('theme').onchange = applyTheme;
  $('country-map').onclick = openCountry;
  $('fit-map').onclick = fitView;
  $('toggle-3d').onclick = () => {
    state.view3d = !state.view3d;
    $('toggle-3d').setAttribute('aria-pressed', String(state.view3d));
    $('map').closest('.map-panel').classList.toggle('is-3d', state.view3d);
    state.map?.easeTo({pitch: state.view3d ? 45 : 0, duration: reduced() ? 0 : 500});
    save();
  };
  $('open-table').onclick = () => (state.tableOpen ? closeTable() : openTable());
  $('toggle-table').onclick = closeTable;
  $('prev-page').onclick = () => { state.page = Math.max(0, state.page - 1); renderTablePanel(); };
  $('next-page').onclick = () => { state.page += 1; renderTablePanel(); };
  $('open-help').onclick = () => openHelp();
  $('open-help-sheet').onclick = () => openHelp();
  $('close-help').onclick = () => $('usage-help').close();
  $('mobile-panel').onclick = () => ($('panel').classList.contains('is-open') ? closeMobilePanel() : openMobilePanel());
  $('close-mobile-panel').onclick = closeMobilePanel;
  wireSearch();
  const colorMedia = matchMedia('(prefers-color-scheme: dark)');
  colorMedia.addEventListener?.('change', () => { if ($('theme').value === 'auto') applyTheme(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('usage-help').open && state.level !== 'country' && !e.target.closest('input, select, textarea')) {
      if (state.level === 'unit') openProvince(state.province); else openCountry();
    }
  });
}

/* ---------- loading ---------- */
// citymeter-shell 0.7.1 (2026-12-13): right after a release a large file can take tens of seconds to arrive, so each
// data file may take at least 90 s before the page gives up on it; the launch card then reloads the page once.
const DATA_WAIT_MS = 90000;
async function fetchJSON(url, {timeout = 30000} = {}) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), Math.max(timeout, DATA_WAIT_MS));
  try {
    const r = await fetch(url, {signal: ctl.signal});
    if (!r.ok) { const e = new Error(`HTTP ${r.status}`); e.resource = url.split('?')[0]; e.status = r.status; throw e; }
    return await r.json();
  } catch (e) {
    e.resource ||= url.split('?')[0];
    e.phase ||= 'data';
    throw e;
  } finally { clearTimeout(timer); }
}

const PARTIAL = {
  'data/provinces.geojson': ['ขอบจังหวัด', 'แผนที่ไม่แสดงขอบจังหวัด ตารางและแผงข้อมูลยังใช้ได้', 'Province outlines', 'The map shows no province outlines; the table and the panel still work'],
  'data/provinces-data.json': ['ตัวชี้วัดจังหวัด', 'แผงจังหวัดไม่แสดงตัวชี้วัด', 'Province indicators', 'The province panel shows no indicators'],
  frames: ['ขอบ อปท./แขวง', 'บางจังหวัดไม่แสดงขอบ อปท./แขวงบนแผนที่ ตารางยังใช้ได้', 'Unit outlines', 'Some provinces show no unit outlines on the map; the table still works'],
  trend: ['แนวโน้ม', 'บางกราฟแนวโน้มไม่แสดง ตัวเลขในการ์ดยังครบ', 'Over time', 'Some trend charts are not shown; the figures on the cards are complete'],
  'lens-cards': ['หลักฐานโอกาส อุปสรรค ความเสี่ยง', 'แผงไม่แสดงส่วน «โอกาส อุปสรรค ความเสี่ยง» ตัวเลขอื่นยังครบ', 'Evidence of opportunities, obstacles and risks', 'The panel does not show “Opportunities, obstacles and risks”; its other figures are complete'],
  'province-figures': ['ตัวเลขจังหวัดเทียบ 77 จังหวัด', 'แผงไม่แสดงส่วน «จังหวัดนี้เทียบ 77 จังหวัด» ตัวเลขอื่นยังครบ', 'The province among the 77', 'The panel does not show “This province among the 77 provinces”; its other figures are complete'],
  members: ['ย่านและศูนย์ในพื้นที่', 'แผงไม่แสดงรายชื่อย่านการค้าและศูนย์การค้าในพื้นที่ ตัวเลขอื่นยังครบ', 'Neighbourhoods and centres here', 'The panel shows no list of neighbourhoods and shopping centres; its other figures are complete'],
};
function partial(key) {
  const w = PARTIAL[key];
  if (!w) return;
  window.dispatchEvent(new CustomEvent('citymeter:partial', {detail: {id: key, label: w[0], effect: w[1], labelEn: w[2], effectEn: w[3]}}));
}

async function init() {
  try {
    const v = RELEASE ? `?v=${RELEASE}` : '';
    const [indexJSON, metricsJSON, pdataJSON, provincesJSON] = await Promise.all([
      fetchJSON(`data/index.json${v}`),
      fetchJSON(`data/metrics.json${v}`),
      fetchJSON(`data/provinces-data.json${v}`).catch(e => { partial('data/provinces-data.json'); console.warn(e); return null; }),
      fetchJSON(`data/provinces.geojson${v}`).catch(e => { partial('data/provinces.geojson'); console.warn(e); return null; }),
    ]);
    state.index = decodeIndex(indexJSON);
    state.index.locales = indexJSON.locales || {};
    state.metrics = decodeMetrics(metricsJSON, state.index.n);
    state.pdata = pdataJSON?.provinces || {};
    state.levels = unitLevels(state.index, state.metrics);
    state.character = provinceCharacter(state.pdata);
    state.figureLevels = provinceFigureLevels(state.pdata);
    state.provincesGeo = provincesJSON;
    state.provinceFeatures = new Map((provincesJSON?.features || []).map(f => [String(f.id ?? f.properties?.id), f]));
    state.measures = measureList(state.metrics);
    registerDataNames({index: state.index, metrics: state.metrics});
    restore(nav.read());
    try { $('theme').value = localStorage.getItem(THEME_KEY) || 'auto'; } catch {}
    applyTheme();
    fillMeasureSelect();
    wireEvents();
    // A name typed opens what it names (js/shell/finder.js; the names of this page: js/find.js).
    state.finder = installFinder({register: FIND, context: () => ({index: state.index})});
    $('toggle-3d').setAttribute('aria-pressed', String(state.view3d));
    $('map').closest('.map-panel').classList.toggle('is-3d', state.view3d);
    update();
    if (state.level !== 'country') openMobilePanel();
    window.dispatchEvent(new CustomEvent('citymeter:ready'));
    startMap();
  } catch (e) {
    window.dispatchEvent(new CustomEvent('citymeter:load-error', {detail: {message: L('โหลดข้อมูลพื้นที่ปกครองไม่สำเร็จ กรุณาลองอีกครั้ง', 'The administrative-area data did not load. Please try again.'), resource: e.resource, status: e.status, phase: e.phase || 'startup', diagnostic: e.message}}));
    console.error(e);
  }
}

async function startMap() {
  try {
    await loadMapLibrary();
    initMap();
  } catch (e) {
    console.error(e);
    const f = $('map-failure');
    f.hidden = false;
    f.innerHTML = `<p>${esc(L('แผนที่โหลดไม่สำเร็จ ข้อมูลในแผงและตารางยังใช้ได้', 'The map did not load; the panel and the table still work'))}</p><p class="hint">${esc(mapTrouble(e))}</p><button type="button" class="btn" onclick="location.reload()">${esc(L('ลองโหลดใหม่', 'Reload'))}</button>`;
  }
}

// Developer hook for live checks in a browser console (not an API; may change without notice).
/** True when nothing the open panel asked for is still on its way (the layout audit waits for it). */
const settled = () => ![state.evidence, state.figures, state.members].some(x => x.state === 'loading') && !state.trend.loading.size;
window.__citymeter = {state, settled, get map() { return state.map; }, update, openProvince, openUnit, openCountry, setMeasure, fitView, jumpToTrend};

init();
