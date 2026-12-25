#!/usr/bin/env node
/**
 * Market packs: the forecast of the Population demo for every area, read with that page's own code (js/projection-view.js
 * #outlookOf at the recommended setting), so a figure here is the figure the page prints.
 *
 *   node scripts/market/forecast.mjs --population <Population at its pinned commit> --published <population-projection folder> --out <file>
 *
 * Out: {base, year, areas: {<address>: [total, low, high, 0–14, 15–59, 60+] | null}, status: {projected, totalOnly, withheld}}.
 * The model ends in December 2030: five years, the horizon its own test covers. Nothing here goes further.
 */
import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const arg = k => process.argv[process.argv.indexOf(`--${k}`) + 1];
const [POP, PUB, OUT] = ['population', 'published', 'out'].map(arg);
const {outlookOf} = await import(pathToFileURL(join(POP, 'js/projection-view.js')).href);
const read = f => JSON.parse(readFileSync(f, 'utf8'));
const index = read(join(POP, 'data/projection/TH.json')), snapshots = read(join(POP, 'data/subdistricts/TH.json')).snapshots;
const last = o => [o.value.at(-1), o.low.at(-1), o.high.at(-1)];
const areas = {}, status = {projected: 0, totalOnly: 0, withheld: 0, missing: 0};

function add(files, at) {
  const o = ['tot', 'g0_14', 'g15_59', 'g60'].map(g => outlookOf({index, snapshots, ...files}, at, g)), t = o[0];
  if (!t || t.status !== 'projected') { areas[at] = null; status[t?.status || 'missing']++; return; }
  const whole = v => Math.round(v), groups = o.slice(1).map(x => (x?.status === 'projected' ? whole(x.value.at(-1)) : null));
  areas[at] = [...last(t).map(whole), ...groups];
  status[groups.includes(null) ? 'totalOnly' : 'projected']++;
}
for (const code of ['TH', ...Object.keys(index.files).filter(c => c !== 'TH').sort()]) {
  const doc = read(join(PUB, `${code}.json`));
  if (code === 'TH') { add({doc}, 'TH'); continue; }
  const file = read(join(POP, `data/projection/${code}.json`)), pyramids = read(join(POP, `data/subdistricts/${code}.json`)).areas;
  for (const at of Object.keys(pyramids)) add({doc, file, area: pyramids[at]}, at);
}
writeFileSync(OUT, JSON.stringify({base: index.time.base, year: index.time.projection.at(-1), assumption: index.assumption_set_id, published: index.published.assumption_set_id, areas, status}));
console.log('forecast', Object.keys(areas).length, 'areas', JSON.stringify(status), index.time.projection.at(-1));
