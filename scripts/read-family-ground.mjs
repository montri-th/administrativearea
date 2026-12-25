#!/usr/bin/env node
/**
 * (0.17.0 · VP-01, VP-07) data/context/ground.json — how close together the people of an area live, and how much of the circle
 * round its places can drive to them, from the two demos published on 25 Dec 2026: CityMETER Resident and CityMETER Road
 * Accessibility. At the owner's request of that day (11:40 and again 13:55: use proxies from every dataset we hold, to the full).
 *
 * This script is the only reader of those demos' area files here: it copies their own figures of the country, the 77 provinces,
 * the 928 districts and Bangkok's 180 แขวง at a named commit, checks the bytes against the hash each release lists, and computes
 * nothing. An อปท. has no row: neither demo counts by local government.
 *
 *   node scripts/read-family-ground.mjs --family <folder holding resident and roadaccessibility> [--built-on YYYY-MM-DD] [--check]
 *
 * columns: people (registered, the register's count) · livedKm2 (land with a home on it, modelled) · halfKm2 (the least land that
 * holds half of the people, modelled) · reach3 (the middle place's share of the 3 km circle that can drive to it in 3 km or less,
 * in %, a model of distance). null: the source has no value.
 */
import {readFileSync, writeFileSync, existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), OUT = join(ROOT, 'data/context/ground.json');
const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : ''; };
const FAMILY = resolve(opt('--family') || join(ROOT, '../family'));
const prior = existsSync(OUT) ? readFileSync(OUT, 'utf8') : '';
const builtOn = opt('--built-on') || (prior ? JSON.parse(prior).builtOn : new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10));
const sha = b => createHash('sha256').update(b).digest('hex');
const head = repo => execFileSync('git', ['-C', join(FAMILY, repo), 'rev-parse', 'HEAD'], {encoding: 'utf8'}).trim();
const files = {};
const read = (repo, rel, listed) => {
  const b = readFileSync(join(FAMILY, repo, rel)), hash = sha(b);
  if (listed && listed !== hash) throw new Error(`${repo}: ${rel} is not the file its release lists`);
  (files[repo] ??= {})[rel] = hash;
  return JSON.parse(b);
};

const method = read('resident', 'data/method.json'), listed = f => (Array.isArray(method.files) ? method.files.find(x => x.file === f || x.path === f)?.sha256 : method.files?.[f]?.sha256) || '';
const areas = read('resident', 'data/areas.json', listed('areas.json') || listed('data/areas.json')), subs = read('resident', 'data/subdistricts.json', listed('subdistricts.json') || listed('data/subdistricts.json'));
if (areas.schema !== 'citymeter-resident-areas/1' || areas.asOf !== subs.asOf) throw new Error('resident: another schema, or two months');
const access = read('roadaccessibility', 'data/index.json');
if (access.schema !== 'roadaccessibility-index/1' || access.license !== 'ODbL-1.0') throw new Error('road accessibility: another schema or other terms');
const provinces = read('roadaccessibility', 'data/areas/provinces.json', access.files['areas/provinces.json'].sha256), units = read('roadaccessibility', 'data/areas/units.json', access.files['areas/units.json'].sha256);

const pick = (columns, row, name) => { const i = columns.indexOf(name); if (i < 0) throw new Error(`resident: no column ${name}`); return row?.[i] ?? null; };
const lived = (columns, row) => ['people', 'livedKm2', 'halfKm2'].map(k => pick(columns, row, k));
const reach = Object.fromEntries([['TH', provinces.national], ...provinces.provinces.map(p => [p.code, p]), ...Object.entries(units.districts), ...Object.entries(units.subdistricts).filter(([k]) => k.startsWith('BKK/S/'))].map(([k, x]) => [k, x.reach3.n > 0 ? x.reach3.p50 : null]));
const rows = {};
for (const [at, row] of Object.entries(areas.areas)) rows[at] = [...lived(areas.columns, row), reach[at] ?? null];
for (const [code, row] of Object.entries(subs.rows)) if (pick(subs.columns, row, 'province') === 'BKK') rows[`BKK/S/${code}`] = [...lived(subs.columns, row), reach[`BKK/S/${code}`] ?? null];
if (!rows.TH) throw new Error('resident: the country is not in areas.json');
const levels = {province: 0, district: 0, khwaeng: 0};
for (const at of Object.keys(rows)) if (at !== 'TH') levels[!at.includes('/') ? 'province' : at.includes('/D/') ? 'district' : 'khwaeng']++;
if (levels.province !== 77 || levels.district !== 928 || levels.khwaeng !== 180) throw new Error(JSON.stringify(levels));

const doc = {
  schema: 'citymeter-ground/1',
  builtOn,
  columns: ['people', 'livedKm2', 'halfKm2', 'reach3'],
  sources: {
    resident: {repo: 'montri-th/resident', commit: head('resident'), release: JSON.parse(readFileSync(join(FAMILY, 'resident/package.json'), 'utf8')).version, asOf: areas.asOf, files: files.resident,
      th: 'คนในทะเบียนราษฎร กรมการปกครอง แบ่งลงอาคารที่น่าจะเป็นบ้าน (แบบจำลอง) ผ่าน CityMETER Resident', en: 'people of the civil register, Department of Provincial Administration, shared over the buildings that should be homes (a model), through CityMETER Resident', attribution: '© OpenStreetMap contributors', license: 'ODbL-1.0'},
    access: {repo: 'montri-th/roadaccessibility', commit: head('roadaccessibility'), release: access.release, asOf: new Date(Date.parse(access.asOf) + 7 * 3600e3).toISOString().slice(0, 10), files: files.roadaccessibility,
      th: 'แบบจำลองระยะขับบนถนนของ OpenStreetMap ผ่าน CityMETER Road Accessibility', en: 'a model of driving distance on OpenStreetMap roads, through CityMETER Road Accessibility', attribution: access.source, license: access.license},
  },
  areas: Object.fromEntries(Object.keys(rows).sort().map(k => [k, rows[k]])),
};
const text = `${JSON.stringify(doc)}\n`;
if (args.includes('--check')) {
  const same = text === prior;
  console.log(`data/context/ground.json: ${same ? 'same' : 'differs from a fresh build'}`);
  process.exit(same ? 0 : 1);
}
writeFileSync(OUT, text);
console.log(`data/context/ground.json: ${Object.keys(rows).length} areas ${JSON.stringify(levels)} · ${text.length} bytes · TH ${JSON.stringify(rows.TH)}`);
