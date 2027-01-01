"""Market packs: what stands near a kind of place more often than expected (`near`, contract §5).

For two datasets a and b with points: the share of a's places with a b within 300 m (straight line), against the same share
for all business places of the same subdistricts, weighted to where a's places are. Places inside a shopping centre are read
apart: on the street neither a's places nor b's inside a centre count; inside centres the question is which of them hold both.
Two registers can hold the same shop (a drugstore is in Beauty Stores and in Pharmacy, a homeware chain in Hobby Stores and in
Furniture): a place of the same brand, or on the very same point, is that shop and never its own neighbour. An observation,
never a cause.
"""
import re
from collections import defaultdict

import numpy as np
from scipy.spatial import cKDTree

RADIUS = 300.0
TWIN_M = 60.0
MALL_M = 200.0          # a place this near a shopping centre's point is read as standing in it (a centre has one point, not an outline)
Z_MIN = 3.0             # the share must stand three standard errors above the expected one: with some 1,500 pairs tried, chance alone would otherwise give dozens
EARTH = 6371008.8
clean = lambda v: re.sub(r'[\W_]+', '', str(v or '').lower())
# registers of places that are not shops or services to walk into: they do not make the yardstick “all business places”
NOT_BUSINESS = ('condominium', 'housingestate', 'factory', 'industrialestate', 'shophouserent', 'shophousesale', 'landsale', 'office', 'touristdestination')
# registers of destinations: one place is often in two of them (a museum is in Arts and Edutainment and in Tourist Destination, a
# theme park in Playground too), so between these a place within TWIN_M is taken as the same place whatever its name
SAME_PLACE = ('touristdestination', 'artsedutainment', 'park', 'temple', 'marketfoodcourt', 'playground', 'cinematheatre')


def sphere(lon, lat):
    a, b = np.radians(lon), np.radians(lat)
    return EARTH * np.column_stack((np.cos(b) * np.cos(a), np.cos(b) * np.sin(a), np.sin(b)))


class Places:
    """The places of one dataset (or one of its kinds) that have a point."""

    def __init__(self, name, xyz, sub, brand, mall):
        self.name, self.xyz, self.sub, self.brand, self.mall = name, xyz, sub, brand, mall


def has_near(points, brand, tree, b_brand, b_n, twin=False):
    """For each point: is there a place of b within RADIUS that is not the same shop?"""
    out = np.zeros(len(points), dtype=bool)
    if not b_n:
        return out
    k = min(4, b_n)
    dist, at = tree.query(points, k=k, distance_upper_bound=RADIUS)
    if k == 1:
        dist, at = dist[:, None], at[:, None]
    for j in range(k):
        ok = np.isfinite(dist[:, j]) & ~out
        rows = np.flatnonzero(ok)
        if not len(rows):
            break
        same = (dist[rows, j] < (TWIN_M if twin else 1.0)) | ((brand[rows] == b_brand[at[rows, j]]) & (brand[rows] != '') & (dist[rows, j] < TWIN_M))
        out[rows[~same]] = True
    return out


def street(sets, base, targets, least=50, small=30, small_n=400):
    """{a: [(b, lift, share, n)]} over the places outside shopping centres; b among `targets`."""
    open_air = {k: ~v.mall for k, v in sets.items()}
    trees = {k: (cKDTree(sets[k].xyz[open_air[k]]) if open_air[k].any() else None) for k in targets}
    b_brand = {k: v.brand[open_air[k]] for k, v in sets.items()}
    base_rows = np.flatnonzero(~base.mall & (base.sub > 0))
    base_share = {}
    for b, t in trees.items():
        if t is None:
            continue
        hit = has_near(base.xyz[base_rows], base.brand[base_rows], t, b_brand[b], len(b_brand[b]))
        n = np.bincount(base.sub[base_rows], minlength=9000)
        base_share[b] = np.bincount(base.sub[base_rows], weights=hit, minlength=9000) / np.maximum(n, 1), n
    out = {}
    for a, v in sets.items():
        rows = np.flatnonzero(open_air[a] & (v.sub > 0))
        n = len(rows)
        if n < (small if len(v.sub) < small_n else least):
            continue
        found = []
        for b, t in trees.items():
            if t is None or b.split('.')[0] == a.split('.')[0]:
                continue
            share, basis = base_share[b]
            use = rows[basis[v.sub[rows]] >= 5]
            if len(use) < small:
                continue
            twin = a.split('.')[0] in SAME_PLACE and b.split('.')[0] in SAME_PLACE
            seen = has_near(v.xyz[use], v.brand[use], t, b_brand[b], len(b_brand[b]), twin).mean()
            expected = share[v.sub[use]].mean()
            sure = 0 < expected < 1 and (seen - expected) / np.sqrt(expected * (1 - expected) / len(use)) >= Z_MIN
            if expected > 0 and sure and seen >= 0.10 and seen / expected >= 1.25:
                found.append((b, round(float(seen / expected), 2), round(float(seen), 3), int(len(use))))
        out[a] = sorted(found, key=lambda x: (-x[1], x[0]))
    return out


SIZE_CUTS = [10, 30, 100]          # shops a centre's list holds: a centre is compared with centres of its own size class


def centres(holds, size, least=30):
    """{a: [(b, lift, share, n)]} over shopping centres with a shop list: holds = {dataset: set of centre ids}, size = {centre: shops listed}.

    Large centres hold every kind of shop, so the expected share is the one among centres of the same size class, weighted to
    the classes a's centres are in: what is left is what a and b share beyond the size of the centre."""
    every = sorted(size)
    cls = {v: int(np.searchsorted(SIZE_CUTS, size[v], side='right')) for v in every}
    members = defaultdict(list)
    for v in every:
        members[cls[v]].append(v)
    out = {}
    for a, mine in holds.items():
        if len(mine) < least:
            continue
        found = []
        for b, theirs in holds.items():
            if b == a or not theirs:
                continue
            share = len(mine & theirs) / len(mine)
            rate = {c: sum(1 for v in vs if v in theirs) / len(vs) for c, vs in members.items()}
            expected = sum(rate[cls[v]] for v in mine) / len(mine)
            sure = 0 < expected < 1 and (share - expected) / np.sqrt(expected * (1 - expected) / len(mine)) >= Z_MIN
            if sure and share >= 0.10 and share / expected >= 1.25:
                found.append((b, round(share / expected, 2), round(share, 3), len(mine)))
        out[a] = sorted(found, key=lambda x: (-x[1], x[0]))
    return out
