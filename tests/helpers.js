/** Shared loaders for the node tests (data files are read once per process). */
import {readFileSync, readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {dirname, join} from 'node:path';
import {decodeIndex, decodeMetrics} from '../js/model.js';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const cache = new Map();
export const readJSON = path => { if (!cache.has(path)) cache.set(path, JSON.parse(readFileSync(join(ROOT, path), 'utf8'))); return cache.get(path); };
export const readText = path => readFileSync(join(ROOT, path), 'utf8');
export const sha256 = buffer => createHash('sha256').update(buffer).digest('hex');
export const frameFiles = () => readdirSync(join(ROOT, 'data/frames')).filter(f => f.endsWith('.json')).sort();
/**
 * One population measure of a place out of its pack (time-series plan OD-T33 ข: data/trend/population-pack/<CODE>.json
 * holds the five measures of a place): code '' or 'TH' for the country; id 'population' or 'population-<group>'.
 */
export const popDoc = (code, id = 'population') => readJSON(`data/trend/population-pack/${code || 'TH'}.json`).docs[id];
/** Every place's pack, [[code, pack], …] in code order. */
export const popPacks = () => readdirSync(join(ROOT, 'data/trend/population-pack')).filter(f => f.endsWith('.json')).sort()
  .map(f => [f.slice(0, -5), readJSON(`data/trend/population-pack/${f}`)]);
let loaded = null;
/** The shipped data, decoded exactly as the browser does. */
export function load() {
  if (!loaded) {
    const indexJSON = readJSON('data/index.json');
    const index = decodeIndex(indexJSON);
    index.locales = indexJSON.locales || {};
    const metrics = decodeMetrics(readJSON('data/metrics.json'), index.n);
    const pdata = readJSON('data/provinces-data.json').provinces;
    loaded = {indexJSON, index, metrics, pdata};
  }
  return loaded;
}
