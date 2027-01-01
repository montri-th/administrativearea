#!/usr/bin/env python3
"""Where factories of one value chain, and new companies of one line of business, stand together: data/market/clusters/<dataset>.json
(`citymeter-clusters/1`). DATA_METHOD.md §30.

usage: python3 -I scripts/build-clusters.py --repos <folder map> --subdistricts <folder> --cache <folder outside the repository>
           [--only factory,company] [--out <folder>] [--check]

The same clones, pins and cache as scripts/build-zones.py. A factory's chain and stage come from scripts/market/chains.json; a company's line
of business is the section of its registered objective, counted by CityMETER · Company (`data/industry/`).
"""
import argparse
import importlib.util
import json
import sys
from collections import Counter
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'scripts' / 'market'))
spec = importlib.util.spec_from_file_location('build_zones', ROOT / 'scripts' / 'build-zones.py')
B = importlib.util.module_from_spec(spec)
sys.modules['build_zones'] = B
spec.loader.exec_module(B)

import clusters as C  # noqa: E402
import zone_pack as P  # noqa: E402
from zone_english import NAMES  # noqa: E402

SCHEMA = 'citymeter-clusters/1'
STAGES = ['raw', 'material', 'part', 'final', 'service']
FIELDS = ['id', 'province', 'district', 'subdistrict', 'name', 'nameEn', 'lon', 'lat', 'group', 'n', 'size', 'lift', 'share', 'stages', 'largest', 'beside', 'estates', 'people', 'change', 'years', 'km2', 'areas', 'ring']
RULE = {'factory': {'nearM': 6000, 'nearFarmM': 12000, 'lift': 1.5, 'least': 8, 'mostM': 15000, 'mostFarmM': 30000},
        'company': {'nearM': 3500, 'lift': 1.35, 'least': 20, 'mostM': 8000}}
# the lines of business of the Company page (TSIC 2552 sections), left out: too few, or everywhere where people live
SECTIONS = {'C': ['การผลิต', 'Manufacturing'], 'F': ['ก่อสร้าง', 'Construction'], 'G': ['ขายส่ง ขายปลีก และซ่อมยานยนต์', 'Wholesale, retail and vehicle repair'], 'H': ['ขนส่งและคลังสินค้า', 'Transport and storage'],
            'I': ['ที่พักและบริการอาหาร', 'Accommodation and food service'], 'J': ['ข้อมูลข่าวสารและการสื่อสาร', 'Information and communication'], 'K': ['การเงินและการประกันภัย', 'Finance and insurance'], 'L': ['อสังหาริมทรัพย์', 'Real estate'],
            'M': ['วิชาชีพ วิทยาศาสตร์ และวิชาการ', 'Professional, scientific and technical'], 'N': ['บริหารและบริการสนับสนุน', 'Administrative and support services'], 'P': ['การศึกษา', 'Education'], 'Q': ['สุขภาพและสังคมสงเคราะห์', 'Health and social work'],
            'R': ['ศิลปะ บันเทิง และนันทนาการ', 'Arts, entertainment and recreation'], 'S': ['บริการอื่น', 'Other services']}


def row(W, E, q, v, group, taken):
    """What a cluster of either kind says of its place: name, middle, people and where the people of all its subdistricts are heading."""
    G, s0 = W.G, E.s0
    lead = s0 + int(q[0])
    w = v[q] / v[q].sum()
    lon, lat = (float((f(C.shapely.centroid(E.geoms[q])) * w).sum()) for f in (C.shapely.get_x, C.shapely.get_y))
    th, en = C.called(E, q, v, taken.setdefault(group, set()))
    people = sum(registered(W, s0 + int(i)) or 0 for i in q)
    return {'province': W.code(lead), 'district': G.addr[int(G.d_of[lead])].split('/')[-1], 'subdistrict': G.addr[lead].split('/')[-1], 'name': th, 'nameEn': en, 'lon': round(lon, 5), 'lat': round(lat, 5), 'group': group,
            'people': B.two(people), 'change': heading(W, [s0 + int(i) for i in q]), 'km2': round(float(sum(G.km2[s0 + int(i)] for i in q)), 0), 'areas': [G.addr[s0 + int(i)].split('/')[-1] for i in q], 'ring': C.outline(E, q, P.encode)}


def area(W, i):
    p = W.code(i)
    if p not in W.areas:
        W.areas[p] = json.loads((W.market / 'areas' / f'{p}.json').read_text(encoding='utf-8'))['areas']
    return W.areas[p].get(W.G.addr[i]) or {}


