/**
 * How to read data/market/ (`citymeter-market/1`): the packs are written small, these functions give back the records of the
 * contract. Pure, no DOM; the tests read the packs through them, and a page's module may copy them as they are.
 */

/**
 * An area as the contract names it: {n, e, k, p, pt, pf, d, w, c: {id: count}, x: {id: [p25, median, p75]}, s: [address], u}.
 * A province and a district also carry `sn`, the names [Thai, English] of the first three of `s`.
 */
export function areaOf(index, pack, address) {
  const r = pack?.areas?.[address];
  if (!r) return null;
  const level = address.includes('/S/') ? 'S' : address.includes('/D/') ? 'D' : address === 'TH' ? 'C' : 'P', order = index.order[level === 'S' ? 'S' : 'D'];
  const c = Object.fromEntries(order.map((id, i) => [id, r.c[i]]));
  const x = r.x ? Object.fromEntries(index.ranged[level].map((id, i) => [id, r.x.slice(i * 3, i * 3 + 3)]).filter(e => e[1][0] !== null)) : {};
  const s = (r.s || []).map(v => (level === 'P' ? v : `${provinceOf(index, v)}/${level}/${v}`));
  return {...r, level, address, c, x, s, u: r.u || {}, pt: r.pt && {y: index.people.past.y, ...r.pt}};
}

/** The province of a district or subdistrict code: its first two digits (index.provinces). */
export const provinceOf = (index, code) => index.provinces[String(code).slice(0, 2)];

/** The value a percentile table ranks (index.fields[field].value), null where the area has none. */
export function valueOf(index, area, field) {
  const {p, k, d, w, c} = area, sum = (a, from) => (a ? a.slice(from).reduce((x, y) => x + y, 0) : 0);
  switch (field) {
    case 'pop': return p?.[0] ?? null;
    case 'density': return p && k ? p[0] / k : null;
    case 'students': return d.st || 0;
    case 'university': return d.un || 0;
    case 'workers': return d.fw || 0;
    case 'rooms': return d.rm || 0;
    case 'beds': return d.bd || 0;
    case 'condo_upper': return sum(index.price.co.ready ? w.co : w.cr, 3);
    case 'condo_median': return w.cm?.[0] ?? null;
    case 'rest_upper': return c.restaurant === null ? null : sum(w.re, 2);
    case 'hotel_median': return w.hm ?? null;
    case 'hotel_upper': return sum(w.ht, 2);
    case 'private_share': return w.ps && w.ps[2] >= 300 ? (100 * (w.ps[0] + w.ps[1])) / w.ps[2] : null;
    case 'luxury': return w.lx || 0;
    case 'work': return (c.office ?? 0) + (c['governmentoffice.office'] ?? 0);
    case 'office_rent': return w.or ?? null;
    case 'supermarket_upper': return w.sm?.[0] || 0;
    default: {
      const [kind, id] = field.split(':'), n = c[id];
      return n == null ? null : kind === 'c10k' ? (p?.[0] ? (1e4 * n) / p[0] : null) : n;
    }
  }
}

/** Mid-rank percentile (0–100) of a value in a table {n, q: 41 samples}: the share of samples below it and half of the equal ones; null without a table or a value. */
export function percentile(table, value) {
  if (!table || value == null) return null;
  let below = 0, same = 0;
  for (const q of table.q) { if (q < value) below++; else if (q === value) same++; }
  return (100 * (below + same / 2)) / table.q.length;
}
export const levelOf = (index, area, field) => percentile(index.scale[area.level]?.[field], valueOf(index, area, field));

const clamp01 = v => Math.max(0, Math.min(1, v)), r2 = v => Math.round(v * 100) / 100;
/** The strengths of the hour rules in an area: {res, gst, ctr, work, factory, school, university, rail} in 0–1. */
export function signalsOf(index, area) {
  const {strength, groups} = index.hours, out = {};
  for (const [sig, from] of Object.entries(groups)) {
    if (from.count) { const n = area.c[from.count] || 0; out[sig] = strength.count.filter(([least]) => n >= least).at(-1)?.[1] || 0; continue; }
    const value = valueOf(index, area, from.field), level = levelOf(index, area, from.field);
    out[sig] = value > 0 && level !== null ? clamp01((level - strength.level.from) / strength.level.span) : 0;
  }
  return out;
}
/** The 7 × 24 grid of a set of signals: 168 digits 1–5, Monday 00–23 … Sunday 00–23, each a share of the week's busiest hour. */
export function gridOf(index, signals) {
  const H = index.hours, w = Array.from({length: 7}, (_, d) => (d > 4 ? H.base.weekend : H.base.weekday).slice());
  for (const rule of H.rules) {
    const st = r2(rule.sig ? signals[rule.sig] || 0 : 1);
    if (!(st > 0)) continue;
    for (const part of rule.parts) for (const d of part.days) for (let h = part.from; h < part.to; h++) w[d][h] += st * part.d;
  }
  const top = Math.max(...w.flat().map(v => Math.max(H.floor, v)));
  return w.map(row => row.map(v => String(1 + H.cuts.filter(cut => Math.max(H.floor, v) / top >= cut).length)).join('')).join('');
}

/** The points of a set: [{lon, lat, k, w}] (k: the place in the dataset's kinds, w: its weight; null where the set has none). */
export function pointsOf(set) {
  const out = [];
  let x = 0, y = 0;
  for (let i = 0; i < set.xy.length; i += 2) { x += set.xy[i]; y += set.xy[i + 1]; out.push({lon: x / 1e5, lat: y / 1e5, k: set.k ? set.k[i / 2] : null, w: set.w ? set.w[i / 2] : null}); }
  return out;
}
