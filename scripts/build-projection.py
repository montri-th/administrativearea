#!/usr/bin/env python3
"""Administrative Area · people with an age in the register, projected five Decembers ahead with 80% bands
(time-series plan TS-50, gate G-T5; skill citymeter-population-02-forecast, method M9).

  python3 -I scripts/build-projection.py           write data/trend/population-projection/<CODE>.json (the country,
                                                   each province with its districts) and
                                                   data/trend/population-projection-backtest.json
  python3 -I scripts/build-projection.py --check   rebuild in memory; exit 1 when a file would change
  (first scripts/build-projection-record.py, when the register's yearly files or the method change)

Reads the production answers build-trend.py keeps in .cache/population-trend (each checked against its receipt) and the
hub's area crosswalk (TS-04, by code only): --crosswalk ../CityMETER/.cache/crosswalk. Needs numpy.

What it projects: people with an age in the register (the sum of the age arrays `ms` + `fs`) and the three groups 0–14,
15–59 and 60+, by single year of age and sex. Not the register's total (`tot`), which also holds non-Thai nationals, the
central house register and people moving. A step is one year, December to December.

Method M9h: cohort-change ratios by single age and sex over the last three years (ratio of sums), the area's ratios
taken against the country's (k = 1); births = women 15–49 × the ratio of age 0 to them, its fitted trend damped by
φ = 0.9; boys by the area's mean share. Each province is then raked to the country and each district to its province,
per single age and sex, so every level adds up. The base window starts in December 2017 or later: production counts two
Bangkok districts only from September and October 2017.

Corrections (data/trend/population-projection-fill.json, written by scripts/build-projection-record.py): production changed
where it counts five parts of municipalities (July 2023, one of them June 2020) and left the earlier years as they were, so
a district seemed to gain or lose people in one month. The register's own yearly files hold each part by single age: here
the Decembers before the change are put where production counts the part today, and what production lacked is added. One
move is not a whole line of those files (กาญจนบุรี, 1,300 people): the two districts take their ratios from the register's
own rows and keep production's people at the start. The base, December 2025, is production's everywhere.

Bands (80%): the backtest projects from every December 2020 … base − 1 with the same settings to every later December;
e = (projected − actual) ÷ actual. q = the 80th percentile of |e| by group, horizon and size class (provinces one class,
also used for the country; districts by people at the start: < 30,000 · 30,000–59,999 · 60,000–119,999 · ≥ 120,000),
taken twice — over these starts, and over every start since December 2010 in the long record
(data/trend/population-projection-record.json) — and the larger of the two holds, never narrower further out. The actual
value then lies in [p ÷ (1 + q), p ÷ (1 − q)]. Coverage is tested out of time on the long record: leave one start out,
build q from the others by the same rule, count how often the left-out actual values fall inside.

Gate G-T5: every criterion in GATE must pass or the build stops and writes nothing. `GATE['status']` says whether the
owner has set it (`setBy` 'owner', `setAt`, `record`: which set, at the owner's request — never the owner's own words
or name, the file is public); tests/projection.test.js refuses a release while it is still 'proposed'.
"""
import argparse
import collections
import datetime as dt
import importlib.util
import json
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('build_trend', ROOT / 'scripts/build-trend.py')
bt = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bt)
OUT_DIR = ROOT / 'data/trend/population-projection'
OUT_BT = ROOT / 'data/trend/population-projection-backtest.json'
FILL, RECORD = ROOT / 'data/trend/population-projection-fill.json', ROOT / 'data/trend/population-projection-record.json'
SCHEMA, BT_SCHEMA = 'citymeter-projection/1', 'citymeter-projection-backtest/1'
WINDOW, PHI, K_MIG, HORIZON, FIRST_BASE = 3, 0.9, 1.0, 5, 2017
GROUPS = {'tot': slice(0, 101), 'g0_14': slice(0, 15), 'g15_59': slice(15, 60), 'g60': slice(60, 101)}
GROUP_TEXT = {
    'tot': ('คนที่มีอายุในทะเบียน', 'People with an age in the register'),
    'g0_14': ('เด็กอายุ 0–14 ปี', 'Children aged 0–14'),
    'g15_59': ('คนอายุ 15–59 ปี', 'People aged 15–59'),
    'g60': ('คนอายุ 60 ปีขึ้นไป', 'People aged 60 and over'),
}
CLASSES = ('province', 'D<30k', 'D30–60k', 'D60–120k', 'D≥120k')
# Gate G-T5 (set B of the TS-50 backtest report, set by the owner 14 Dec 2026), measured on M9h five years ahead.
GATE = {
    'id': 'G-T5', 'status': 'owner-set', 'setBy': 'owner', 'setAt': '2026-12-14T09:13+07:00',  # public file: no owner words, no names
    'record': 'set B (strict, province and district) at the owner\'s request, from the TS-50 backtest report',
    # the criteria are the owner's figures, unchanged; what the coverage is counted on changed with the wider bands, and the owner decides it too
    'coverageBasis': {'on': 'every start since December 2010 (data/trend/population-projection-record.json)', 'was': 'the starts December 2020 – 2023',
                      'why': 'four starts, all across COVID-19, made the bands too narrow: over every start since December 2010 they held 55–83 % of the actual figures by age group and horizon, 60 and over 55–65 %',
                      'status': 'owner-set', 'setBy': 'owner', 'setAt': '2026-12-25T17:37:00+07:00'},
    'criteria': [
        {'id': 'district-total-mdape', 'th': 'อำเภอ ยอดรวม คลาดกลาง ≤ 1.5%', 'max': 0.015},
        {'id': 'province-total-mdape', 'th': 'จังหวัด ยอดรวม คลาดกลาง ≤ 1%', 'max': 0.01},
        {'id': 'district-total-p90', 'th': 'อำเภอ ยอดรวม คลาดสูง ≤ 3%', 'max': 0.03},
        {'id': 'district-children-mdape', 'th': 'อำเภอ เด็ก 0–14 คลาดกลาง ≤ 5%', 'max': 0.05},
        {'id': 'district-60plus-mdape', 'th': 'อำเภอ 60+ คลาดกลาง ≤ 2%', 'max': 0.02},
        {'id': 'coverage', 'th': 'แถบ 80% ครอบค่าจริงเฉลี่ยรายช่อง 75–85% ทุกกลุ่มอายุ เมื่อกันจุดเริ่ม และไม่มีช่องต่ำกว่า 65%',
         'min': 0.75, 'maxCov': 0.85, 'cellFloor': 0.65},
        {'id': 'beats-simple', 'th': 'ดีกว่าถือค่าเดิมและเส้นตรง (ยอดรวมและเด็ก · 3 และ 5 ปี · อำเภอและจังหวัด)'},
        {'id': 'latest-month', 'th': 'ตรวจกับเดือนล่าสุด: อำเภอ ยอดรวม คลาดกลาง ≤ 0.5%', 'max': 0.005},
    ],
}


