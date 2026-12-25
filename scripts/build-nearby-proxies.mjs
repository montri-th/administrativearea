#!/usr/bin/env node
/**
 * data/context/nearby-proxies.json — the counted roads, junctions, rail and roads being built, expropriation decrees and firms
 * of every unit of this page (7,774 อปท. and Bangkok's 180 แขวง), for the evidence cards (0.15.0 · plan VP-07).
 *
 *   node scripts/build-nearby-proxies.mjs --family <folder holding road, transit, landexpropriation and company> \
 *        [--shopping ../shoppingcenter] [--built-on YYYY-MM-DD] [--check]
 *
 * One reader in the family: Shopping Center's scripts/build-nearby-proxies.mjs (the same bytes in Commercial District) does
 * the reading and the measuring; this script only hands it this page's outlines (data/frames/) and the reach that suits an
 * area. A road or a junction counts inside the unit or within 50 m of its outline (roads often run along the border), a
 * station being built inside it or within 1 km, a decree's drafted zone and a road being built only where they cross it.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {districtCode} from '../js/area-cards.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k, d = '') => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const REACH = {road: 50, junction: 50, rail: 1000, zone: 0, coming: 0};

{
  const {units: u} = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/index.json'), 'utf8'));
  const places = [], seen = new Set();
  for (const f of fs.readdirSync(path.join(ROOT, 'data/frames')).filter(x => x.endsWith('.json')).sort()) {
    for (const {id: i, geometry: g} of JSON.parse(fs.readFileSync(path.join(ROOT, 'data/frames', f), 'utf8')).units.features) {
      if (seen.has(i)) throw new Error(`unit ${i} is drawn twice`);
      seen.add(i);
      places.push({id: u.id[i], polys: g.type === 'Polygon' ? [g.coordinates] : g.coordinates, district: districtCode(u.kind[i], u.code[i]), province: u.province[i]});
    }
  }
  if (seen.size !== u.id.length) throw new Error(`${u.id.length - seen.size} units without an outline`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aa-places-')), file = path.join(dir, 'units.json');
  try {
    fs.writeFileSync(file, JSON.stringify({target: 'unit', reach: REACH, places}));
    const script = path.resolve(ROOT, opt('--shopping', '../shoppingcenter'), 'scripts/build-nearby-proxies.mjs');
    execFileSync('node', [script, '--places', file, '--out', path.join(ROOT, 'data/context/nearby-proxies.json'), '--admin', ROOT, '--family', path.resolve(opt('--family', path.join(ROOT, '../family'))),
      ...(opt('--built-on') ? ['--built-on', opt('--built-on')] : []), ...(args.includes('--check') ? ['--check'] : [])], {stdio: 'inherit', cwd: ROOT});
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }
}
