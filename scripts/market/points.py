"""Market packs: the compact points of a province (contract §4): only what a demo already publishes with a coordinate.

`sets` holds the places of the province itself; `edge` those of the neighbours that stand within EDGE_M of its line, so that
what stands round a point near the line is counted whole. A count or a rank of the province never reads `edge`.
"""
import numpy as np
import shapely

from gazetteer import M_LAT, M_LON, NEAR_M

EDGE_M = 3000                                  # the widest circle a page draws round a point …
EDGE_FAR = {'industrialestate': 20_000}        # … and the registers whose places stand so far apart that their page draws a wider one

WEIGHT = {
    'school': ('w', 'นักเรียน', 'students'), 'factory': ('w', 'คนงาน', 'workers'), 'hotel': ('w', 'ห้องพัก', 'rooms'), 'hospital': ('w', 'เตียง', 'beds'),
    'housingestate': ('w', 'แปลง', 'plots'), 'shoppingcenter': ('w', 'ร้านในรายชื่อ', 'shops listed'), 'condominium': ('w', 'ห้องชุด', 'units'),
    'restaurant': ('price', 'ระดับราคาเมนู 1–5 (0 = ไม่ระบุ)', 'menu price level 1–5 (0 = not stated)'),
}
# registers whose points are not published here, and why
LEFT_OUT = {
    'opticalshops': ('ทะเบียนนี้ไม่เปิดเผยพิกัดรายร้าน จึงนับร้านแว่นรอบจุดนี้ให้ไม่ได้', 'This register keeps the position of each shop private, so the optical shops around cannot be counted'),
    'nonbank': ('ตำแหน่งส่วนใหญ่เป็นค่าประมาณจากที่อยู่จดทะเบียน จึงบอกจำนวนสาขาของทั้งตำบล ไม่นับเป็นระยะจากจุด', 'Most positions are worked out from a registered address, so branches are counted by subdistrict, never by the distance from a point'),
    'company': ('หน้า Company เผยแพร่เป็นยอดรายพื้นที่ ไม่มีพิกัด', 'Company publishes counts by area, no coordinates'),
    'administrativearea': ('เป็นเขตพื้นที่ ไม่ใช่จุด', 'areas, not points'),
    'commercialdistrict': ('อยู่ในรายการย่านของไฟล์เดียวกัน (hoods)', 'in the list of neighbourhoods of the same file (hoods)'),
}
# registers of shops whose points are mostly worked out from an address: not read for what stands near what either
APPROXIMATE = ('nonbank',)
ONLY = {'governmentoffice': 'office'}          # the Government Office demo's 419,437 places of education, religion and community stay in that demo
STORE = {'research.TH.beauty': 'beautystores', 'research.TH.beauty_clinic': 'beautyclinic', 'research.TH.car_service': 'carservice', 'research.TH.cinema_theatre': 'cinematheatre',
         'research.TH.gold': 'goldshops', 'research.TH.hobby': 'hobbystores', 'research.TH.luxury': 'luxurybrands', 'research.TH.massage_spa': 'massagespa', 'research.TH.miscellaneous': 'services',
         'research.TH.optical': 'opticalshops', 'research.TH.restaurants': 'restaurant', 'research.TH.salon_barber': 'salonbarber', 'research.TH.sport': 'sportstores', 'research.MLA.PARC': 'other'}
store_id = lambda k: STORE.get(k, k.rsplit('.', 1)[-1])
# A centre whose register names it by its registered operator carries the kind of place instead of a name, and no id: an
# operator's registered name can be a person's name, and no file of the family publishes one.
KIND_LABEL = {'fuel': ('สถานีบริการน้ำมัน', 'Fuel station')}


def kind_index(cfg, raw, register):
    """The place of every record's kind in the dataset's `kinds` (the narrowest that holds it); one past the last = other or not stated."""
    kinds = list(cfg.get('kinds', {}).items())
    best = {}
    for j, (k, v) in enumerate(kinds):
        for r in v.get('of', [k]):
            size = len(v.get('of', [k]))
            if r != '#register' and (r not in best or size < best[r][0]):
                best[r] = (size, j)
    return np.array([best.get(r, (0, len(kinds)))[1] for r in raw])


def order(x, y):
    """Along bands of 0.02 degree of latitude, back and forth, so that neighbours follow each other and steps stay small."""
    band = y // 2000
    return np.lexsort((np.where(band % 2 == 0, x, -x), band))


def steps(x, y):
    dx, dy = np.diff(x, prepend=0), np.diff(y, prepend=0)
    return np.column_stack((dx, dy)).ravel().tolist()


