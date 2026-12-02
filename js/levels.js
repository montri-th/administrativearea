/**
 * CityMETER · Administrative Area — the level of a value among its peers (0.2.0; pure: no DOM, no map).
 *
 * A level is the mid-rank percentile 0–100 of a value among its peer group, as Commercial District and «รอบศูนย์นี้»
 * read it (montri-th/commercialdistrict js/levels.js midPct): the share of peers below it plus half the share equal to it.
 *   a unit and a layer  — among the units of the same type nationwide that have a counted record of the layer (a unit the
 *                         sheet has no count for, and a unit without a record, is not a peer and has no level: a blank is
 *                         never a measured zero, JOIN-03);
 *   a province          — among the 77 provinces with a value of the same figure.
 * A level is this page's reading (an Inference, DATA_METHOD.md §10): it places a value among its peers; it is not a
 * score, a quality or a total, and two levels are never added (JOIN-02).
 * Colour of a level: the LDS 0.9.7 `count` LUT, 41 samples (the family's exception D-V1d of Commercial District, until an
 * LDS release has a scale for a level within a declared group); every level is also printed as a number.
 */
import {COUNT_SCALE} from './scales.js';

/** Mid-rank percentile of v in an ascending sorted array (0–100), or null without peers. */
export function midPctSorted(v, sorted) {
  const n = sorted.length;
  if (!n || !Number.isFinite(v)) return null;
  let lo = 0, hi = n;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (sorted[mid] < v) lo = mid + 1; else hi = mid; }
  const below = lo;
  let end = lo;
  while (end < n && sorted[end] === v) end++;
  return ((below + (end - below) / 2) / n) * 100;
}

/** The LDS `count` sample of a level 0–100 (41 samples). */
export const levelFill = level => COUNT_SCALE.lut[Math.max(0, Math.min(40, Math.round((Number(level) || 0) * 40 / 100)))];

/** Five steps of a level, as the family's meters print them (1–5; 0 without a level). */
export const levelStep = level => (level == null ? 0 : Math.min(5, Math.floor(level / 20) + 1));

/**
 * Levels of the units: level(layer, i) and peers(layer, i) — the sorted values of the unit's type with a record —
 * computed once per layer and type.
 */
export function unitLevels(index, metrics) {
  const cache = new Map();
  const u = index.units;
  const sortedOf = (layer, ti) => {
    const key = `${layer.key}:${ti}`;
    if (!cache.has(key)) {
      const vals = [];
      for (let i = 0; i < index.n; i++) {
        if (u.type[i] !== ti || metrics.noResult.has(i)) continue;
        const v = layer.values[i];
        if (Number.isFinite(v)) vals.push(v);
      }
      cache.set(key, Float64Array.from(vals).sort());
    }
    return cache.get(key);
  };
  return {
    peers: (layer, i) => sortedOf(layer, u.type[i]),
    level(layer, i) {
      const v = layer.values[i];
      if (!Number.isFinite(v) || metrics.noResult.has(i)) return null;
      return midPctSorted(v, sortedOf(layer, u.type[i]));
    },
  };
}

/** Levels of a figure among the provinces: {code → level} for the codes with a finite value. */
export function provinceLevels(values) {
  const entries = Object.entries(values).filter(([, v]) => Number.isFinite(v));
  const sorted = Float64Array.from(entries.map(([, v]) => v)).sort();
  return Object.fromEntries(entries.map(([code, v]) => [code, midPctSorted(v, sorted)]));
}