# ---- the skill's reference code (§2.6), unchanged ----
def fold(a):
    """a: [..., 102] index 101 = มากกว่า 100 ปี -> [..., 101] โดย index 100 = 100 ปีขึ้นไป"""
    b = np.asarray(a)[..., :101].astype(float).copy()
    b[..., 100] += np.asarray(a)[..., 101]
    return b


def ccr(P, i0, window=5):
    """P: ปี x 101 (เพศเดียว, folded); i0 = index ปีฐาน
    คืน CCR รายอายุ โดย index a = อัตราส่วนของคนที่เข้าสู่อายุ a"""
    num = np.zeros(101)
    den = np.zeros(101)
    for i in range(i0 - window, i0):
        num[1:100] += P[i + 1][1:100]
        den[1:100] += P[i][0:99]
        num[100] += P[i + 1][100]
        den[100] += P[i][99] + P[i][100]
    return np.where(den > 0, num / np.maximum(den, 1e-9), 1.0)


def step(pm, pf, cm, cf):
    """เลื่อนทุกรุ่นขึ้นหนึ่งปีด้วย CCR; index 0 (เด็กเกิดใหม่) ยังเป็น 0 ให้ผู้เรียกใส่เอง"""
    nm, nf = np.zeros(101), np.zeros(101)
    nm[1:100] = pm[0:99] * cm[1:100]
    nf[1:100] = pf[0:99] * cf[1:100]
    nm[100] = (pm[99] + pm[100]) * cm[100]
    nf[100] = (pf[99] + pf[100]) * cf[100]
    return nm, nf


