#!/usr/bin/env python3
"""The family's market layer, data/market/ (`citymeter-market/1`): who is in every area of the country, what the prices there
say, how many places of each of the 48 demos stand in it, which areas are alike, and the forecast of its people.

usage: python3 -I scripts/build-market.py --repos <folder map> --subdistricts <folder> --cache <folder outside the repository>
           [--out <folder>] [--check] [--parity <file.md>] [--report <file.json>] [--built-on YYYY-MM-DD]

  --repos         a JSON file {"<demo>": "<clone>"}: the clones of the sibling demos. Each is read at the commit pinned in
                  scripts/market/pins.json (git archive), never from its working files.
  --subdistricts  the folder of the family's subdistrict files (`citymeter-subdistricts/1`), its commit pinned there too.
  --cache         where the pinned files and the tables of records are kept between runs: never inside the repository.
  --check         build again in memory and compare every byte with data/market/.
  --parity        write the table of every dataset against its own demo, and of every figure with its source, date and
                  boundary (Markdown); --report writes what the build saw of co-location and sizes (JSON). Both are
                  reading matter for a person and stay outside the repository.

Method: DATA_METHOD.md §22. Every figure comes from data a demo publishes, read with that demo's own code and its own
default filter (scripts/market/records.mjs), so it equals what the demo shows; the acceptance figures below stop the build
when they do not match. A value that is missing stays missing, never 0.
"""
import argparse
import hashlib
import json
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'scripts' / 'market'))

import numpy as np  # noqa: E402

from gazetteer import Gazetteer  # noqa: E402
import signals as S  # noqa: E402

SCHEMA = 'citymeter-market/1'
HERE = ROOT / 'scripts' / 'market'
CONFIG = json.loads((HERE / 'datasets.json').read_text(encoding='utf-8'))
PINS = json.loads((HERE / 'pins.json').read_text(encoding='utf-8'))
IDS = list(CONFIG['datasets'])
# Acceptance: the people of the country and of Khon Kaen as the Population page shows them — the latest month (total, 0–14,
# 15–59, 60+), December 2561 (2018) and the projection of December 2573 (low, mid, high, then the three age groups).
ACCEPT = {
    'TH': {'now': [65627487, 8822785, 41063922, 14535580], '2018': [66413975, 11153397, 42996625, 10666803], 'pf': [62681007, 63261120, 63852070, 7185896, 39613552, 16461671]},
    'KKN': {'now': [1759168, 223212, 1119178, 408363], '2018': [1805895, 287838, 1205112, 299639], 'pf': [1685151, 1700747, 1716634, 177052, 1055169, 468526]},
}
LIMITS = {'index.json': 400_000, 'areas/': 380_000, 'points/': 1_500_000}


def stop(why):
    sys.exit(f'STOP: {why}')


def need(ok, why):
    if not ok:
        stop(why)


def dumps(o):
    return json.dumps(o, ensure_ascii=False, separators=(',', ':'), allow_nan=False)


# ---------- the pinned files ----------
class Pinned:
    """Files of the sibling demos at their pinned commits, unpacked once into the cache and hashed for index.json.sources."""

    def __init__(self, repos, cache):
        self.repos, self.src = repos, cache / 'src'

    def folder(self, demo):
        pin = PINS['demos'][demo]
        out = self.src / demo
        stamp = out / '.commit'
        if not stamp.exists() or stamp.read_text() != pin['commit']:
            clone = self.repos.get(pin.get('inside', demo))
            need(clone, f'--repos names no clone of {demo}')
            subprocess.run(['rm', '-rf', str(out)], check=True)
            out.mkdir(parents=True)
            paths = [p if p.startswith(':(') else pin.get('path', '') + p for p in pin['files']]
            tar = subprocess.run(['git', '-C', clone, 'archive', '--format=tar', pin['commit'], *paths], capture_output=True)
            need(tar.returncode == 0, f"{demo}: {tar.stderr.decode()[:200]}")
            strip = ['--strip-components', str(pin['path'].count('/'))] if pin.get('path') else []
            subprocess.run(['tar', '-x', '-C', str(out), *strip], input=tar.stdout, check=True)
            stamp.write_text(pin['commit'])
        return out

    def read(self, demo, name):
        return (self.folder(demo) / name).read_bytes()

    def json(self, demo, name):
        return json.loads(self.read(demo, name))

    def digests(self, demo):
        """{data file: SHA-256} of everything the build reads of a demo; a folder is one digest over its names and files."""
        out, at = {}, self.folder(demo)
        for name in PINS['demos'][demo]['files']:
            if name.startswith(':(glob)'):                     # every file the pattern names, as one digest
                h = hashlib.sha256()
                for f in sorted(at.glob(name[7:])):
                    h.update(f.name.encode() + hashlib.sha256(f.read_bytes()).digest())
                out[name[7:]] = h.hexdigest()
                continue
            if not name.startswith('data'):
                continue
            if (at / name).is_dir():
                h = hashlib.sha256()
                for f in sorted((at / name).rglob('*')):
                    if f.is_file():
                        h.update(str(f.relative_to(at)).encode() + hashlib.sha256(f.read_bytes()).digest())
                out[name + '/'] = h.hexdigest()
            else:
                out[name] = hashlib.sha256((at / name).read_bytes()).hexdigest()
        return out


