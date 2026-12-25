"""Market packs: who is in an area by day (`d`) and the price signals (`w`), each its own unit with its own source.

Every tier, minimum number and rule is written here once and published in data/market/index.json (`tiers`), so the module
that reads a pack says exactly what was counted. Nothing is an income: the prices are an official appraisal (condominiums), a
menu's stated price level (restaurants), a recorded rate (lodging), a published starting price (houses) and an asking rent
(offices). A signal under its minimum number has no figure, its count stays.
"""
import numpy as np

CONDO_CUTS = [40000, 60000, 100000, 150000]          # baht per m2, official appraisal
ROOM_CUTS = [800, 2500, 5000]                        # baht, the nightly price a source recorded (Commercial District's tiers)
HOUSE_CUTS = [2, 3, 5, 10]                           # million baht, the starting price a project page showed
MENU = {'P1': 0, 'P2': 1, 'P3': 1, 'P4': 2, 'P5': 3, 'P6': 4}   # the Restaurants demo's six steps → under 100 · 100–300 · 300–500 · 500–1,000 · over 1,000
UPMARKET = ('Don Don Donki', 'Foodland', 'Gourmet Market', 'MaxValu', 'Rimping', 'Tops', 'UFM Fuji Super', 'Villa Market')   # Commercial District's list
MIN = {'cm': 3, 'hm': 3, 're': 10, 'or': 5, 'ps': 1, 'he': 1}


def tier(values, cuts):
    return np.searchsorted(np.asarray(cuts, dtype=float), np.asarray(values, dtype=float), side='right')


class Sums:
    """Adds a record's figure to its province, district and subdistrict (never to the country: that is the demo's own total)."""

    def __init__(self, n):
        self.n = n

    def add(self, places, values=None, width=None, column=None):
        p, d, s = places
        out = np.zeros((self.n, width)) if width else np.zeros(self.n)
        v = np.ones(len(p)) if values is None else np.asarray(values, dtype=float)
        for at in (p, d, s):
            ok = (at > 0) & np.isfinite(v)
            if width:
                np.add.at(out, (at[ok], np.asarray(column)[ok]), v[ok])
            else:
                np.add.at(out, at[ok], v[ok])
        return out

    def groups(self, places, values):
        """{area: sorted values}, for medians."""
        out = {}
        v = np.asarray(values, dtype=float)
        for at in places:
            ok = np.flatnonzero((at > 0) & np.isfinite(v))
            order = ok[np.lexsort((v[ok], at[ok]))]
            cut = np.flatnonzero(np.diff(at[order])) + 1
            for part in np.split(order, cut):
                if len(part):
                    out[int(at[part[0]])] = v[part]
        out[0] = np.sort(v[np.isfinite(v)])
        return out


floats = lambda col: np.array([np.nan if v is None else v for v in col], dtype=float)
