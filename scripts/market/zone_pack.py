"""Neighbourhoods of business, step 3: the packs (`citymeter-zones/1`), one file per kind. scripts/build-zones.py reads the places,
scripts/market/zones.py finds the neighbourhoods; here each gets its name, what stands there, what is about to change, and beside
them the places that look the same and have none of the kind yet. DATA_METHOD.md §28."""
import json
import multiprocessing as mp
import os
import re
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import shapely

import outline as O
import why as Y
import zones as Z
from zone_english import fill

FIELDS = ['id', 'province', 'district', 'subdistrict', 'name', 'nameEn', 'by', 'lon', 'lat', 'shops', 'brands', 'top', 'how', 'inCentre', 'anchors', 'beside', 'people', 'change', 'soon', 'span', 'edge', 'ring', 'hood']
OPEN_FIELDS = ['id', 'province', 'district', 'subdistrict', 'name', 'nameEn', 'by', 'lon', 'lat', 'like', 'because', 'anchors', 'beside', 'people', 'unplaced', 'nearestM']
OPEN_MOST, OPEN_PROVINCE, PLACED_LEAST = 400, 40, 0.3
CORE_LEAST, CORE_KINDS = 8, 3
# what a neighbourhood stands with, when most of its shops do: a market first, then the kind of place this business likes most; a station,
# a main road or many homes only when nothing else is there (a station can be younger than the shops round it)
FIRST, LAST = ('market',), ('station', 'road', 'homes')
MARK_LEAST = 500                   # a rare kind says “a large centre” and little else: it is no mark of a business area
STEADY, STEADY_PEOPLE = 40, 3000   # a subdistrict whose register moved more than this, or is smaller, is read by its district


def area_label(W, i, lang):
    """The subdistrict and district of a point, as a name of last resort."""
    G = W.G
    d = int(G.d_of[i])
    if lang == 'en':
        return f'{G.name_en[i]}, {G.name_en[d]}'
    bkk = W.code(i) == 'BKK'
    return f"{'แขวง' if bkk else 'ต.'}{G.name[i]}"


class Namer:
    """A neighbourhood is called what the place is already called: a known neighbourhood, the centre or market it stands in, the
    station or the road it is on; else its subdistrict. `by` says which."""

    def __init__(self, W):
        self.W = W

    def hood(self, lon, lat):
        p = shapely.Point(lon, lat)
        for i in self.W.hood_shape.query(p):
            if self.W.hood_shapes[i].covers(p):
                return self.W.hood[i]
        return None

    def at(self, xyz, lon, lat, sub, in_centre):
        W = self.W
        near = lambda k, m: self.nearest(k, xyz, m)
        c = near('centre', 200)
        if in_centre >= 0.6 and c:
            return c[1], c[2], 'c', None
        h = self.hood(lon, lat)
        if h:
            return h[1], h[2], 'r', h[0]
        if c:
            return c[1], c[2], 'c', None
        m = near('market', 200)
        if m:
            return m[1], m[2], 'm', None
        s = near('station', 300)
        if s:
            return f'สถานี{s[1]}', f'{s[2]} station' if s[2] else '', 's', None
        road = self.road(xyz, 60) or self.road(xyz, 250)
        if road:
            return f"{road[0]} {area_label(W, sub, 'th')}", f"{road[1]}, {W.G.name_en[sub]}" if road[1] else '', 'w', None
        s = near('station', 1200)
        if s:
            return f"ใกล้สถานี{s[1]} {area_label(W, sub, 'th')}", f'Near {s[2]} station' if s[2] else '', 's', None
        return area_label(W, sub, 'th'), area_label(W, sub, 'en'), 'a', None

    def road(self, xyz, m):
        d, i = self.W.named.query(xyz, distance_upper_bound=m)
        if not np.isfinite(d):
            return None
        th, en = self.W.road_names[self.W.named_at[i]]
        th = re.sub(r'^(ถนน|ซอย)\s+(?=[ก-๙])', r'\1', th).replace('ราขดำเนิน', 'ราชดำเนิน')
        # the frontage lane of a road is that road
        th = re.sub(r'\s*\((ทางขนาน|ทางคู่ขนาน)\)$', '', re.sub(r'^(ทางบริการ(ด้านนอก|ด้านใน)?(ของ)?|ทางคู่ขนาน|ทางขนาน)(?=ถนน)', '', th))
        en = re.sub(r'\s*\(?(Frontage Road|Parallel Road|(Outer |Inner )?Service Road)\)?$', '', en or '')
        return (th, en) if re.search(r'[ก-๙]', th) else None             # a road known by a number or in Latin letters only names nothing in Thai

    def nearest(self, k, xyz, m):
        d, i = self.W.tree[k].query(xyz, distance_upper_bound=m)
        return self.W.anchor[k][i] if np.isfinite(d) else None


