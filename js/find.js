/**
 * CityMETER · Administrative Area — the names a reader of this page may type (js/shell/finder.js lists them and opens what they name).
 * A local authority or a แขวง of Bangkok by its name (อบต., เทศบาล, แขวง); provinces come from the names every page shares.
 */
import {decodeIndex} from './model.js';

/** This page opens provinces, Bangkok's แขวง and local authorities: no districts, no subdistricts elsewhere. */
export const SEARCH_LEVELS = Object.freeze(['P']);
export const SEARCH_KINDS = Object.freeze([{id: 'unit'}]);
export const SEARCH_HEADS = Object.freeze([['องค์การบริหารส่วนตำบล', 'อบต.'], ['เทศบาลตำบล', 'ทต.'], ['เทศบาลเมือง', 'ทม.'], ['เทศบาลนคร', 'ทน.'], 'เทศบาล', 'แขวง']);
/** The box opens names only: there is no list here to keep by words. */
export const SEARCH_WORDS = null;
export const SEARCH_HINT = 'ลองชื่อ อบต. เทศบาล แขวง หรือจังหวัด';

export function* searchEntries({index}) {
  const {units: u, provinceById} = index, places = new Map();
  for (let i = 0; i < index.n; i++) {
    const key = `${u.province[i]}|${u.district[i] || ''}`;
    if (!places.has(key)) { const p = provinceById.get(u.province[i]); places.set(key, [u.district[i], u.districtEn[i], p?.name, p?.nameEn]); }
    yield {id: `${u.kind[i]}:${u.code[i]}`, kind: 'unit', name: u.name[i], nameEn: u.nameEn[i], codes: [u.code[i]], within: places.get(key), province: u.province[i], area: u.code[i], i};
  }
}

export function searchNote(entry, {index}) {
  const {units: u, types, provinceById} = index;
  return [types[u.type[entry.i]]?.th, u.district[entry.i], provinceById.get(u.province[entry.i])?.name].filter(Boolean).join(' · ');
}

/** The address a name opens, in the shared grammar (js/shell/url.js). */
export const searchAddress = entry => `at=${entry.province}/${entry.id.replace(':', '/')}`;

/** The files the names come from, and how they are read, for the pictures and titles of shared links. */
export const SEARCH_FILES = Object.freeze({index: 'data/index.json'});
export const searchContext = f => ({index: decodeIndex(f.index)});
