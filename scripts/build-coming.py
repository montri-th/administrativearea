#!/usr/bin/env python3
"""CityMETER · Administrative Area — what is coming to a place, what has just opened and what has closed (DATA_METHOD.md, section 29).

    python3 -I scripts/build-coming.py --repos <repos.json> --built-on <YYYY-MM-DD> [--check]

Reads the public rows of scripts/market/coming.json (places, roads and the expected opening of the railways being built, each with
who said it, the day and where it was read) and the stations being built of CityMETER · Transit, puts every point in its district and
subdistrict (data/subdistricts) and writes data/market/coming.json, which js/shell/coming.js reads. Nothing here is a forecast of
CityMETER: a year is the one its owner, an agency or the press gives, and the row says which.
"""
import argparse
import json
from pathlib import Path
import subprocess
from urllib.parse import quote, unquote

import numpy as np
import shapely
from shapely.geometry import shape

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'data/market/coming.json'
KINDS = ('centre', 'office', 'venue', 'hotel', 'hospital', 'campus', 'government', 'airport', 'port', 'estate', 'road', 'station')
STATES = ('building', 'announced', 'approved', 'delayed', 'opened', 'opened_partly', 'closing', 'closed')
BY = ('developer', 'government', 'news')
# what CityMETER Transit measures of a railway being built → its short name on the page
MEASURED = {'ความก้าวหน้างานก่อสร้างทั้งโครงการ': ('งานก่อสร้าง', 'works'), 'ความก้าวหน้างานโยธาทั้งโครงการ': ('งานโยธา', 'civil works'), 'ความก้าวหน้างานโยธา (ผลจริง)': ('งานโยธา', 'civil works'),
            'ความก้าวหน้างานระบบไฟฟ้า ช่วงตะวันออก': ('งานระบบ', 'systems'), 'ความก้าวหน้าสัญญาที่ 1 (บ้านไผ่–หนองพอก)': ('สัญญาที่ 1', 'contract 1'), 'ความก้าวหน้าสัญญาที่ 1 และ 3': ('สัญญาที่ 1 และ 3', 'contracts 1 and 3')}


def short(url):
    """An address as people read it, when the browser's encodeURI gives the address back: Thai letters take a third of the room."""
    plain = unquote(url)
    return plain if quote(plain, safe=";,/?:@&=+$-_.!~*'()#") == url and not any(c in plain for c in ' "<>%') else url


def outlines():
    """[(province, subdistrict code)] and their shapes; the files hold steps of 1e-5 degree."""
    keys, shapes = [], []
    for f in sorted((ROOT / 'data/subdistricts').glob('[A-Z]*.json')):
        doc = json.loads(f.read_text(encoding='utf-8'))
        for u in doc['units']:
            polys = []
            for p in u[6]:
                rings = [(np.cumsum(np.array(r, dtype='i8').reshape(-1, 2), axis=0) / 1e5).tolist() for r in p]
                polys.append([r if r[0] == r[-1] else [*r, r[0]] for r in rings])
            keys.append((doc['province'], u[0]))
            shapes.append(shape({'type': 'MultiPolygon', 'coordinates': polys}).buffer(0))
    return keys, shapes


