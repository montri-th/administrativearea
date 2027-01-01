#!/usr/bin/env node
/**
 * Business neighbourhoods, step 1: the places a neighbourhood is named by and explained with — stations, shopping centres and
 * markets, hospitals with beds, campuses, industrial estates — with their names, read with each demo's own code at its pinned
 * commit (scripts/market/pins.json) from the cache that build-market.py keeps.
 *
 *   node scripts/market/anchors.mjs --src <folder of the pinned demos> --out <cache folder>/anchors.json
 *
 * Nothing here is published by itself: the cache stays outside the repository.
 */
import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const args = process.argv.slice(2), opt = name => { const i = args.indexOf(`--${name}`); return i < 0 ? null : args.splice(i, 2)[1]; };
const SRC = opt('src'), OUT = opt('out');
if (!SRC || !OUT) { console.error('usage: anchors.mjs --src <folder> --out <file>'); process.exit(2); }
const load = (n, f) => import(pathToFileURL(join(SRC, n, f)).href), json = (n, f) => JSON.parse(readFileSync(join(SRC, n, f), 'utf8'));
const tidy = s => String(s ?? '').replace(/\s+/g, ' ').trim(), at = v => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : null);
const out = {};
const put = (kind, list) => { out[kind] = list.filter(r => r[1] && r[3] != null && r[4] != null); console.log(kind, out[kind].length); };

{ const T = json('transit', 'data/transit.json'), line = new Map(T.lines.map(l => [l.id, l]));
  const row = s => [s.id, tidy(s.name), tidy(s.nameEn), at(s.lng), at(s.lat), tidy(line.get(s.lineIds?.[0])?.name), tidy(line.get(s.lineIds?.[0])?.nameEn)];
  put('station', T.stations.filter(s => s.status === 'operating').map(row));
  put('stationSoon', T.stations.filter(s => s.status === 'construction').map(row)); }
{ const M = await load('shoppingcenter', 'js/model.js'), data = json('shoppingcenter', 'data/venues.json'), T = json('shoppingcenter', 'data/tenant-index.json'), stores = {};
  M.prepareRows(data.rows);
  for (const r of T.rows) stores[T.venueIds[r[0]]] = (stores[T.venueIds[r[0]]] || 0) + 1;
  const all = M.filterVenues(data.rows).filter(r => M.hasPoint(r)), row = r => [r.id, tidy(r.name), tidy(r.nameEn), at(r.lon), at(r.lat), stores[r.id] || 0, r.group];
  put('centre', all.filter(r => ['mall', 'community', 'outlet', 'hoststore', 'component'].includes(r.group)).map(row));
  put('market', all.filter(r => r.group === 'market').map(row)); }
{ const H = await load('hospital', 'tests/helpers.js'), M = await load('hospital', 'js/model.js'), L = H.load();
  put('hospital', M.filterRows(L.data.rows).filter(r => r.beds >= 30).map(r => [r.id, tidy(r.name), tidy(r.nameEn), at(r.longitude), at(r.latitude), r.beds])); }
{ const H = await load('university', 'tests/helpers.js'), M = await load('university', 'js/model.js'), L = H.load();
  // a campus is where students come: not a service branch of a university taught at a distance, an office, a research station or a field camp
  const AWAY = ['research_station', 'field_training_site', 'coordination_office', 'academic_unit_contact_office', 'academic_unit_published_partner_contact_site'];
  const campus = s => !AWAY.includes(s.siteKind) && !/(สาขา|ศูนย์|หน่วย)วิทยบริการ|หน่วยประสานงาน/.test(s.name);
  put('university', M.filterSites(L.data.sites, {}).filter(campus).map(s => [s.id, tidy(s.uni?.name || s.name), tidy(s.uni?.nameEn || s.nameEn), at(s.longitude ?? s.lon), at(s.latitude ?? s.lat), tidy(s.name)])); }
{ const M = await load('industrialestate', 'js/model.js'), d = M.decodeData(json('industrialestate', 'data/estates.json'), json('industrialestate', 'data/area-index.json'));
  put('estate', M.filterEstates(d.estates, {}).map(e => [e.id, tidy(e.name), tidy(e.nameEn), at(e.label?.[0]), at(e.label?.[1])])); }
// Only to call a place by: a Buddhist temple of the register or a school people know, where nothing nearer has a name.
{ const T = json('temple', 'data/places.json'), i = Object.fromEntries(T.fields.map((f, n) => [f, n]));
  put('temple', T.rows.filter(r => r[i.g] === 0 && r[i.lon] != null).map(r => [r[i.key], tidy(r[i.name]), '', at(r[i.lon]), at(r[i.lat])])); }
{ const H = await load('school', 'tests/helpers.js'), L = H.load(), rows = L.data?.rows || L.rows;
  put('school', rows.filter(r => r.students >= 100 && Number.isFinite(r.lon ?? r.longitude)).map(r => [r.id, tidy(r.name).replace(/^รร\.\s*/, 'โรงเรียน').replace(/^(?!โรงเรียน)/, 'โรงเรียน'), tidy(r.nameEn), at(r.lon ?? r.longitude), at(r.lat ?? r.latitude), r.students])); }
writeFileSync(OUT, JSON.stringify(out));
