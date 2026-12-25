"""Market packs: the files themselves (called by scripts/market/pack.py)."""
import json

import numpy as np

import likeness as L
import signals as S
from pack import tidy

dumps = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
DAY = ['st', 'un', 'fw', 'op', 'bd', 'rm', 'of', 'tr', 'tp', 'vi']
# How many of an area's similar areas are also written by name (`sn`: [Thai, English]): three at every level, with the province
# of one that stands in another. So the largest area pack (Nakhon Ratchasima) is about 354 KB, and one may be 380,000 bytes.
NAMED = {'P': 3, 'D': 3, 'S': 3}


def named(G, i, j):
    """A similar area's name [Thai, English]; a district or subdistrict of another province with its province, since many share a
    name — unless its own name says the province already (เมืองนครราชสีมา)."""
    th, en, p = G.name[j], G.name_en[j] or None, int(G.p_of[j])
    if G.level[j] == 'P' or p == int(G.p_of[i]) or G.name[p] in th:
        return [th, en]
    return [f'{th} ({G.name[p]})', f'{en} ({G.name_en[p]})' if en else None]


def record(b, i):
    """One area (index.json `record` says how to read what is absent)."""
    G, d, w = b.G, b.d, b.w
    level = str(G.level[i])
    n = lambda v, k=0: tidy(v, k)
    r = {'n': G.name[i], 'e': G.name_en[i] or None, 'k': tidy(G.km2[i], 2), 'p': b.P[i], 'pt': {k: v for k, v in b.PT[i].items() if k != 'y'}, 'pf': b.PF[i]}
    r['d'] = {k: n(d[k][i]) for k in DAY if np.isfinite(d[k][i]) and d[k][i] > 0}
    if b.uni_loose[i]:
        r['d']['ux'] = int(b.uni_loose[i])
    if b.op_n[i]:
        r['d']['on'] = int(b.op_n[i])
    p = {}
    if w['co'] is not None and w['co'][i].sum():
        p['co'] = [int(v) for v in w['co'][i]]
        p['cu'] = int(w['co'][i].sum())
    if w['cr'][i].sum():
        p['cr'] = [int(v) for v in w['cr'][i]]
    if np.isfinite(w['cm'][i]):
        p['cm'] = [int(round(w['cm'][i], -2)), int(round(w['c9'][i], -2))]
    if b.covered('restaurant')[i] and w['re'][i].sum():
        p['re'] = [int(v) for v in w['re'][i]]
        p['rv'] = int(w['rv'][i])
    if w['ht'][i].sum():
        p['ht'] = [int(v) for v in w['ht'][i]]
    if np.isfinite(w['hm'][i]):
        p['hm'] = int(round(w['hm'][i], -1))
    if w['he'][i].sum():
        p['he'] = [int(v) for v in w['he'][i]]
    if w['ps'][i, 2]:
        p['ps'] = [int(v) for v in w['ps'][i]]
    if w['lx'][i]:
        p['lx'] = int(w['lx'][i])
    if w['sm'][i].sum():
        p['sm'] = [int(v) for v in w['sm'][i]]
    if np.isfinite(w['or'][i]):
        p['or'] = int(round(w['or'][i]))
    if level in 'CP':
        h = b.house
        code = 'TH' if i == 0 else G.addr[i]
        last = max(h['income'], key=int)
        region = 'TH' if i == 0 else h['region'][code]
        classes = h['classes'][max(h['classes'], key=int)]
        p['in'], p['rg'], p['hs'] = h['income'][last][code], region, h['size'][max(h['size'], key=int)][code]
        p['hh'] = h['households'][max(h['households'], key=int)][code]
        p['ic'] = classes['share'][region]
    r['w'] = p
    countable = lambda ds: level != 'D' or b.placed[ds.split('.')[0]][0] > 0        # roads and decrees are counted by province only
    r['c'] = [b.count_of(ds)[i] if b.covers(ds)[i] and countable(ds) else None for ds in b.order[level]]
    r['c'] = [None if v is None else int(v) for v in r['c']]
    if level != 'C':
        idx = {'P': G.P, 'D': G.D, 'S': G.S}[level]
        at = int(np.searchsorted(idx, i))
        r['s'] = [G.addr[idx[j]] if level == 'P' else int(G.addr[idx[j]].split('/')[-1]) for j in b.sim[level][at] if j >= 0]
        if NAMED[level]:                    # the first of them by name, for a page that holds no file of their province
            r['sn'] = [named(G, i, int(idx[j])) for j in b.sim[level][at][:NAMED[level]] if j >= 0]
        if b.far[level][at] > L.FAR[level]:
            r['sx'] = 1                     # no 20 areas are alike enough: the names stay, no range is given
        else:
            r['x'] = [v for ds in b.ranged[level] for v in (b.x[level][ds][at] or [None, None, None])]
        if level != 'S':
            u = {ds: int(b.loose[ds][i]) for ds in b.cfg['datasets'] if b.loose[ds][i] > 0 and b.placed[ds]['PD'.index(level)] > 0}
            if u:
                r['u'] = u
    return r


def files(b):
    import index_file
    import points
    b.B.need(index_file.W_NAMED == NAMED, 'index_file.W_NAMED must repeat write.NAMED')
    G = b.G
    b.unnamed = {}
    b.in_centres = points.in_centres(b)
    sets, withheld = points.sets(b)
    near = b.near()
    b.sets = sets
    out = {}
    out['TH.json'] = dumps({'schema': b.B.SCHEMA, 'month': b.month, 'areas': {G.addr[i]: record(b, i) for i in [0, *G.P]}}) + '\n'
    for code in G.codes:
        p = G.p_index[code]
        rows = [p, *G.D[G.p_of[G.D] == p], *G.S[G.p_of[G.S] == p]]
        out[f'areas/{code}.json'] = dumps({'schema': b.B.SCHEMA, 'province': code, 'month': b.month, 'areas': {G.addr[i]: record(b, i) for i in rows}}) + '\n'
        out[f'points/{code}.json'] = dumps(points.province(b, sets, p)) + '\n'
    b.unnamed = {k: v for k, v in sorted(b.unnamed.items()) if v}
    return {'index.json': dumps(index_file.build(b, withheld, near)) + '\n', **out}
