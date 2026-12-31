"""Neighbourhoods of business, the outline: it follows the edges of the buildings, by the rule the outlines of CityMETER · Commercial
District follow (line B of its DATA_METHOD §2c) — buildings joined across gaps up to about 90 m, trimmed back to about 11 m round
the outermost ones, holes filled, two neighbours split between them. A commercial district grows as far as its buildings run on;
a neighbourhood of one business stops with its shops, so only the buildings near them take part:

  1  every shop is tied to its building: the one its demo has checked, else the one its point stands in, else the nearest within 25 m
     (scripts/market/buildings.py);
  2  every building with half of its ground or more inside the reach of the shops (about 60 m round them, joined between shops one
     step apart) that is nearer to these shops than to those of the next neighbourhood comes with them. An arm of a building (under
     70 m wide, more than 90 m from every shop) is left out: a wall, a covered walk, a long shed;
  3  joined over gaps up to JOIN x 2 and trimmed back, so that OFFSET is left round the outermost buildings; a building half inside
     what that joins is taken whole, any other is left out along its wall;
  4  one piece that holds every shop, without holes; a corner less than STEP out of line is dropped.

The footprints are CityMETER Building V4, read from a cache outside the repository (one file per map tile at zoom 12: `ring_feat`,
`ring_off`, `xy` in units of 1/4096 of the tile). Ground without buildings — water, parks, fields — is never drawn in by itself;
only a gap under 90 m between two of the buildings is. DATA_METHOD.md §28."""
import math
from pathlib import Path

import cv2
import numpy as np
import shapely

Z12, UNITS = 2 ** 12, 4096
JOIN, OFFSET, OWN_M, SPOT_M = 45.0, 11.0, 25.0, 14.0
ARM_WIDE, ARM_FAR, ARM_CORNER = 70.0, 90.0, 40.0   # a part of a building narrower than the one and farther than the other from every shop is an arm of it
CELL, STEP, TOOTH = 2.5, 4.0, 6.0
M_LAT, M_LON = 110574.0, 111320.0