def registered(W, i):
    r = area(W, i)
    return r['pt']['t'][3] if r.get('pt') else None


def heading(W, subs):
    """['C', percent since December 2018, percent to December 2030] of the registered people of all its subdistricts together, each
    figure over the subdistricts that have both its dates, when they hold nine tenths of the people. The second is the middle of the
    projection."""
    rows = [area(W, i) for i in subs]
    now = [(r.get('pt') or {}).get('t', [None] * 4)[3] or 0 for r in rows]
    def over(pairs):
        a, b, held = (sum(x) for x in zip(*pairs)) if pairs else (0, 0, 0)
        return round((b / a - 1) * 100, 1) if a and held >= .9 * sum(now) else None
    past = over([(r['pt']['t'][1], n, n) for r, n in zip(rows, now) if n and r['pt']['t'][1]])
    ahead = over([(n, r['pf']['t'][1], n) for r, n in zip(rows, now) if n and (r.get('pf') or {}).get('t')])
    return ['C', past, ahead] if past is not None and abs(past) <= P.STEADY else None


def finish(rows):
    """Ids by place, as for a neighbourhood: two clusters of different lines on one spot are told apart by a step of a cell."""
    seen, out = set(), []
    for r in rows:
        lat = r['lat']
        while (i := 'Z' + B.geohash(r['lon'], lat)) in seen:
            lat += 0.0002
        seen.add(i)
        out.append([{**r, 'id': i, 'lat': round(lat, 5)}.get(k) for k in FIELDS])
    return out


def factory(W, E):
    T = json.loads((ROOT / 'scripts/market/chains.json').read_text(encoding='utf-8'))
    J = W.show('factory', 'data/factories.json')
    c, code, rule = J['cols'], [t['code'] for t in J['types']], RULE['factory']
    sub = np.asarray(W.R.at['factory'][2]) - E.s0
    of = [T['types'].get(code[t]) or T['factories'].get(k) or ['', ''] for t, k in zip(c['type'], c['key'])]
    chain, stage = (np.array([x[i] for x in of], dtype=object) for i in (0, 1))
    workers = np.array([x or 0 for x in c['workers']], dtype=float)
    use = (np.array(c['dup']) == 0) & (np.array(c['off']) == 0) & (sub >= 0)
    every = np.bincount(sub[use], minlength=E.n).astype(float)
    rows, taken, groups, inside = [], {}, [], np.zeros(len(chain), dtype=bool)
    est = [r for r in W.anchor['estate']]
    at = C.shapely.STRtree(E.geoms).query(C.shapely.points([r[3] for r in est], [r[4] for r in est]), predicate='within')
    estate = {}
    for i, g in zip(*at):
        name, en = est[i][1:3]
        estate.setdefault(int(g), []).append([name, en or NAMES.get(name, '')])
    for x in T['chains']:
        m = use & (chain == x)
        v, farm = np.bincount(sub[m], minlength=E.n).astype(float), x in T['farm']
        got = C.grow(E, v, every, rule['nearFarmM' if farm else 'nearM'], rule['lift'], rule['least'], rule['mostFarmM' if farm else 'mostM'])
        for q in got:
            here = np.isin(sub, q) & use
            f = np.flatnonzero(here & (chain == x))
            inside[f] = True
            st, near = Counter(stage[f]), Counter(chain[here & (chain != x)])
            p = {y: (chain[use] == y).mean() for y in near}
            firms = {}
            for i in f:
                if not c['person'][i] and c['name'][i]:          # a company with a name: never a private person, never a blank
                    e = firms.setdefault(c['name'][i], [0, 0])
                    e[0] += int(workers[i])
                    e[1] += 1
            big = sorted(firms.items(), key=lambda e: (-e[1][0], e[0]))[:3]
            rows.append({**row(W, E, q, v, x, taken), 'n': len(f), 'size': int(workers[f].sum()), 'lift': round(float(len(f) / max(1e-9, every[q].sum() * m.sum() / use.sum())), 1), 'share': round(float(100 * len(f) / m.sum()), 1),
                         'stages': [st.get(s, 0) for s in STAGES], 'largest': [[name, w, k] for name, (w, k) in big if w],
                         'beside': [[y, n] for y, n in sorted(near.items(), key=lambda e: -e[1] / max(1e-9, p[e[0]])) if y in T['chains'] and n >= 5][:4], 'estates': [e for i in q for e in estate.get(int(i), [])][:6]})
        groups.append({'id': x, 'th': T['chains'][x][0], 'en': T['chains'][x][1], 'n': int(m.sum()), 'size': int(workers[m].sum()), 'clusters': len(got), 'inside': int(inside[m].sum()), 'stages': [int(sum(stage[m] == s)) for s in STAGES], 'farm': farm})
    rows.sort(key=lambda r: (-r['size'], -r['n'], r['name']))
    cfg = W.index['datasets']['factory']
    return {'schema': SCHEMA, 'dataset': 'factory', 'builtOn': W.index['builtOn'], 'asOf': cfg.get('asOf'), 'counted': int(use.sum()), 'read': int(sum(use & np.isin(chain, list(T['chains'])))), 'inside': int(inside.sum()),
            'rule': rule, 'stages': [[s, *T['stages'][s]] for s in STAGES], 'groups': groups, 'note': [T['note']['th'], T['note']['en']], 'apart': [T['apart']['th'], T['apart']['en']], 'fields': FIELDS, 'clusters': finish(rows)}


