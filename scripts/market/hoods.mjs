#!/usr/bin/env node
/**
 * Market packs: the neighbourhoods of Commercial District and the shopping venues of Shopping Center as those pages read
 * them: each neighbourhood's price level, the people who stand out in it and its hypothetical week (js/daypart.js
 * #daypartOf, the page's own function), and each venue's stores by category with its published grid.
 *
 *   node scripts/market/hoods.mjs --commercial <Commercial District> --shopping <Shopping Center> --out <file>
 */
import {readFileSync, writeFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const arg = k => process.argv[process.argv.indexOf(`--${k}`) + 1];
const [CD, SC, OUT] = ['commercial', 'shopping', 'out'].map(arg);
const read = f => JSON.parse(readFileSync(f, 'utf8'));
const D = await import(pathToFileURL(join(CD, 'js/daypart.js')).href);

// the base pattern of an area, hour by hour: the module's own grid before any shift (its constants are not exported)
const text = readFileSync(join(CD, 'js/daypart.js'), 'utf8');
const list = name => JSON.parse(text.match(new RegExp(`const ${name} = (\\[[^\\]]+\\])`))[1].replace(/(\d)\.(\d+)/g, '$1.$2'));
const hours = [list('BASE_WD'), list('BASE_WE')];
if (hours.some(h => h.length !== 24)) throw new Error('daypart.js: the base pattern is not 24 hours');

const nb = read(join(CD, 'data/neighborhoods.json')), profile = read(join(CD, 'data/profile.json')).rows, map = read(join(CD, 'data/hood-districts.json')).map;
const hoods = nb.rows.map(r => {
  const people = read(join(CD, `data/hood/${r.id}.json`)).people, day = D.daypartOf(people), pr = profile[r.id];
  const top = pr ? Object.values(pr.pe || {}).flat().sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]) : [];
  return {id: r.id, name: r.name, nameEn: r.nameEn || null, p: r.province, d: map[r.id] || null, at: r.ref, areaM2: Math.round(r.areaM2), price: pr?.pr?.lv ?? null, top, grid: day?.grid || null, signals: Object.fromEntries(Object.entries(D.signalsOf(people) || {}).map(([k, v]) => [k, Math.round(v * 100) / 100])), rules: day?.rules || null};
});
const grids = {};
for (const f of readdirSync(join(SC, 'data/locale/priors')).filter(f => f.endsWith('.json')).sort()) {
  const o = read(join(SC, 'data/locale/priors', f));
  for (const [id, v] of Object.entries(o.venues || o)) { const g = v?.priors?.grid || v?.grid || v?.pr?.grid; if (typeof g === 'string' && g.length === 168) grids[id] = g; }
}
const T = read(join(SC, 'data/tenant-index.json')), stores = {};
for (const [venue, , dataset] of T.rows) { const id = T.venueIds[venue], k = T.datasets[dataset]; (stores[id] ||= {})[k] = (stores[id][k] || 0) + 1; }
writeFileSync(OUT, JSON.stringify({hoods, stores, grids, storesChecked: [T.meta.checkedFrom, T.meta.checkedTo], base: {hours, rules: D.RULES, cuts: D.CUTS, levels: D.GRID_LEVELS, days: D.DAYS, reach: D.DAYPART_REACH}}));
console.log('hoods', hoods.length, 'with a week', hoods.filter(h => h.grid).length, 'with a price level', hoods.filter(h => h.price !== null).length, 'venues with stores', Object.keys(stores).length, 'venue grids', Object.keys(grids).length);