def line_of(x, said):
    """A railway being built: its name, how far its works are and, where another source gives another year, that."""
    th, en = MEASURED[x['progressMetric']]
    th += ' ' if th[-1].isdigit() else ''                                 # the page writes «…คืบหน้า 95.7%» after it: a number needs its space
    return {'th': x['name'], 'en': x['nameEn'].split(' — ')[0], 'done': [x['progressPercent'], x['progressPeriod'], th, en], **({'note': said['note']} if said.get('note') else {})}


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--repos', required=True, type=Path, help='JSON: path of a demo → its checkout')
    ap.add_argument('--built-on', required=True)
    ap.add_argument('--check', action='store_true', help='stop when the file on disk is not the one this build writes')
    a = ap.parse_args()
    doc = json.loads((ROOT / 'scripts/market/coming.json').read_text(encoding='utf-8'))
    transit = Path(json.loads(a.repos.read_text())['transit'])
    rail = json.loads((transit / 'data/transit.json').read_text(encoding='utf-8'))
    commit = subprocess.run(['git', '-C', str(transit), 'rev-parse', 'HEAD'], capture_output=True, text=True, check=True).stdout.strip()
    lines = {x['id']: x for x in rail['lines']}
    rows = [dict(r) for r in doc['rows']]
    for s in rail['stations']:
        if s['status'] != 'construction':
            continue
        line, said = lines[s['lineIds'][0]], doc['lines'][s['lineIds'][0]]
        rows.append({'id': s['id'], 'kind': 'station', 'sub': line['id'], 'what': 'new', 'th': s['name'], 'en': s['nameEn'], 'p': s['provinceCode'], 'd': '', 'lon': round(s['lng'], 6), 'lat': round(s['lat'], 6),
                     'at': 'site', 'state': said['state'], 'on': said['on'], 'open': said['open'], 'by': said['by'], 'grade': 'B', 'src': said['src']})
    keys, shapes = outlines()
    tree, sources, out, moved = shapely.STRtree(shapes), [], [], []
    for r in rows:
        assert r['kind'] in KINDS and r['state'] in STATES and r['by'] in BY and r['th'] and r['en'] and r['open'][:2] == '20' and r['src'], r
        if 'lon' in r:
            at = shapely.Point(r['lon'], r['lat'])
            hit = [i for i in tree.query(at) if shapes[i].covers(at)] or [int(tree.nearest(at))]
            p, code = keys[hit[0]]
            if r['kind'] == 'station' or not r['d']:
                r['p'], r['d'] = p, code[:4]
            if (p, code[:4]) != (r['p'], r['d']):
                moved.append(r['th'])
            r['s'] = code
        r['src'] = [[th, en, short(url), day] for th, en, url, day in r['src']]
        for s in r['src']:
            if s not in sources:
                sources.append(s)
        r['src'] = [sources.index(s) for s in r['src']]
        out.append({k: r[k] for k in ('id', 'kind', 'sub', 'what', 'th', 'en', 'p', 'd', 's', 'also', 'lon', 'lat', 'at', 'line', 'state', 'on', 'open', 'by', 'grade', 'size', 'unit', 'src') if r.get(k) not in (None, '', [])})
    assert not moved, f'points outside the district their source names: {moved}'
    assert len({r['id'] for r in out}) == len(out)
    out.sort(key=lambda r: (r['open'], r['p'], r['id']))
    used = {r['sub'] for r in out if r['kind'] == 'station'}
    text = json.dumps({
        'schema': 'citymeter-coming/1', 'builtOn': a.built_on, 'readOn': doc['readOn'],
        'says': {'th': 'ปีคือปีที่เจ้าของโครงการ หน่วยงาน หรือข่าวบอก ณ วันที่ของแหล่ง ไม่ใช่การคาดการณ์ของ CityMETER โครงการเลื่อนได้และรายการนี้ไม่ครบทุกโครงการ',
                 'en': 'a year is the one the owner, an agency or the press gave on the day of the source, not a forecast by CityMETER; projects slip, and the list does not hold every project'},
        'credit': 'Roads: © OpenStreetMap contributors (ODbL)', 'transit': {'repo': 'montri-th/transit', 'commit': commit},
        'lines': {k: line_of(lines[k], doc['lines'][k]) for k in sorted(used)}, 'sources': sources, 'rows': out,
    }, ensure_ascii=False, separators=(',', ':')) + '\n'
    if a.check:
        raise SystemExit(0 if OUT.exists() and OUT.read_text(encoding='utf-8') == text else 'data/market/coming.json is not what this build writes')
    OUT.write_text(text, encoding='utf-8')
    print(f'{len(out)} rows, {len(sources)} sources, {len(text.encode()):,} bytes; with a point {sum("lon" in r for r in out)}')


if __name__ == '__main__':
    main()