def project_m9(m, f, nat_m, nat_f, i0, years=10, window=5, phi=0.9, k_mig=1.0, birth_trend=True):
    """m, f: พื้นที่ (ปี x 101); nat_m, nat_f: ระดับประเทศ แถวปีเดียวกัน
    คืน list ของ (ชาย, หญิง) รายอายุเดี่ยว ปี T0+1 ... T0+years"""
    sm, sf = ccr(nat_m, i0, window), ccr(nat_f, i0, window)
    cm, cf = ccr(m, i0, window), ccr(f, i0, window)
    cm = sm * (1 + k_mig * (np.where(sm > 0, cm / sm, 1.0) - 1))
    cf = sf * (1 + k_mig * (np.where(sf > 0, cf / sf, 1.0) - 1))
    xs = np.arange(-window, 1)
    ratio = np.array([(m[i0 + x][0] + f[i0 + x][0]) / max(f[i0 + x][15:50].sum(), 1.0) for x in xs])
    g, ln_r0 = np.polyfit(xs, np.log(np.maximum(ratio, 1e-9)), 1)
    r0 = np.exp(ln_r0)
    boys = sum(m[i0 + x][0] for x in xs)
    srb = boys / max(boys + sum(f[i0 + x][0] for x in xs), 1.0)
    pm, pf, out = m[i0].copy(), f[i0].copy(), []
    for t in range(1, years + 1):
        nm, nf = step(pm, pf, cm, cf)
        cum = g * sum(phi ** j for j in range(1, t + 1)) if birth_trend else 0.0
        births = nf[15:50].sum() * r0 * np.exp(cum)
        nm[0], nf[0] = births * srb, births * (1 - srb)
        out.append((nm, nf))
        pm, pf = nm, nf
    return out


def project_on(base_m, base_f, m, f, nat_m, nat_f, i0, years, window, phi):
    """project_m9 with k = 1 from another base than the rows its ratios come from: m, f give the ratios and the births, base_m, base_f the people."""
    cm, cf = ccr(m, i0, window), ccr(f, i0, window)
    xs = np.arange(-window, 1)
    ratio = np.array([(m[i0 + x][0] + f[i0 + x][0]) / max(f[i0 + x][15:50].sum(), 1.0) for x in xs])
    g, ln_r0 = np.polyfit(xs, np.log(np.maximum(ratio, 1e-9)), 1)
    boys = sum(m[i0 + x][0] for x in xs)
    srb = boys / max(boys + sum(f[i0 + x][0] for x in xs), 1.0)
    pm, pf, out = base_m.copy(), base_f.copy(), []
    for t in range(1, years + 1):
        nm, nf = step(pm, pf, cm, cf)
        births = nf[15:50].sum() * np.exp(ln_r0 + g * sum(phi ** j for j in range(1, t + 1)))
        nm[0], nf[0] = births * srb, births * (1 - srb)
        out.append((nm, nf))
        pm, pf = nm, nf
    return out


# ---- data ----
def correct(A, years, fill):
    """Put the Decembers production counted otherwise where it counts them today -> (A, {district: the rows its ratios come from})."""
    out = {at: (m.copy(), f.copy()) for at, (m, f) in A.items()}
    def put(place, at, month, row, sign, what):
        people = np.asarray(row, float).reshape(2, 101)
        for k in (0, 1):
            place[at][k][years.index(int(month[:4]))] += sign * people[k]
            if place[at][k].min() < 0:
                raise SystemExit(f'{what} {month}: {at} does not hold these people')
    mine = lambda rows: ((month, row) for month, row in rows.items() if int(month[:4]) in years)
    for part in fill['parts']:
        for month, row in mine(part['rows']):
            for at, sign in [(at, 1) for at in part['to']] + [(at, -1) for at in part.get('from', [])]:
                put(out, at, month, row, sign, part['id'])
    rates = {}
    for part in fill['steps']:  # the ratios need one count throughout: with these people where the register's files hold them
        for at, sign in ((part['from'][0], 1), (part['to'][0], -1)):
            rates[at] = tuple(v.copy() for v in out[at])
            for month, row in mine(part['rows']):
                put(rates, at, month, row, sign, part['id'])
    return out, rates


