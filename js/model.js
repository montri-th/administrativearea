/**
 * CityMETER · Administrative Area — the data model (pure functions; the node tests read the same files).
 *
 * data/index.json        provinces (77) and units (7,774 อปท. with an outline + 180 แขวง of Bangkok), columnar
 * data/metrics.json      points per unit for every layer the research sheet counts (11_POI_METRICS), sparse
 * data/provinces-data.json  province indicators (15, 16, 18, 20 of the research sheet)
 *
 * A unit is addressed the way production writes it (js/shell/area-path.js): CODE/M/<lao_code> for an อปท.,
 * BKK/S/<khwaeng code> for a แขวง. A value the sheet leaves blank stays missing (NaN here), never 0 (JOIN-03).
 */
export const LAYER_GROUPS = Object.freeze(['Land', 'Location', 'Living']);

/** Thai short forms of the unit types, used on the map's labels (the full name is in the panel). */
export const SHORT = Object.freeze([
  ['องค์การบริหารส่วนตำบล', 'อบต.'], ['เทศบาลนคร', 'ทน.'], ['เทศบาลเมือง', 'ทม.'], ['เทศบาลตำบล', 'ทต.'],
]);

/** 'เทศบาลตำบล ตะโหมด' → 'ทต.ตะโหมด'; a แขวง or เมืองพัทยา keeps its name. */
export function shortName(name) {
  const n = String(name || '').trim();
  for (const [full, short] of SHORT) {
    if (n.startsWith(full)) return `${short}${n.slice(full.length).trim()}`;
  }
  return n;
}

/** The index file → lookups. */
export function decodeIndex(json) {
  if (!json || !Array.isArray(json.provinces) || !json.units || !Array.isArray(json.units.id)) {
    const e = new Error('Invalid index'); e.resource = 'data/index.json'; e.phase = 'data-schema'; throw e;
  }
  const u = json.units;
  const n = u.id.length;
  const provinces = json.provinces.map(p => ({...p}));
  const provinceById = new Map(provinces.map(p => [p.id, p]));
  const unitsByProvince = new Map(provinces.map(p => [p.id, []]));
  const byRef = new Map(), byAreaId = new Map();
  for (let i = 0; i < n; i++) {
    unitsByProvince.get(u.province[i])?.push(i);
    byRef.set(`${u.kind[i]}:${u.code[i]}`, i);
    byAreaId.set(u.id[i], i);
  }
  const types = json.types || [];
  return {
    metadata: json.metadata || {}, types, provinces, provinceById, unitsByProvince, n, units: u, byRef, byAreaId,
    typeEvidence: json.typeEvidence || {},
    /** a unit's peer group: every unit of the same type (all 180 แขวง for a แขวง) */
    peersOf(i) {
      const t = u.type[i];
      const out = [];
      for (let j = 0; j < n; j++) if (u.type[j] === t) out.push(j);
      return out;
    },
  };
}

/** The metrics file → one Float64Array per layer (NaN = no admitted record in this snapshot). */
export function decodeMetrics(json, n) {
  if (!json || !Array.isArray(json.layers)) {
    const e = new Error('Invalid metrics'); e.resource = 'data/metrics.json'; e.phase = 'data-schema'; throw e;
  }
  const layers = json.layers.map(l => {
    const values = new Float64Array(n).fill(NaN);
    for (const [i, v] of l.values) if (i >= 0 && i < n) values[i] = v;
    const {values: _drop, ...rest} = l;
    return {...rest, values};
  });
  return {metadata: json.metadata || {}, layers, byKey: new Map(layers.map(l => [l.key, l])), held: json.held || [],
    noResult: new Set(json.metadata?.noResult || [])};
}

/**
 * Rank of unit i among `peers` for one layer: 1 = the most. Units without a value are not ranked (they are not 0).
 * Ties share the better rank. Returns {rank, of, value} or null when i has no value.
 */
export function rankAmong(values, i, peers) {
  const v = values[i];
  if (!Number.isFinite(v)) return null;
  let above = 0, of = 0;
  for (const j of peers) {
    const w = values[j];
    if (!Number.isFinite(w)) continue;
    of++;
    if (w > v) above++;
  }
  return {rank: above + 1, of, value: v};
}

/**
 * Highlights of a unit: the layers where it stands highest among every unit of its type in the country, by the share of
 * its peers with a counted value that it is ahead of. A layer needs at least `minPeers` peers with a value, and the unit
 * must sit in the top `topShare` of them. Returns at most `limit`, best first.
 */
export function highlightsOf(metrics, index, i, {peers = index.peersOf(i), limit = 3, minPeers = 10, topShare = 0.1} = {}) {
  const out = [];
  for (const l of metrics.layers) {
    const r = rankAmong(l.values, i, peers);
    if (!r || r.of < minPeers) continue;
    const share = r.rank / r.of;
    if (share > topShare) continue;
    out.push({layer: l, ...r, share});
  }
  out.sort((a, b) => a.share - b.share || a.rank - b.rank || b.value - a.value);
  return out.slice(0, limit);
}

/** Sum of a layer over a list of units (missing values are skipped); null when no unit has a value. */
export function sumOver(values, list) {
  let s = 0, any = false;
  for (const i of list) { const v = values[i]; if (Number.isFinite(v)) { s += v; any = true; } }
  return any ? s : null;
}

/** Area words: production areaSqm → ตร.กม. and ไร่ (1 ไร่ = 1,600 ตร.ม.); never hectares (owner 2026-11-18). */
export const areaKm2 = sqm => (Number.isFinite(sqm) ? sqm / 1e6 : null);
export const areaRai = sqm => (Number.isFinite(sqm) ? sqm / 1600 : null);

/** Search: Thai and English names, codes, district and province names. */
export function searchUnits(index, query, {limit = 12, province = ''} = {}) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return [];
  const u = index.units;
  const out = [];
  for (const p of index.provinces) {
    if (province) break;
    if (p.name.includes(query.trim()) || p.nameEn.toLowerCase().includes(q) || p.id.toLowerCase() === q) out.push({kind: 'P', id: p.id, score: p.name.startsWith(query.trim()) ? 0 : 1});
  }
  for (let i = 0; i < index.n; i++) {
    if (province && u.province[i] !== province) continue;
    const name = u.name[i], en = (u.nameEn[i] || '').toLowerCase();
    const short = shortName(name);
    const bare = short.replace(/^(อบต\.|ทน\.|ทม\.|ทต\.)/, '');
    let score = -1;
    if (bare.startsWith(query.trim()) || short.startsWith(query.trim())) score = 2;
    else if (name.includes(query.trim())) score = 3;
    else if (en && en.includes(q)) score = 3;
    else if (u.code[i] === q || u.id[i].toLowerCase() === q) score = 2;
    else if ((u.district[i] || '').includes(query.trim())) score = 5;
    if (score >= 0) out.push({kind: u.kind[i], i, score});
  }
  out.sort((a, b) => a.score - b.score);
  return out.slice(0, limit);
}
