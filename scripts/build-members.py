#!/usr/bin/env python3
"""Which neighbourhoods and shopping centres stand in each local government and khwaeng (VP-05, VP-06, 2026-12-25).

The owner asked on 2026-12-25 (09:27) that Shopping Center, Commercial District and Administrative Area relate both
ways: a smaller place is a member of the larger one (1 > 2 > 3), and the larger one is the context of the smaller
(3 > 2 > 1). This script is the one place that decides membership, so the three pages agree:

* a shopping-centre record (Shopping Center, data/venues.json, countable and located) belongs to the unit whose outline
  this page draws (data/frames) holds its point;
* a neighbourhood (Commercial District, data/neighborhoods.json, an outline that is drawn) belongs to the unit that
  holds its reference point — the rule Commercial District already uses for its district (data/hood-districts.json);
* a point no outline holds takes the nearest unit of its province within 100 m (`near`); farther, it is unplaced.

Outputs (each records its inputs by repository, commit and SHA-256):
  data/context/members.json                    here: per unit the centres by name, the other retail records by group,
                                               the neighbourhoods by name; per province the counts
  <shoppingcenter>/data/admin-units.json       a centre's unit (mall, community, outlet, host store)
  <commercialdistrict>/data/admin-units.json   a neighbourhood's unit

Usage:
  python3 -I scripts/build-members.py --shopping <shoppingcenter checkout> --district <commercialdistrict checkout>
      [--write-demos] [--check]
"""
import argparse
import hashlib
import json
import subprocess
import sys
from datetime import date
from pathlib import Path

from shapely import STRtree
from shapely.geometry import Point, shape

ROOT = Path(__file__).resolve().parent.parent
SCHEMA = 'citymeter-area-members/1'
LINK_SCHEMA = 'citymeter-admin-units/1'
NEAR_M = 100
NAMED = ('mall', 'community', 'outlet')           # listed by name in a unit
COUNTED = ('market', 'hoststore', 'fuel', 'component', 'other')   # counted by group
SC_LINKED = NAMED + ('hoststore',)                 # Shopping Center panels that show the area block
GROUPS = {
    'mall': ['ศูนย์การค้า', 'Shopping centre'],
    'community': ['คอมมูนิตี้มอลล์', 'Community mall'],
    'outlet': ['เอาท์เล็ต', 'Outlet'],
    'market': ['ตลาด', 'Market'],
    'hoststore': ['ไฮเปอร์และซูเปอร์มาร์เก็ตที่มีร้านเช่า', 'Hyper- and supermarket with shops'],
    'fuel': ['ปั๊มน้ำมันที่มีร้านค้าปลีก', 'Fuel station with retail'],
    'component': ['พื้นที่ค้าปลีกในโครงการ', 'Retail component'],
    'other': ['สถานที่ค้าปลีกอื่น', 'Other retail place'],
}
RULE = {
    'th': 'ศูนย์และสถานที่ค้าปลีกนับใน อปท. หรือแขวงที่ขอบซึ่งหน้านี้วาดครอบจุดของสถานที่ · ย่านนับในหน่วยที่ครอบจุดอ้างอิงของย่าน (ย่านอาจคร่อมหลายหน่วย) · จุดที่ไม่มีขอบใดครอบใช้หน่วยที่ใกล้ที่สุดในจังหวัดเดียวกันไม่เกิน 100 ม. · ขอบเป็นของ CityMETER สำหรับนำทาง ไม่ใช่ขอบตามกฎหมาย',
    'en': 'A centre or retail place counts in the local government or khwaeng whose outline, as this page draws it, holds its point · a neighbourhood counts in the unit that holds its reference point (a neighbourhood may span several units) · a point no outline holds takes the nearest unit of the same province within 100 m · the outlines are CityMETER’s for navigation, not legal boundaries',
}


