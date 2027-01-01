#!/usr/bin/env python3
"""The neighbourhoods of every kind of business, data/market/zones/<dataset>.json (`citymeter-zones/1`): where its shops gather, what
stands there, what is about to change there, and the places that look the same and have none yet. DATA_METHOD.md §28.

usage: python3 -I scripts/build-zones.py --repos <folder map> --subdistricts <folder> --cache <folder outside the repository>
           [--names-en <file>] [--only a,b] [--out <folder>] [--check] [--report <file.json>]

The same clones, pins and cache as scripts/build-market.py, which runs first: the records of every demo are the ones it read, at
the commits of scripts/market/pins.json, and data/market/index.json, areas/ and homes/ are its files. The cache also holds the building
footprints the outlines follow (footprints/, CityMETER Building V4; scripts/market/outline.py). The main roads are the lines
CityMETER · Road publishes, the outlines and names of known neighbourhoods those of CityMETER · Commercial District.

Every figure is an observation from positions on one day. What stands near is never a cause.
"""
import argparse
import base64
import importlib.util
import json
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'scripts' / 'market'))

import numpy as np  # noqa: E402
import shapely  # noqa: E402
from scipy.spatial import cKDTree  # noqa: E402

import zones as Z  # noqa: E402
from buildings import Checked  # noqa: E402

SCHEMA = 'citymeter-zones/1'
M_LAT, M_LON = 110574.0, 111320.0
KINDS = ['apparel', 'bank', 'beautyclinic', 'beautystores', 'camera', 'carservice', 'cinematheatre', 'fitness', 'furniture', 'goldshops', 'grocery', 'hobbystores', 'hotel',
         'luxurybrands', 'marketfoodcourt', 'massagespa', 'nail', 'nonbank', 'office', 'pet', 'pharmacy', 'playground', 'restaurant', 'salonbarber', 'sportstores']
# the yardstick “any business there”: every kind of KINDS
BRAND = {'restaurant': 'c', 'hotel': None, 'office': None, 'marketfoodcourt': None, 'touristdestination': None, 'artsedutainment': None, 'condominium': None, 'housingestate': None, 'hospital': None}
# Kinds read beside the yardstick and never a part of it, so that one more changes no file of the others until a data round takes it in.
#   spot   the most rows one spot may hold: with more, the spot is a stand-in for an area (the middle of a district), not a place
#   one    one row a spot: several legal persons or registrations of one project
#   sorts  the sorts of record that are read; weigh = what a neighbourhood must hold together of the register's own measure
#   link, walk, least   for what lies wider than a street of shops; else read from the points as for every kind
#   own    what stands round it that is the kind itself, and so says nothing
#   called  a neighbourhood without a known name is called after its largest place
#   idle   what stands by half of them and says nothing of why a place of this kind is there: a school beside a temple
#   open   places that look the same and have none yet: for shops only
GUESTS = {
    'opticalshops': {'open': True},
    'touristdestination': {'spot': 4, 'own': 'sights', 'idle': ('school', 'hospital', 'factories', 'homes', 'offices')},
    'artsedutainment': {'spot': 4, 'waiting': True, 'idle': ('school', 'hospital', 'factories', 'homes')},
    'hospital': {'sorts': ('regional', 'private', 'public_other', 'community'), 'link': 600, 'walk': 1200, 'least': 2, 'weigh': 400, 'own': 'hospital', 'called': True, 'idle': ('school', 'sights', 'factories', 'homes')},
    'condominium': {'one': True},
    'housingestate': {'spot': 4, 'link': 500, 'walk': 2500, 'least': 8},
}
# Kinds whose register holds a small part of the trade: «none within 500 m» would say where nobody has written a shop down, so no openings are
# listed. Massage and spa: 1,702 places on the page, 15,946 licensed (Department of Health Service Support, 24 February 2026). Pets: 883 shops and
# clinics, 3,861 animal hospitals and clinics alone (Department of Livestock Development, as reported in September 2026). Nail salons: 314, no register.
THIN = {'massagespa', 'nail', 'pet'}
ORDER = KINDS + list(GUESTS)          # a kind's place here is the seed of its sample: add at the end
MANY = 10_000                      # a kind with more places than this needs five for a neighbourhood, five times as many eight, the others three
# what stands round a shop: flag → (within metres, words of the page are in js/shell/zones.js)
WITHIN = {'centre': 200, 'market': 300, 'station': 500, 'hospital': 400, 'university': 500, 'school': 400, 'sights': 300, 'road': 60}
HOTELS, HOTELS_M, OFFICES, OFFICES_M, WORKERS, WORKERS_M, HOMES_M = 10, 500, 2, 500, 1000, 1500, 1000
FLAGS = ['centre', 'market', 'station', 'hospital', 'university', 'school', 'sights', 'hotels', 'offices', 'factories', 'road', 'homes']
SURE_Z = 3.0
STEADY_AGES = 3000                 # a subdistrict with fewer registered people is read by its district
SOON_M, NEAR_M, OPEN_M = 1000, 300, 500