def whole(A, years, prov, dist):
    """Every district adds up to its province and every province to the country, every December, every age and sex; and no December lacks its newborn."""
    for i, y in enumerate(years):
        for p in prov:
            ds = [d for d in dist if d.split('/')[0] == p]
            if not (np.allclose(sum(A[d][0][i] for d in ds), A[p][0][i]) and np.allclose(sum(A[d][1][i] for d in ds), A[p][1][i])):
                raise SystemExit(f'{p} {y}-12: the districts do not add up to the province')
        if not all(np.allclose(sum(A[p][k][i] for p in prov), A['TH'][k][i]) for k in (0, 1)):
            raise SystemExit(f'{y}-12: the provinces do not add up to the country')
        for at in ['TH', *prov]:  # the register's file of a December has lacked the newborn of a province before (2541, 2546)
            if i and A[at][0][i][0] + A[at][1][i][0] < 0.5 * (A[at][0][i - 1][0] + A[at][1][i - 1][0]):
                raise SystemExit(f'{at} {y}-12: children under one fewer than half of the year before; the source lacks some')


def load(raw, crosswalk):
    meta, lv0, lv1 = bt.read_raw(raw)
    P = json.loads((crosswalk / 'P.json').read_text('utf-8'))['map']
    D = json.loads((crosswalk / 'D.json').read_text('utf-8'))['map']
    month = lambda r: f"{r['y']}-{r['m']:02d}"
    rows = {'TH': {month(r): r for r in list(lv0['countryDatas'].values())[0]['rows']}}
    for uuid, body in lv0['provinceDatas'].items():
        rows[P[uuid]] = {month(r): r for r in body['rows']}
    for value in lv1.values():
        for uuid, body in value['districtDatas'].items():
            rows[D[uuid]] = {month(r): r for r in body['rows']}
    latest = max(rows['TH'])
    last_dec = int(latest[:4]) if latest.endswith('-12') else int(latest[:4]) - 1
    years = list(range(FIRST_BASE, last_dec + 1))
    A = {}
    for at, r in rows.items():
        if any(f'{y}-12' not in r for y in years):
            raise SystemExit(f'{at}: a December from {FIRST_BASE} to {last_dec} is missing')
        A[at] = (np.array([fold(r[f'{y}-12']['ms']) for y in years]), np.array([fold(r[f'{y}-12']['fs']) for y in years]))
    prov = sorted(a for a in A if a != 'TH' and '/D/' not in a)
    dist = sorted(a for a in A if '/D/' in a)
    whole(A, years, prov, dist)
    return meta, rows, A, years, prov, dist, latest


def groups(m, f):
    return {k: float(m[s].sum() + f[s].sum()) for k, s in GROUPS.items()}


def size_class(at, base):
    if at == 'TH' or '/D/' not in at:
        return 'province'
    return 'D<30k' if base < 30000 else 'D30–60k' if base < 60000 else 'D60–120k' if base < 120000 else 'D≥120k'


def rake(children, target):
    sm = sum(c[0] for c in children.values())
    sf = sum(c[1] for c in children.values())
    rm = np.where(sm > 0, target[0] / np.maximum(sm, 1e-9), 1.0)
    rf = np.where(sf > 0, target[1] / np.maximum(sf, 1e-9), 1.0)
    return {k: (v[0] * rm, v[1] * rf) for k, v in children.items()}


def hierarchy(A, prov, dist, i0, years, rates=None):
    nat = A['TH']
    raw = {at: project_m9(A[at][0], A[at][1], nat[0], nat[1], i0, years=years, window=WINDOW, phi=PHI, k_mig=K_MIG) for at in A}
    for at, (m, f) in (rates or {}).items():
        raw[at] = project_on(A[at][0][i0], A[at][1][i0], m, f, nat[0], nat[1], i0, years, WINDOW, PHI)
    out = []
    for h in range(years):
        level = {'TH': raw['TH'][h]}
        level.update(rake({p: raw[p][h] for p in prov}, level['TH']))
        for p in prov:
            level.update(rake({d: raw[d][h] for d in dist if d.split('/')[0] == p}, level[p]))
        out.append(level)
    return out


def simple(series, i0, h, kind):
    """M0 holds the base; M1 extends the straight line fitted over the base window."""
    if kind == 'M0':
        return series[i0]
    a, b = np.polyfit(np.arange(-WINDOW, 1), series[i0 - WINDOW:i0 + 1], 1)
    return a * h + b