def sets(b):
    """{dataset: arrays of the points this layer publishes} and what is left out, by reason."""
    R, G = b.R, b.G
    out, withheld = {}, {}
    for ds, cfg in b.cfg['datasets'].items():
        if ds in ('population',):
            continue
        c, on = R.raw[ds], R.raw[ds]['on']
        lon = np.array([np.nan if v is None else v for v in c['lon']], dtype=float)
        lat = np.array([np.nan if v is None else v for v in c['lat']], dtype=float)
        has = on & np.isfinite(lon)
        if ds in LEFT_OUT:
            if ds == 'opticalshops':
                withheld[ds] = {'points': int(has.sum()), 'why': {'packed': int(has.sum())}}
            continue
        held = np.array([h or '' for h in c['held']])
        keep = has & (held == '')
        why = {k: int((has & (held == k)).sum()) for k in sorted(set(held[has]) - {''})}
        extra = R.meta[ds].get('unverified')
        if extra:
            why['unverified'] = why.get('unverified', 0) + extra
        if ds in ONLY:
            of = cfg['kinds'][ONLY[ds]]['of']
            wanted = np.isin(np.array(c['kind']), of)
            why['other_kinds'] = int((keep & ~wanted).sum())
            keep &= wanted
        if why:
            withheld[ds] = {'points': sum(why.values()), 'why': why}
        # a point outside the province its record states (beyond the 150 m the outlines are read with) is a wrong point or a
        # wrong province: it is not published; a record without a province has no pack to stand in
        nowhere, astray = keep & (R.at[ds][0] < 1), keep & (R.at[ds][0] > 0) & (R.point[ds] < 0)
        for name, lost in (('no_province', nowhere), ('outside_province', astray)):
            if lost.any():
                why[name] = int(lost.sum())
                withheld[ds] = {'points': sum(why.values()), 'why': why}
        keep &= ~nowhere & ~astray
        if not keep.any():
            continue
        rows = np.flatnonzero(keep)
        w = None
        if ds in WEIGHT:
            from signals import MENU
            w = np.array([MENU[v] + 1 if v else 0 for v in c['a']]) if WEIGHT[ds][0] == 'price' else np.array([int(v or 0) for v in c['w']])
            w = w[rows] if w.any() else None
        k = kind_index(cfg, c['kind'], None)[rows] if cfg.get('kinds') else None
        out[ds] = {'p': R.at[ds][0][rows], 'x': np.round(lon[rows] * 1e5).astype(np.int64), 'y': np.round(lat[rows] * 1e5).astype(np.int64), 'k': k, 'w': w}
    return out, withheld


def packed(v, i):
    """The chosen points of a set as a pack writes them."""
    i = i[order(v['x'][i], v['y'][i])]
    s = {'xy': steps(v['x'][i], v['y'][i])}
    if v['k'] is not None:
        s['k'] = v['k'][i].tolist()
    if v['w'] is not None:
        s['w'] = v['w'][i].tolist()
    return s


def beyond(G, p, all_sets):
    """The published points of other provinces within EDGE_M of the province (EDGE_FAR for a set named there), measured to its
    subdistricts on the plane round its middle. A place may stand up to NEAR_M outside its own line, so the belt is that much wider."""
    own = G.geoms[G.S[G.p_of[G.S] == p] - G.s0]
    x0, y0, x1, y1 = shapely.total_bounds(own)
    kx = M_LON * np.cos(np.radians((y0 + y1) / 2))
    tree = shapely.STRtree(shapely.transform(own, lambda c: c * (kx, M_LAT)))
    out = {}
    for ds, v in all_sets.items():
        m, x, y = EDGE_FAR.get(ds, EDGE_M) + NEAR_M, v['x'] / 1e5, v['y'] / 1e5
        i = np.flatnonzero((v['p'] != p) & (x > x0 - m / kx) & (x < x1 + m / kx) & (y > y0 - m / M_LAT) & (y < y1 + m / M_LAT))
        i = i[np.unique(tree.query(shapely.points(x[i] * kx, y[i] * M_LAT), predicate='dwithin', distance=m)[0])]
        if len(i):
            out[ds] = packed(v, i)
    return out


def in_centres(b):
    """{centre: {dataset: shops}} for the registers whose records name their centre: the records that enter that page's totals, so a
    centre holds here what the page of the register shows for it."""
    out = {ds: {} for ds in b.shop_sets()}
    for ds, held in out.items():
        c = b.R.raw[ds]
        for venue, on in zip(c['b'], c['on']):
            if on and venue:
                held[venue] = held.get(venue, 0) + 1
    return out


def stores_of(b, own, venue):
    """The shops of a centre by dataset: from the registers that name it (`own`), the rest from Shopping Center's own shop list."""
    by = {}
    for k, n in b.hoods['stores'].get(venue, {}).items():
        if store_id(k) not in own:
            by[store_id(k)] = by.get(store_id(k), 0) + n
    by.update({ds: held[venue] for ds, held in own.items() if venue in held})
    return by


def province(b, all_sets, p):
    G, code = b.G, b.G.addr[p]
    out = {ds: packed(v, i) for ds, v in all_sets.items() if len(i := np.flatnonzero(v['p'] == p))}
    edge = {'m': EDGE_M, 'far': EDGE_FAR, 'sets': beyond(G, p, all_sets)}
    hoods = [[h['id'], h['name'], h['nameEn'], round(h['at'][0], 5), round(h['at'][1], 5), h['areaM2'], h['price'], h['top'], h['grid']] for h in b.hoods['hoods'] if h['p'] == code]
    venues = []
    c = b.R.raw['shoppingcenter']
    for i in np.flatnonzero(b.R.at['shoppingcenter'][0] == p):
        by = stores_of(b, b.in_centres, c['id'][i])
        if not by or c['lon'][i] is None:
            continue
        named = c['c'][i] != 'operator'
        b.B.need(named or (c['a'][i] is None and c['b'][i] is None and c['kind'][i] in KIND_LABEL), 'a centre named by its registered operator reached the points')
        label = (c['a'][i], c['b'][i]) if named else KIND_LABEL[c['kind'][i]]
        venues.append([c['id'][i] if named else None, *label, c['kind'][i], round(c['lon'][i], 5), round(c['lat'][i], 5), sum(by.values()), dict(sorted(by.items(), key=lambda x: (-x[1], x[0]))), b.hoods['grids'].get(c['id'][i])])
        b.unnamed[c['kind'][i]] = b.unnamed.get(c['kind'][i], 0) + (not named)
    venues.sort(key=lambda v: (-v[6], v[0] or '', v[4], v[5]))
    return {'schema': b.B.SCHEMA, 'province': code, 'sets': out, 'edge': edge, 'hoods': sorted(hoods), 'venues': venues}