ITSELF = {'hospital': 'hospital', 'marketfoodcourt': 'market', 'touristdestination': 'sights'}   # a neighbourhood of hospitals does not stand “near a hospital”: that is one of its own


def anchors(W, xyz, name=''):
    """The named places nearest to the middle of a neighbourhood of the kind `name`, one of a sort, nearest first."""
    out = []
    for k, m in (('centre', 300), ('market', 300), ('station', 600), ('hospital', 500), ('university', 600), ('estate', 2000)):
        if k == ITSELF.get(name):
            continue
        d, i = W.tree[k].query(xyz, distance_upper_bound=m)
        if np.isfinite(d):
            r = W.anchor[k][i]
            out.append([k, plain(r[1]) if k == 'hospital' else r[1], r[2] or '', int(round(float(d) / 10) * 10)])
    return sorted(out, key=lambda r: r[3])


def soon(W, xyz, m):
    found = W.tree['stationSoon'].query_ball_point(xyz, m)
    seen, out = set(), []
    for i in sorted(found, key=lambda i: np.linalg.norm(W.tree['stationSoon'].data[i] - xyz)):
        r = W.anchor['stationSoon'][i]
        if r[1] not in seen:
            seen.add(r[1])
            out.append([r[1], r[2] or '', r[5], r[6]])
    return out[:2]


def change(W, sub):
    """The registered people of the subdistrict (S) or the district (D): percent since December 2018, and the middle of the projection
    of December 2030 (`pf.t`: low, middle, high) from today."""
    p, addr = W.code(sub), W.G.addr[sub]
    def read(addr):
        r = W.areas[p].get(addr)
        if not r:
            return None
        t, f = r['pt']['t'], (r.get('pf') or {}).get('t')
        pct = lambda a, b: None if not a or b is None else round((b / a - 1) * 100, 1)
        return t[3], pct(t[1], t[3]), pct(t[3], f[1]) if f else None
    if p not in W.areas:
        import json
        W.areas[p] = json.loads((W.market / 'areas' / f'{p}.json').read_text(encoding='utf-8'))['areas']
    r, level = read(addr), 'S'
    if not r or r[0] < STEADY_PEOPLE or r[1] is None or abs(r[1]) > STEADY:
        r, level = read(W.G.addr[int(W.G.d_of[sub])]), 'D'
    return [level, r[1], r[2]] if r and r[1] is not None else None


def beside(W, xyz, own, m):
    """How many places of the other kinds stand within m metres: the seven most telling, by how rare the kind is."""
    n = Counter(int(x) for x in W.T['kind'][W.every.query_ball_point(xyz, m)])
    n.pop(own, None)
    return n


def encode(ring):
    """An outline as an encoded polyline: [lat, lon] in steps of 0.00001 degree, the last corner not repeated."""
    q = np.round(np.array(ring)[:, ::-1] * 1e5).astype(int)
    q = q[np.r_[True, np.any(np.diff(q, axis=0) != 0, axis=1)]]
    out = []
    for v in np.diff(np.vstack(([[0, 0]], q)), axis=0).ravel().tolist():
        v = ~(v << 1) if v < 0 else v << 1
        while v >= 0x20:
            out.append(chr((0x20 | (v & 0x1f)) + 63))
            v >>= 5
        out.append(chr(v + 63))
    return ''.join(out)


PRINTS = {}
S_LON, S_LAT = 111320.0, 110574.0


def edge(job):
    """One outline by the buildings (scripts/market/outline.py): the encoded line, whether most of its shops have a building, and how each was found."""
    folder, shops, others, link, checked, sure = job
    prints = PRINTS.get(folder) or PRINTS.setdefault(folder, O.Footprints(folder))
    ring, how = O.outline(shops, others, link, prints, checked, sure)
    return ring, 'b' if sum(h < 3 for h in how) >= 0.5 * len(how) else 'p', how


