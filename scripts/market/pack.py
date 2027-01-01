"""Market packs: from the tables of records to data/market/ (called by scripts/build-market.py)."""
import hashlib
import json
from pathlib import Path

import numpy as np
import shapely

import likeness as L
import signals as S
import words as W
from gazetteer import Gazetteer

# the kinds a subdistrict carries (a province and a district carry every kind): what decides a street corner
SMALL = {'grocery.C_STORE', 'grocery.SUPERMARKET', 'grocery.HYPERMARKET', 'shoppingcenter.mall', 'shoppingcenter.community', 'shoppingcenter.market', 'school.private',
         'school.international', 'hospital.hospital', 'hospital.clinic', 'governmentoffice.office', 'restaurant.chain', 'transit.operating'}

ON_SHEET = 0.95        # an area is read on a map of one sheet when this share of it lies there


def tidy(v, digits=0):
    """A number as a reader can use it: whole, or with the digits asked for; None for a gap."""
    if v is None or not np.isfinite(v):
        return None
    v = round(float(v), digits)
    return int(v) if v == int(v) else v


class Build:
    def __init__(self, a, cache, B):
        self.a, self.cache, self.B, self.cfg = a, cache, B, B.CONFIG
        self.repos = json.loads(Path(a.repos).read_text(encoding='utf-8'))
        self.pinned = B.Pinned(self.repos, cache)
        self.root = B.ROOT
        self.house = json.loads((B.HERE / 'household.json').read_text(encoding='utf-8'))
        self.research = json.loads((B.HERE / 'research.json').read_text(encoding='utf-8'))
        self.own, self.cover = {}, {}

    def self_json(self, name):
        """A file this repository publishes itself."""
        raw = (self.root / name).read_bytes()
        self.own[name] = hashlib.sha256(raw).hexdigest()
        return json.loads(raw)

    # ---------- steps ----------
    def read(self):
        B, src = self.B, self.cache / 'src'
        for demo in B.PINS['demos']:
            self.pinned.folder(demo)
        me = src / 'administrativearea'
        if not me.exists():
            me.symlink_to(self.root)
        self.G = Gazetteer(self.a.subdistricts, self.self_json('data/provinces.geojson'))
        self.sub_as_of = json.loads((Path(self.a.subdistricts) / 'KKN.json').read_text(encoding='utf-8'))['retrievedOn']
        self.sub_sha = hashlib.sha256(b''.join(f.name.encode() + hashlib.sha256(f.read_bytes()).digest() for f in sorted(Path(self.a.subdistricts).glob('*.json')))).hexdigest()
        out = self.cache / 'records'
        B.node('records.mjs', '--src', src, '--out', out)
        B.node('forecast.mjs', '--population', src / 'population', '--published', self.root / 'data/trend/population-projection', '--out', self.cache / 'forecast.json')
        B.node('hoods.mjs', '--commercial', src / 'commercialdistrict', '--shopping', src / 'shoppingcenter', '--out', self.cache / 'hoods.json')
        self.forecast = json.loads((self.cache / 'forecast.json').read_text())
        self.hoods = json.loads((self.cache / 'hoods.json').read_text())
        self.base_hours = self.hoods['base']['hours']
        self.R = B.Records(self.G, self.cache, self.pinned)
        self.C, self.K, self.loose, self.placed = B.counts(self.G, self.R)
        self.P, self.PT, self.PF, self.ages, self.month = B.people(self.G, self.pinned, self.forecast)
        self.pop = np.array([p[0] if p else np.nan for p in self.P], dtype=float)
        self.C['population'] = np.where(np.isfinite(self.pop), self.pop, 0)
        self.K['population'], self.loose['population'], self.placed['population'] = {}, np.zeros(self.G.n), [1.0, 1.0]
        self.as_of = W.as_of(self)

    def day(self):
        """d: who is here by day, each its own unit; never added together."""
        G, R, add = self.G, self.R, S.Sums(self.G.n).add
        d = {}
        def total(ds, key='w', keep=None):
            on = R.raw[ds]['on'] if keep is None else R.raw[ds]['on'] & keep
            v = S.floats(R.raw[ds][key])[on]
            out = add(tuple(x[on] for x in R.at[ds]), v)
            out[0] = np.nansum(v)
            return out
        d['st'], d['fw'], d['bd'], d['rm'] = total('school'), total('factory'), total('hospital'), total('hotel')
        d['of'], d['tp'] = self.C['office'], self.C['touristdestination']
        running = np.array([k == 'operating' for k in R.raw['transit']['kind']])
        v = add(tuple(x[running] for x in R.at['transit']))
        v[0] = running.sum()
        d['tr'] = v
        # university students: the source reports them by province; below it a university counts only where every site of it stands
        m, c = R.meta['university'], R.raw['university']
        un, ux = np.zeros(G.n), np.zeros(G.n)
        un[0] = m['studentsTH']
        for p, n in m['students'].items():
            if p in G.p_index:
                un[G.p_index[p]] = n
        sites = {}
        for i, u in enumerate(c['a']):
            sites.setdefault(u, []).append(i)
        _, dd, ss = R.at['university']
        for u in m['unis']:
            rows = sites.get(u['id'], [])
            for at in (dd, ss):
                here = {int(at[i]) for i in rows}
                if u['students'] and len(here) == 1 and -1 not in here:
                    un[here.pop()] += u['students']
                else:
                    for j in here - {-1}:
                        ux[j] += 1
        d['un'], self.uni_loose = un, ux
        # outpatient visits: what each facility reported for the latest fiscal year (some do not report)
        o = self.pinned.json('hospital', 'data/trend/opd-visits-facilities.json')
        year = o['time']['end']
        self.op_year = year
        where = {i.split('-', 1)[1]: k for k, i in enumerate(c2) if i.startswith('CMH-')} if (c2 := R.raw['hospital']['id']) else {}
        op, opn = np.zeros(G.n), np.zeros(G.n)
        for a, series in o['areas'].items():
            got = next((p[1] for p in series if p[0] == year and p[2] == 'measured'), None)
            if got is None:
                continue
            code = a.split('/')[-1]
            di = G.d_index[a.split('/')[2]]
            at = [0, int(G.p_of[di]), di]
            row = where.get(code)
            if row is not None and R.at['hospital'][2][row] > 0:
                at.append(int(R.at['hospital'][2][row]))
            for j in at:
                op[j] += got
                opn[j] += 1
        d['op'], self.op_n = op, opn
        vi = np.full(G.n, np.nan)
        for p, x in self.self_json('data/provinces-data.json')['provinces'].items():
            vi[G.p_index[p]] = x['visitors']['twelve']
        vi[0] = np.nansum(vi)
        d['vi'] = vi
        self.d = d

    def prices(self):
        """w: the price signals, each with its tiers and its number."""
        G, R, sums = self.G, self.R, S.Sums(self.G.n)
        w = {}
        def table(ds, col, width, values=None, keep=None):
            on = R.raw[ds]['on'] & (col >= 0)
            if keep is not None:
                on &= keep
            v = None if values is None else values[on]
            out = sums.add(tuple(x[on] for x in R.at[ds]), v, width, col[on])
            for k in range(width):
                pick = col[on] == k
                out[0, k] = pick.sum() if v is None else np.nansum(v[pick])
            return out
        def medians(ds, values, least, q=0.5):
            on = R.raw[ds]['on']
            g = sums.groups(tuple(x[on] for x in R.at[ds]), values[on])
            out = np.full(G.n, np.nan)
            for i, v in g.items():
                if len(v) >= least:
                    out[i] = np.quantile(v, q)
            return out, np.array([len(g.get(i, ())) for i in range(G.n)])
        # condominiums: the Treasury's appraisal, the median price of the record's rooms under its latest effective date
        price = S.floats(R.raw['condominium']['a'])
        tier = np.where(np.isfinite(price), S.tier(np.nan_to_num(price), S.CONDO_CUTS), -1)
        units = S.floats(R.raw['condominium']['w'])
        self.units_known = bool(R.meta['condominium']['unitsKnown'])
        w['cr'] = table('condominium', tier, 5)
        w['co'] = table('condominium', np.where(np.isfinite(units), tier, -1), 5, units) if self.units_known else None
        cm, n = medians('condominium', price, S.MIN['cm'])
        w['cm'], w['c9'], w['cn'] = cm, medians('condominium', price, S.MIN['cm'], 0.9)[0], n
        # restaurants: the menu's stated price level; only the provinces the map layer covers
        menu = np.array([S.MENU.get(k, -1) if k else -1 for k in R.raw['restaurant']['a']])
        w['re'] = table('restaurant', menu, 5)
        rv = S.floats(R.raw['restaurant']['w'])
        w['rv'] = sums.add(R.on('restaurant'), rv[R.raw['restaurant']['on']])
        w['rv'][0] = np.nansum(rv)
        self.rest_covered = {G.p_index[p] for p in R.meta['restaurant']['covered']}
        # lodging: the nightly price a source recorded (the period is not known), rooms by tier
        rate, rooms = S.floats(R.raw['hotel']['a']), S.floats(R.raw['hotel']['w'])
        rate[~(rate > 0)] = np.nan
        t = np.where(np.isfinite(rate), S.tier(np.nan_to_num(rate), S.ROOM_CUTS), -1)
        w['ht'] = table('hotel', np.where(np.isfinite(rooms), t, -1), 4, rooms)
        w['hm'], w['hn'] = medians('hotel', rate, S.MIN['hm'])
        # houses: the starting price a project page showed; the Housing Estate demo never averages or ranks these, so only a count by tier
        proj = R.meta['housingestate']['projects']
        fake = {'p': [x['p'] for x in proj], 'd': [x['d'] for x in proj], 's': [''] * len(proj), 'lon': [x['lon'] for x in proj], 'lat': [x['lat'] for x in proj]}
        at = G.place(fake)[:3]
        cost = S.floats([x['price'] for x in proj])
        ok = np.isfinite(cost)
        w['he'] = sums.add(tuple(x[ok] for x in at), None, 5, S.tier(cost[ok], S.HOUSE_CUTS))
        w['he'][0] = np.bincount(S.tier(cost[ok], S.HOUSE_CUTS), minlength=5)
        # schools by who pays: students in private and in international schools, of all students
        kind, st = np.array(R.raw['school']['kind']), S.floats(R.raw['school']['w'])
        ps = np.zeros((G.n, 3))
        for j, pick in enumerate((kind == 'private', kind == 'international', np.ones(len(kind), dtype=bool))):
            on = R.raw['school']['on'] & pick
            ps[:, j] = sums.add(tuple(x[on] for x in R.at['school']), st[on])
            ps[0, j] = np.nansum(st[on])
        w['ps'] = ps
        w['lx'] = self.C['luxurybrands']
        brand, kind = np.array(R.raw['grocery']['a']), np.array(R.raw['grocery']['kind'])
        big = np.isin(kind, ['SUPERMARKET', 'HYPERMARKET'])
        up = big & np.isin(brand, S.UPMARKET)
        w['sm'] = table('grocery', np.where(up, 0, np.where(big, 1, -1)), 2)
        w['or'], w['on'] = medians('office', S.floats(R.raw['office']['a']), S.MIN['or'])
        self.w = w

    def fields(self):
        """The values the percentile tables rank (index.json.scale), by area."""
        G, C, d, w = self.G, self.C, self.d, self.w
        km2 = np.where(G.km2 > 0, G.km2, np.nan)
        F = {'pop': self.pop, 'density': self.pop / km2, 'students': d['st'], 'university': d['un'], 'workers': d['fw'], 'rooms': d['rm'], 'beds': d['bd'],
             'condo_upper': (w['co'] if w['co'] is not None else w['cr'])[:, 3:].sum(1), 'condo_median': w['cm'],
             'rest_upper': np.where(self.covered('restaurant'), w['re'][:, 2:].sum(1), np.nan),
             'hotel_median': w['hm'], 'hotel_upper': w['ht'][:, 2:].sum(1),
             'private_share': np.where(w['ps'][:, 2] >= 300, 100 * (w['ps'][:, 0] + w['ps'][:, 1]) / np.maximum(w['ps'][:, 2], 1), np.nan),
             'luxury': w['lx'].astype(float), 'work': C['office'] + self.K['governmentoffice']['office'], 'office_rent': w['or'], 'supermarket_upper': w['sm'][:, 0]}
        self.F = F

    def covered(self, ds):
        """Areas a dataset covers (the provinces it lists; everywhere unless its configuration says otherwise)."""
        if ds not in self.cover:
            G, ok = self.G, np.ones(self.G.n, dtype=bool)
            rule = self.cfg['datasets'][ds].get('covers')
            if rule:
                inside = {int(p) for p in G.P if self.C[ds][p] > 0} if rule['provinces'] == 'records' else {G.p_index[p] for p in rule['provinces']}
                ok = np.array([i == 0 or (i if G.level[i] == 'P' else G.p_of[i]) in inside for i in range(G.n)])
                if rule.get('box'):      # one sheet of a map, not whole provinces: an area counts when nearly all of it lies on the sheet
                    ok &= (self.on_sheet(rule['box']) >= ON_SHEET) | (np.arange(G.n) == 0)
            self.cover[ds] = ok
        return self.cover[ds]

    def on_sheet(self, box):
        """The share of every area that lies inside [west, south, east, north]: of a subdistrict by its outline, of the others by their subdistricts."""
        G = self.G
        share = np.zeros(G.n)
        share[G.S] = shapely.area(shapely.intersection(shapely.make_valid(G.geoms), shapely.box(*box))) / np.maximum(shapely.area(G.geoms), 1e-12)
        for up, of in ((G.D, G.d_of), (G.P, G.p_of)):
            whole, part = np.zeros(G.n), np.zeros(G.n)
            np.add.at(whole, of[G.S], G.km2[G.S])
            np.add.at(part, of[G.S], G.km2[G.S] * share[G.S])
            share[up] = part[up] / np.maximum(whole[up], 1e-12)
        return share

    def ranked(self, ds):
        """Areas whose count of a dataset is compared with others': those it covers, without the provinces where it holds another
        set of places (`apart` in datasets.json): these keep their counts and stand in no scale and in no range."""
        G, apart = self.G, {self.G.p_index[p] for p in self.cfg['datasets'][ds].get('apart', {}).get('provinces', [])}
        return self.covered(ds) & np.array([(i if G.level[i] == 'P' else G.p_of[i]) not in apart for i in range(G.n)])

    def scales(self):
        """index.json.scale and, for every dataset, whether a level places enough of its records to compare areas."""
        G, out = self.G, {}
        digits = {'density': 1, 'private_share': 1}
        self.compare = {ds: {'P': True, 'D': self.placed[ds][0] >= 0.9, 'S': self.placed[ds][1] >= 0.9} for ds in self.cfg['datasets']}
        for level, idx in (('P', G.P), ('D', G.D), ('S', G.S)):
            t = {}
            for k, v in self.F.items():
                q = L.percentiles(v[idx], digits.get(k, 0))
                if q:
                    t[k] = q
            for ds in self.cfg['datasets']:
                if not self.compare[ds][level] or ds == 'population':
                    continue
                ok = self.ranked(ds)[idx]
                n = self.C[ds][idx]
                q = L.percentiles(np.where(ok, n, np.nan), 0)
                if q:
                    t[f'c:{ds}'] = q
                    t[f'c10k:{ds}'] = L.percentiles(np.where(ok & (self.pop[idx] > 0), 1e4 * n / np.maximum(self.pop[idx], 1), np.nan), 2)
            out[level] = t
        self.scale = out

    def alike(self):
        """s and x: the 20 most similar areas of the level, and the range of each count among them."""
        G, F = self.G, self.F
        log = lambda v: np.log10(np.maximum(v, 0) + 1)
        per = lambda v: log(1000 * v / np.maximum(F['pop'], 1))          # per 1,000 residents
        young, _, old = self.ages.T
        aged = np.nansum(self.ages, axis=1)
        mall = self.K['shoppingcenter']['mall']
        dist = self.centre_distance()
        self.sim, self.far, self.x = {}, {}, {}
        for level, idx in (('P', G.P), ('D', G.D), ('S', G.S)):
            f = {'pop': log(F['pop']), 'density': np.log10(np.maximum(F['density'], 0.1)), 'share60': 100 * old / np.maximum(aged, 1), 'share14': 100 * young / np.maximum(aged, 1),
                 'students': per(F['students']), 'workers': per(F['workers']), 'rooms': per(F['rooms']), 'home_price': np.log10(np.where(F['condo_median'] > 0, F['condo_median'], np.nan)),
                 'room_price': np.log10(np.where(F['hotel_median'] > 0, F['hotel_median'], np.nan)), 'private': F['private_share'], 'mall': log(mall), 'centre': np.log10(dist + 2)}
            order, far = L.similar(level, idx, {k: v[idx] for k, v in f.items()}, F['density'][idx])
            self.sim[level], self.far[level] = order, far
            self.x[level] = {}
            for ds, c in self.cfg['datasets'].items():
                if c.get('grade') in ('A', 'B') and c['mode'] != 'base' and self.compare[ds][level]:
                    self.x[level][ds] = L.ranges(order, self.C[ds][idx], self.ranked(ds)[idx])

        # the order of the counts and of the ranges in every record
        # the country, a province and a district carry every dataset and kind in one order (a district has no figure, null,
        # for a dataset no record of which can be placed in a district); a subdistrict carries a shorter list
        full = [x for ds, c in self.cfg['datasets'].items() for x in (ds, *(f'{ds}.{k}' for k in c.get('kinds', {})))]
        small = [x for x in full if '.' not in x and self.placed[x][1] > 0 or x in SMALL]
        self.order = {'C': full, 'P': full, 'D': full, 'S': small}
        self.ranged = {level: list(self.x[level]) for level in self.x}

    def count_of(self, name):
        ds, _, kind = name.partition('.')
        return self.K[ds][kind] if kind else self.C[ds]

    def covers(self, name):
        """Coverage of a dataset or of one of its kinds: a kind follows its dataset, but the chain register of Restaurants is national."""
        ds, _, kind = name.partition('.')
        if kind and self.cfg['datasets'][ds]['kinds'][kind].get('of') == ['#register']:
            return np.ones(self.G.n, dtype=bool)
        return self.covered(ds)

    def centre_distance(self):
        """Kilometres (straight) from an area's label point to the nearest city centre: a subdistrict that holds a mall and 1,000 people or more per km²."""
        G = self.G
        lab = np.array([(np.nan, np.nan) if p is None else p for p in G.label], dtype=float)
        dens = self.F['density']
        centre = np.flatnonzero((G.level == 'S') & (self.K['shoppingcenter']['mall'] > 0) & (dens >= 1000))
        out = np.zeros(G.n)
        for i in range(G.n):
            if G.level[i] == 'P':
                continue
            if G.level[i] == 'C':
                continue
            kx = 111.32 * np.cos(np.radians(lab[i, 1]))
            out[i] = np.hypot((lab[centre, 0] - lab[i, 0]) * kx, (lab[centre, 1] - lab[i, 1]) * 110.574).min()
        for p in G.P:
            s = np.flatnonzero((G.level == 'S') & (G.p_of == p))
            out[p] = np.average(out[s], weights=np.nan_to_num(self.pop[s]) + 1)
        self.centres = len(centre)
        return out


    def source_list(self):
        pins = self.B.PINS
        out = [{'demo': d, 'commit': pins['demos'][d]['commit'], 'files': self.pinned.digests(d)} for d in pins['demos']]
        out.append({'demo': 'administrativearea', 'files': dict(sorted(self.own.items()))})
        out.append({'demo': 'subdistricts', 'commit': pins['subdistricts']['commit'], 'schema': pins['subdistricts']['schema'], 'sha256': self.sub_sha})
        return out

    def accept(self):
        """The people here are the Population page's: pinned figures, and this repository's own population pack."""
        B, G = self.B, self.G
        for code, want in B.ACCEPT.items():
            i, p = G.index[code], self.P[G.index[code]]
            got = {'now': [p[0], sum(p[1:4]), sum(p[4:9]), sum(p[9:11])], '2018': [self.PT[i][k][1] for k in ('t', 'y0', 'y1', 'y2')],
                   'pf': [*self.PF[i]['t'], self.PF[i]['y0'], self.PF[i]['y1'], self.PF[i]['y2']]}
            for k, v in want.items():
                B.need(got[k] == v, f'acceptance: {code} {k} is {got[k]}, expected {v}')
        # this repository's own trend files say the same people. Production had no row for a part of one province before 2023: Population
        # reads it from the register's own files, the trend files do not, so there the country differs by exactly that part.
        names = ['population', 'population-age-0-14', 'population-age-15-59', 'population-age-60-plus']

        def apart(code, column):
            """What the packs count more than the trend files, by group, in the latest month (3) or December 2018 (1)."""
            docs, i = self.self_json(f'data/trend/population-pack/{code}.json')['docs'], G.index[code]
            month = {1: '2018-12', 3: self.month}[column]
            theirs = [{x[0]: x[1] for x in docs[m]['areas'][code]}[month] for m in names]
            return [self.PT[i][k][column] - v for k, v in zip(('t', 'y0', 'y1', 'y2'), theirs)]

        filled = [c for c in G.codes if 2018 in self.forecast['filled'].get(c, [])]
        parts = [apart(c, 1) for c in filled]
        for code in B.ACCEPT:
            want = [sum(x) for x in zip(*parts)] if code == 'TH' and parts else [0] * 4
            B.need(apart(code, 3) == [0] * 4 and apart(code, 1) == want, f'acceptance: {code} differs from data/trend/population-pack')

    def week(self, signals):
        """The 7 × 24 grid of a set of signals, as js/daypart.js of Commercial District and scripts/market/decode.mjs make it."""
        H = self.hoods['base']
        w = [list(self.base_hours[1 if d > 4 else 0]) for d in range(7)]
        for rule in H['rules']:
            st = signals.get(rule['sig'], 0) if rule.get('sig') else 1
            if not st > 0:
                continue
            for part in rule['parts']:
                for d in part['days']:
                    for h in range(part['from'], part['to']):
                        w[d][h] += st * part['d']
        top = max(max(0.02, v) for row in w for v in row)
        return ''.join(str(1 + sum(1 for c in H['cuts'] if max(0.02, v) / top >= c)) for row in w for v in row)

    def week_check(self):
        """Every neighbourhood's grid made from the rules published here equals the grid its own page makes; five become examples."""
        hoods = sorted(self.hoods['hoods'], key=lambda h: h['id'])
        bad = [h['id'] for h in hoods if h['grid'] != self.week(h['signals'])]
        self.B.need(not bad, f'hours: {len(bad)} neighbourhoods differ from their page, first {bad[:3]}')
        seen, out = set(), []
        for h in hoods[::max(1, len(hoods) // 40)]:
            if h['grid'] not in seen and len(out) < 5:
                seen.add(h['grid'])
                out.append({'id': h['id'], 'province': h['p'], 'signals': h['signals'], 'grid': h['grid']})
        return out

    def shop_sets(self):
        """The registers of shops whose records name the centre they stand in (field b of records.mjs)."""
        import points as Pt
        cfg, pins = self.cfg['datasets'], self.B.PINS['demos']
        return [d for d in cfg if d not in Pt.APPROXIMATE and 'shops.json' in ' '.join(pins.get(d, {}).get('files', []))] + ['luxurybrands', 'camera', 'opticalshops']

    def near(self):
        """What stands near what more often than expected (scripts/market/near.py)."""
        import near as N
        import points as Pt
        from scipy.spatial import cKDTree
        G, R, cfg = self.G, self.R, self.cfg['datasets']
        xy = lambda c: (S.floats(c['lon']), S.floats(c['lat']))
        sc = R.raw['shoppingcenter']
        slon, slat = xy(sc)
        centre = sc['on'] & np.isfinite(slon) & np.isin(np.array(sc['kind']), ['mall', 'community', 'outlet', 'hoststore', 'component'])
        ctree = cKDTree(N.sphere(slon[centre], slat[centre]))
        shops = self.shop_sets()
        brand_col = {**{d: 'a' for d in shops}, 'grocery': 'a', 'fitness': 'a', 'pharmacy': 'a', 'restaurant': 'c'}
        sets = {}
        def add(name, ds, pick=None, in_mall=True):
            c = R.raw[ds]
            lon, lat = xy(c)
            keep = c['on'] & np.isfinite(lon) & np.array([not h for h in c['held']]) & (R.point[ds] >= 0)       # a point inside the province its record states
            if pick is not None:
                keep &= pick
            rows = np.flatnonzero(keep)
            if len(rows) < 30:
                return
            xyz = N.sphere(lon[rows], lat[rows])
            brand = np.array([N.clean(c[brand_col[ds]][i]) for i in rows]) if ds in brand_col else np.full(len(rows), '')
            mall = np.zeros(len(rows), dtype=bool)
            if in_mall:
                mall = np.isfinite(ctree.query(xyz, k=1, distance_upper_bound=N.MALL_M)[0])
                if ds in shops:
                    mall |= np.array([bool(c['b'][i]) for i in rows])
            sets[name] = N.Places(name, xyz, R.at[ds][2][rows], brand, mall)
        for ds, c in cfg.items():
            if c['mode'] == 'base' or ds in Pt.APPROXIMATE:
                continue
            kind = np.array(R.raw[ds]['kind'])
            if ds == 'shoppingcenter':
                continue        # a centre has one point and no outline: what stands in it is read from its shop list (mall: true), not by distance
            elif ds == 'governmentoffice':
                add('governmentoffice.office', ds, np.isin(kind, c['kinds']['office']['of']))
            else:
                add(ds, ds)
        business = [k for k in sets if '.' not in k and cfg[k]['mode'] == 'market' and k not in N.NOT_BUSINESS]
        base = N.Places('base', np.vstack([sets[k].xyz for k in business]), np.concatenate([sets[k].sub for k in business]),
                        np.concatenate([sets[k].brand for k in business]), np.concatenate([sets[k].mall for k in business]))
        street = N.street(sets, base, list(sets))
        holds, size = {}, {}
        for venue, by in self.hoods['stores'].items():
            size[venue] = sum(by.values())
            for key in by:
                if Pt.store_id(key) in cfg:
                    holds.setdefault(Pt.store_id(key), set()).add(venue)
        inside = N.centres(holds, size)
        self.near_mall = sorted(([a_, *f] for a_, found in inside.items() for f in found), key=lambda x: -x[2])
        out, self.near_all = {}, []
        for name, found in street.items():
            ds = name.split('.')[0]
            self.near_all += [[name, *f] for f in found]
            out[ds] = [{'id': b_, 'lift': lift, 'share': share, 'n': n} for b_, lift, share, n in found[:8]]
        for ds, found in inside.items():
            out.setdefault(ds, [])
            out[ds] += [{'id': b_, 'lift': lift, 'share': share, 'n': n, 'mall': True} for b_, lift, share, n in found[:5]]
        self.near_base = {'business': business, 'places': int(len(base.sub)), 'centres': len(size), 'sets': {k: int(len(v.sub)) for k, v in sets.items()}}
        return out


def build(a, cache, B):
    from write import files
    b = Build(a, cache, B)
    b.read()
    b.accept()
    b.examples = b.week_check()
    b.day()
    b.prices()
    b.fields()
    b.scales()
    b.alike()
    out = files(b)
    for name, text in out.items():
        cap = next(v for k, v in B.LIMITS.items() if name.startswith(k) or name == k) if name != 'TH.json' else B.LIMITS['areas/']
        B.need(len(text.encode()) <= cap, f'{name} is {len(text.encode()):,} bytes, over its limit of {cap:,}')
    from parity import table
    rows, text = table(b, json.loads(out['index.json']))
    if a.parity:
        Path(a.parity).write_text(text, encoding='utf-8')
    if a.report:
        Path(a.report).write_text(json.dumps({'near': sorted(b.near_all, key=lambda x: -x[2]), 'nearMall': b.near_mall, 'nearBase': b.near_base, 'parity': rows,
                                              'sizes': {k: len(v.encode()) for k, v in out.items()}}, ensure_ascii=False), encoding='utf-8')
    return out
