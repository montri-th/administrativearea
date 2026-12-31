"""What a shop of one kind has round it that the other businesses of its own district have less of (`why` in a zone pack). DATA_METHOD.md §28.

A sample of the kind (SAMPLE of them at most) is set against TWO other businesses each: of the same district, of another kind, and like it inside or
outside a shopping centre, so that the wealth of a district and the pull of a centre are the same on both sides. For each measure the pairs in which
the shop has more, less those in which it has less, are divided by all pairs (`more`, −1 to 1); the error counts a district as one witness. Only what
is SURE standard errors away and at least LEAST is kept. A difference is where they stand, not why they opened."""
import json
from collections import Counter, defaultdict

import numpy as np
from scipy.spatial import cKDTree

import zones as Z

SAMPLE, TWO, SURE, LEAST, POOL = 900, 2, 3.0, 0.1, 8
# id → a share of places (True) or a middle value (False)
# What counts the kind itself: that it stands near its own is said by how it gathers, not by what is round it.
OWN = {'hotel': 'rooms', 'office': 'offices', 'hospital': 'beds', 'condominium': 'condos', 'housingestate': 'plots', 'touristdestination': 'sightsNear', 'artsedutainment': 'sightsNear'}
MEASURES = {'people': False, 'density': False, 'young': False, 'working': False, 'old': False, 'growth': False, 'students': False, 'beds': False, 'workers': False, 'offices': False, 'companies': False,
            'rooms': False, 'sightsNear': False, 'condos': False, 'plots': False, 'market': True, 'station': True, 'road': True, 'university': True}


class Round:
    """The measures of any set of places."""

    def __init__(self, W):
        self.W, self.S = W, W.S
        raw, one, n0 = W.R.raw, {}, W.G.n
        def pts(name, w=False, spot=None):
            c = raw[name]
            lon, lat = (np.array([np.nan if v is None else v for v in c[x]], dtype=float) for x in ('lon', 'lat'))
            ok = np.flatnonzero(c['on'] & np.isfinite(lon))
            if spot:
                q = [(round(lon[i], 5), round(lat[i], 5)) for i in ok]
                many, first = Counter(q), {}
                for i, x in zip(ok, q):
                    first.setdefault(x, i)
                ok = np.array([i for i, x in zip(ok, q) if (first[x] == i if spot == 1 else many[x] <= spot)], dtype=int)
            return cKDTree(Z.sphere(lon[ok], lat[ok])), np.array([0 if c['w'][i] is None else c['w'][i] for i in ok], dtype=float) if w else None
        self.sum = {'students': (*pts('school', True), 1000), 'beds': (*pts('hospital', True), 1000), 'workers': (*pts('factory', True), 3000), 'offices': (*pts('office'), 1000), 'rooms': (*pts('hotel', True), 1000),
                    'sightsNear': (*pts('touristdestination', spot=4), 1000), 'condos': (*pts('condominium', spot=1), 1000), 'plots': (*pts('housingestate', True, 4), 2000)}
        self.reg = np.zeros(n0)
        for p in sorted({W.code(i) for i in range(1, n0)} - {''}):
            if not (W.market / 'areas' / f'{p}.json').exists():
                continue
            J = W.show('company', f'data/industry/{p}.json')
            for s, lines in J['s'].items():
                self.reg[W.G.s_index[s]] = sum(sum(r[1:1 + len(J['years'])]) for r in lines)
        self.cen = W.F[:, W.S.FLAGS.index('centre')]

    def area(self, i):
        W, p = self.W, self.W.code(i)
        if p not in W.areas:
            W.areas[p] = json.loads((W.market / 'areas' / f'{p}.json').read_text(encoding='utf-8'))['areas']
        return W.areas[p].get(W.G.addr[i]) or {}

    def of(self, xyz, people, sub, F):
        W, out = self.W, {'people': people.astype(float)}
        a = {int(i): (self.area(int(i)), self.area(int(W.G.d_of[i]))) for i in np.unique(sub)}
        def ages(lo, hi):
            v = {}
            for i, (s, d) in a.items():
                r = s if s.get('p') and s['p'][0] and s['p'][0] >= self.S.STEADY_AGES else d
                v[i] = 100 * sum(r['p'][lo:hi]) / max(1, sum(r['p'][1:11])) if r.get('p') and r['p'][0] else np.nan
            return np.array([v[int(i)] for i in sub])
        out['young'], out['working'], out['old'] = ages(4, 6), ages(6, 8), ages(9, 11)
        one = lambda f: np.array([f[int(i)] for i in sub], dtype=float)
        out['density'] = one({i: s['p'][0] / s['k'] if s.get('p') and s['p'][0] and s.get('k') else np.nan for i, (s, _) in a.items()})
        def growth(s):
            t = (s.get('pt') or {}).get('t')
            v = (t[3] / t[1] - 1) * 100 if t and t[1] and t[3] and t[3] >= self.S.STEADY_AGES else np.nan
            return v if abs(v) <= 40 else np.nan
        out['growth'] = one({i: growth(s) for i, (s, _) in a.items()})
        out['companies'] = one({i: self.reg[i] / max(.05, W.G.km2[i]) for i in a})
        for k, (t, w, m) in self.sum.items():
            js = t.query_ball_point(xyz, m)
            out[k] = np.array([len(j) if w is None else w[j].sum() if j else 0.0 for j in js], dtype=float)
        for k in ('market', 'station', 'road', 'university'):
            out[k] = F[:, self.S.FLAGS.index(k)].astype(float) * 100
        return out