def edges(W, found, lon, lat, venue, link):
    """The outlines of all neighbourhoods of a kind; each knows the shops of the others near it, so that two of them part halfway."""
    at = np.concatenate(found) if found else np.zeros(0, int)
    of = np.repeat(np.arange(len(found)), [len(z) for z in found])
    jobs, m = [], 700
    for i, z in enumerate(found):
        a, b, c, d = lon[z].min(), lat[z].min(), lon[z].max(), lat[z].max()
        q, r = m / 104000, m / 110574
        k = at[(of != i) & (lon[at] > a - q) & (lon[at] < c + q) & (lat[at] > b - r) & (lat[at] < d + r)]
        jobs.append((str(W.cache / 'footprints'), np.column_stack((lon[z], lat[z])), np.column_stack((lon[k], lat[k])), link, W.checked.of(venue[z]), [W.checked.has(v) for v in venue[z]]))
    order = sorted(range(len(jobs)), key=lambda i: (round(jobs[i][1][0][0], 1), round(jobs[i][1][0][1], 1), i))      # tile by tile
    with mp.get_context('fork').Pool(max(1, os.cpu_count() or 1)) as pool:
        got = pool.map(edge, [jobs[i] for i in order], chunksize=12)
    out = [None] * len(jobs)
    for i, g in zip(order, got):
        out[i] = g
    rings = apart([g[0] for g in out], [(lon[z], lat[z]) for z in found])
    return [(encode(r), g[1], g[2]) for r, g in zip(rings, out)]


def apart(rings, shops):
    """Two outlines never cross: where a filled hole or a building on the halfway line lies in both, the one with fewer shops gives it up,
    unless that would cut it in two or leave a shop of its own outside."""
    k = np.array([S_LON * np.cos(np.radians(r[:, 1].mean())) for r in rings])
    flat = lambda x, y, i: np.column_stack(((x - 100) * k[i], (y - 13) * S_LAT))
    P = [shapely.Polygon(flat(r[:, 0], r[:, 1], i)) for i, r in enumerate(rings)]
    boxes = [shapely.box(*np.r_[r.min(0), r.max(0)]) for r in rings]
    a, b = shapely.STRtree(boxes).query(boxes, predicate='intersects')
    for i, j in sorted({(min(x, y), max(x, y)) for x, y in zip(a, b) if x != y}):
        big, small = (i, j) if len(shops[i][0]) >= len(shops[j][0]) else (j, i)
        own = shapely.Polygon(flat(rings[small][:, 0], rings[small][:, 1], big)) if big != small else None
        both = P[big].intersection(own)
        if both.area < 1:
            continue
        for keep, give in ((big, small), (small, big)):
            g, other = (shapely.Polygon(flat(rings[n][:, 0], rings[n][:, 1], keep)) for n in (give, keep))
            left = shapely.simplify(g.difference(other.buffer(0.5, join_style='mitre')), 1.0)
            parts = [q for q in shapely.get_parts(left) if q.geom_type == 'Polygon' and q.area > 200]
            if len(parts) == 1 and not parts[0].interiors and parts[0].is_valid and shapely.covers(parts[0].buffer(1), shapely.multipoints(flat(*shops[give], keep))):
                c = np.array(parts[0].exterior.coords)[:-1]
                rings[give] = np.column_stack((c[:, 0] / k[keep] + 100, c[:, 1] / S_LAT + 13))
                P[give] = shapely.Polygon(flat(rings[give][:, 0], rings[give][:, 1], give))
                break
    return rings


# ---------- the places that look the same ----------
def cores(W):
    """The business areas of the country, whatever stands in them: the same neighbourhoods of all kinds together. Restaurants count
    where they are of a chain, because single restaurants are registered in seven provinces only."""
    T = W.T
    rest = W.S.KINDS.index('restaurant')
    use = np.flatnonzero((T['kind'] != rest) | (T['brand'] != ''))
    kind = np.array([W.S.KINDS[k] for k in T['kind'][use]], dtype=object)
    out = []
    for z in Z.neighbourhoods(T['xyz'][use], list(kind), Z.LINK_FLAT, CORE_LEAST):
        if len(set(kind[z])) >= CORE_KINDS:
            out.append(int(use[z[0]]))
    return np.array(sorted(out))


