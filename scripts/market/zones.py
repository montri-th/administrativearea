"""Neighbourhoods of one kind of business (`citymeter-zones/1`): where its shops gather, how far the gathering reaches, and what
stands there. DATA_METHOD.md §28.

Every kind is read on its own, all over the country, from the points its own demo publishes:

  1. reach   How far does this kind gather with its own kind? Pairs of the same kind are counted by ring round every shop and set
             against what the 3 km round that shop would give if the kind stood like any other business there. The reach is the last
             ring, going out without a break, where they are at least GATHER times as many (REACH_LEAST to REACH_MOST metres). A kind
             that stands like the others, or keeps apart from its own, says so.
  2. peaks   How crowded with this kind is each shop's spot (near ones counting more)? A neighbourhood grows from a peak of that
             figure downhill over neighbours. Two peaks are one neighbourhood unless the ground between them is clearly lower than the
             lower peak: by more than chance would give (twice the square root of the count there) and by a fifth at least. The thin
             tail, under TAIL of the peak, is left out. A neighbourhood wider than WALK from its peak is read again more closely.
  3. keep    `least` shops of two brands or more (a shop without a brand counts as its own).

An observation from positions on one day. What stands near is never a cause, and a gathering is not sales, visitors or demand.
"""
import numpy as np
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

EDGES = [30, 75, 150, 225, 300, 400, 500, 700, 1000, 1500, 3000]
GATHER, REACH_LEAST, REACH_MOST = 1.25, 150, 500
LINK_FLAT, LINK_LEAST = 200, 150
VALLEY, SURE, TAIL, WALK = 1.2, 2.0, 0.2, 800
EARTH = 6371008.8


def sphere(lon, lat):
    a, b = np.radians(lon), np.radians(lat)
    return EARTH * np.column_stack((np.cos(b) * np.cos(a), np.cos(b) * np.sin(a), np.sin(b)))


def gathering(xyz, every_tree, most=4000, seed=7):
    """Pairs of the same kind by ring against the share this kind has within 3 km of each shop: (ratio by ring, shops read)."""
    pick = np.random.default_rng(seed).permutation(len(xyz))[:most]
    tree = cKDTree(xyz)
    count = lambda t: np.array([t.query_ball_point(xyz[pick], r, return_length=True) for r in EDGES]) - 1.0
    same, every = count(tree), count(every_tree)
    ok = (every[-1] >= 20) & (same[-1] >= 2)
    if ok.sum() < 100:
        return None, int(ok.sum())
    ring = lambda m: np.diff(np.vstack([np.zeros(len(pick)), m]), axis=0)[:, ok]
    expected = (ring(every) * (same[-1][ok] / every[-1][ok])).sum(1)
    return ring(same).sum(1) / np.maximum(expected, 1e-9), int(ok.sum())


def reach_of(ratio):
    """(the reach in metres, 0 = none; how the kind stands: gathers | like others | apart | few)."""
    if ratio is None:
        return 0, 'few'
    last = 0
    for edge, g in zip(EDGES[1:], ratio[1:]):          # the first ring holds the shops of one building: a centre, not a street
        if g < GATHER:
            break
        last = edge
    if last >= REACH_LEAST:
        return int(min(REACH_MOST, last)), 'gathers'
    return 0, 'apart' if np.mean(ratio[1:5]) < 0.95 else 'like others'


def link_of(reach):
    """How far apart two neighbours of one neighbourhood stand: half the reach (a gathering that shows up to 500 m has members some
    250 m from its middle), LINK_FLAT for a kind that does not gather."""
    return int(max(LINK_LEAST, reach / 2)) if reach else LINK_FLAT


def grow(xyz, link):
    """(the peak of every shop's neighbourhood, −1 = none; how crowded its spot is)."""
    n = len(xyz)
    near = cKDTree(xyz).query_ball_point(xyz, link)
    f = np.array([np.exp(-(np.linalg.norm(xyz[js] - xyz[i], axis=1) / (link / 2)) ** 2 / 2).sum() for i, js in enumerate(near)])
    order = np.lexsort((np.arange(n), -np.round(f, 9)))          # ties by place in the list, so a second build is the same
    rank = np.empty(n, dtype=int)
    rank[order] = np.arange(n)
    root, parent = np.full(n, -1), {}

    def find(r):
        while parent[r] != r:
            parent[r] = parent[parent[r]]
            r = parent[r]
        return r

    for i in order:
        up = [j for j in near[i] if rank[j] < rank[i]]
        if not up:
            root[i] = i
            parent[i] = i
            continue
        root[i] = find(root[min(up, key=lambda j: rank[j])])
        for j in up:
            a, b = find(root[i]), find(root[j])
            if a == b:
                continue
            low, high = (a, b) if rank[a] > rank[b] else (b, a)
            if f[low] < max(VALLEY * f[i], f[i] + SURE * np.sqrt(f[i])):
                parent[low] = high
        root[i] = find(root[i])
    top = np.array([find(r) for r in root], dtype=int) if n else np.zeros(0, dtype=int)
    return np.where(f >= TAIL * f[top], top, -1), f


def neighbourhoods(xyz, brand, link, least, walk=WALK):
    """The neighbourhoods of a kind as lists of its shops (places in `xyz`), the most crowded peak first in each; none reaches farther than `walk` from it."""
    out, todo = [], [(np.arange(len(xyz)), link)]
    while todo:
        rows, at = todo.pop()
        top, f = grow(xyz[rows], at)
        for t in np.unique(top[top >= 0]):
            for mine in pieces(xyz[rows], np.flatnonzero(top == t), at):
                if len(mine) < least or len({brand[rows[i]] or int(rows[i]) for i in mine}) < 2:
                    continue
                mine = mine[np.lexsort((mine, -np.round(f[mine], 9)))]
                far = np.linalg.norm(xyz[rows[mine]] - xyz[rows[mine[0]]], axis=1).max()
                if far > walk and at > 80:
                    todo.append((rows[np.sort(mine)], at * 0.7))
                    continue
                out.append(rows[mine])
    return out


def pieces(xyz, mine, link):
    """The parts of a neighbourhood whose shops stand one step apart: what a valley between two peaks cut off is no part of it."""
    t = cKDTree(xyz[mine])
    n, part = connected_components(t.sparse_distance_matrix(t, link), directed=False)
    return [mine[part == i] for i in range(n)]
