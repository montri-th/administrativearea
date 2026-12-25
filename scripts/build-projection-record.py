#!/usr/bin/env python3
"""The projection's long record and its corrections, from the register's own yearly files (used by scripts/build-projection.py).

  python3 -I scripts/build-projection-record.py --register DIR --names DIR [--raw DIR] [--crosswalk DIR]
  python3 -I scripts/build-projection-record.py … --check     rebuild in memory; exit 1 when a file would change

  --register   the December files of stat.bora.dopa.go.th as downloaded (<YYMM>/<YYMM>cc<PP>.txt), December 2007 on; outside Git
  --names      production's base answers, one per province ({abbr}.json of base/info/lv1), the hub's .cache/base-lv1; outside Git
  --raw        the production answers scripts/build-trend.py keeps (.cache/population-trend); --crosswalk the hub's area crosswalk

Two files come out:

data/trend/population-projection-fill.json — where production's Decembers are not on today's count. The register's lines, placed on
districts by scripts/register_lines.py, are compared with production's district answers for every December since 2013 and every
single age and sex. They are equal but for the parts of scripts/register-lines.json that production counted elsewhere, or not at
all, before July 2023 (one of them June 2020), three provinces whose file of December 2019 holds only the province's own line, and two
districts of กาญจนบุรี. Each part is written by single age and sex for every December production did not count as it does today, from
December 2013 on: this projection reads those from December 2017, the Population demo all of them, on its subdistricts. The build stops
when anything else differs.

data/trend/population-projection-record.json — the published method, unchanged (scripts/build-projection.py), run from every
December 2010 to 2024 on the register's lines on today's districts, each start with the three years before it, and read against
what the register counted later. It holds the misses by level, by the band's classes and by start, and how often a band made of
the other starts held each start (the band's own rule: the larger of the 80th percentiles since 2020 and since 2010).
"""
import argparse
import collections
import importlib.util
import json
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
import register_lines as rl  # noqa: E402

spec = importlib.util.spec_from_file_location('build_projection', ROOT / 'scripts/build-projection.py')
bp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bp)
bt = bp.bt
FIRST_FILE, FIRST_START, FIRST_PRODUCTION = 2007, 2010, 2013
HORIZONS = range(1, bp.HORIZON + 1)
READ_ON = '2026-12-25'
# The parts production counts elsewhere today than it did, or did not count: (province, counted today in, counted before in, what it
# is in Thai and English, the month production changed). The lines themselves and their Decembers: scripts/register-lines.json.
PARTS = {
    'sam-krathai': ('PKN', '770206', None, 'ส่วนของตำบลสามกระทายในเทศบาลตำบลไร่ใหม่', 'the part of Sam Krathai in Rai Mai municipality', '2023-07'),
    'bang-na': ('BKK', '1047', None, 'คนส่วนหนึ่งของเขตบางนา', 'some of the people of Bang Na', None),
    'bang-bon': ('BKK', '1050', None, 'คนส่วนหนึ่งของเขตบางบอน', 'some of the people of Bang Bon', None),
    'laem-chabang': ('CBI', '200401', '200701', 'ส่วนของตำบลบางละมุงในเทศบาลนครแหลมฉบัง', 'the part of Bang Lamung subdistrict in Laem Chabang municipality', '2023-07'),
    'map-ta-phut': ('RYG', '210802', '210102', 'ส่วนของตำบลมาบข่าในเทศบาลเมืองมาบตาพุด', 'the part of Map Kha in Map Ta Phut municipality', '2023-07'),
    'mae-khri': ('PLG', '930401', '930901', 'ส่วนของตำบลแม่ขรีในเทศบาลตำบลแม่ขรี', 'the part of Mae Khri in Mae Khri municipality', '2020-06'),
    'mae-khri-khok-sak': ('PLG', '930903', '930403', 'ส่วนของตำบลโคกสักในเทศบาลตำบลแม่ขรี', 'the part of Khok Sak in Mae Khri municipality', '2023-07'),
}
# People production moved who are no line of their own in the register's files: (province, counted today in, counted by the files in, …).
STEPS = {
    'tha-makham': ('KRI', '710604', '710104', 'คนราว 1,300 คนของตำบลท่ามะขามที่นับในตำบลท่าล้อ', 'about 1,300 people of Tha Makham counted in Tha Lo', '2023-07'),
}


