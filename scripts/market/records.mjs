#!/usr/bin/env node
/**
 * Market packs, step 1: every record of the family's demos as one plain table per dataset, read with each demo's OWN code
 * at its pinned commit (its decoder and its default filter), so that a record counts here exactly when the demo counts it.
 *
 *   node scripts/market/records.mjs --src <folder of the pinned demos> --out <cache folder> [dataset …]
 *
 * One file per dataset: {dataset, rows, cols: {id, on, kind, p, d, s, lon, lat, w, a, b, c}, kinds, demo: {P, D, S, TH, noProvince}}
 *   on    1 = in the demo's own area totals (its default view), 0 = listed there but added into no total
 *   p     province code · d the district the demo states (4 digits, or its name when it states only a name) · s subdistrict code
 *   w     the record's own weight (students, workers, rooms, beds, plots, stores) · a, b, c  price fields (see scripts/market/areas.py)
 *   held  why the record's point stays out of the published points: the register still checks the record, or its point ('' = none)
 *   demo  the totals the demo's own aggregation functions give for every province, district and subdistrict: the parity check
 * Nothing here is published: the cache stays outside the repository.
 */
import {readFileSync, writeFileSync, mkdirSync, existsSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const args = process.argv.slice(2), opt = name => { const i = args.indexOf(`--${name}`); return i < 0 ? null : args.splice(i, 2)[1]; };
const SRC = opt('src'), OUT = opt('out');
if (!SRC || !OUT) { console.error('usage: records.mjs --src <folder> --out <folder> [dataset …]'); process.exit(2); }
mkdirSync(OUT, {recursive: true});

const load = (n, f) => import(pathToFileURL(join(SRC, n, f)).href);
const json = (n, f) => JSON.parse(readFileSync(join(SRC, n, f), 'utf8'));
const fin = v => (Number.isFinite(v) ? v : null);
const COLS = ['id', 'on', 'kind', 'p', 'd', 's', 'lon', 'lat', 'w', 'a', 'b', 'c', 'held'];

function write(dataset, rows, demo, extra = {}) {
  const cols = Object.fromEntries(COLS.map(k => [k, rows.map(r => r[k] ?? null)]));
  writeFileSync(join(OUT, `${dataset}.json`), JSON.stringify({dataset, rows: rows.length, cols, demo, ...extra}));
  const on = rows.filter(r => r.on).length;
  console.log(`${dataset} ${rows.length} rows, ${on} counted, demo ${demo.TH}`);
}
const tally = (list, key, value = () => 1) => { const o = {}; for (const r of list) { const k = key(r); if (k) o[k] = (o[k] || 0) + value(r); } return o; };
const fromModel = (areas, id, count = 'count') => Object.fromEntries(areas.map(a => [String(a[id]), a[count]]).filter(e => e[1]));

/** The older demos: tests/helpers.js#load decodes as the page does; the page's province and area models give its totals. */
async function register(n, {rowsOf, on = () => 1, kind = r => r.groupId || '', weight = () => null, price = () => [], metric = 'count', area = true, sub = false, counted = null, loader = 'load'}) {
  const H = await load(n, 'tests/helpers.js'), L = H[loader](), M = await load(n, 'js/model.js');
  const all = rowsOf(L, M);
  const rows = all.map(r => { const [a, b, c] = price(r); return {id: r.id, on: on(r) ? 1 : 0, kind: kind(r), p: r.province || '', d: sub ? r.district || '' : area ? r.area || '' : '', s: sub ? r.area || '' : '',
    lon: fin(r.longitude), lat: fin(r.latitude), w: fin(weight(r)), a: a ?? null, b: b ?? null, c: c ?? null}; });
  const totals = counted ? counted(L, M) : all.filter(on);
  const demo = {TH: totals.length};
  const P = await load(n, 'js/provinces.js').catch(() => null);
  const A = await load(n, 'js/areas.js').catch(() => null);
  const geo = L.provincesGeo || H.load?.().provincesGeo;
  if (P?.buildProvinceModel && geo) { const m = P.buildProvinceModel(totals, geo, {metric}); demo.P = fromModel(m.provinces, 'code'); }
  if (A?.summarizeAreas && L.index && area) {
    const list = A.summarizeAreas(totals, L.index, {includeEmpty: true});
    demo[sub ? 'S' : 'D'] = fromModel(list, 'id');
    if (sub && A.summarizeDistricts) demo.D = fromModel(A.summarizeDistricts(totals, L.index, {includeEmpty: true}), 'id');
  }
  demo.noProvince = totals.filter(r => !r.province).length;
  return {L, M, H, P, A, all, rows, totals, demo};
}

/** The generated shop demos: every listing is shown, the ones that repeat another add to no total. */
async function shop(n) {
  const M = await load(n, 'js/model.js'), P = await load(n, 'js/provinces.js');
  const file = json(n, 'data/shops.json'), geo = json(n, 'data/provinces.geojson');
  const data = file.packed ? (await load(n, 'js/rows.js')).unpackRows(file) : file;      // Non-bank keeps its listings a column at a time
  const all = M.filterRows(data.rows), counted = all.filter(M.isAdditive);
  const rows = data.rows.map(r => {
    const ok = M.hasPoint(r) && !M.isUnverified(r);
    return {id: r.id, on: all.includes(r) && M.isAdditive(r) ? 1 : 0, kind: r.segment, p: M.provinceByName(r.province)?.code || '', d: r.district || '', s: r.sub || '',
      lon: ok ? r.longitude : null, lat: ok ? r.latitude : null, w: null, a: r.brand, b: r.mallId || null, held: r.cohort !== 'listed' ? r.review || 'review' : M.isUnverified(r) ? 'unverified' : null};
  });
  const model = P.buildProvinceModel(all, geo);
  return {rows, demo: {TH: counted.length, P: fromModel(model.provinces, 'code', 'pos'), noProvince: counted.filter(r => !r.province).length}, unverified: data.rows.filter(r => M.isUnverified(r)).length};
}

const SHOPS = ['apparel', 'bank', 'beautyclinic', 'beautystores', 'carservice', 'cinematheatre', 'furniture', 'goldshops', 'hobbystores', 'massagespa', 'nail', 'nonbank', 'pet', 'playground', 'salonbarber', 'sportstores'];

const ADAPTERS = {
  async hotel(n) { const o = await register(n, {rowsOf: (L, M) => M.filterRows(L.data.rows), weight: r => r.rooms || null, price: r => [fin(r.price?.avg), fin(r.price?.min), fin(r.price?.max)]}); write(n, o.rows, o.demo); },
  async school(n) { const o = await register(n, {rowsOf: (L, M) => M.filterRows(L.data.rows), weight: r => r.students}); write(n, o.rows, o.demo); },
  async hospital(n) { const o = await register(n, {rowsOf: (L, M) => M.filterRows(L.data.rows), weight: r => r.beds}); write(n, o.rows, o.demo); },
  async factory(n) {
    const o = await register(n, {rowsOf: (L, M) => M.filterRows(L.data.rows), weight: r => r.workers});
    o.all.forEach((r, i) => { o.rows[i].b = r.sub || null; });            // the subdistrict NAME the register gives, in the row's own district
    write(n, o.rows, o.demo);
  },
  async office(n) { const o = await register(n, {rowsOf: (L, M) => M.filterRows(L.data.rows), price: r => [r.rent?.on ? fin(r.rent.min) : null]}); write(n, o.rows, o.demo); },
  async touristdestination(n) {
    const o = await register(n, {rowsOf: L => L.data.rows, on: r => r.kind === 'attraction', kind: r => (r.kind === 'attraction' ? r.groupId : r.kind), metric: 'attraction', counted: (L, M) => M.filterRows(L.data.rows, {kind: M.DEFAULT_METRIC})});
    write(n, o.rows, o.demo);
  },
  async artsedutainment(n) { const o = await register(n, {rowsOf: (L, M) => M.filterRows(L.data.rows), on: r => r.additive !== false, metric: 'all', counted: (L, M) => M.additiveRows(M.filterRows(L.data.rows))}); o.all.forEach((r, i) => { o.rows[i].held = r.kind === 'listed' ? null : 'review'; }); write(n, o.rows, o.demo); },
  async fitness(n) { const o = await register(n, {rowsOf: L => L.data.rows, on: r => r.status === 'listed', counted: (L, M) => M.filterRows(L.data.rows)}); o.all.forEach((r, i) => { o.rows[i].a = r.brand?.name || null; }); write(n, o.rows, o.demo); },
  async pharmacy(n) { const o = await register(n, {rowsOf: L => L.data.rows, on: r => r.licensed, sub: true, counted: (L, M) => M.filterRows(L.data.rows)}); o.all.forEach((r, i) => { o.rows[i].a = r.brand?.name || null; }); write(n, o.rows, o.demo); },
  async restaurant(n) {
    const o = await register(n, {rowsOf: (L, M) => M.filterRows(L.data.rows), sub: true, weight: r => r.reviews, price: r => [r.price === 'UNSPECIFIED' ? null : r.price]});
    const M = o.M, own = new Set(o.L.data.restaurants);
    o.all.forEach((r, i) => { o.rows[i].b = own.has(r) ? null : 'register'; o.rows[i].c = r.brand?.name || null; });
    write(n, o.rows, o.demo, {covered: M.PROVINCES.map(p => p.code), coveredRows: o.L.data.restaurants.length});
  },
  async governmentoffice(n) {
    // «staff» as the page adds it: once per office and once per local-government organisation (js/model.js#rowValue)
    const M = await load(n, 'js/model.js');
    const o = await register(n, {loader: 'loadAll', rowsOf: (L, X) => X.filterRows(L.data.rows), weight: r => M.rowValue(r, 'staff') || null});
    write(n, o.rows, o.demo);
  },
  async park(n) {
    const H = await load(n, 'tests/helpers.js'), M = await load(n, 'js/model.js'), A = await load(n, 'js/areas.js'), L = H.load();
    const all = M.filterRows(L.data.rows), totals = M.totalRows(all);
    const rows = all.map(r => ({id: r.id, on: r.total ? 1 : 0, kind: r.groupId, p: r.province, d: r.district, s: '', lon: fin(r.longitude), lat: fin(r.latitude), w: null, a: r.point || null, held: r.cohort === 'counted' ? null : 'review'}));
    write(n, rows, {TH: totals.length, P: fromModel(A.summarizeAreas(all, L.index, {includeEmpty: true}), 'id'), noProvince: 0});
  },
  async condominium(n) {
    const H = await load(n, 'tests/helpers.js'), M = await load(n, 'js/model.js'), P = await load(n, 'js/provinces.js'), L = H.load();
    const all = M.filterRecords(L.records.records, {}), un = L.recordsRaw.cols.un || null;
    const rows = all.map(r => ({id: r.id, on: 1, kind: r.group?.id || '', p: r.province, d: r.district, s: r.sub?.code || '', lon: fin(r.lon), lat: fin(r.lat), w: un ? un[r.index] ?? null : null,
      a: r.res ? r.res.median ?? r.res.max : null, b: r.res?.max ?? null, c: r.effective || null}));
    const units = M.filterUnits(L.data.units, {}, L.data.groups), m = P.buildProvinceModel(M.provinceRows(units, {data: L.data}), L.provincesGeo, {scale: L.data.scale});
    write(n, rows, {TH: all.length, P: fromModel(m.provinces, 'code', 'records'), D: fromModel(units, 'id', 'records'), noProvince: 0}, {unitsKnown: Boolean(un)});
  },
  async housingestate(n) {
    const H = await load(n, 'tests/helpers.js'), M = await load(n, 'js/model.js'), P = await load(n, 'js/provinces.js'), L = H.load(), R = L.records.records;
    const rows = R.map(r => ({id: r.id, on: 1, kind: '', p: r.province, d: r.district, s: '', lon: fin(r.lon), lat: fin(r.lat), w: r.plots}));
    // the projects a publisher sells, with the starting price their page showed: apart from the records, never added to them
    const projects = L.data.sites.map(s => ({id: s.id, p: s.province || '', d: s.district || '', lon: fin(s.longitude), lat: fin(s.latitude), price: fin(s.price), band: s.band || null}));
    const units = M.filterUnits(L.data.units, {}), m = P.buildProvinceModel(units, L.provincesGeo, {metric: 'records'});
    write(n, rows, {TH: R.length, P: fromModel(m.provinces, 'code', 'value'), D: fromModel(units, 'id', 'records'), noProvince: R.filter(r => !r.province).length}, {projects});
  },
  async university(n) {
    const H = await load(n, 'tests/helpers.js'), M = await load(n, 'js/model.js'), L = H.load(), D = L.data;
    const sites = M.filterSites(D.sites, {}), units = M.filterUnits(D.units, {});
    const rows = sites.map(s => ({id: s.id, on: 1, kind: s.type?.id || s.typeId || '', p: s.province || '', d: s.district || '', s: '', lon: fin(s.longitude ?? s.lon), lat: fin(s.latitude ?? s.lat), w: null, a: s.uni?.id || s.uni?.name || null}));
    const students = Object.fromEntries([...M.provinceTotals(units, 'students').values()].map(p => [p.code || p.id || p.province, p.students ?? p.value]));
    // a university's latest reported students, and every site of it: they are placed only where all its sites stand together
    const unis = D.universities.map(u => ({id: u.id, students: u.latest && Number.isInteger(u.students) && u.students > 0 ? u.students : null}));
    write(n, rows, {TH: sites.length, P: tally(sites, s => s.province), D: tally(sites, s => s.district), noProvince: 0}, {students, studentsTH: M.summarize(units).students, unis});
  },
  async shophouserent(n) { return shophouse(n); },
  async shophousesale(n) { return shophouse(n); },
  async landsale(n) { return land(n); },
  async marketfoodcourt(n) {
    const H = await load(n, 'tests/helpers.js'), M = await load(n, 'js/model.js'), m = H.realModel(), all = M.filterRows(m.rows), totals = M.inTotals(all);
    const P = r => m.provinces[r.p]?.abbr || '', D = r => m.districts[r.d]?.code || '';
    const rows = all.map(r => ({id: r.id, on: r.inTotal ? 1 : 0, kind: r.kind, p: P(r), d: D(r), s: '', lon: r.unverified ? null : fin(r.lon), lat: r.unverified ? null : fin(r.lat), w: null, held: r.counted ? null : 'review'}));
    write(n, rows, {TH: totals.length, P: tally(totals, P), D: tally(totals, D), noProvince: totals.filter(r => !P(r)).length});
  },
  async temple(n) {
    const H = await load(n, 'tests/helpers.js'), M = await load(n, 'js/model.js'), m = H.realModel(), all = M.filterRows(m, m.rows), totals = all.filter(r => r.inTotals);
    const {readProvinceFile} = await load(n, 'js/geo-store.js'), {subCodeOf} = await load(n, 'js/subdistricts.js'), files = new Map();
    const detailOf = r => { const code = r.p >= 0 ? m.provinces[r.p].code : M.NO_PROVINCE_FILE; if (!files.has(code)) files.set(code, readProvinceFile(json(n, `data/p/${code}.json`)).detail); return files.get(code).get(r.key); };
    const P = r => m.provinces[r.p]?.abbr || '', D = r => m.districts[r.d]?.code || '';
    const rows = all.map(r => ({id: r.id, on: r.inTotals ? 1 : 0, kind: r.group, p: P(r), d: D(r), s: subCodeOf(r, detailOf), lon: fin(r.lon), lat: fin(r.lat), w: null, held: r.counted ? (M.isUnverified(r) ? 'unverified' : null) : 'review'}));
    // the page places a listing in a subdistrict by this code alone, never by its point
    write(n, rows, {TH: M.tally(all).inTotals ?? totals.length, P: tally(totals, P), D: tally(totals, D), noProvince: totals.filter(r => !P(r)).length}, {subBy: 'code'});
  },
  async grocery(n) {
    // with the reviewed points of data/retail-refresh.json and the branches of data/register-refresh.json, as the page builds its model
    const M = await load(n, 'js/model.js'), m = M.buildModel(json(n, 'data/grocery.json'), json(n, 'data/areas.json'), json(n, 'data/retail-refresh.json'), json(n, 'data/register-refresh.json')), all = M.filterRows(m.rows);
    const P = r => m.provinces[r.p].abbr, D = r => m.districts[r.d].code;
    const rows = all.map(r => ({id: r.id, on: 1, kind: r.type, p: P(r), d: D(r), s: '', lon: fin(r.lon), lat: fin(r.lat), w: null, a: r.brand}));
    write(n, rows, {TH: all.length, P: tally(all, P), D: tally(all, D), noProvince: 0});
  },
  async shoppingcenter(n) {
    const M = await load(n, 'js/model.js'), data = json(n, 'data/venues.json');
    M.prepareRows(data.rows);
    const all = M.filterVenues(data.rows), code = r => M.rowProvince(r) || '', area = M.areaRows(all), T = json(n, 'data/tenant-index.json'), stores = {};
    for (const r of T.rows) stores[T.venueIds[r[0]]] = (stores[T.venueIds[r[0]]] || 0) + 1;
    // A row of the fuel-station register (a fuel station whose id is the register's own UUID) is named by its registered
    // operator, and an operator's registered name can be a person's name: that name is not read at all, and the row is marked
    // (c) so that the register's id is never written into a pack either (it stays here only to find the row's shop list).
    const registered = r => r.group === 'fuel' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(String(r.id));
    const rows = all.map(r => ({id: r.id, on: 1, kind: r.group, p: code(r), d: r.districtCode || '', s: '', lon: M.hasPoint(r) ? r.lon : null, lat: M.hasPoint(r) ? r.lat : null, w: stores[r.id] || null,
      a: registered(r) ? null : r.name, b: registered(r) ? null : r.nameEn || null, c: registered(r) ? 'operator' : null}));
    write(n, rows, {TH: all.length, P: tally(all, code), D: tally(area, r => r.districtCode), noProvince: all.filter(r => !code(r)).length});
  },
  async industrialestate(n) {
    const M = await load(n, 'js/model.js'), d = M.decodeData(json(n, 'data/estates.json'), json(n, 'data/area-index.json')), all = M.filterEstates(d.estates, {});
    const rows = all.map(e => ({id: e.id, on: 1, kind: e.typeId, p: e.province || '', d: '', s: '', lon: fin(e.label?.[0]), lat: fin(e.label?.[1]), w: e.listed ? fin(e.dir.n) : null}));
    write(n, rows, {TH: M.summarize(all).records ?? all.length, P: tally(all, e => e.province), noProvince: all.filter(e => !e.province).length});
  },
  async landexpropriation(n) {
    const M = await load(n, 'js/model.js'), raw = json(n, 'data/landexpropriation.json'), all = M.decodeDecrees(raw, raw.meta.asOf);
    const rows = [];
    for (const d of all) for (const p of d.provinces) rows.push({id: `${d.id ?? d.index}`, on: 1, kind: d.term, p, d: '', s: '', lon: null, lat: null, w: null});
    write(n, rows, {TH: all.length, P: Object.fromEntries(M.byProvince(all).map(x => [x.code, x.count])), noProvince: all.filter(d => !d.provinces.length).length}, {records: all.length});
  },
  async road(n) {
    const M = await load(n, 'js/model.js'), raw = json(n, 'data/road.json'), all = M.filterSections(M.decodeSections(raw.sections ?? raw), {});
    const codes = r => [...new Set([...r.provinceCodes, r.surveyProvince].filter(Boolean))];
    const rows = [];
    for (const r of all) for (const p of codes(r)) rows.push({id: r.id, on: 1, kind: r.kind, p, d: '', s: '', lon: null, lat: null, w: null});
    write(n, rows, {TH: all.length, P: tally(rows, r => r.p), noProvince: all.filter(r => !codes(r).length).length}, {records: all.length});
  },
  async transit(n) {
    const M = await load(n, 'js/model.js'), raw = json(n, 'data/transit.json'), all = M.filterStations(raw.stations, {}, raw.lines);
    const rows = raw.stations.map(s => ({id: s.id, on: all.includes(s) ? 1 : 0, kind: s.status, p: s.provinceCode || '', d: s.district || '', s: '', lon: M.hasPoint(s) ? s.lng : null, lat: M.hasPoint(s) ? s.lat : null, w: null, a: s.complexId || null, b: (s.systemIds || [])[0] || null}));
    write(n, rows, {TH: M.summarize(all, raw.lines, raw.complexes).stations, P: tally(all, s => s.provinceCode), noProvince: all.filter(s => !s.provinceCode).length});
  },
  async administrativearea(n) {
    const o = json(n, 'data/index.json'), u = o.units, rows = u.id.map((id, i) => ({id, on: 1, kind: o.types[u.type[i]].id, p: u.province[i], d: u.kind[i] === 'S' ? u.code[i].slice(0, 4) : u.district[i], s: u.kind[i] === 'S' ? u.code[i] : '', lon: fin(u.label[i]?.[0]), lat: fin(u.label[i]?.[1]), w: null, a: u.name[i]}));
    write(n, rows, {TH: rows.length, P: tally(rows, r => r.p), noProvince: 0});
  },
  async commercialdistrict(n) {
    const o = json(n, 'data/neighborhoods.json'), at = json(n, 'data/hood-districts.json').map;
    const rows = o.rows.map(r => ({id: r.id, on: 1, kind: r.kind || 'registry', p: r.province, d: (at[r.id] || '').split('/').pop().slice(0, 4), s: '', lon: r.ref[0], lat: r.ref[1], w: r.areaM2, a: r.name, b: r.nameEn || null}));
    write(n, rows, {TH: rows.length, P: tally(rows, r => r.p), noProvince: 0});
  },
  async company(n) {
    const M = await load(n, 'js/model.js'), x = M.decodeIndex(json(n, 'data/index.json')), U = x.units, rows = [];
    for (let i = 0; i < x.n; i++) rows.push({id: U.code[i], on: 1, kind: '', p: U.p[i], d: U.d[i], s: U.code[i], lon: null, lat: null, w: U.est[i], a: U.hq[i], b: U.br[i]});
    write(n, rows, {TH: x.national.est, P: Object.fromEntries(x.provinces.map(p => [p.id, p.est])), D: Object.fromEntries(x.districts.map(d => [d.code, d.est])), S: Object.fromEntries(U.code.map((c, i) => [c, U.est[i]])), noProvince: x.national.unassigned.province},
      {weighted: true, nosub: Object.fromEntries(x.districts.map(d => [d.code, d.nosub]))});
  },
  async luxurybrands(n) {
    const M = await load(n, 'js/model.js'), P = await load(n, 'js/provinces.js'), data = json(n, 'data/luxury.json'), all = M.filterRows(data.rows), keep = new Set(all);
    const code = r => M.PROVINCES.find(p => p.en === r.province)?.code || '';
    const rows = data.rows.map(r => ({id: r.id, on: keep.has(r) ? 1 : 0, kind: r.segment, p: code(r), d: '', s: '', lon: fin(r.latitude) === null ? null : r.longitude, lat: fin(r.latitude), w: null, a: r.brand, b: r.mallId || null}));
    write(n, rows, {TH: all.length, P: fromModel(P.buildProvinceModel(all, json(n, 'data/provinces.geojson')).provinces, 'code', 'pos'), noProvince: all.filter(r => !r.province).length}, {rounds: data.meta.rounds.map(r => r.checkedOn)});
  },
  async camera(n) {
    const M = await load(n, 'js/model.js'), P = await load(n, 'js/provinces.js'), data = json(n, 'data/camera.json'), all = M.filterRows(data.rows), keep = new Set(all);
    const code = r => { const p = M.PROVINCES.find(x => (x.th || x[1]) === r.province); return p ? p.code || p[0] : ''; };
    const rows = data.rows.map(r => ({id: r.id, on: keep.has(r) ? 1 : 0, kind: r.segment, p: code(r), d: '', s: '', lon: fin(r.latitude) === null ? null : r.longitude, lat: fin(r.latitude), w: null, a: r.brand, b: r.mallId || null}));
    write(n, rows, {TH: all.length, P: fromModel(P.buildProvinceModel(all, json(n, 'data/provinces.geojson')).provinces, 'code', 'pos'), noProvince: all.filter(r => !r.province).length});
  },
  async opticalshops(n) {
    const M = await load(n, 'js/model.js'), P = await load(n, 'js/provinces.js'), C = await load(n, 'js/point-codec.js'), data = json(n, 'data/optical.json');
    C.unpackPoints(data);
    const all = M.filterRows(data.rows), keep = new Set(all);
    const rows = data.rows.map(r => ({id: r.id, on: keep.has(r) ? 1 : 0, kind: r.segment, p: M.provinceByName(r.province)?.code || '', d: r.district || '', s: '', lon: r.latitude == null ? null : r.longitude, lat: r.latitude ?? null, w: null, a: r.brand, b: r.mallId || null}));
    write(n, rows, {TH: all.length, P: fromModel(P.buildProvinceModel(all, json(n, 'data/provinces.geojson')).provinces, 'code', 'pos'), noProvince: all.filter(r => !r.province).length}, {pointsPacked: true});
  },
};
async function shophouse(n) {
  const o = await register(n, {rowsOf: (L, M) => M.filterRows(L.data.rows), price: r => [fin(r.ask)]});
  // the page marks a place read from a street picture, a road or a landmark as not verified or approximate: such a point places nothing
  o.all.forEach((r, i) => { if (o.M.isUnverifiedPoint(r)) o.rows[i].held = 'unverified'; });
  write(n, o.rows, o.demo);
}
/** Land for sale: one row an offer; a second offer of the same plot adds to no total. A point read from a map search link places nothing. */
async function land(n) {
  const o = await register(n, {rowsOf: (L, M) => M.filterRows(L.data.rows), kind: r => r.size, price: r => [fin(o_price(r))]});
  o.all.forEach((r, i) => { if (!o.M.isPlaced(r)) o.rows[i].held = 'unverified'; });
  write(n, o.rows, o.demo);
}
const o_price = r => (Number.isFinite(r.unitAsk) && r.unitAsk > 0 && !r.odd ? r.unitAsk : null);   // the page's own rule (js/model.js#unitPriceOf)
for (const n of SHOPS) ADAPTERS[n] = async () => { const o = await shop(n); write(n, o.rows, o.demo, {unverified: o.unverified}); };

const list = args.length ? args : Object.keys(ADAPTERS);
let failed = 0;
for (const n of list) {
  if (!ADAPTERS[n]) { console.error(`${n}: no adapter`); failed++; continue; }
  try { await ADAPTERS[n](n); } catch (e) { failed++; console.error(`${n}: ${e.stack.split('\n').slice(0, 4).join(' | ')}`); }
}
process.exit(failed ? 1 : 0);