def backtest(A, years, prov, dist):
    """Every start from December FIRST_BASE + WINDOW to the year before the base, every later December."""
    recs = []
    base_i = len(years) - 1
    for i0 in range(WINDOW, base_i):
        H = base_i - i0
        proj = hierarchy(A, prov, dist, i0, H)
        for at in A:
            m, f = A[at]
            base = groups(m[i0], f[i0])
            ser = {k: np.array([m[i][s].sum() + f[i][s].sum() for i in range(len(years))]) for k, s in GROUPS.items()}
            for h in range(1, H + 1):
                act = groups(m[i0 + h], f[i0 + h])
                pg = groups(*proj[h - 1][at])
                rec = {'at': at, 'level': 'country' if at == 'TH' else 'district' if '/D/' in at else 'province',
                       'cls': size_class(at, base['tot']), 'T0': years[i0], 'h': h}
                for k in GROUPS:
                    rec[k] = (pg[k] - act[k]) / act[k]
                    for kind in ('M0', 'M1'):
                        rec[f'{kind}_{k}'] = (simple(ser[k], i0, h, kind) - act[k]) / act[k]
                recs.append(rec)
    return recs


def stats(vals):
    a = np.abs(np.asarray(vals))
    return {'n': int(a.size), 'mdape': round(float(np.median(a)), 6), 'p90': round(float(np.percentile(a, 90)), 6),
            'bias': round(float(np.mean(vals)), 6)}


def percentile80(recs):
    """The 80th percentile of |e| by group, size class and horizon -> {(group, class, horizon): (value, cases)}; the country is no case."""
    pool = collections.defaultdict(list)
    for r in recs:
        if r['level'] != 'country':
            for k in GROUPS:
                pool[(k, r['cls'], r['h'])].append(abs(r[k]))
    return {key: (float(np.percentile(v, 80)), len(v)) for key, v in pool.items()}


def widest(recent, since):
    """The band's rule: the larger of the two records at each horizon, never narrower further out -> {(group, class, horizon): q}."""
    q = {}
    for k in GROUPS:
        for c in CLASSES:
            run = 0.0
            for h in range(1, HORIZON + 1):
                run = max([run] + [r[(k, c, h)][0] for r in (recent, since) if (k, c, h) in r])
                q[(k, c, h)] = run
    return q


def bands(recs, record):
    recent = percentile80(recs)
    since = {(k, c, h): (record['classes'][f'{k}|{c}|h{h}']['p80'], record['classes'][f'{k}|{c}|h{h}']['n']) for k in GROUPS for c in CLASSES for h in range(1, HORIZON + 1)}
    q = widest(recent, since)
    return {f'{k}|{c}|h{h}': {'q': round(v, 6), 'recent': round(recent[(k, c, h)][0], 6), 'n': recent[(k, c, h)][1],
                              'since2010': round(since[(k, c, h)][0], 6), 'nSince2010': since[(k, c, h)][1]} for (k, c, h), v in q.items()}


def adjusted(fill, hist, mine):
    """What a file says of the Decembers that are not production's as published (`missing`, `moved`), and of a move that is still a step in them (`step`)."""
    parts = []
    for part in [*fill['parts'], *({**t, 'kind': 'step'} for t in fill['steps'])]:
        into, out_of = ([at for at in part.get(side, []) if mine(at)] for side in ('to', 'from'))
        people = {m: n for m, n in part['people'].items() if m in hist}
        if (into or out_of) and people:
            parts.append({'id': part['id'], 'kind': part['kind'], 'th': part['th'], 'en': part['en'], **({'changed': part['changed']} if 'changed' in part else {}),
                          'to': into, **({'from': out_of} if out_of else {}), 'people': people, **({'estimated': part['estimated']} if 'estimated' in part else {})})
    return {'adjusted': {'source': {k: fill['source'][k] for k in ('name', 'nameEn', 'site', 'retrieved')}, 'parts': parts}} if parts else {}


