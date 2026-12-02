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