def company(W, E):
    rule, code, reg, years, last = RULE['company'], {W.G.addr[E.s0 + i].split('/')[-1]: i for i in range(E.n)}, {}, None, ''
    for p in sorted({W.code(E.s0 + i) for i in range(E.n)}):
        J = W.show('company', f'data/industry/{p}.json')
        years, last = J['years'], J['partial']
        for s, lines in J['s'].items():
            for r in lines:
                reg.setdefault(J['sections'][r[0]], np.zeros((E.n, len(years))))[code[s]] += r[1:1 + len(years)]
    every = sum(m.sum(1) for m in reg.values())
    rows, taken, groups, total = [], {}, [], 0
    for x, (th, en) in SECTIONS.items():
        v = reg[x].sum(1)
        got = C.grow(E, v, every, rule['nearM'], rule['lift'], rule['least'], rule['mostM'])
        for q in got:
            n = v[q].sum()
            near = {y: m[q].sum() for y, m in reg.items() if y in SECTIONS and y != x}
            rows.append({**row(W, E, q, v, x, taken), 'n': int(n), 'size': None, 'lift': round(float(n / max(1e-9, every[q].sum() * v.sum() / every.sum())), 1), 'share': round(float(100 * n / v.sum()), 1), 'stages': None, 'largest': [],
                         'beside': [[y, int(c)] for y, c in sorted(near.items(), key=lambda e: -e[1] / max(1e-9, reg[e[0]].sum())) if c >= 10][:4], 'estates': [], 'years': [int(t) for t in reg[x][q].sum(0)]})
        groups.append({'id': x, 'th': th, 'en': en, 'n': int(v.sum()), 'size': None, 'clusters': len(got), 'inside': int(sum(v[q].sum() for q in got)), 'stages': None, 'years': [int(t) for t in reg[x].sum(0)]})
        total += int(v.sum())
    rows.sort(key=lambda r: (-r['n'], r['name']))
    cfg = W.index['datasets']['company']
    return {'schema': SCHEMA, 'dataset': 'company', 'builtOn': W.index['builtOn'], 'asOf': last, 'counted': int(every.sum()), 'read': total, 'inside': sum(g['inside'] for g in groups), 'rule': rule, 'years': years, 'stages': None, 'groups': groups,
            'fields': FIELDS, 'clusters': finish(rows)}


def main():
    ap = argparse.ArgumentParser()
    for k in ('--repos', '--subdistricts', '--cache'):
        ap.add_argument(k, required=True)
    ap.add_argument('--names-en', default='')
    ap.add_argument('--only', default='factory,company')
    ap.add_argument('--out', default=str(ROOT / 'data' / 'market' / 'clusters'))
    ap.add_argument('--check', action='store_true')
    a = ap.parse_args()
    cache = Path(a.cache)
    B.need(ROOT not in cache.resolve().parents, 'the cache must stay outside the repository')
    W = B.World(a, cache)
    W.areas = {}
    E, out, bad = C.Ground(W.G), Path(a.out), []
    out.mkdir(parents=True, exist_ok=True)
    for name in a.only.split(','):
        J = {'factory': factory, 'company': company}[name](W, E)
        text, f = B.dumps(J), out / f'{name}.json'
        print(name, len(J['clusters']), 'clusters', J['inside'], 'of', J['counted'], len(text.encode()), 'bytes', flush=True)
        if a.check:
            if not f.exists() or f.read_text(encoding='utf-8') != text:
                bad.append(name)
        else:
            f.write_text(text, encoding='utf-8')
    if a.check:
        print('check', 'differs: ' + ', '.join(bad) if bad else 'same bytes')
        sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