def build(raw, crosswalk):
    meta, rows, A, years, prov, dist, latest = load(raw, crosswalk)
    fill, record = (json.loads(p.read_text('utf-8')) for p in (FILL, RECORD))
    if fill['production'] != meta['lv0']['sha256'] or record['production'] != meta['lv0']['sha256']:
        raise SystemExit('the corrections and the long record were made from other production answers: run scripts/build-projection-record.py')
    A, rates = correct(A, years, fill)
    whole(A, years, prov, dist)
    recs = backtest({**A, **rates}, years, prov, dist)  # one count throughout: a move of the register is no miss of the method
    q = bands(recs, record)
    cov = record['coverage']
    summary = {}
    for lvl in ('district', 'province', 'country'):
        for h in sorted({r['h'] for r in recs}):
            rs = [r for r in recs if r['level'] == lvl and r['h'] == h]
            summary[f'{lvl}|h{h}'] = {'starts': sorted({r['T0'] for r in rs}),
                                      **{f'{meth}{k}': stats([r[(meth + '_' if meth else '') + k] for r in rs])
                                         for meth in ('', 'M0', 'M1') for k in GROUPS}}
    base_i = len(years) - 1
    base_y = years[base_i]
    proj = hierarchy(A, prov, dist, base_i, HORIZON, rates)
    # check against the newest month: the base read at that month, straight-line toward the first projected December
    now = {}
    if latest > f'{base_y}-12':
        frac = int(latest[5:]) / 12
        errs = collections.defaultdict(list)
        for at in A:
            r = rows[at].get(latest)
            if not r:
                continue
            act = groups(fold(r['ms']), fold(r['fs']))
            b = groups(A[at][0][base_i], A[at][1][base_i])
            p1 = groups(*proj[0][at])
            lvl = 'country' if at == 'TH' else 'district' if '/D/' in at else 'province'
            for k in GROUPS:
                errs[(lvl, k)].append((b[k] + (p1[k] - b[k]) * frac - act[k]) / act[k])
        now = {'month': latest, **{f'{l}|{k}': stats(v) for (l, k), v in sorted(errs.items())}}
    # gate
    d5, p5 = summary[f'district|h{HORIZON}'], summary[f'province|h{HORIZON}']
    results = []
    for c in GATE['criteria']:
        cid = c['id']
        if cid == 'district-total-mdape': v = d5['tot']['mdape']
        elif cid == 'province-total-mdape': v = p5['tot']['mdape']
        elif cid == 'district-total-p90': v = d5['tot']['p90']
        elif cid == 'district-children-mdape': v = d5['g0_14']['mdape']
        elif cid == 'district-60plus-mdape': v = d5['g60']['mdape']
        elif cid == 'coverage': v = [min(cov['mean'].values()), max(cov['mean'].values()), min(cov['cells'].values())]
        elif cid == 'beats-simple':
            v = all(summary[f'{lvl}|h{h}'][k]['mdape'] < min(summary[f'{lvl}|h{h}'][f'M0{k}']['mdape'], summary[f'{lvl}|h{h}'][f'M1{k}']['mdape'])
                    for lvl in ('district', 'province') for h in (3, HORIZON) for k in ('tot', 'g0_14'))
        elif cid == 'latest-month': v = now.get('district|tot', {}).get('mdape')
        else: raise SystemExit(f'unknown criterion {cid}')
        if cid == 'coverage': ok = c['min'] <= v[0] and v[1] <= c['maxCov'] and v[2] >= c['cellFloor']
        elif cid == 'beats-simple': ok = bool(v)
        else: ok = v is not None and v <= c['max']
        results.append({**c, 'value': v, 'pass': bool(ok)})
    failed = [r['id'] for r in results if not r['pass']]
    if failed:
        raise SystemExit(f'gate {GATE["id"]} not passed: {", ".join(failed)} — nothing written')
    # files
    hist = [f'{y}-12' for y in years]
    future = [f'{base_y + h}-12' for h in range(1, HORIZON + 1)]
    src = {'name': 'CityMETER production · population (ทะเบียนราษฎร)', 'endpoint': meta['lv0']['endpoint'],
           'retrievedAt': meta['lv0']['retrievedAt'], 'sha256': meta['lv0']['sha256']}
    assumption = f'population-m9h-w{WINDOW}-phi{PHI}-k{K_MIG}-base{base_y}-12-band80-since2010'
    def area(at):
        m, f = A[at]
        b = groups(m[base_i], f[base_i])
        c = size_class(at, b['tot'])
        out = {'class': c}
        for k in GROUPS:
            rows_k = []
            for h in range(1, HORIZON + 1):
                p = groups(*proj[h - 1][at])[k]
                qq = q[f'{k}|{c}|h{h}']['q']
                rows_k.append([int(round(p)), int(round(p / (1 + qq))), int(round(p / (1 - qq)))])
            out[k] = {'history': [int(round(groups(m[i], f[i])[k])) for i in range(len(years))], 'projection': rows_k}
        return out
    common = {
        'schema': SCHEMA, 'state': 'modelled', 'assumption_set_id': assumption,
        'label': {'th': 'ประมาณการ', 'en': 'Projection'},
        'measures': [{'id': k, 'th': t[0], 'en': t[1], 'unit': 'คน', 'unitEn': 'people'} for k, t in GROUP_TEXT.items()],
        'method': {'id': 'M9h', 'window': WINDOW, 'phi': PHI, 'kMig': K_MIG, 'base': f'{base_y}-12', 'horizon': HORIZON,
                   'th': 'วิธีกลุ่มรุ่นอายุ รายอายุเดี่ยวและเพศ ช่วงฐาน 3 ปี แนวโน้มอัตราเกิดแบบหน่วง ปรับผลรวมอำเภอให้เท่าจังหวัดและจังหวัดให้เท่าประเทศ',
                   'en': 'cohort-change ratios by single age and sex over three base years, a damped birth trend, districts raked to the province and provinces to the country'},
        'band': {'level': 0.8, 'backtest': 'data/trend/population-projection-backtest.json', 'record': 'data/trend/population-projection-record.json',
                 'th': 'ช่วงที่ตัวเลขจริงตกอย่างน้อย 8 ใน 10 ครั้ง เมื่อลองทายอดีตตั้งแต่ปี 2553', 'en': 'the range the actual figure fell in at least 8 times in 10 when the method was tried on past years since 2010'},
        'source': src,
        'boundary': {'level': 'D', 'version': 'CityMETER production base · 77 จังหวัด · 928 อำเภอ', 'crosswalk': 'hub docs/time-series/crosswalk-summary.json (TS-04)'},
        'time': {'grain': 'year', 'month': 12, 'history': hist, 'projection': future, 'calendar': 'gregorian'},
    }
    files = {}
    files['TH.json'] = {**common, **adjusted(fill, hist, lambda at: at == 'TH'), 'areas': {'TH': area('TH')}, 'parents': {}}
    for p in prov:
        ds = [d for d in dist if d.split('/')[0] == p]
        files[f'{p}.json'] = {**common, **adjusted(fill, hist, lambda at: at.split('/')[0] == p), 'areas': {p: area(p), **{d: area(d) for d in ds}, 'TH': area('TH')},
                              'parents': {p: 'TH', **{d: p for d in ds}}}
    btdoc = {'schema': BT_SCHEMA, 'assumption_set_id': assumption, 'source': src,
             'design': {'window': WINDOW, 'phi': PHI, 'kMig': K_MIG, 'starts': sorted({f'{r["T0"]}-12' for r in recs}),
                        'horizons': sorted({r['h'] for r in recs}), 'records': len(recs),
                        'error': 'e = (projected − actual) ÷ actual · mdape = median |e| · p90 = 90th percentile of |e| · bias = mean e',
                        'methods': {'': 'M9h (published)', 'M0': 'hold the base', 'M1': 'straight line over the base window'}},
             'corrections': {'file': 'data/trend/population-projection-fill.json', 'parts': [p['id'] for p in fill['parts']], 'steps': [p['id'] for p in fill['steps']]},
             'bandRule': 'q = the larger of the 80th percentiles of |e| over the starts of this file (recent) and over every start since December 2010 in data/trend/population-projection-record.json (since2010), never narrower further out',
             'results': summary, 'bands': q, 'coverage': cov, 'latestMonth': now,
             'gate': {k: v for k, v in GATE.items() if k != 'criteria'} | {'criteria': results}}
    return files, btdoc


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--check', action='store_true')
    ap.add_argument('--raw', type=Path, default=bt.RAW)
    ap.add_argument('--crosswalk', type=Path, default=ROOT.parent / 'CityMETER/.cache/crosswalk')
    a = ap.parse_args()
    files, btdoc = build(a.raw, a.crosswalk)
    out = {OUT_DIR / name: bt.dump(doc) for name, doc in files.items()}
    out[OUT_BT] = bt.dump(btdoc)
    if a.check:
        bad = [str(p.relative_to(ROOT)) for p, text in out.items() if not p.exists() or p.read_text('utf-8') != text]
        extra = sorted(set(OUT_DIR.glob('*.json')) - set(out)) if OUT_DIR.exists() else []
        if bad or extra:
            print('differs:', ', '.join(bad + [str(p.relative_to(ROOT)) for p in extra]))
            sys.exit(1)
        print(f'{len(out)} files identical')
        return
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for p, text in out.items():
        p.write_text(text, 'utf-8')
    print(f'{len(out)} files · gate {btdoc["gate"]["id"]} {btdoc["gate"]["status"]} · all criteria pass')


if __name__ == '__main__':
    main()
