#!/usr/bin/env node
/**
 * data/market/names.json — the names a reader may type for an area of Thailand, Thai and English, and the names people use
 * for brands, read by the search box of every demo (citymeter-shell, js/shell/finder.js).
 *
 *   node scripts/build-names.mjs --family <folder of the demos> [--brands <file>] [--check]
 *
 * Areas: provinces and districts from CityMETER · Population (data/areas.json), subdistricts from CityMETER · Resident
 * (data/subdistricts.json), the digits of a province from this demo's own index. Brands: `--brands` is a JSON file
 * {demo: {brand id: [name, …]}} made from the research sheet of names; without it the brands already in the file stay.
 */
import {readFileSync, writeFileSync, existsSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const here = join(dirname(fileURLToPath(import.meta.url)), '..'), arg = name => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? '' : process.argv[i + 1] || ''; };
const family = arg('family') || join(here, '..'), out = join(here, 'data/market/names.json'), read = path => JSON.parse(readFileSync(path, 'utf8'));
const areas = read(join(family, 'population/data/areas.json')).names, subs = read(join(family, 'resident/data/subdistricts.json')).rows, own = read(join(here, 'data/index.json'));
const provinces = own.provinces.map(p => [p.id, p.name, p.nameEn, p.code]).sort((a, b) => a[3].localeCompare(b[3]));
const districts = Object.entries(areas).filter(([at]) => at.includes('/D/')).map(([at, [th, en]]) => [at.slice(6), th, en, at.slice(0, 3)]).sort((a, b) => a[0].localeCompare(b[0]));
const subdistricts = Object.fromEntries(provinces.map(([code]) => [code, []]));
for (const [code, [th, en, p]] of Object.entries(subs)) subdistricts[p].push([code, th, en]);
for (const list of Object.values(subdistricts)) list.sort((a, b) => a[0].localeCompare(b[0]));
const old = existsSync(out) ? read(out) : {}, brands = arg('brands') ? read(arg('brands')) : old.brands || {};
const doc = {schema: 'citymeter-names/1', provinces, districts, subdistricts, brands};
const text = `${JSON.stringify(doc)}\n`, count = Object.values(subdistricts).reduce((n, l) => n + l.length, 0);
if (provinces.length !== 77 || districts.length !== 928 || count < 7400) throw new Error(`areas are missing: ${provinces.length} provinces, ${districts.length} districts, ${count} subdistricts`);
if (process.argv.includes('--check')) { if (readFileSync(out, 'utf8') !== text) { console.error('names.json is not what its sources give: build it again'); process.exit(1); } console.log('names.json is up to date'); }
else { writeFileSync(out, text); console.log(`${out}: ${provinces.length} provinces, ${districts.length} districts, ${count} subdistricts, ${Object.values(brands).reduce((n, d) => n + Object.keys(d).length, 0)} brands, ${Math.round(text.length / 1024)} KB`); }
