#!/usr/bin/env python3
"""Subdistrict outlines for every demo of the family: data/subdistricts/<CODE>.json, one file per province.

usage: python3 -I scripts/build-subdistricts.py --frames <checkout of montri-th/pharmacy>/data/frames --commit <its commit>
           --names <checkout of montri-th/population>/data --names-commit <its commit> [--check]

What it reads: the province frames CityMETER · Pharmacy publishes (all 7,436 subdistricts of CityMETER's own boundaries,
simplified once for the whole country with shared edges kept shared). Nothing is redrawn here: the coordinates are the
same, written as whole numbers of 0.00001 degree with every point after the first of a ring as a step from the one
before, so a province is a quarter of its GeoJSON. A page reads one province when a reader opens it
(js/shell/subareas.js), from this repository's folder on the same site.

English names: the frames carry none for a district and none for 290 subdistricts. CityMETER · Population publishes both
(its DATA_METHOD.md says where each comes from); a name is taken over only where the code and the Thai name are the same.
A subdistrict without one in either keeps its Thai name on an English page: never a translation made here.

File: {schema, province, dopa, source, sourceCommit, retrievedOn, builtOn, limits, namesFrom, districts: [[code, name,
nameEn, areaSqm, labelLon, labelLat], …], units: [[code, name, nameEn, areaSqm, labelLon, labelLat, [polygon, …]], …]};
polygon = [ring, …]; ring = [x0, y0, dx, dy, …] × 1e-5 degree, closed. The first four digits of a code are its district;
a district has no outline of its own here, it is the outer edge of its subdistricts. An outline is for navigation and for counting points, never an
official boundary certificate.
"""
import argparse
import hashlib
import json
import sys
from pathlib import Path

ap = argparse.ArgumentParser()
ap.add_argument('--frames', required=True)
ap.add_argument('--commit', required=True)
ap.add_argument('--names', required=True)
ap.add_argument('--names-commit', required=True)
ap.add_argument('--built-on', default='2026-12-25')
ap.add_argument('--out', help='another folder (the tests); default: data/subdistricts of this repository')
ap.add_argument('--expect', default='77,928,7436', help='provinces, districts, subdistricts: the whole country, or the tests\' own few')
ap.add_argument('--check', action='store_true', help='build again in memory and compare with the files')
a = ap.parse_args()
ROOT = Path(__file__).resolve().parent.parent
OUT = Path(a.out) if a.out else ROOT / 'data' / 'subdistricts'


def steps(ring):
    pts = [(round(x * 1e5), round(y * 1e5)) for x, y in ring]
    if pts[0] != pts[-1]:
        sys.exit('STOP: a ring is not closed')
    out = [pts[0][0], pts[0][1]]
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        if (ax, ay) == (bx, by):
            continue
        out += [bx - ax, by - ay]
    return out


NAMES = Path(a.names)
DISTRICT_NAMES = {k.rsplit('/', 1)[1]: v for k, v in json.loads((NAMES / 'areas.json').read_text(encoding='utf-8'))['names'].items() if '/D/' in k}
files, total, codes, filled, thai_only, districts_total = {}, 0, set(), 0, 0, 0
for f in sorted(Path(a.frames).glob('*.json')):
    raw = f.read_bytes()
    d = json.loads(raw)
    known = {k.rsplit('/', 1)[1]: (v['th'], v['en']) for k, v in json.loads((NAMES / 'subdistricts' / f.name).read_text(encoding='utf-8'))['areas'].items() if '/S/' in k}
    districts = []
    for x in d['districts']['features']:
        p = x['properties']
        thai, english = DISTRICT_NAMES[p['id']]
        if thai != p['name'] or not english:
            sys.exit(f"STOP: {f.name}: district {p['id']} {p['name']} is {thai} in the names")
        districts.append([p['id'], p['name'], english, round(p['areaSqm']), round(p['label'][0], 5), round(p['label'][1], 5)])
    districts.sort(key=lambda u: u[0])
    districts_total += len(districts)
    units = []
    for x in d['areas']['features']:
        p, g = x['properties'], x['geometry']
        polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
        if not p['id'].isdigit() or len(p['id']) != 6 or p['id'][:4] != p['district'] or p['id'] in codes:
            sys.exit(f"STOP: {f.name}: code {p['id']}")
        codes.add(p['id'])
        english = p.get('nameEn') or ''
        if not english:
            thai, other = known[p['id']]
            english = other if thai == p['name'] and other and other != thai else ''
            filled += bool(english)
            thai_only += not english
        units.append([p['id'], p['name'], english, round(p['areaSqm']), round(p['label'][0], 5), round(p['label'][1], 5),
                      [[steps(r) for r in poly] for poly in polys]])
    units.sort(key=lambda u: u[0])
    total += len(units)
    if {u[0][:4] for u in units} != {x[0] for x in districts}:
        sys.exit(f'STOP: {f.name}: a district without a subdistrict, or the other way round')
    files[f.stem] = json.dumps({'schema': 'citymeter-subdistricts/1', 'province': f.stem, 'dopa': units[0][0][:2],
                                'source': 'CityMETER boundaries (subdistricts), as CityMETER · Pharmacy publishes them', 'sourceCommit': a.commit,
                                'sourceSha256': hashlib.sha256(raw).hexdigest(), 'retrievedOn': d['metadata']['retrievedOn'], 'builtOn': a.built_on,
                                'limits': 'Outlines for navigation and for counting points; not an official boundary certificate.',
                                'namesFrom': {'english': 'CityMETER · Population, where the frames have none', 'commit': a.names_commit}, 'districts': districts, 'units': units},
                               ensure_ascii=False, separators=(',', ':')) + '\n'
if [len(files), districts_total, total] != [int(n) for n in a.expect.split(',')]:
    sys.exit(f'STOP: {len(files)} provinces, {districts_total} districts, {total} subdistricts')
if a.check:
    bad = [k for k, v in files.items() if not (OUT / f'{k}.json').exists() or (OUT / f'{k}.json').read_text(encoding='utf-8') != v]
    print('check', 'differs: ' + ', '.join(bad) if bad else 'same bytes', len(files), 'files')
    sys.exit(1 if bad else 0)
OUT.mkdir(parents=True, exist_ok=True)
for k, v in files.items():
    (OUT / f'{k}.json').write_text(v, encoding='utf-8')
print(len(files), 'files', districts_total, 'districts', total, 'subdistricts', filled, 'English names from Population', thai_only, 'without one', sum(len(v.encode()) for v in files.values()), 'bytes; largest', max((len(v.encode()), k) for k, v in files.items()))