def node(script, *args):
    r = subprocess.run(['node', str(HERE / script), *map(str, args)], capture_output=True, text=True)
    if r.returncode:
        stop(f'{script}: {(r.stderr or r.stdout)[-900:]}')
    return r.stdout


# ---------- people ----------
BANDS = [(0, 1), (1, 2), (2, 3), (3, 4), (4, 5), (5, 7), (7, 9), (9, 12), (12, 14), (14, 21)]
PAST = ['2013-12', '2018-12', '2021-12']


def people(G, pinned, forecast):
    """p (latest month), pt (December 2013, 2018, 2021 and the latest month) and pf (December 2030) of every area.

    The age groups of a past December are the Population page's own (forecast.json `past`): on today's areas, with the rows
    production lacks read from the register's own files. Where they are not those of production's snapshot, that snapshot's
    total counts other people, so it is left out (null)."""
    index = pinned.json('population', 'data/subdistricts/TH.json')
    snaps = index['snapshots']
    at = [snaps.index(m) for m in PAST] + [len(snaps) - 1]
    pyr = {'TH': index['areas']['TH']}
    for code in G.codes:
        pyr.update(pinned.json('population', f'data/subdistricts/{code}.json')['areas'])
    whole = lambda x, a, b: int(sum(x[a:b]) + sum(x[21 + a:21 + b]))
    P, PT, PF = [], [], []
    ages = np.full((G.n, 3), np.nan)
    for i, a in enumerate(G.addr):
        r = pyr.get(a)
        need(r, f'{a}: no people in the Population demo')
        now, out = r['pyr'][-1], r['out'][-1]
        if now is None:
            P.append(None)
        else:
            P.append([int(sum(now) + out), *[whole(now, x, y) for x, y in BANDS], int(sum(now[21 + 3:21 + 12]))])
            ages[i] = [whole(now, 0, 3), whole(now, 3, 12), whole(now, 12, 21)]
        split = lambda x: None if x is None else [whole(x, 0, 3), whole(x, 3, 12), whole(x, 12, 21)]
        parts = [forecast['past'][a][m[:4]] for m in PAST] + [split(now)]
        total = [None if r['pyr'][k] is None or parts[j] != split(r['pyr'][k]) else int(sum(r['pyr'][k]) + r['out'][k]) for j, k in enumerate(at)]
        need(all(parts[j] == split(r['pyr'][k]) for j, k in enumerate(at) if j), f'{a}: a December after 2013 is not the one the Population page counts')
        PT.append({'y': [*(int(m[:4]) for m in PAST), int(snaps[-1][:4])], 't': total, **{f'y{g}': [None if x is None else x[g] for x in parts] for g in range(3)}})
        f = forecast['areas'].get(a)
        PF.append(None if not f else {'y': int(forecast['year'][:4]), 't': [f[1], f[0], f[2]], 'y0': f[3], 'y1': f[4], 'y2': f[5]})
    return P, PT, PF, ages, snaps[-1]


