"""Neighbourhoods of business, the building of a place: before an outline is drawn every place is tied to its building, by the one rule
of the family's 3D pages (js/shell/venue-campus.js `installPlaceBuildings`):

  1  the buildings its demo has checked: the host building of the centre it stands in, and every building of a checked site — a
     centre's (CityMETER · Shopping Center `data/venue-buildings.geojson`, `data/venue-sites.json`; CityMETER · Restaurants
     `data/land-buildings.geojson`) or a hotel's own (CityMETER · Hotel, `siteGroups`);
  2  else the building its point stands in;
  3  else the nearest one within 25 m;
  4  else none: the place keeps a spot of its own.

This module holds step 1; scripts/market/outline.py does the others on the footprints it reads. DATA_METHOD.md §28."""
import numpy as np
import shapely

HOW = ('checked', 'inside', 'near', 'none')


class Checked:
    """Checked buildings by the id of a centre, a market or a hotel: interior points [[lon, lat], …] and outlines [ring, …]."""

    def __init__(self, show):
        """show(demo, path) -> a file of a demo at its pinned commit, read"""
        self.points, self.rings = {}, {}
        for i, s in show('shoppingcenter', 'data/venue-sites.json')['sites'].items():
            self.points.setdefault(i, []).extend(s['points'])
        for demo, path in (('shoppingcenter', 'data/venue-buildings.geojson'), ('restaurant', 'data/land-buildings.geojson')):
            for f in show(demo, path)['features']:
                g = f['geometry']
                for poly in g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]:
                    for i in f['properties']['venue_ids']:
                        self.rings.setdefault(i, []).append(poly[0])
        h = show('hotel', 'data/hotels.json')
        for i, s in h['siteGroups'].items():
            self.points.setdefault(h['cols']['key'][int(i)], []).extend(s.get('pts') or [])

        self.names = [(i, r) for i in sorted(self.rings) for r in self.rings[i]]
        self.tree = shapely.STRtree([shapely.Polygon(r) for _, r in self.names])

    def complete(self, venue, lon, lat):
        """The id a place carries; a place without one whose point stands in a checked host building takes the id of the smallest such."""
        lone = np.flatnonzero(venue == '')
        who, ring = self.tree.query(shapely.points(lon[lone], lat[lone]), predicate='within')
        size = shapely.area(self.tree.geometries)
        for k in np.lexsort((ring, -size[ring])):    # the smallest is written last
            venue[lone[who[k]]] = self.names[ring[k]][0]
        return venue

    def has(self, i):
        return i in self.points or i in self.rings

    def of(self, ids):
        """The checked buildings of some places together: (points, rings), each building once."""
        ids = sorted({i for i in ids if self.has(i)})
        points = sorted({tuple(p) for i in ids for p in self.points.get(i, [])})
        rings = {}
        for i in ids:
            for r in self.rings.get(i, []):
                rings.setdefault((tuple(r[0]), len(r)), r)
        return points, [rings[k] for k in sorted(rings)]