def sha256(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def commit_of(repo):
    try:
        return subprocess.check_output(['git', '-C', str(repo), 'rev-parse', 'HEAD'], text=True).strip()
    except Exception:
        return ''


def version_of(repo):
    """The release of the commit that is named beside it, not of a working copy that is ahead of it."""
    try:
        return json.loads(subprocess.check_output(['git', '-C', str(repo), 'show', 'HEAD:package.json'], text=True)).get('version', '')
    except Exception:
        return ''


def load_units():
    index = json.loads((ROOT / 'data/index.json').read_text(encoding='utf-8'))
    u = index['units']
    geoms, owner, prov_of = [], [], {}
    for f in sorted((ROOT / 'data/frames').glob('*.json')):
        fr = json.loads(f.read_text(encoding='utf-8'))
        for feat in fr['units']['features']:
            i = feat['properties']['i']
            geoms.append(shape(feat['geometry']))
            owner.append(i)
            prov_of[i] = u['province'][i]
    return index, geoms, owner


def at_of(u, i):
    """The page address of unit i (`PTE/M/03130301`, `BKK/S/101804`)."""
    return f"{u['province'][i]}/{u['kind'][i]}/{u['code'][i]}"


class Placer:
    def __init__(self, index, geoms, owner):
        self.u = index['units']
        self.geoms, self.owner = geoms, owner
        self.tree = STRtree(geoms)

    def place(self, lon, lat, province):
        p = Point(lon, lat)
        hits = [self.owner[k] for k in self.tree.query(p, predicate='within')]
        if hits:
            same = [i for i in hits if self.u['province'][i] == province] or hits
            return same[0], 'inside'
        # nearest unit of the same province within NEAR_M (degrees → metres at this latitude)
        deg = NEAR_M / 111_320
        best, best_d = None, None
        for k in self.tree.query(p.buffer(deg)):
            i = self.owner[k]
            if province and self.u['province'][i] != province:
                continue
            d = self.geoms[k].distance(p)
            if best_d is None or d < best_d:
                best, best_d = i, d
        if best is not None and best_d <= deg:
            return best, 'near'
        return None, 'unplaced'


def build(args):
    index, geoms, owner = load_units()
    u = index['units']
    placer = Placer(index, geoms, owner)
    sc_root, cd_root = Path(args.shopping), Path(args.district)
    sc_file, cd_file = sc_root / 'data/venues.json', cd_root / 'data/neighborhoods.json'
    venues = json.loads(sc_file.read_text(encoding='utf-8'))
    hoods = json.loads(cd_file.read_text(encoding='utf-8'))

    units, provinces = {}, {}
    sc_links, cd_links, used = {}, {}, set()
    stats = {'shopping': {'inside': 0, 'near': 0, 'unplaced': 0, 'otherProvince': 0},
             'district': {'inside': 0, 'near': 0, 'unplaced': 0, 'otherProvince': 0}}

    def unit(i):
        return units.setdefault(u['id'][i], {'c': [], 'k': {}, 'n': []})

    def province(code):
        return provinces.setdefault(code, {'c': {}, 'n': 0, 'planned': 0})

    for r in sorted(venues['rows'], key=lambda x: x['id']):
        if not (r.get('countable') and r.get('located') and r.get('status') in ('supply', 'planned')):
            continue
        if not (isinstance(r.get('lat'), (int, float)) and isinstance(r.get('lon'), (int, float))):
            continue
        i, how = placer.place(r['lon'], r['lat'], r.get('provinceCode'))
        stats['shopping'][how] += 1
        if i is None:
            continue
        if u['province'][i] != r.get('provinceCode'):
            stats['shopping']['otherProvince'] += 1
        g = r.get('group') if r.get('group') in GROUPS else 'other'
        planned = r.get('status') == 'planned'
        pv = province(u['province'][i])
        pv['c'][g] = pv['c'].get(g, 0) + 1
        if planned:
            pv['planned'] += 1
        if g in NAMED:
            unit(i)['c'].append([r['id'], r.get('name') or '', r.get('nameEn') or '', g, 'planned' if planned else 'supply'])
        else:
            k = unit(i)['k']
            k[g] = k.get(g, 0) + 1
        if g in SC_LINKED:
            sc_links[r['id']] = u['id'][i]
            used.add(i)

    for r in sorted(hoods['rows'], key=lambda x: x['id']):
        ref = r.get('ref')
        if not (isinstance(ref, list) and len(ref) == 2):
            continue
        i, how = placer.place(ref[0], ref[1], r.get('province'))
        stats['district'][how] += 1
        if i is None:
            continue
        if u['province'][i] != r.get('province'):
            stats['district']['otherProvince'] += 1
        unit(i)['n'].append([r['id'], r.get('name') or ''])
        province(u['province'][i])['n'] += 1
        cd_links[r['id']] = u['id'][i]
        used.add(i)

    for v in units.values():
        v['c'].sort(key=lambda x: (x[4] == 'planned', x[1]))
        v['n'].sort(key=lambda x: x[1])
        v['k'] = dict(sorted(v['k'].items()))
        if not v['k']:
            del v['k']
    for v in provinces.values():
        v['c'] = dict(sorted(v['c'].items()))

    today = args.built_on or date.today().isoformat()
    sources = {
        'shopping': {'repo': 'montri-th/shoppingcenter', 'commit': commit_of(sc_root), 'release': version_of(sc_root),
                     'file': 'data/venues.json', 'sha256': sha256(sc_file), 'asOf': venues.get('meta', {}).get('asOf', '')},
        'district': {'repo': 'montri-th/commercialdistrict', 'commit': commit_of(cd_root), 'release': version_of(cd_root),
                     'file': 'data/neighborhoods.json', 'sha256': sha256(cd_file), 'builtOn': hoods.get('meta', {}).get('builtOn', '')},
        'frames': {'repo': 'montri-th/administrativearea', 'commit': commit_of(ROOT), 'release': version_of(ROOT),
                   'files': 'data/index.json, data/frames/*.json', 'indexSha256': sha256(ROOT / 'data/index.json')},
    }
    members = {
        'schema': SCHEMA, 'builtOn': today, 'rule': RULE, 'nearM': NEAR_M, 'sources': sources,
        'groups': GROUPS, 'named': list(NAMED), 'stats': stats,
        'units': dict(sorted(units.items())), 'provinces': dict(sorted(provinces.items())),
    }
    unit_names = {u['id'][i]: [at_of(u, i), u['name'][i], u['nameEn'][i] or '', u['kind'][i]] for i in sorted(used)}
    link_source = {'repo': 'montri-th/administrativearea', 'commit': commit_of(ROOT), 'release': version_of(ROOT),
                   'files': 'data/index.json, data/frames/*.json', 'indexSha256': sources['frames']['indexSha256'],
                   'members': 'data/context/members.json'}
    sc_out = {'schema': LINK_SCHEMA, 'builtOn': today, 'rule': RULE, 'source': link_source,
              'units': {k: unit_names[k] for k in sorted(set(sc_links.values()))}, 'venues': dict(sorted(sc_links.items()))}
    cd_out = {'schema': LINK_SCHEMA, 'builtOn': today, 'rule': RULE, 'source': link_source,
              'units': {k: unit_names[k] for k in sorted(set(cd_links.values()))}, 'hoods': dict(sorted(cd_links.items()))}
    return members, sc_out, cd_out


def dump(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(',', ':'), sort_keys=False) + '\n'


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--shopping', required=True, help='a checkout of montri-th/shoppingcenter')
    ap.add_argument('--district', required=True, help='a checkout of montri-th/commercialdistrict')
    ap.add_argument('--write-demos', action='store_true', help='also write data/admin-units.json in both checkouts')
    ap.add_argument('--built-on', default='', help='YYYY-MM-DD (default today)')
    ap.add_argument('--check', action='store_true', help='compare with the files on disk, write nothing')
    args = ap.parse_args()
    members, sc_out, cd_out = build(args)
    targets = [(ROOT / 'data/context/members.json', members)]
    if args.write_demos or args.check:
        targets += [(Path(args.shopping) / 'data/admin-units.json', sc_out), (Path(args.district) / 'data/admin-units.json', cd_out)]
    bad = 0
    for path, obj in targets:
        text = dump(obj)
        if args.check:
            have = path.read_text(encoding='utf-8') if path.exists() else ''
            # builtOn and commits move with every run; compare the content that counts
            strip = lambda d: {k: v for k, v in d.items() if k not in ('builtOn', 'sources', 'source')}
            same = have and strip(json.loads(have)) == strip(json.loads(text))
            print(('same ' if same else 'DIFFERS ') + str(path))
            bad += 0 if same else 1
            continue
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding='utf-8')
        print(f'wrote {path} ({len(text.encode())} bytes)')
    s = members['stats']
    print('shopping', s['shopping'], '· district', s['district'])
    print('units with a member', len(members['units']), '· provinces', len(members['provinces']))
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
