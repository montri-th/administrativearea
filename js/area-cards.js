/**
 * CityMETER · Administrative Area — «โอกาส อุปสรรค ความเสี่ยง» of an area (0.15.0 · plan VP-07). Pure: no DOM, no map.
 *
 * data/lens-cards.json (scripts/build-lens-cards.mjs) keeps every card once, at the level it is about: the country under `TH`, a
 * province under `PTE`, a district under `PTE/D/1303`, a unit under `PTE/M/03130301` or `BKK/S/100703`, and under `context.PTE` the
 * few cards of the province that a unit's panel carries. This module puts together what a panel shows: the country and a
 * province their own; a unit its own, its district's and its province's, in the file's order of rules — the larger area is
 * the context of the smaller (3 > 2 > 1). A rule named in `nearest` says one thing at several levels: only the nearest
 * area that has it speaks. js/lens-cards.js, the same bytes in Shopping Center and Commercial District, draws the block.
 */
import {LENS_CARDS_FILE, validLensCards, lensCardsHTML} from './lens-cards.js';

export {LENS_CARDS_FILE};
/** A usable file: the family's contract, written for areas. */
export const validAreaCards = doc => validLensCards(doc) && doc.target === 'area' && !!doc.context && Array.isArray(doc.nearest);

/** The district of a unit from its official code: the first four digits of a แขวง, digits 3–6 of an อปท. (8 digits; a type under 10 has lost its leading 0). */
export const districtCode = (kind, code) => (kind === 'S' ? String(code).slice(0, 4) : String(code).padStart(8, '0').slice(2, 6));

/** The cards of an area's panel, by its production address: `TH`, `PTE`, `PTE/M/03130301`, `BKK/S/100703`. */
export function areaCards(doc, at) {
  const [province, kind, code] = String(at).split('/');
  if (!kind) return doc.places[at] || [];
  const out = [], said = new Set();
  for (const list of [doc.places[at], doc.places[`${province}/D/${districtCode(kind, code)}`], doc.context[province]]) {
    const here = (list || []).filter(c => !said.has(c[0]));
    out.push(...here);
    for (const c of here) if (doc.nearest.includes(c[0])) said.add(c[0]);
  }
  const rank = new Map(doc.rules.map((r, i) => [r.id, i]));
  return out.sort((a, b) => rank.get(a[0]) - rank.get(b[0]));
}

/** The block of an area: every lens, also one that no card met (it says so, never that there is none). */
export const areaCardsHTML = (doc, at, options) => lensCardsHTML({...doc, places: {[at]: areaCards(doc, at)}}, at, options);