# ---------- records ----------
class Records:
    def __init__(self, G, cache, pinned):
        self.G, self.raw, self.at, self.demo, self.meta, self.point = G, {}, {}, {}, {}, {}
        folder = cache / 'records'
        for d in IDS:
            if d == 'population':
                continue
            o = json.loads((folder / f'{d}.json').read_text(encoding='utf-8'))
            c = o['cols']
            p, dd, s, point, stated = G.place(c)
            if o.get('subBy') == 'code':       # the page stands a record in a subdistrict by its own code alone, never by its point
                s = np.where(s == np.array([G.s_index.get(x, -2) if x else -2 for x in c['s']]), s, -1)
            if 'D' in o['demo']:
                # A demo that places its own records in districts has decided for every one of them: a record it leaves
                # without a district stays without. Restaurants is the one that has no frames outside its seven provinces:
                # there its chain outlets stand where their points are.
                lost = stated < 0
                if d == 'restaurant':
                    lost &= np.isin(p, [G.p_index[x] for x in o['covered']])
                dd[lost], s[lost] = -1, -1
            if d == 'factory':       # the register names the subdistrict of a factory: an exact name in its own district
                for i, name in enumerate(c['b']):
                    hit = G.sub_names.get((int(dd[i]), str(name or '').strip())) if dd[i] > 0 else None
                    if hit and len(hit) == 1:
                        s[i] = hit[0]
            self.raw[d], self.demo[d] = c, o['demo']
            self.meta[d] = {k: v for k, v in o.items() if k not in ('cols', 'demo')}
            self.at[d] = (p, dd, s)
            self.point[d] = point          # the subdistrict of the record's own province its point stands in, −1: in none
            self.raw[d]['on'] = np.array(c['on']) == 1

    def on(self, d):
        o = self.raw[d]['on']
        return tuple(x[o] for x in self.at[d])


def counts(G, R):
    """c: every dataset and its kinds, by area; `loose`: how many of an area's records stand in none of the areas below it."""
    add = S.Sums(G.n).add
    C, K, loose, placed = {}, {}, {}, {}
    for d in IDS:
        if d == 'population':
            continue
        if d == 'company':          # the demo publishes its counts by area, with the rows that name no subdistrict beside them
            v = np.zeros(G.n)
            demo = R.demo[d]
            v[0] = demo['TH']
            for code, n in demo['P'].items():
                v[G.p_index[code]] = n
            for code, n in demo['D'].items():
                v[G.d_index[code]] = n
            for code, n in demo['S'].items():
                v[G.s_index[code]] = n
            C[d] = v
            K[d] = {}
        else:
            on = R.raw[d]['on']
            at = R.on(d)
            v = add(at)
            v[0] = R.demo[d]['TH']
            C[d] = v
            kinds = np.array([k or '' for k in R.raw[d]['kind']])[on]
            K[d] = {}
            for k, words in CONFIG['datasets'][d].get('kinds', {}).items():
                of = words.get('of', [k])
                pick = np.array([v == 'register' for v in R.raw[d]['b']])[on] if of == ['#register'] else np.isin(kinds, of)
                kv = add(tuple(x[pick] for x in at))
                kv[0] = pick.sum()
                K[d][k] = kv
        inP, inD, inS = C[d][G.P].sum(), C[d][G.D].sum(), C[d][G.S].sum()
        placed[d] = [round(float(inD / inP), 4) if inP else 0.0, round(float(inS / inP), 4) if inP else 0.0]
        L = np.zeros(G.n)
        L[G.P] = C[d][G.P] - np.bincount(G.p_of[G.D], weights=C[d][G.D], minlength=78)[1:78]
        below = np.bincount(G.d_of[G.S], weights=C[d][G.S], minlength=G.n)
        L[G.D] = C[d][G.D] - below[G.D]
        loose[d] = L
    return C, K, loose, placed


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--repos', required=True)
    ap.add_argument('--subdistricts', required=True)
    ap.add_argument('--cache', required=True)
    ap.add_argument('--out', default=str(ROOT / 'data' / 'market'))
    ap.add_argument('--built-on', default=PINS['builtOn'])
    ap.add_argument('--check', action='store_true')
    ap.add_argument('--parity', help='write the table of checks (Markdown) to this file')
    ap.add_argument('--report', help='write what the build saw (JSON: similar areas, co-location, sizes) to this file, outside the repository')
    a = ap.parse_args()
    cache = Path(a.cache)
    need(ROOT not in cache.resolve().parents, 'the cache must stay outside the repository')
    from pack import build          # the rest of the pipeline
    files = build(a, cache, sys.modules[__name__])
    out = Path(a.out)
    if a.check:
        have = {str(f.relative_to(out)) for f in out.rglob('*.json')}
        bad = sorted([k for k, v in files.items() if not (out / k).exists() or (out / k).read_text(encoding='utf-8') != v] + sorted(have - set(files)))
        print('check', 'differs: ' + ', '.join(bad[:12]) if bad else 'same bytes', len(files), 'files')
        sys.exit(1 if bad else 0)
    for k, v in files.items():
        (out / k).parent.mkdir(parents=True, exist_ok=True)
        (out / k).write_text(v, encoding='utf-8')
    size = sum(len(v.encode()) for v in files.values())
    print(len(files), 'files', size, 'bytes')


if __name__ == '__main__':
    main()
