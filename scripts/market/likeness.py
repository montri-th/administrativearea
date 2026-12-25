"""Market packs: percentile tables, the areas most alike and the range of a count among them (DATA_METHOD.md §21).

An area is compared with areas of its own level only. Alike means alike in its people and its setting, never in the number of
shops of the dataset compared: residents, density, the shares of 60+ and 0–14, school students, factory workers and hotel rooms
per 1,000 residents, the price level of homes and rooms, the share of private students, the malls it holds, and how far it is
from a city centre. Every feature is put on one scale by its median and interquartile range within its level (logarithms for
counts), clipped at ±CLIP, weighted (WEIGHTS, an author's judgement tuned on two tests: how well the counts of nine registers
in an area are met by the median of its 20 areas, and reading twenty results with a retail planner's eye) and compared by the
Euclidean distance. Beyond FAR the 20th area is too different: the names are kept, no range is given.
"""
import numpy as np
from scipy.spatial import cKDTree

MIN_PEERS = 10          # a level among fewer areas than this is not given (the restaurant map covers 7 provinces: no table by province)
KEEP = 20
Q = np.linspace(0, 1, 41)
CLIP = 5.0
WEIGHTS = {
    'pop': 2.2, 'density': 1.3, 'share60': 0.5, 'share14': 0.4, 'students': 0.8, 'workers': 1.2, 'rooms': 1.6,
    'home_price': 0.4, 'room_price': 0.4, 'private': 0.5, 'mall': 1.3, 'centre': 1.0,
}
# An area is looked for among areas of its own setting: the classes of people per km² that touch its own.
DENSITY_CLASSES = {'P': [], 'D': [60, 150, 400, 1500, 5000], 'S': [60, 150, 400, 1500, 5000]}
FAR = {'P': 6.7, 'D': 4.9, 'S': 3.9}     # about the farthest 2 % of each level, where the test error is twice the usual


def percentiles(values, digits):
    v = np.asarray(values, dtype=float)
    v = v[np.isfinite(v)]
    if len(v) < MIN_PEERS:
        return None
    q = np.quantile(v, Q)
    out = [round(float(x), digits) if digits else int(round(float(x))) for x in q]
    return {'n': int(len(v)), 'q': out}


def midrank(q, value):
    """What the module does with a table: the share of the 41 samples below the value, half of the equal ones."""
    below = sum(1 for x in q if x < value)
    same = sum(1 for x in q if x == value)
    return 100 * (below + same / 2) / len(q)


def robust(x):
    x = np.asarray(x, dtype=float)
    ok = np.isfinite(x)
    med = np.median(x[ok]) if ok.any() else 0.0
    q1, q3 = np.quantile(x[ok], [0.25, 0.75]) if ok.any() else (0, 1)
    span = (q3 - q1) / 1.349
    if span <= 1e-9:
        span = np.std(x[ok]) or 1.0
    z = (x - med) / span
    return np.clip(np.where(ok, z, np.nan), -CLIP, CLIP)


def similar(level, idx, F, density):
    """F: {feature: values over idx}. → (order: idx positions of the KEEP nearest, distance of the last)."""
    names = list(WEIGHTS)
    Z = np.column_stack([robust(F[k]) for k in names])
    cls = np.searchsorted(DENSITY_CLASSES[level], density, side='right') if DENSITY_CLASSES[level] else np.zeros(len(idx), dtype=int)
    # a price nobody records is read as the middle of the same setting, so that a gap makes no area look special
    for j in range(Z.shape[1]):
        for c in np.unique(cls):
            rows = cls == c
            gap = rows & ~np.isfinite(Z[:, j])
            if gap.any():
                known = Z[rows & np.isfinite(Z[:, j]), j]
                Z[gap, j] = np.median(known) if len(known) else 0.0
    X = Z * np.array([WEIGHTS[k] for k in names])
    order = np.full((len(idx), KEEP), -1)
    far = np.full(len(idx), np.nan)
    for c in np.unique(cls):
        me = np.flatnonzero(cls == c)
        pool = np.flatnonzero(np.abs(cls - c) <= 1) if DENSITY_CLASSES[level] else np.arange(len(idx))
        tree = cKDTree(X[pool])
        k = min(KEEP + 1, len(pool))
        dist, near = tree.query(X[me], k=k)
        for r, i in enumerate(me):
            cand = [(round(float(dd), 9), int(pool[n])) for dd, n in zip(dist[r], near[r]) if pool[n] != i]
            cand.sort()
            cand = cand[:KEEP]
            order[i, :len(cand)] = [n for _, n in cand]
            far[i] = cand[-1][0] if cand else np.nan
    return order, far


def ranges(order, counts, known):
    """[p25, median, p75] of a count among the similar areas that the dataset covers; None with fewer than ten, and for an area the dataset does not cover itself."""
    out = [None] * len(order)
    for i, row in enumerate(order):
        r = row[row >= 0]
        r = r[known[r]]
        if known[i] and len(r) >= MIN_PEERS:
            q = np.quantile(counts[r], [0.25, 0.5, 0.75])
            out[i] = [int(x) if float(x).is_integer() else round(float(x), 1) for x in q]
    return out