def features(W, at):
    """What each business area holds: each kind within 300 m or not, each flag at its middle, and the people within 1 km."""
    T, n = W.T, len(W.S.KINDS)
    X = np.zeros((len(at), n + len(W.S.FLAGS) + 1))
    for i, js in enumerate(W.every.query_ball_point(T['xyz'][at], W.S.NEAR_M)):
        X[i, np.unique(T['kind'][js])] = 1
    X[:, n:n + len(W.S.FLAGS)] = W.F[at]
    X[:, -1] = np.log10(np.nan_to_num(T['people'][at]) + 100) - 3.5
    return X


def fit(X, y, ridge=3.0, rounds=30):
    A = np.column_stack([np.ones(len(X)), X])
    w = np.zeros(A.shape[1])
    R = np.eye(len(w)) * ridge
    R[0, 0] = 1e-6
    for _ in range(rounds):
        p = 1 / (1 + np.exp(-A @ w))
        s = np.maximum(p * (1 - p), 1e-6)
        step = np.linalg.solve(A.T @ (A * s[:, None]) + R, A.T @ (y - p) - R @ w)
        w += step
        if np.abs(step).max() < 1e-8:
            break
    return w


def auc(score, y):
    r = np.empty(len(score))
    order = np.argsort(score, kind='stable')
    s = score[order]
    lo = np.searchsorted(s, s, side='left')
    hi = np.searchsorted(s, s, side='right')
    r[order] = (lo + hi + 1) / 2
    a, b = y.sum(), len(y) - y.sum()
    return float((r[y == 1].sum() - a * (a + 1) / 2) / (a * b)) if a and b else None


def openings(W, k, C, X, namer):
    """Business areas that look like those which hold this kind, and hold none within 500 m."""
    T, S, name = W.T, W.S, W.S.KINDS[k]
    placed, guest = (T['kind'] == k).sum(), name in S.GUESTS
    if name in S.THIN or placed < 100 or placed / max(1, W.total[name]) < PLACED_LEAST or guest and not S.GUESTS[name].get('open'):
        return None, []
    from scipy.spatial import cKDTree
    box = (W.index['datasets'][name].get('covers') or {}).get('box')
    if box:                                   # a kind drawn on one sheet of a map: beyond its edge «none within 500 m» is not known, so nothing there is learnt from or offered
        lon, lat = T['lon'][C], T['lat'][C]
        dy, dx = S.OPEN_M / 110_574, S.OPEN_M / (111_320 * np.cos(np.radians(lat)))
        here = (lon - dx >= box[0]) & (lat - dy >= box[1]) & (lon + dx <= box[2]) & (lat + dy <= box[3])
        C, X = C[here], X[here]
    if guest:                                 # the yardstick does not hold it: is one of the kind within the same metres of each business area?
        y, F, kinds = (cKDTree(T['xyz'][T['kind'] == k]).query(T['xyz'][C])[0] <= S.NEAR_M).astype(float), X, S.KINDS[:-1]
    else:
        y, F, kinds = X[:, k].copy(), np.delete(X, k, axis=1), [x for x in S.KINDS if x != name]
    common = np.array([(T['kind'] == S.KINDS.index(x)).sum() >= MARK_LEAST for x in kinds] + [True] * (len(S.FLAGS) + 1))
    names = [x for x, ok in zip([*kinds, *S.FLAGS, 'people'], common) if ok]
    F = F[:, common]
    if y.sum() < 40 or y.all():               # too few to learn from, or every area has one already
        return None, []
    fold = np.array([sum(ord(c) * (i + 3) for i, c in enumerate(p)) % 5 for p in T['p'][C]])
    out = np.zeros(len(y))
    for f in range(5):
        w = fit(F[fold != f], y[fold != f])
        out[fold == f] = np.column_stack([np.ones((fold == f).sum()), F[fold == f]]) @ w
    w = fit(F, y)
    score = np.column_stack([np.ones(len(F)), F]) @ w
    have = np.sort(score[y == 1])
    d = cKDTree(T['xyz'][T['kind'] == k]).query(T['xyz'][C])[0]
    pick = [i for i in np.argsort(-score, kind='stable') if d[i] >= S.OPEN_M and score[i] >= np.median(have)]
    per, rows = Counter(), []
    for i in pick:
        at = C[i]
        p = T['p'][at]
        if per[p] >= OPEN_PROVINCE or len(rows) >= OPEN_MOST:
            continue
        per[p] += 1
        x = T['xyz'][at]
        sub = int(T['sub'][at])
        because = [names[j] for j in np.argsort(-w[1:], kind='stable') if F[i, j] > 0 and w[1 + j] > 0.15 and names[j] != 'people'][:5]
        th, en, by, _ = namer.at(x, T['lon'][at], T['lat'][at], sub, float(W.F[at, 0]))
        n = beside(W, x, k, S.NEAR_M)
        rows.append(['O' + S.geohash(T['lon'][at], T['lat'][at]), p, W.G.addr[int(T['d'][at])].split('/')[-1], W.G.addr[sub].split('/')[-1], th, '' if en == th else en, by, round(float(T['lon'][at]), 5), round(float(T['lat'][at]), 5),
                     int(round(np.searchsorted(have, score[i]) / len(have) * 100)), because, anchors(W, x)[:3], [[S.KINDS[j], c] for j, c in sorted(n.items(), key=lambda e: (-(S.KINDS[e[0]] in because), -e[1], e[0]))[:6]],
                     S.two(float(T['people'][at])) if np.isfinite(T['people'][at]) else None, int(W.unplaced[name].get(int(T['d'][at]), 0)), int(round(min(d[i], 99_000), -2))])
    top = [[names[j], round(float(w[1 + j]), 2)] for j in np.argsort(-w[1:], kind='stable')[:8]]
    return {'auc': round(auc(out, y), 3), 'areas': int(len(y)), 'have': int(y.sum()), 'found': len(pick), 'marks': top}, rows