class Footprints:
    def __init__(self, folder):
        self.folder, self.tiles = Path(folder), {}

    def tile(self, x, y):
        if (x, y) not in self.tiles:
            if len(self.tiles) > 24:
                self.tiles.pop(next(iter(self.tiles)))
            f = self.folder / f'{x}_{y}.npz'
            if not f.exists():
                self.tiles[x, y] = None
            else:
                d = np.load(f)
                feat, off, xy = d['ring_feat'], d['ring_off'], d['xy']
                w = np.minimum.reduceat(xy[:, 0], off[:-1]), np.minimum.reduceat(xy[:, 1], off[:-1]), np.maximum.reduceat(xy[:, 0], off[:-1]), np.maximum.reduceat(xy[:, 1], off[:-1])
                self.tiles[x, y] = feat, off, xy, np.stack(w, 1)
        return self.tiles[x, y]

    def near(self, west, south, east, north):
        """Buildings that meet a box, each a list of rings [[lon, lat], …]."""
        unit = Z12 * UNITS
        gx = lambda lon: (lon + 180) / 360 * unit
        gy = lambda lat: (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * unit
        a, b, c, d = gx(west), gy(north), gx(east), gy(south)
        out = []
        pad = 400                                    # a building belongs to the tile of its middle and may reach into the next
        for x in range(int((a - pad) // UNITS), int((c + pad) // UNITS) + 1):
            for y in range(int((b - pad) // UNITS), int((d + pad) // UNITS) + 1):
                t = self.tile(x, y)
                if t is None:
                    continue
                feat, off, xy, box = t
                hit = np.flatnonzero((box[:, 0] <= c) & (box[:, 2] >= a) & (box[:, 1] <= d) & (box[:, 3] >= b))
                last = None
                for i in hit:
                    p = xy[off[i]:off[i + 1]]
                    lon = p[:, 0] / unit * 360 - 180
                    lat = np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * p[:, 1] / unit))))
                    ring = np.stack((lon, lat), 1)
                    if feat[i] == last:
                        out[-1].append(ring)
                    else:
                        out.append([ring])
                    last = feat[i]
        return out


def reach(xy, link):
    """The ground near the shops: circles joined and drawn in again to about 60 m from them. Metres in, a polygon in metres out."""
    r, at = max(110.0, link * 0.62), np.unique(np.round(xy), axis=0)
    while True:                                      # a longer step between two shops asks for wider circles
        g = shapely.union_all([shapely.Point(p).buffer(r, quad_segs=6) for p in at]).buffer(60 - r, quad_segs=6)
        if g.geom_type == 'Polygon' and not g.is_empty:
            return shapely.Polygon(g.exterior)
        r *= 1.12


def away(mask):
    """How far each cell is from the mask, in metres."""
    if not mask.any():
        return np.full(mask.shape, 1e9, np.float32)
    return cv2.distanceTransform((~mask).astype(np.uint8), cv2.DIST_L2, 5) * CELL


def joined(mask, gap, left):
    """The mask joined over gaps up to twice `gap`, trimmed back so that `left` metres stay round it."""
    return away(~(away(mask) <= gap)) > gap - left


def filled(mask):
    """The mask without holes."""
    pad = np.pad(mask, 1).astype(np.uint8)
    flood = pad.copy()
    cv2.floodFill(flood, None, (0, 0), 2)
    return (flood != 2)[1:-1, 1:-1]


def outline(shops, others, link, prints, checked=((), ()), sure=None):
    """shops, others: [[lon, lat], …] of this neighbourhood and of the same kind's others near it; checked: the interior points and the
    outlines of buildings its demos have checked, `sure` the shops they belong to (scripts/market/buildings.py).
    The outline [[lon, lat], …], open, and for each shop how its building was found: 0 checked, 1 the one it stands in, 2 the nearest, 3 none."""
    lon0, lat0 = float(shops[0][0]), float(shops[0][1])
    kx = M_LON * math.cos(math.radians(lat0))
    flat = lambda p: np.column_stack(((p[:, 0] - lon0) * kx, (p[:, 1] - lat0) * M_LAT))
    xy = flat(np.asarray(shops, float))
    known = flat(np.asarray(checked[0], float)) if len(checked[0]) else np.zeros((0, 2))
    hosts = [flat(np.asarray(r, float)) for r in checked[1]]
    near = reach(xy, link)
    far = 380.0                                      # a shop's own building may reach well beyond the shops
    w, s, e, n = near.bounds
    w, s, e, n = w - far, s - far, e + far, n + far
    for p in [known, *hosts]:                        # and a checked site further still
        if len(p):
            w, s, e, n = min(w, p[:, 0].min() - 120), min(s, p[:, 1].min() - 120), max(e, p[:, 0].max() + 120), max(n, p[:, 1].max() + 120)
    W, H = int((e - w) / CELL) + 1, int((n - s) / CELL) + 1
    grid = lambda p: np.round((p - (w, s)) / CELL).astype(np.int32)

    # the ground: every building has a number, 0 is open ground
    rings = [[flat(r) for r in b] for b in prints.near(lon0 + (w + 60) / kx, lat0 + (s + 60) / M_LAT, lon0 + (e - 60) / kx, lat0 + (n - 60) / M_LAT)]
    label = np.zeros((H, W), np.int32)
    for i, b in enumerate(rings):
        cv2.fillPoly(label, [grid(r) for r in b], i + 1)
    many = len(rings) + 1
    size = np.maximum(np.bincount(label.ravel(), minlength=many), 1)
    share = lambda m: np.bincount(label[m], minlength=many) / size
    built = label > 0
    if built.any():
        d, lab = cv2.distanceTransformWithLabels((~built).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
        ys, xs = np.nonzero(built)
        who = np.zeros(lab.max() + 1, np.int32)
        who[lab[ys, xs]] = label[ys, xs]
        nearest = lambda x, y: (who[lab[y, x]], d[y, x] * CELL)
    else:
        nearest = lambda x, y: (0, 1e9)

    # 1: the building of every shop, a checked one first
    at, mine, extra = grid(xy), np.zeros(many, bool), np.zeros((H, W), np.uint8)
    for r in hosts:
        one = np.zeros((H, W), np.uint8)
        cv2.fillPoly(one, [grid(r)], 1)
        extra |= one
        over = np.bincount(label[one > 0], minlength=many)
        over[0] = 0
        mine |= over / size >= 0.5                   # what stands on the host's ground …
        if over.max() >= 0.3 * max(1, one.sum()):    # … and the footprint that is the host itself, drawn wider here
            mine[over.argmax()] = True
    for x, y in grid(known) if len(known) else ():
        b, m = nearest(x, y)
        if m <= OWN_M:
            mine[b] = True
    how = []
    for i, (x, y) in enumerate(at):
        b, m = nearest(x, y)
        if sure is not None and sure[i] and mine.any():
            how.append(0)
            continue
        how.append(1 if m == 0 else 2 if m <= OWN_M else 3)
        if m <= OWN_M:
            mine[b] = True
        if m > 0:
            cv2.circle(extra, (int(x), int(y)), int(round(SPOT_M / CELL)), 1, -1)
    extra = extra > 0
    dots = np.zeros((H, W), bool)
    dots[at[:, 1], at[:, 0]] = True
    alone = away(dots)                               # metres from the nearest shop
    dots = dots | extra
    if len(known):
        k = grid(known)
        dots[k[:, 1], k[:, 0]] = True

    # 2: the buildings among them, and what is an arm of one
    ground = np.zeros((H, W), np.uint8)
    cv2.fillPoly(ground, [grid(np.array(near.exterior.coords))], 1)
    broad = away(away(~built) > ARM_WIDE / 2) <= ARM_WIDE / 2                       # the parts at least ARM_WIDE wide; a corner beyond them is no arm
    arms = built & (ground == 0) & (away(dots) > ARM_FAR) & (away(broad) > ARM_CORNER)
    take = share(ground > 0) >= 0.5
    theirs = np.zeros((H, W), bool)
    if len(others):
        o = grid(flat(np.asarray(others, float)))
        o = o[(o[:, 0] >= 0) & (o[:, 0] < W) & (o[:, 1] >= 0) & (o[:, 1] < H)]
        b = np.zeros((H, W), bool)
        b[o[:, 1], o[:, 0]] = True
        theirs = away(b) < alone                     # two neighbourhoods part halfway
        take &= share(theirs) < 0.5
        held = np.zeros(many, bool)
        held[label[o[:, 1], o[:, 0]]] = True
        held[0] = False
        take &= ~held                                # a building one of their shops stands in is theirs …
        shared = (mine & held)[label]                # … and one that holds shops of both, an airport or a mall, is split between them
        if len(hosts) and extra[o[:, 1], o[:, 0]].any():
            shared |= extra
        extra &= ~(shared & theirs)
        arms |= shared & theirs
    take[0] = False
    mine |= take

    # 3: joined, trimmed back; a building half inside is taken whole, any other left out along its wall
    body = (mine[label] & ~arms) | extra
    area = filled(joined(body, JOIN, OFFSET))
    more = (share(area) >= 0.5) & ~(share(theirs) >= 0.5)
    more[0] = False
    mine |= more
    body = (mine[label] & ~arms) | extra
    area = filled(joined(body, JOIN, OFFSET)) & ~(built & ~mine[label]) & ~theirs
    area = joined(area, TOOTH, 0.0)                  # a slit narrower than twice TOOTH is closed, a tooth as thin is cut …
    area = away(away(~area) > TOOTH) <= TOOTH
    area = filled(area | body)                       # … and no building of the neighbourhood loses a corner

    # 4: one piece round every shop
    area = one_piece(area | (alone <= OFFSET), at)
    area |= away(area & ~(away(away(~area) > TOOTH) <= TOOTH)) <= TOOTH             # a neck between two parts is as wide as a lane
    return trace(area, (w, s), lon0, lat0, kx), how


def one_piece(area, at):
    """The parts the shops stand in, joined where they are apart: by the ground between them only."""
    k, lab = cv2.connectedComponents(area.astype(np.uint8), connectivity=4)
    keep = np.unique(lab[at[:, 1], at[:, 0]])
    keep = keep[keep > 0]
    area = np.isin(lab, keep)
    gap = JOIN
    while len(keep) > 1 and gap < 400:
        gap *= 1.35
        bridge = joined(area, gap, 0.0) & ~area
        _, b = cv2.connectedComponents(bridge.astype(np.uint8), connectivity=4)
        ring = cv2.dilate(area.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
        parts = cv2.connectedComponents(area.astype(np.uint8), connectivity=4)[1]
        grown = cv2.dilate(parts.astype(np.float32), np.ones((3, 3), np.uint8)).astype(np.int32)
        low = -cv2.dilate(-np.where(parts > 0, parts, 1e6).astype(np.float32), np.ones((3, 3), np.uint8)).astype(np.int32)
        touch = {}
        ys, xs = np.nonzero(bridge & ring)
        for i, p, q in zip(b[ys, xs], grown[ys, xs], low[ys, xs]):
            touch.setdefault(int(i), set()).update((int(p), int(q)))
        good = [i for i, t in touch.items() if len(t) > 1]
        area = filled(area | np.isin(b, good))
        lab = cv2.connectedComponents(area.astype(np.uint8), connectivity=4)[1]
        keep = np.unique(lab[at[:, 1], at[:, 0]])
        keep = keep[keep > 0]
    return area


def trace(area, origin, lon0, lat0, kx):
    c, _ = cv2.findContours(area.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    c = max(c, key=cv2.contourArea)
    p = cv2.approxPolyDP(c, STEP / CELL, True)[:, 0, :].astype(float) * CELL + origin
    g = shapely.make_valid(shapely.Polygon(p))
    if g.geom_type != 'Polygon':                     # a corner the simpler line crossed itself at
        g = max((x for x in shapely.get_parts(g) if x.geom_type == 'Polygon'), key=lambda x: x.area)
    p = np.array(g.exterior.coords)[:-1]
    return np.column_stack((lon0 + p[:, 0] / kx, lat0 + p[:, 1] / M_LAT))