def key(line, code):
    return f'{line.province if line.province != "NKI" or code[:2] != "38" else "BKN"}/D/{code[:4]}'


def read_lines(register, places, abbrs, last):
    """{year: ({district: [2, 102]} on today's count, {district: [2, 102]} as production counted then, {(today, before): [2, 102]} of the lines that moved)}, files, short"""
    out, files, short = {}, [], collections.defaultdict(list)
    for year in range(FIRST_FILE, last + 1):
        today, then, moved = (collections.defaultdict(lambda: np.zeros((2, 102), np.int64)) for _ in range(3))
        for abbr in abbrs:
            file = rl.path(register, year, places.code[abbr])
            if not file.exists():
                if abbr == 'BKN' and year < 2011:
                    continue
                raise SystemExit(f'{file.name}: missing')
            files.append(file)
            lines = rl.place(places, abbr, year, rl.read(file))
            if not lines:
                short[year].append(abbr)
                continue
            for line in lines:
                if line.today is None:
                    continue
                today[key(line, line.today)] += line.ages
                if line.before is not None:
                    then[key(line, line.before)] += line.ages
                if line.before != line.today:
                    moved[(line.today, line.before)] += line.ages
        out[year] = (today, then, moved)
    return out, files, short


def between(before, after):
    """The people of a part in the December between two: each cohort halfway between the year before and the year after."""
    out = (before + after) / 2  # the newborn and the oldest have no cohort on both sides: the same age, both years
    out[:, 1:100] = (before[:, 0:99] + after[:, 2:101]) / 2
    return np.rint(out).astype(np.int64)


def flat(ages):
    return [int(x) for x in rl.fold(ages).reshape(-1)]