# ---------- one kind ----------
SITING = json.loads((Path(__file__).parent / 'siting.json').read_text(encoding='utf-8'))
ASKED = json.loads((Path(__file__).parent / 'asked.json').read_text(encoding='utf-8'))


def said(name):
    """What brands, research and news say of where this kind sites itself (scripts/market/siting.json): one line for one source, never a rule."""
    return [[x['slot'], x['th'], x['en'], x['source'], x['year'], x['url']] for x in SITING['datasets'].get(name, [])]


def asked(name):
    """What customers told a survey, a study or an interview (scripts/market/asked.json): who comes, when, how far, what for; the people that source asked, there and then."""
    return [[r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8]] for r in ASKED['datasets'].get(name, [])]


def tell_apart(W, rows):
    """Names still equal after the places round them were tried: the hospital, university, estate, temple or school near one, else a number, largest first."""
    for r in rows:
        if sum(q[4] == r[4] for q in rows) > 1:
            a = next((x for x in r[14] if x[0] in ('hospital', 'university', 'estate') and x[1] not in r[4]), None)
            if a:
                r[4], r[5] = f'{r[4]} · {a[1]}', f'{r[5] or r[4]} · {a[2] or a[1]}'
                continue
            xyz, best = Z.sphere(np.array([r[7]]), np.array([r[8]]))[0], None
            for kind in ('temple', 'school'):
                d, i = W.tree[kind].query(xyz, distance_upper_bound=500)
                if np.isfinite(d) and (best is None or d < best[0]):
                    best = d, W.anchor[kind][i]
            if best:
                r[4] = f'{r[4]} · ใกล้{best[1][1]}'
    n, e = Counter(), Counter()
    for r in rows:
        for i, seen in ((4, n), (5, e)):    # the two languages are told apart each for itself
            if r[i]:
                seen[r[i]] += 1
                if seen[r[i]] > 1:
                    r[i] = f'{r[i]} ({seen[r[i]]})'


def named(W, at):
    """The places of a neighbourhood that have no brand, by name: the three the register gives the largest measure, else those nearest to its middle."""
    rows = [i for i in sorted(at.tolist(), key=lambda i: -W.weight[i]) if W.called[i] and W.called[i][0]]
    out, seen = [], set()
    for i in rows:
        th, en = plain(W.called[i][0]), W.called[i][1]
        key = re.sub(r'\(.*?\)|[^0-9A-Za-zก-๙]', '', th)
        if key not in seen:                             # one place under two spellings is told once
            seen.add(key)
            out.append([th, 0, en] if en and en != th else [th, 0])
    return out[:3]