def why(R, V, k, seed, name=''):
    """R: Round of the yardstick; V: the world the kind `k` (called `name`) is in. → {'n': pairs, 'shops': …, 'rows': [[measure, mine, others, more, z], …]}"""
    W, T = R.W, V.T
    n0, rest = W.base, W.S.KINDS.index('restaurant')
    rng = np.random.default_rng(seed)
    key = lambda d, c: d.astype(np.int64) * 2 + c.astype(np.int64)
    base = np.flatnonzero((T['kind'][:n0] != rest) | (T['brand'][:n0] != ''))
    base = base[T['kind'][base] != k]
    K = key(T['d'][base], R.cen[base])
    o = np.argsort(K, kind='stable')
    base, K = base[o], K[o]
    mine = rng.permutation(np.flatnonzero(T['kind'] == k))[:SAMPLE]
    cen = V.F[:, W.S.FLAGS.index('centre')]
    a, b = [], []
    for i, q in zip(mine, key(T['d'][mine], cen[mine])):
        lo, hi = np.searchsorted(K, q), np.searchsorted(K, q, side='right')
        if hi - lo >= POOL:
            for j in rng.choice(hi - lo, TWO, replace=False):
                a.append(i)
                b.append(base[lo + j])
    if len(a) < 60:
        return None
    a, b = np.array(a), np.array(b)
    u, inv = np.unique(np.concatenate([a, b]), return_inverse=True)
    M = R.of(T['xyz'][u], T['people'][u], T['sub'][u], V.F[u])
    ia, ib = inv[:len(a)], inv[len(a):]
    rows = []
    for measure, share in MEASURES.items():
        if measure == OWN.get(name):
            continue
        x, y = M[measure][ia], M[measure][ib]
        ok = np.isfinite(x) & np.isfinite(y)
        if ok.sum() < 60:
            continue
        s, by = np.sign(x[ok] - y[ok]), defaultdict(float)
        for d, t in zip(T['d'][a[ok]], s):
            by[int(d)] += t
        e, se = s.mean(), np.sqrt(sum(v * v for v in by.values())) / len(s)
        z = e / max(se, 1e-9)
        if abs(z) >= SURE and abs(e) >= LEAST:
            mid = np.mean if share else np.median
            rows.append([measure, float(f'{mid(x[ok]):.3g}'), float(f'{mid(y[ok]):.3g}'), round(float(e), 2), round(float(z), 1)])
    rows.sort(key=lambda r: (-abs(r[3]), r[0]))
    return {'n': len(a), 'shops': len(set(a.tolist())), 'inCentre': int(round(100 * cen[np.unique(a)].mean())), 'fields': ['what', 'mine', 'others', 'more', 'z'], 'rows': rows}
