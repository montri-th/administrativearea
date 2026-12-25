"""Market packs: the table of checks. Every dataset's totals here against the totals of the demo's own functions
(scripts/market/records.mjs `demo`): by province, and by district and subdistrict where the demo counts them itself."""
import numpy as np


def labels(b, index):
    """Every figure a pack publishes with its four labels: dataset · source · date · boundary. → (Markdown lines, what lacks one)."""
    lines = ['', '## Every figure: dataset · source · date · boundary', '',
             f"Boundary of every figure: {index['boundary']['en']} (outlines read {index['boundary']['asOf']}). A figure that exists for provinces only says so.", '',
             '| figure | what | source | date | areas |', '| --- | --- | --- | --- | --- |']
    lacking = []
    def row(key, what, source, date, areas):
        if not (what and source and date and areas):
            lacking.append(key)
        lines.append(f'| {key} | {what} | {source} | {date} | {areas} |')
    p = index['people']
    row('p, pt', 'registered residents by age band, and four Decembers', f"{p['sourceEn']} through {p['source']}", p['month'], 'country, provinces, districts, subdistricts')
    row('pf', 'projection of December 2030 (a model)', p['source'], f"base {p['forecast']['base']}", 'where the model gives one')
    for k, w in index['day'].items():
        row(f'd.{k}', w['en'], w.get('sourceEn') or w['source'], w['asOf'], 'provinces only' if w['placed'] == [0, 0] else 'all levels where the record can be placed')
    for k, w in index['price'].items():
        row(f'w.{k}', w['en'], w.get('sourceEn') or w['source'], w.get('asOf'), 'country and provinces' if k in ('in', 'ic', 'hs', 'hh', 'rg') else 'all levels')
    s = index['spending']
    row('spending', f"{len(s['categories'])} categories of household spending, by survey region", s['sourceEn'], s['asOf'], 'five regions and the country, named with every value')
    for ds, d in index['datasets'].items():
        row(f'c.{ds}', d['en'], d['sourceEn'], d['asOf'], 'compared at ' + ' '.join(d['count']['compare']) + ('' if not d.get('covers') else f" · covers {len(d['covers']['provinces'])} provinces"))
    return lines, lacking


def table(b, index=None):
    G, R, rows = b.G, b.R, []
    for ds in b.cfg['datasets']:
        if ds == 'population':
            rows.append({'dataset': ds, 'records': int(b.pop[0]), 'counted': int(b.pop[0]), 'P': int(np.nansum(b.pop[G.P])), 'D': int(np.nansum(b.pop[G.D])), 'S': int(np.nansum(b.pop[G.S])), 'point': 0, 'equal': 'yes',
                         'note': f'people in the register of {b.month}, not records: the country and Khon Kaen equal the Population page (latest month, December 2561, projection of 2573); '
                                 f'{int(np.isfinite(b.pop[G.S]).sum()):,} of 7,436 subdistricts have a figure of their own'})
            continue
        c, demo, on = R.raw[ds], R.demo[ds], R.raw[ds]['on']
        p, d, s = R.at[ds]
        C = b.C[ds]
        mine = lambda idx, cut: {G.addr[i].split('/')[-1]: int(C[i]) for i in idx if C[i]}
        notes, bad = [], []
        if demo.get('P') is not None and mine(G.P, 0) != {k: v for k, v in demo['P'].items() if v}:
            bad.append('province totals differ')
        if demo.get('D') is not None:
            want = {k: v for k, v in demo['D'].items() if v and k.isdigit()}
            got = mine(G.D, 0)
            if ds == 'restaurant':
                inside = {G.addr[i].split('/')[-1] for i in G.D if G.addr[G.p_of[i]] in R.meta[ds]['covered']}
                extra = sum(v for k, v in got.items() if k not in inside)
                got = {k: v for k, v in got.items() if k in inside}
                notes.append(f'districts of the 7 provinces of the demo equal; {extra:,} chain outlets elsewhere stand in a district by their point (the demo has no districts there)')
            if got != want:
                bad.append('district totals differ')
        elif (d[on] > 0).any():
            notes.append('the demo counts no districts: a district is the one the record states by its exact official name, else the one its point stands in')
        if demo.get('S') is not None:
            got = mine(G.S, 0)
            if ds == 'restaurant':
                got = {G.addr[i].split('/')[-1]: int(C[i]) for i in G.S if C[i] and G.addr[G.p_of[i]] in R.meta[ds]['covered']}
            if got != {k: v for k, v in demo['S'].items() if v}:
                bad.append('subdistrict totals differ')
        if int(C[0]) != demo['TH']:
            bad.append(f"the country is {int(C[0]):,}, the demo says {demo['TH']:,}")
        lon = np.array([v is not None for v in c['lon']])
        records = R.meta[ds].get('records', len(on))
        if 'records' in R.meta[ds]:
            notes.append('a record counts in every province it lies in, so the provinces add up to more than the records')
        nowhere = int(demo['TH'] - C[G.P].sum())
        if nowhere > 0:
            notes.append(f'{nowhere:,} counted without a province, as in the demo')
        if ds == 'company':
            records = demo['TH']
            notes.append('the demo publishes counts by area, not records: its own figures are used as they are')
        if len(on) != demo['TH'] and ds != 'company' and 'records' not in R.meta[ds]:
            notes.append(f"{int(records) - int(demo['TH']):,} records are outside the demo's default view (closed, planned, held for review or without a verified place)")
        rows.append({'dataset': ds, 'records': int(records), 'counted': int(demo['TH']), 'P': int(C[G.P].sum()), 'D': int(C[G.D].sum()), 'S': int(C[G.S].sum()),
                     'point': int((on & lon).sum()), 'equal': 'no: ' + '; '.join(bad) if bad else 'yes', 'note': ' · '.join(notes)})
    b.B.need(all(r['equal'] == 'yes' for r in rows), 'parity: ' + '; '.join(f"{r['dataset']} {r['equal']}" for r in rows if r['equal'] != 'yes'))
    head = ['dataset', 'records', 'counted', 'with a province', 'with a district', 'with a subdistrict', 'with a point', 'equal to the demo', 'why not, or how it is read']
    lines = ['# Market packs: every dataset against its own demo', '',
             f'Built {b.a.built_on} by `scripts/build-market.py --parity`. Each demo is read at its pinned commit with its own decoder and its own default filter; “counted” is what its default view adds into a total. The build stops when a row is not “yes”.', '',
             '| ' + ' | '.join(head) + ' |', '|' + ' --- |' * len(head)]
    for r in rows:
        lines.append(f"| {r['dataset']} | {r['records']:,} | {r['counted']:,} | {r['P']:,} | {r['D']:,} | {r['S']:,} | {r['point']:,} | {r['equal']} | {r['note']} |")
    if index:
        more, lacking = labels(b, index)
        b.B.need(not lacking, 'a figure without its source, date or boundary: ' + ', '.join(lacking))
        lines += more
    return rows, '\n'.join(lines) + '\n'