def plain(name):
    """A hospital's name without the class the register writes behind or inside it, and with the word hospital where it was left out."""
    name = re.sub(r'(?<=\S)\s*โรงพยาบาล(ทั่วไป|เฉพาะทาง)ขนาด.*$', '', name).strip()
    name = re.sub(r'^โรงพยาบาล(ทั่วไป|เฉพาะทาง)ขนาด(เล็ก|กลาง|ใหญ่)\s*(?=\S)', 'โรงพยาบาล', name)
    return re.sub(r'^(โรงพยาบาล)+\s*(?=[ก-๙])', 'โรงพยาบาล', name)


def pack(W, k, C, X, namer, near):
    T, S, G = W.T, W.S, W.G
    name = S.KINDS[k]
    mine = np.flatnonzero(T['kind'] == k)
    xyz, brand = T['xyz'][mine], T['brand'][mine]
    g = S.GUESTS.get(name, {})
    ratio, read = Z.gathering(xyz, W.every)
    reach, how = Z.reach_of(ratio)
    link, least = g.get('link') or Z.link_of(reach), g.get('least') or (8 if len(mine) > 5 * S.MANY else 5 if len(mine) > S.MANY else 3)
    found = Z.neighbourhoods(xyz, list(brand), link, least, g.get('walk', Z.WALK))
    if 'weigh' in g:
        found = [z for z in found if W.weight[mine[z]].sum() >= g['weigh']]
    liked, _ = S.likes(W, k)
    lift = {r[0]: r[3] or 1 for r in liked}
    rows, lines = [], edges(W, found, T['lon'][mine], T['lat'][mine], T['venue'][mine], link)
    for z, line in zip(found, lines):
        at = mine[z]
        lead = at[0]
        x, lon, lat, sub = T['xyz'][lead], float(T['lon'][lead]), float(T['lat'][lead]), int(T['sub'][lead])
        share = W.F[at].mean(0)
        inside = float(share[0])
        th, en, by, hood = namer.at(x, lon, lat, sub, inside)
        if g.get('called') and by != 'r':               # no known neighbourhood: it is called after its largest place
            first = named(W, at)[:1]
            if first:
                th, en, by = f'รอบ{first[0][0]}', f'Round {first[0][2]}' if len(first[0]) > 2 else '', 'p'
        marks = [(f, 2 if f in FIRST else 0 if f in LAST else 1, share[j] * lift.get(f, 1)) for j, f in enumerate(S.FLAGS) if f != 'centre' and f not in g.get('idle', ()) and share[j] >= 0.5]
        origin = 'centre' if inside >= 0.6 else max(marks or [('street', 0, 0)], key=lambda m: (m[1], m[2], m[0]))[0]
        kx = S.M_LON * np.cos(np.radians(lat))
        xy = np.column_stack(((T['lon'][at] - lon) * kx, (T['lat'][at] - lat) * S.M_LAT))
        wide = float(max(np.hypot(*(xy - q).T).max() for q in xy))
        tops = Counter(b for b in T['brand'][at] if b).most_common(3) if S.BRAND.get(name, 'a') else named(W, at) if g else []
        n = beside(W, x, k, S.NEAR_M)
        told = sorted(n.items(), key=lambda e: (-near.get(S.KINDS[e[0]], 1) * np.log1p(e[1]), e[0]))[:6]
        people = T['people'][lead]
        rows.append(['Z' + S.geohash(lon, lat), T['p'][lead], G.addr[int(T['d'][lead])].split('/')[-1], G.addr[sub].split('/')[-1], th, '' if en == th else en, by, round(lon, 5), round(lat, 5),
                     len(z), len({b or f'#{i}' for i, b in zip(at, T['brand'][at])}) if S.BRAND.get(name, 'a') else None, [list(t) for t in tops], origin, int(round(inside * 100)), anchors(W, x, name)[:4], [[S.KINDS[j], c] for j, c in told],
                     S.two(float(people)) if np.isfinite(people) else None, change(W, sub), soon(W, x, S.SOON_M),
                     int(round(wide, -1)), line[1], line[0], hood])
    rows.sort(key=lambda r: (-r[9], r[0]))
    same = Counter(r[4] for r in rows)
    for r in rows:                          # two neighbourhoods of one name: the place nearest to each tells them apart, else the subdistrict
        if same[r[4]] > 1:
            a = next((x for x in r[14] if x[0] in ('centre', 'market', 'station') and x[1] not in r[4]), None)
            i = G.s_index[r[3]]
            if a:
                r[4], r[5] = f'{r[4]} · {a[1]}', f'{r[5] or r[4]} · {a[2] or a[1]}'
            elif r[6] == 'r' and namer.road(Z.sphere(np.array([r[7]]), np.array([r[8]]))[0], 200):
                th, en = namer.road(Z.sphere(np.array([r[7]]), np.array([r[8]]))[0], 200)
                r[4], r[5] = f'{r[4]} · {th}', f'{r[5] or r[4]} · {en or th}'
            elif r[6] in 'rcm':
                r[4], r[5] = f"{r[4]} · {area_label(W, i, 'th')}", f'{r[5] or r[4]}, {G.name_en[i]}'
    tell_apart(W, rows)
    bound = [sum(h == j for line in lines for h in line[2]) for j in range(4)]
    fit, opened = openings(W, k, C, X, namer)
    around = Y.why(W.round, W, k, 7000 + S.ORDER.index(name), name)
    # the page shows a share that is sure and clearly more, or clearly less, than in the same districts (js/shell/zones.js): «nothing differs» under it would contradict it
    if around and not around['rows'] and any(r[5] and (r[3] >= 1.2 and r[1] >= 0.1 or r[3] <= 0.75 and r[2] >= 0.1) for r in liked):
        around = None
    cfg = W.index['datasets'][name]
    rule = {x: g[y] for x, y in (('sorts', 'sorts'), ('spot', 'spot'), ('oneASpot', 'one'), ('walkM', 'walk'), ('weigh', 'weigh')) if y in g}
    if g:
        rule |= {x: v for x, v in W.left_out.items() if v}
    return {'schema': S.SCHEMA, 'dataset': name, 'builtOn': W.index['builtOn'], 'asOf': cfg.get('asOf'), 'counted': W.total[name], 'placed': int(len(mine)), 'inside': int(sum(r[9] for r in rows)), 'bound': bound,
            **({'rule': rule} if rule else {}),
            'gather': {'how': how, 'reachM': reach, 'linkM': link, 'least': least, 'edges': Z.EDGES, 'ratio': None if ratio is None else [round(float(v), 2) for v in ratio], 'read': read},
            'likes': {'fields': ['what', 'share', 'expected', 'lift', 'n', 'sure'], 'rows': liked}, 'why': around,
            'fields': FIELDS, 'zones': rows, 'fit': fit, 'openFields': OPEN_FIELDS, 'openings': opened, 'said': said(name), **({'asked': asked(name)} if asked(name) else {})}