def need(ok, why):
    if not ok:
        sys.exit(f'STOP: {why}')


def dumps(o):
    return json.dumps(o, ensure_ascii=False, separators=(',', ':'), allow_nan=False)


def two(n):
    """An estimate as it is said: two leading figures from 100 on, tens under it."""
    if n < 10:
        return 0
    step = 10 ** max(1, int(np.floor(np.log10(n))) - 1)
    return int(round(n / step) * step)


GEO32 = '0123456789bcdefghjkmnpqrstuvwxyz'


def geohash(lon, lat, size=8):
    """The place in eight letters: a link to a neighbourhood keeps its place when the shops in it change."""
    lo, hi, out, bits, ch, even = [-180.0, -90.0], [180.0, 90.0], '', 0, 0, True
    while len(out) < size:
        i, v = (0, lon) if even else (1, lat)
        mid = (lo[i] + hi[i]) / 2
        ch = ch * 2 + (v >= mid)
        if v >= mid:
            lo[i] = mid
        else:
            hi[i] = mid
        even, bits = not even, bits + 1
        if bits == 5:
            out, bits, ch = out + GEO32[ch], 0, 0
    return out


def polyline(text):
    out, i, x, y = [], 0, 0, 0
    while i < len(text):
        d = []
        for _ in range(2):
            shift = value = 0
            while True:
                b = ord(text[i]) - 63
                i += 1
                value |= (b & 31) << shift
                shift += 5
                if b < 32:
                    break
            d.append(~(value >> 1) if value & 1 else value >> 1)
        y, x = y + d[0], x + d[1]
        out.append((x / 1e5, y / 1e5))
    return out


class Homes:
    """About how many people live within 1 km of a point: data/market/homes/ (js/shell/residents.js reads the same cells)."""

    def __init__(self, folder):
        self.folder, self.grid = folder, {}

    def of(self, p):
        if p not in self.grid:
            J = json.loads((self.folder / f'{p}.json').read_text(encoding='utf-8'))
            raw, vals, v, k = base64.b64decode(J['cells']), [], 0, 1
            for b in raw:
                v += (b & 127) * k
                if b & 128:
                    k *= 128
                else:
                    vals.append(v)
                    v, k = 0, 1
            nx, ny = J['size']
            g = np.zeros(nx * ny)
            at = np.cumsum(vals[0::2]) - 1
            g[at] = np.array(vals[1::2]) / (J.get('scale') or 1)
            g = g.reshape(ny, nx)
            kx = M_LON * np.cos(np.radians(J['origin'][1] + ny * J['step'][1] / 2))
            w, h = J['step'][0] * kx, J['step'][1] * M_LON
            r = int(np.ceil(HOMES_M / min(w, h))) + 1
            yy, xx = np.mgrid[-r:r + 1, -r:r + 1]
            weight = np.clip((HOMES_M - np.hypot(xx * w, yy * h)) / ((w + h) / 2) + 0.5, 0, 1)
            from scipy.signal import fftconvolve
            self.grid[p] = (J, np.maximum(0, fftconvolve(g, weight, mode='same')))
        return self.grid[p]

    def at(self, lon, lat, p):
        out = np.full(len(lon), np.nan)
        for code in np.unique(p):
            if not code or not (self.folder / f'{code}.json').exists():
                continue
            J, s = self.of(code)
            rows = np.flatnonzero(p == code)
            x = ((lon[rows] - J['origin'][0]) / J['step'][0]).astype(int)
            y = ((lat[rows] - J['origin'][1]) / J['step'][1]).astype(int)
            ok = (x >= 0) & (y >= 0) & (x < J['size'][0]) & (y < J['size'][1])
            out[rows[ok]] = s[y[ok], x[ok]]
        return out