def build(a):
    meta, rows, A, years, prov, dist, latest = bp.load(a.raw, a.crosswalk)
    places = rl.Places(a.names)
    lines, files, short = read_lines(a.register, places, prov, years[-1])
    unused = set(places.table) - places.used
    if unused:
        raise SystemExit(f'scripts/register-lines.json: lines no file holds: {sorted(unused)}')
    # production's Decembers since 2013 against the lines as production counted them then
    dec = lambda at, y: np.array([rows[at][f'{y}-12']['ms'], rows[at][f'{y}-12']['fs']], np.int64) if f'{y}-12' in rows[at] else np.zeros((2, 102), np.int64)
    equal, differ = 0, {}
    for y in range(FIRST_PRODUCTION, years[-1] + 1):
        for d in dist:
            if d.split('/')[0] in short[y]:
                continue
            gap = lines[y][1][d] - dec(d, y)
            if gap.any():
                differ[(d, y)] = gap
            else:
                equal += 1
    # the steps: the same people, whole in every age and sex, in one district by the files and in another by production
    steps = []
    for sid, (abbr, today, before, th, en, since) in STEPS.items():
        on, off, rows_ = f'{abbr}/D/{today[:4]}', f'{abbr}/D/{before[:4]}', {}
        for y in range(FIRST_PRODUCTION, years[-1] + 1):
            gap, back = differ.pop((off, y), None), differ.pop((on, y), None)
            if gap is None and back is None:
                continue
            if gap is None or back is None or (gap < 0).any() or (gap + back).any() or f'{y}-12' < since:
                raise SystemExit(f'{sid} {y}-12: not one set of people counted in two places')
            rows_[f'{y}-12'] = flat(gap)
        steps.append({'id': sid, 'th': th, 'en': en, 'changed': since, 'tambon': {'today': today, 'before': before}, 'to': [on], 'from': [off],
                      'people': {m: sum(v) for m, v in rows_.items()}, 'rows': rows_})
    if differ:
        raise SystemExit(f'the register\'s lines and production differ where nothing explains it: { {k: int(v.sum()) for k, v in differ.items()} }')
    # the parts: every December production does not count as it does today
    parts = []
    for pid, (abbr, today, before, th, en, since) in PARTS.items():
        got, estimated = {}, []
        for y in range(FIRST_PRODUCTION if since else years[0], years[-1] + 1):  # without a month of change, only what this projection reads
            part = lines[y][2].get((today, before))
            if part is not None and part.any():
                got[y] = part
        gaps = [y for y in range(min(got), max(got)) if y not in got and abbr in short[y]]
        for y in gaps:
            got[y] = np.minimum(between(got[y - 1], got[y + 1]), dec(f'{abbr}/D/{before[:4]}', y))
            estimated.append(f'{y}-12')
        areas = lambda code: [f'{abbr}/D/{code[:4]}']
        parts.append({'id': pid, 'th': th, 'en': en, 'kind': 'moved' if before else 'missing', 'tambon': {'today': today, **({'before': before} if before else {})},
                      'to': areas(today) if before else ['TH', abbr, *areas(today)], **({'from': areas(before)} if before else {}), **({'changed': since} if since else {}),
                      **({'estimated': estimated} if estimated else {}), 'people': {f'{y}-12': int(got[y].sum()) for y in sorted(got)}, 'rows': {f'{y}-12': flat(got[y]) for y in sorted(got)}})
    source = {'name': 'กรมการปกครอง · สถิติจำนวนประชากรแยกรายอายุ (ไฟล์รายจังหวัด เดือนธันวาคม)', 'nameEn': 'Department of Provincial Administration · registered population by single age (one file per province, December)',
              'site': 'stat.bora.dopa.go.th', 'page': 'new_stat/webPage/statByAge.php', 'retrieved': READ_ON, **rl.digest(files)}
    fill = {'schema': 'citymeter-projection-fill/1', 'source': source, 'production': meta['lv0']['sha256'],
            'counts': 'people with an age in the register, as production counts them: men 0–100 then women 0–100 (100 = 100 and over)',
            'about': {'th': 'ส่วนของเทศบาลที่ production นับไว้คนละที่ หรือไม่ได้นับ ก่อน ก.ค. 2566 (หนึ่งแห่งก่อน มิ.ย. 2563) ไฟล์รายปีของกรมการปกครองมีแต่ละส่วนแยกไว้ จึงย้ายปีก่อนหน้าให้ตรงกับที่ production นับวันนี้',
                      'en': 'parts of municipalities production counted elsewhere, or not at all, before July 2023 (one of them June 2020). The register\'s yearly files list each part, so the earlier Decembers are put where production counts it today'},
            'parts': parts,
            'steps': steps, 'aboutSteps': 'people production moved who are no line of their own in the register\'s files: the files count them in `from` throughout. No December is changed; the districts take their ratios with these people in `from` in every December, and their people from production'}
    # the long record: the register's lines on today's districts; a province without lines in a December takes production's rows, corrected
    span = list(range(FIRST_FILE, years[-1] + 1))
    C, rates = bp.correct(A, years, fill)
    L = {}
    for d in dist:
        abbr = d.split('/')[0]
        got = [np.stack([C[d][0][years.index(y)], C[d][1][years.index(y)]]) if abbr in short[y] else rl.fold(lines[y][0][d]).astype(float) for y in span]
        L[d] = (np.array([g[0] for g in got]), np.array([g[1] for g in got]))
    for p in prov:
        L[p] = tuple(sum(L[d][k] for d in dist if d.split('/')[0] == p) for k in (0, 1))
    L['TH'] = tuple(sum(L[p][k] for p in prov) for k in (0, 1))
    if not all(np.array_equal(L[at][k][-1], A[at][k][-1]) for at in ('TH', *prov) for k in (0, 1)):
        raise SystemExit('the base of the lines is not production\'s')
    recs = []
    for start in range(FIRST_START, years[-1]):
        i0, ahead = span.index(start), min(bp.HORIZON, years[-1] - start)
        proj = bp.hierarchy(L, prov, dist, i0, ahead)
        for at in L:
            m, f = L[at]
            base = bp.groups(m[i0], f[i0])
            series = {k: m[:, s].sum(1) + f[:, s].sum(1) for k, s in bp.GROUPS.items()}
            for h in range(1, ahead + 1):
                act, got = bp.groups(m[i0 + h], f[i0 + h]), bp.groups(*proj[h - 1][at])
                rec = {'at': at, 'level': 'country' if at == 'TH' else 'district' if '/D/' in at else 'province', 'cls': bp.size_class(at, base['tot']), 'T0': start, 'h': h}
                for k in bp.GROUPS:
                    rec[k] = (got[k] - act[k]) / act[k]
                    for kind in ('M0', 'M1'):
                        rec[f'{kind}_{k}'] = (bp.simple(series[k], i0, h, kind) - act[k]) / act[k]
                recs.append(rec)
    # the same starts by the other road, production's answers put on today's count: the misses must be the same
    recent = lambda rs: [r for r in rs if r['T0'] >= bp.FIRST_BASE + bp.WINDOW]
    by_lines, by_answers = bp.percentile80(recent(recs)), bp.percentile80(bp.backtest({**C, **rates}, years, prov, dist))
    apart = {k: (by_lines[k][0], by_answers[k][0]) for k in by_answers if abs(by_lines[k][0] - by_answers[k][0]) > 1e-9 or by_lines[k][1] != by_answers[k][1]}
    if apart:
        raise SystemExit(f'the recent starts differ between the register\'s lines and production: {list(apart.items())[:4]}')
    results = {}
    for level in ('district', 'province', 'country'):
        for h in HORIZONS:
            rs = [r for r in recs if r['level'] == level and r['h'] == h]
            results[f'{level}|h{h}'] = {'starts': len({r['T0'] for r in rs}), **{f'{how}{k}': bp.stats([r[(how + '_' if how else '') + k] for r in rs]) for how in ('', 'M0', 'M1') for k in bp.GROUPS}}
    pool = collections.defaultdict(list)
    for r in recs:
        if r['level'] != 'country':
            for k in bp.GROUPS:
                pool[(k, r['cls'], r['h'], r['T0'])].append(r[k])
    r6 = lambda v: round(float(v), 6)
    classes, by_start = {}, {}
    for k in bp.GROUPS:
        for c in bp.CLASSES:
            for h in HORIZONS:
                v = np.concatenate([pool[(k, c, h, s)] for s in range(FIRST_START, years[-1]) if (k, c, h, s) in pool])
                classes[f'{k}|{c}|h{h}'] = {'n': len(v), 'starts': len({s for (a_, b_, h_, s) in pool if (a_, b_, h_) == (k, c, h)}), 'mdape': r6(np.median(np.abs(v))),
                                            'p80': r6(np.percentile(np.abs(v), 80)), 'p90': r6(np.percentile(np.abs(v), 90)), 'bias': r6(np.mean(v))}
            by_start[f'{k}|{c}'] = [r6(np.percentile(np.abs(pool[(k, c, bp.HORIZON, s)]), 80)) for s in range(FIRST_START, years[-1] - bp.HORIZON + 1)]
    # out of time: a band made of the other starts by the published rule, and how often it held the start left out
    inside, count, starts_held = collections.Counter(), collections.Counter(), {}
    for s in range(FIRST_START, years[-1]):
        rest = [r for r in recs if r['T0'] != s]
        q = bp.widest(bp.percentile80(recent(rest)), bp.percentile80(rest))
        held = collections.defaultdict(list)
        for (k, c, h, t), v in pool.items():
            if t == s:
                ok = np.abs(v) <= q[(k, c, h)]
                inside[(k, c, h)] += int(ok.sum())
                count[(k, c, h)] += len(v)
                held[k].append(ok)
        starts_held[f'{s}-12'] = {k: r6(np.concatenate(v).mean()) for k, v in held.items()}
    cells = {f'{k}|{c}|h{h}': r6(inside[(k, c, h)] / count[(k, c, h)]) for k in bp.GROUPS for c in bp.CLASSES for h in HORIZONS}
    mean = {k: r6(np.mean([v for name, v in cells.items() if name.startswith(k + '|')])) for k in bp.GROUPS}
    record = {'schema': 'citymeter-projection-record/1', 'state': 'modelled', 'source': source, 'production': meta['lv0']['sha256'],
              'about': {'th': 'ผลลองทายอดีตของวิธีที่เผยแพร่ ทุกเดือนธันวาคมตั้งแต่ 2553 ถึง 2567 ทุกจังหวัดและทุกอำเภอ บนไฟล์รายปีของกรมการปกครองที่จัดตามพื้นที่วันนี้',
                        'en': 'the published method tried on the past from every December of 2010 to 2024, every province and district, on the register\'s yearly files arranged by today\'s areas'},
              'design': {'method': 'M9h', 'window': bp.WINDOW, 'phi': bp.PHI, 'kMig': bp.K_MIG, 'starts': [f'{y}-12' for y in range(FIRST_START, years[-1])], 'horizons': list(HORIZONS), 'records': len(recs),
                         'error': 'e = (projected − actual) ÷ actual · mdape = median |e| · p80, p90 = percentiles of |e| · bias = mean e', 'methods': {'': 'M9h (published)', 'M0': 'hold the base', 'M1': 'straight line over the base window'}},
              'placement': {'lines': 'scripts/register_lines.py · scripts/register-lines.json', 'decembers': f'{FIRST_PRODUCTION}-12 – {years[-1]}-12', 'districtDecembers': equal + 2 * sum(len(t['rows']) for t in steps), 'equalToProduction': equal,
                            'differ': {f'{t[side][0]} {m}': sign * n for t in steps for side, sign in (('from', 1), ('to', -1)) for m, n in t['people'].items()}, 'filesWithOnlyTheProvinceLine': {f'{y}-12': v for y, v in sorted(short.items()) if v}},
              'results': results, 'classes': classes, 'eightInTenByStart': {'horizon': bp.HORIZON, 'starts': [f'{y}-12' for y in range(FIRST_START, years[-1] - bp.HORIZON + 1)], 'p80': by_start},
              'coverage': {'rule': 'leave one start out; the band is the larger of the 80th percentiles over the other starts since December 2020 and since December 2010, never narrower further out', 'cells': cells, 'mean': mean, 'byStart': starts_held}}
    return fill, record


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--check', action='store_true')
    ap.add_argument('--register', type=Path, required=True)
    ap.add_argument('--names', type=Path, required=True)
    ap.add_argument('--raw', type=Path, default=bt.RAW)
    ap.add_argument('--crosswalk', type=Path, default=ROOT.parent / 'CityMETER/.cache/crosswalk')
    a = ap.parse_args()
    fill, record = build(a)
    out = {bp.FILL: bt.dump(fill), bp.RECORD: bt.dump(record)}
    if a.check:
        bad = [str(p.relative_to(ROOT)) for p, text in out.items() if not p.exists() or p.read_text('utf-8') != text]
        if bad:
            print('differs:', ', '.join(bad))
            sys.exit(1)
        print(f'{len(out)} files identical')
        return
    for p, text in out.items():
        p.write_text(text, 'utf-8')
    print(f'{len(fill["parts"])} parts · {record["placement"]["equalToProduction"]:,} of {record["placement"]["districtDecembers"]:,} district Decembers equal production · {record["design"]["records"]:,} records · coverage {record["coverage"]["mean"]}')


if __name__ == '__main__':
    main()