class Beside:
    """The settings of scripts/build-zones.py with one more kind, the last."""

    def __init__(self, S, name):
        self.of, self.KINDS = S, [*S.KINDS, name]

    def __getattr__(self, x):
        return getattr(self.of, x)


def build(W, only, S):
    W.S, W.areas = S, {}
    namer = Namer(W)
    C = cores(W)
    X = features(W, C)
    W.round = Y.Round(W)
    files, report = {}, {'cores': len(C), 'homesLeast': W.homes_least, 'kinds': {}}
    for name in only:
        V, k = (W.guest(name), len(S.KINDS)) if name in S.GUESTS else (W, S.KINDS.index(name))
        if name in S.GUESTS:
            V.S = Beside(S, name)
        near = {x['id'].split('.')[0]: x['lift'] for x in W.index['datasets'][name].get('near', []) if isinstance(x, dict) and 'id' in x and 'lift' in x}
        J = pack(V, k, C, X, namer, near)
        left = fill(J, {c: W.G.name_en[i] for c, i in W.G.s_index.items()})
        if left:
            print(name, 'no English name in names-en.json:', ' | '.join(sorted(set(left))[:12]), flush=True)
        files[f'{name}.json'] = S.dumps(J)
        report['kinds'][name] = {'placed': J['placed'], 'zones': len(J['zones']), 'inside': J['inside'], 'gather': J['gather'], 'likes': J['likes']['rows'], 'fit': J['fit'], 'openings': len(J['openings']),
                                 'how': Counter(r[12] for r in J['zones']), 'by': Counter(r[6] for r in J['zones']), 'bytes': len(files[f'{name}.json'].encode())}
        print(name, len(J['zones']), 'zones', len(J['openings']), 'openings', report['kinds'][name]['bytes'], 'bytes', flush=True)
    return files, report