class World:
    """Every located place of the family, what stands round it, and the areas it is in."""

    def __init__(self, a, cache):
        self.cache = cache
        spec = importlib.util.spec_from_file_location('build_market', ROOT / 'scripts' / 'build-market.py')
        self.B = B = importlib.util.module_from_spec(spec)
        sys.modules['build_market'] = B
        spec.loader.exec_module(B)
        from pack import Build
        a.built_on = B.PINS['builtOn']
        b = Build(a, cache, B)
        b.read()
        self.G, self.R, self.cfg, self.repos = b.G, b.R, B.CONFIG['datasets'], json.loads(Path(a.repos).read_text())
        self.market = ROOT / 'data' / 'market'
        self.names_en = Path(a.names_en) if a.names_en else None
        self.index = json.loads((self.market / 'index.json').read_text(encoding='utf-8'))
        subprocess.run(['node', str(ROOT / 'scripts/market/anchors.mjs'), '--src', str(cache / 'src'), '--out', str(cache / 'anchors.json')], check=True, capture_output=True)
        self.anchor = json.loads((cache / 'anchors.json').read_text(encoding='utf-8'))
        self.homes = Homes(self.market / 'homes')
        self.pieces()
        self.checked = Checked(self.show)
        self.T['venue'] = self.checked.complete(self.T['venue'], self.T['lon'], self.T['lat'])
        self.roads()
        self.hoods()
        self.flags()

    def pieces(self):
        """The points of every kind, in one table: kind, place, area, brand."""
        G, R = self.G, self.R
        cols = defaultdict(list)
        self.total, self.unplaced = {}, {}
        for k, name in enumerate(KINDS):
            c = R.raw[name]
            lon, lat = (np.array([np.nan if v is None else v for v in c[x]], dtype=float) for x in ('lon', 'lat'))
            inside = R.point[name] >= 0                       # a point inside the province its record states
            keep = c['on'] & np.isfinite(lon) & np.isfinite(lat) & np.array([not h for h in c['held']]) & inside
            rows = np.flatnonzero(keep)
            col = BRAND.get(name, 'a')
            cols['kind'].append(np.full(len(rows), k))
            cols['lon'].append(lon[rows])
            cols['lat'].append(lat[rows])
            cols['sub'].append(R.point[name][rows])
            cols['brand'].append(np.array([str(c[col][i] or '').strip() if col else '' for i in rows], dtype=object))
            # the centre it stands in, or its own id where the demo checks its buildings by it (a hotel, a market)
            own = 'id' if name in ('hotel', 'marketfoodcourt') else 'b'
            cols['venue'].append(np.array([v if v.startswith(('SC-', 'HT-')) else '' for v in (str(c[own][i] or '') for i in rows)], dtype=object))
            self.total[name] = int(c['on'].sum())
            d = R.at[name][1]
            loose = c['on'] & ~keep
            self.unplaced[name] = Counter(int(x) for x in d[loose])          # by district (−1: not stated)
        T = {k: np.concatenate(v) for k, v in cols.items()}
        T['xyz'] = Z.sphere(T['lon'], T['lat'])
        T['d'] = G.d_of[T['sub']]
        T['p'] = np.array([self.code(i) for i in range(G.n)], dtype=object)[T['sub']]
        self.T, self.base = T, len(T['kind'])

    def code(self, i):
        return self.G.addr[i].split('/')[0] if i else ''

    def show(self, name, path):
        pin = self.B.PINS['demos'][name]
        r = subprocess.run(['git', '-C', self.repos[pin.get('inside', name)], 'show', f"{pin['commit']}:{path}"], capture_output=True)
        need(r.returncode == 0, f'{name}: {path} is not in the pinned commit')
        return json.loads(r.stdout)

    def roads(self):
        """Points every 25 m along the main roads CityMETER · Road draws: national and rural highways, and OpenStreetMap's motorways to
        secondary roads; and along every road with a name there, for names."""
        def walk(line, out, tag=None, tags=None):
            for (x0, y0), (x1, y1) in zip(line, line[1:]):
                n = max(1, int(np.hypot((x1 - x0) * M_LON * np.cos(np.radians(y0)), (y1 - y0) * M_LAT) // 25))
                for j in range(n):
                    out.append((x0 + (x1 - x0) * j / n, y0 + (y1 - y0) * j / n))
                    if tags is not None:
                        tags.append(tag)
        main, named, tags, names = [], [], [], []
        for f in ('doh', 'drr'):
            for row in self.show('road', f'data/lines-{f}.json')['rows']:
                for part in row[1]:
                    walk(polyline(part), main)
        for way, cls, th, en, text in self.show('road', 'data/lines-osm.json')['rows']:
            line = polyline(text)
            if cls <= 3:
                walk(line, main)
            if th and cls >= 1:
                names.append((th, en))
                walk(line, named, len(names) - 1, tags)
        main, named = np.array(main), np.array(named)
        self.main = cKDTree(Z.sphere(main[:, 0], main[:, 1]))
        self.named, self.named_at, self.road_names = cKDTree(Z.sphere(named[:, 0], named[:, 1])), np.array(tags), names

    def hoods(self):
        J = self.show('commercialdistrict', 'data/boundaries.geojson')
        N = {r['id']: r['name'] for r in self.show('commercialdistrict', 'data/neighborhoods.json')['rows']}
        E = json.loads(self.names_en.read_text(encoding='utf-8')) if self.names_en else {}
        E = E.get('names', E)
        self.hood, shapes = [], []
        for f in J['features']:
            i = f['properties'].get('id') or f.get('id')
            en = E.get(i)
            self.hood.append((i, N.get(i) or f['properties'].get('name'), en if isinstance(en, str) else (en or {}).get('en', '') if en else ''))
            shapes.append(shapely.geometry.shape(f['geometry']))
        self.hood_shape = shapely.STRtree(shapes)
        self.hood_shapes = shapes

    def flags(self):
        """What stands round every place of the yardstick; `ring` keeps the trees, so that a kind read beside it is read alike."""
        T = self.T
        tree = lambda rows: cKDTree(Z.sphere(np.array([r[3] for r in rows]), np.array([r[4] for r in rows])))
        self.tree = {k: tree(v) for k, v in self.anchor.items()}
        def located(name, least=None):
            c = self.R.raw[name]
            lon, lat = (np.array([np.nan if v is None else v for v in c[x]], dtype=float) for x in ('lon', 'lat'))
            w = np.array([0 if v is None else v for v in c['w']], dtype=float)
            ok = c['on'] & np.isfinite(lon) & (w >= least if least is not None else True)
            return Z.sphere(lon[ok], lat[ok]), w[ok]
        fx, fw = located('factory', 1)
        self.ring = {'school': cKDTree(located('school', 1000)[0]), 'sights': cKDTree(located('touristdestination')[0]), 'hotels': cKDTree(T['xyz'][T['kind'] == KINDS.index('hotel')]),
                     'offices': cKDTree(T['xyz'][T['kind'] == KINDS.index('office')]), 'factories': (cKDTree(fx), fw)}
        T['people'] = self.homes.at(T['lon'], T['lat'], T['p'].astype(str))
        self.homes_least = int(np.nanpercentile(T['people'], 75) // 1000 * 1000)
        self.F = self.around(T['xyz'], T['people'])
        self.every = cKDTree(T['xyz'])

    def around(self, xyz, people):
        near = lambda t, m: np.isfinite(t.query(xyz, distance_upper_bound=m)[0])
        F, R = {f: near(self.tree[f], WITHIN[f]) for f in ('centre', 'market', 'station', 'hospital', 'university')}, self.ring
        F['school'], F['sights'] = near(R['school'], WITHIN['school']), near(R['sights'], WITHIN['sights'])
        F['hotels'] = R['hotels'].query_ball_point(xyz, HOTELS_M, return_length=True) >= HOTELS
        F['offices'] = R['offices'].query_ball_point(xyz, OFFICES_M, return_length=True) >= OFFICES
        ft, fw = R['factories']
        F['factories'] = np.array([fw[js].sum() if js else 0 for js in ft.query_ball_point(xyz, WORKERS_M)]) >= WORKERS
        F['road'] = near(self.main, WITHIN['road'])
        F['homes'] = np.nan_to_num(people) >= self.homes_least
        return np.column_stack([F[f] for f in FLAGS])

    def guest(self, name):
        """This world with the places of one more kind behind those of the yardstick (`base` of them): its number is the last."""
        from copy import copy
        g, c = GUESTS[name], self.R.raw[name]
        lon, lat = (np.array([np.nan if v is None else v for v in c[x]], dtype=float) for x in ('lon', 'lat'))
        on = c['on'] & (np.isin(c['kind'], g['sorts']) if 'sorts' in g else True)
        there = on & np.isfinite(lon) & np.isfinite(lat) & (np.array([not h or bool(g.get('waiting')) for h in c['held']]))
        sub = np.array(self.R.point[name])
        if g.get('waiting'):                                 # a point that waits for a check is drawn by its demo, and read here for where it lies
            miss = np.flatnonzero(there & (sub < 0))
            sub[miss] = self.G.subdistrict_at(lon[miss], lat[miss], np.asarray(self.R.at[name][0])[miss])
        there &= sub >= 0
        rows = np.flatnonzero(there)
        spots = [(round(lon[i], 5), round(lat[i], 5)) for i in rows]
        many, first = Counter(spots), {}
        for i, q in zip(rows, spots):
            first.setdefault(q, i)
        rows = np.array([i for i, q in zip(rows, spots) if many[q] <= g.get('spot', 10 ** 9) and (first[q] == i or not g.get('one'))], dtype=int)
        W, T, n = copy(self), self.T, len(rows)
        lead = {'touristdestination': 'tourism', 'artsedutainment': 'arts-edutainment', 'hospital': 'hospitals', 'condominium': 'records'}.get(name)
        called = {}
        if lead:
            J = self.show(name, f'data/{lead}.json')['cols']
            called = dict(zip(J['key'] if 'key' in J else J['id'], zip(J['name'], J.get('nameEn') or [''] * len(J['name']))))
        col = BRAND.get(name, 'a')
        more = {'kind': np.full(n, len(KINDS)), 'lon': lon[rows], 'lat': lat[rows], 'sub': sub[rows].astype(T['sub'].dtype), 'brand': np.array([str(c[col][i] or '').strip() if col else '' for i in rows], dtype=object),
                'venue': np.array([v if v.startswith('SC-') else '' for v in (str(c['b'][i] or '') for i in rows)] if col else [''] * n, dtype=object)}
        more['xyz'], more['d'] = Z.sphere(more['lon'], more['lat']), self.G.d_of[more['sub']]
        more['p'] = np.array([self.code(i) for i in range(self.G.n)], dtype=object)[more['sub']]
        more['people'] = self.homes.at(more['lon'], more['lat'], more['p'].astype(str))
        W.T = {k: np.concatenate([T[k], more[k]]) for k in more}
        F = self.around(more['xyz'], more['people'])
        if 'own' in g:
            F[:, FLAGS.index(g['own'])] = False
        W.F, W.base, W.own = np.vstack([self.F, F]), self.base, g.get('own')
        W.weight = np.concatenate([np.zeros(self.base), np.array([0 if c['w'][i] is None else c['w'][i] for i in rows], dtype=float)])
        W.called = [None] * self.base + [called.get(c['id'][i]) for i in rows]
        W.total, W.unplaced = {**self.total, name: int(on.sum())}, {**self.unplaced, name: Counter(int(x) for x in self.R.at[name][1][on & ~there])}
        W.left_out = {'standIns': int(sum(v for q, v in many.items() if v > g.get('spot', 10 ** 9))), 'sameSpot': int(sum(v - 1 for v in many.values())) if g.get('one') else 0, 'waiting': int(sum(1 for i in rows if c['held'][i]))}
        return W


def likes(W, k):
    """What stands round this kind's places more, or less, often than round any business place of the same district."""
    T, F = W.T, W.F
    mine = np.flatnonzero(T['kind'] == k)
    n = len(mine)
    n0 = W.base
    size = np.bincount(T['d'][:n0], minlength=W.G.n)
    out = []
    for j, f in enumerate(FLAGS):
        if f == getattr(W, 'own', None):
            continue
        rate = np.bincount(T['d'][:n0], weights=F[:n0, j], minlength=W.G.n) / np.maximum(size, 1)
        use = mine[size[T['d'][mine]] >= 20]
        if len(use) < 30:
            continue
        seen, expected = F[use, j].mean(), rate[T['d'][use]].mean()
        z = (seen - expected) / np.sqrt(max(expected * (1 - expected), 1e-9) / len(use))
        out.append([f, round(float(seen), 3), round(float(expected), 3), round(float(seen / expected), 2) if expected > 0 else None, int(len(use)), int(abs(z) >= SURE_Z and seen >= 0.05)])
    return sorted(out, key=lambda r: -(r[3] or 0)), n


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--repos', required=True)
    ap.add_argument('--subdistricts', required=True)
    ap.add_argument('--cache', required=True)
    ap.add_argument('--names-en', default='', help='data/neighbourhood-names-en.json of CityMETER · Commercial District: the English names of its neighbourhoods')
    ap.add_argument('--only', default='')
    ap.add_argument('--out', default=str(ROOT / 'data' / 'market' / 'zones'))
    ap.add_argument('--check', action='store_true')
    ap.add_argument('--report')
    a = ap.parse_args()
    cache = Path(a.cache)
    need(ROOT not in cache.resolve().parents, 'the cache must stay outside the repository')
    need((cache / 'footprints').is_dir(), 'the footprints of the buildings are missing: <cache>/footprints/<x>_<y>.npz (scripts/market/outline.py says how they are written)')
    from zone_pack import build
    W = World(a, cache)
    only = [x for x in a.only.split(',') if x] or KINDS + list(GUESTS)
    files, report = build(W, only, sys.modules[__name__])
    if a.report:
        Path(a.report).write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding='utf-8')
    out = Path(a.out)
    if a.check:
        bad = [k for k, v in files.items() if not (out / k).exists() or (out / k).read_text(encoding='utf-8') != v]
        print('check', 'differs: ' + ', '.join(bad) if bad else 'same bytes', len(files), 'files')
        sys.exit(1 if bad else 0)
    out.mkdir(parents=True, exist_ok=True)
    for k, v in files.items():
        (out / k).write_text(v, encoding='utf-8')
    print(len(files), 'files', sum(len(v.encode()) for v in files.values()), 'bytes')


if __name__ == '__main__':
    main()
