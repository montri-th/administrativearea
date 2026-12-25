"""Market packs: the country's areas and where a record stands in them.

77 provinces, 928 districts and 7,436 subdistricts with the names, codes and areas of the family's subdistrict files
(data/subdistricts/<CODE>.json, `citymeter-subdistricts/1`). The rule for a record is the shared one of js/shell/subareas.js:
its own code goes first (its own district by code, or by the exact official name), else its point; a point outside every
outline of its province belongs to a subdistrict within 150 m; a record whose point stands in another district than the one
it states keeps its district and has no subdistrict. A record is never moved, and one nobody can place is counted as such.
"""
import json
import re
from pathlib import Path

import numpy as np
import shapely
from shapely.geometry import Polygon

NEAR_M = 150.0
M_LAT, M_LON = 110574.0, 111320.0
PREFIX = re.compile(r'^(?:อำเภอ|อ\.|เขต|A\.|Amphoe\s|Khet\s)\s*', re.I)
plain = lambda v: PREFIX.sub('', str(v or '').strip()).strip()


def ring(steps):
    a = np.asarray(steps, dtype=np.int64).reshape(-1, 2)
    return np.cumsum(a, axis=0)


class Gazetteer:
    """addresses: 'TH', then the provinces, the districts and the subdistricts, each in the order of its official code."""

    def __init__(self, folder, provinces_geojson):
        folder = Path(folder)
        docs = sorted((json.loads(f.read_bytes()) for f in sorted(folder.glob('*.json'))), key=lambda d: d['dopa'])
        names = {f['properties'].get('id', f.get('id')): f['properties'] for f in provinces_geojson['features']}
        self.codes = [d['province'] for d in docs]
        self.dopa = {d['province']: d['dopa'] for d in docs}
        self.read = [(d['province'], d['retrievedOn']) for d in docs]
        self.addr, self.name, self.name_en, self.km2, self.level, self.label = ['TH'], ['ประเทศไทย'], ['Thailand'], [0.0], ['C'], [None]
        self.p_of, self.d_of = [-1], [-1]
        for d in docs:
            sqm = sum(x[3] for x in d['districts'])
            self._add(d['province'], names[d['province']]['name'], names[d['province']]['nameEn'], sqm, 'P', None, -1, -1)
        self.p_index = {c: 1 + i for i, c in enumerate(self.codes)}
        self.d_index, self.s_index = {}, {}
        for d in docs:
            for code, th, en, sqm, lon, lat in d['districts']:
                self.d_index[code] = self._add(f"{d['province']}/D/{code}", th, en, sqm, 'D', (lon, lat), self.p_index[d['province']], -1)
        geoms = []
        for d in docs:
            for code, th, en, sqm, lon, lat, polys in d['units']:
                self.s_index[code] = self._add(f"{d['province']}/S/{code}", th, en, sqm, 'S', (lon, lat), self.p_index[d['province']], self.d_index[code[:4]])
                g = [Polygon(ring(p[0]) / 1e5, [ring(h) / 1e5 for h in p[1:]]) for p in polys]
                geoms.append(g[0] if len(g) == 1 else shapely.multipolygons(g))
        self.km2[0] = sum(self.km2[1:78])
        self.n = len(self.addr)
        self.index = {a: i for i, a in enumerate(self.addr)}
        self.level = np.array(self.level)
        self.p_of, self.d_of, self.km2 = np.array(self.p_of), np.array(self.d_of), np.array(self.km2)
        self.P = np.arange(1, 78)
        self.D = np.flatnonzero(self.level == 'D')
        self.S = np.flatnonzero(self.level == 'S')
        self.geoms = np.array(geoms, dtype=object)
        self.tree = shapely.STRtree(self.geoms)
        self.s0 = int(self.S[0])
        self.names = {}
        for i in self.D:
            by = self.names.setdefault(int(self.p_of[i]), {})
            by[self.name[i]] = i
            if self.name_en[i]:
                by[self.name_en[i].lower()] = i
        for p, by in self.names.items():
            capital = by.get('เมือง' + self.name[p])
            if capital:
                by.setdefault('เมือง', capital)
                by.setdefault('mueang', capital)
        self.sub_names = {}
        for i in self.S:
            self.sub_names.setdefault((int(self.d_of[i]), self.name[i]), []).append(int(i))

    def _add(self, addr, th, en, sqm, level, label, p, d):
        self.addr.append(addr)
        self.name.append(th)
        self.name_en.append(en or '')
        self.km2.append(sqm / 1e6)
        self.level.append(level)
        self.label.append(label)
        self.p_of.append(p)
        self.d_of.append(d)
        return len(self.addr) - 1

    def stated_district(self, p, text):
        """The district a record states: its code, or an exact official name in its province; else -1."""
        if not text:
            return -1
        if text.isdigit():
            return self.d_index.get(text[:4], -1)
        if p < 1:
            return -1
        by, t = self.names[p], plain(text)
        return by.get(t, by.get(t.lower(), -1)) if t else -1

    def subdistrict_at(self, lon, lat, p):
        """The subdistrict of every point, looked for in the record's own province p (−1: in any); −1 where none is."""
        n = len(lon)
        out = np.full(n, -1)
        pts = shapely.points(lon, lat)
        a, g = self.tree.query(pts, predicate='intersects')
        order = np.lexsort((g, a))
        a, g = a[order], g[order]
        own = (p[a] < 1) | (self.p_of[self.s0 + g] == p[a])
        a, g = a[own], g[own]
        first = np.unique(a, return_index=True)[1]
        out[a[first]] = self.s0 + g[first]
        left = np.flatnonzero(out < 0)
        if len(left):
            pad = NEAR_M / (M_LON * 0.93)
            boxes = shapely.box(lon[left] - pad, lat[left] - pad, lon[left] + pad, lat[left] + pad)
            b, g = self.tree.query(boxes)
            for k in np.unique(b):
                i = left[k]
                best = (NEAR_M, -1)
                kx = M_LON * np.cos(np.radians(lat[i]))
                for j in np.sort(g[b == k]):
                    if p[i] >= 1 and self.p_of[self.s0 + j] != p[i]:
                        continue
                    local = shapely.transform(self.geoms[j], lambda c: np.column_stack(((c[:, 0] - lon[i]) * kx, (c[:, 1] - lat[i]) * M_LAT)))
                    m = local.distance(shapely.Point(0, 0))
                    if m < best[0]:
                        best = (m, int(j))
                if best[1] >= 0:
                    out[i] = self.s0 + best[1]
        return out

    def place(self, rec):
        """rec: {p, d, s, lon, lat} lists as records.mjs writes them → (province, district, subdistrict, the subdistrict of the point, the district the record states) as indexes, −1 where nobody can say."""
        n = len(rec['p'])
        p = np.array([self.p_index.get(c, -1) for c in rec['p']])
        d = np.array([self.stated_district(p[i], t) for i, t in enumerate(rec['d'])])
        d[(d >= 0) & (self.p_of[d] != p)] = -1
        s = np.array([self.s_index.get(c, -1) if c else -1 for c in rec['s']])
        lon = np.array([np.nan if v is None else v for v in rec['lon']], dtype=float)
        lat = np.array([np.nan if v is None else v for v in rec['lat']], dtype=float)
        # a point the register has not verified places nothing
        sure = np.array([h != 'unverified' for h in rec.get('held') or [None] * n])
        has = np.isfinite(lon) & (p >= 1) & sure
        at = np.full(n, -1)
        if has.any():
            at[has] = self.subdistrict_at(lon[has], lat[has], p[has])
        stated = d.copy()
        d = np.where(d < 0, np.where(s >= 0, self.d_of[s], np.where(at >= 0, self.d_of[at], -1)), d)
        s = np.where((s >= 0) & (self.d_of[s] == d), s, np.where((at >= 0) & (self.d_of[at] == d), at, -1))
        return p, d, s, at, stated
