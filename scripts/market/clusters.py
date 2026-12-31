"""Clusters of one line of business over neighbouring subdistricts (`citymeter-clusters/1`): for what is known by its subdistrict and not by its
building, a factory of the register or a company newly registered. DATA_METHOD.md §30.

  1  thick   Round the middle of every subdistrict (`near` metres) the line's share of all factories, or of all new companies, is set against its
             share of the whole country. A subdistrict belongs where the line is at least LIFT times its share and the difference is three standard
             errors or more, on `least` of them or more.
  2  grow    From the thickest subdistrict downhill over those that touch, as a neighbourhood of shops grows from its busiest spot (zones.py): two
             peaks are one cluster unless the ground between them is clearly lower; none reaches farther than `most` metres from its peak.
  3  keep    `least` of the line inside, and as thick on its own ground as in the circles that found it (LIFT times the share of the country or
             more). Only subdistricts that hold one are drawn.

Standing together is an observation of addresses. Nobody here is known to buy from anybody."""
from collections import Counter

import numpy as np
import shapely
from scipy.sparse import coo_matrix
from scipy.spatial import cKDTree

import zones as Z

SURE_Z, VALLEY, SURE = 3.0, 1.2, 2.0
SIMPLE, WIDEST = 0.0006, 0.003       # an outline is a union of official outlines, drawn to about 60 m, a wide one (farm chains) to 300 m at most


class Ground:
    """The 7,436 subdistricts: their middles, who touches whom, and sums round each."""

    def __init__(self, G):
        self.G, self.s0, self.geoms = G, G.s0, G.geoms
        self.n = len(self.geoms)
        c = shapely.centroid(self.geoms)
        self.xyz = Z.sphere(shapely.get_x(c), shapely.get_y(c))
        self.tree, self.rings = cKDTree(self.xyz), {}
        a, b = shapely.STRtree(self.geoms).query(self.geoms, predicate='dwithin', distance=0.0005)
        self.touch = coo_matrix((np.ones(len(a)), (a, b)), shape=(self.n, self.n)).tocsr()

    def around(self, v, m):
        if m not in self.rings:
            js = self.tree.query_ball_point(self.xyz, m)
            i = np.repeat(np.arange(self.n), [len(j) for j in js])
            self.rings[m] = coo_matrix((np.ones(len(i)), (i, np.concatenate([np.sort(j) for j in js]))), shape=(self.n, self.n)).tocsr()
        return self.rings[m] @ v

    def far(self, i, j):
        return float(np.linalg.norm(self.xyz[i] - self.xyz[j]))


def grow(E, v, every, near, lift, least, most):
    """v, every: how many of the line and of all stand in each subdistrict → [subdistricts of a cluster, its thickest first], largest first."""
    vr, er, p = E.around(v, near), E.around(every, near), v.sum() / every.sum()
    exp = er * p
    z = (vr - exp) / np.sqrt(np.maximum(exp * (1 - p), 1e-9))
    core = (z >= SURE_Z) & (vr >= lift * exp) & (vr >= least)
    k = np.flatnonzero(core)
    order = k[np.lexsort((k, -np.round(vr[k], 9)))]
    rank = np.full(E.n, E.n)
    rank[order] = np.arange(len(order))
    root, parent = np.full(E.n, -1), {}

    def find(r):
        while parent[r] != r:
            parent[r] = parent[parent[r]]
            r = parent[r]
        return r

    for i in order:
        up = [j for j in E.touch.indices[E.touch.indptr[i]:E.touch.indptr[i + 1]] if rank[j] < rank[i]]
        up = [j for j in up if E.far(find(root[j]), i) <= most]
        if not up:
            root[i], parent[i] = i, i
            continue
        root[i] = find(root[min(up, key=lambda j: rank[j])])
        for j in up:
            a, b = find(root[i]), find(root[j])
            if a == b:
                continue
            low, high = (a, b) if rank[a] > rank[b] else (b, a)
            if vr[low] < max(VALLEY * vr[i], vr[i] + SURE * np.sqrt(vr[i])) and E.far(low, high) <= most:
                parent[low] = high
        root[i] = find(root[i])
    out = {}
    for i in order:
        if v[i] > 0:
            out.setdefault(int(find(root[i])), []).append(int(i))
    keep = [np.array(sorted(q, key=lambda i: (-v[i], i))) for q in out.values() if v[q].sum() >= least and v[q].sum() >= lift * p * every[q].sum()]
    return sorted(keep, key=lambda q: (-v[q].sum(), q[0]))


def outline(E, q, encode):
    """The subdistricts of a cluster as one shape: its rings as encoded polylines, one space between two; holes are filled."""
    g = shapely.union_all([shapely.buffer(E.geoms[i], 0.0002) for i in q])
    g = shapely.simplify(g, min(WIDEST, max(SIMPLE, float(np.sqrt(g.area)) / 110)))
    parts = [p for p in shapely.get_parts(g) if p.geom_type == 'Polygon' and p.area > 1e-6]
    parts.sort(key=lambda p: -p.area)
    return ' '.join(encode(np.array(p.exterior.coords)[:-1]) for p in parts)


def called(E, q, v, taken):
    """A cluster is named after the one or two districts that hold most of it; a second one of a name takes its thickest subdistrict too."""
    G, s0 = E.G, E.s0
    n = Counter()
    for i in q:
        n[int(G.d_of[s0 + i])] += int(v[i])
    top = [d for d, c in n.most_common(2) if c >= 0.3 * sum(n.values())] or [n.most_common(1)[0][0]]
    th, en = '–'.join(G.name[d] for d in top), ' – '.join(G.name_en[d] for d in top)
    if th in taken:
        th, en = f'{th} · {G.name[s0 + q[0]]}', f'{en} · {G.name_en[s0 + q[0]]}'
    k, base = 2, (th, en)
    while th in taken:
        th, en, k = f'{base[0]} ({k})', f'{base[1]} ({k})', k + 1
    taken.add(th)
    return th, en
