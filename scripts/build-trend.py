#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Administrative Area · trend files (time-series plan TS-13 and TS-12) in the citymeter-trend/1 contract.

TS-13 · monthly registered population, the shared context file set other demos read by URL — one pack per place
(citymeter-trend-pack/1, time-series plan OD-T33 ข, 16 December 2026: 78 files where there were 390):
  data/trend/population-pack/<PROVINCE>.json  {schema, area, measures, docs}: five citymeter-trend/1 files by measure id —
      population               people in the register (production `tot`)
      population-age-0-14      people aged 0–14 (male + female)
      population-age-15-59     people aged 15–59
      population-age-60-plus   people aged 60 and over
      population-female-15-59  women aged 15–59 (rounds B–C of the new demos)
  data/trend/population-pack/TH.json          the same five for the country alone
Each measure of a province pack holds the country, the province and its districts (district → province → country),
January 2013 to the latest month production holds. Each measure is a whole trend file of its own, exactly what the five
files per place held before the pack (a reader takes it out with trendFromPack of the shared module); the three age groups add up to the
people with an age in the register (`ms` + `fs`), the denominator of a share, which is smaller than `tot` because `tot`
also counts non-Thai nationals, the central house register and people moving register.

TS-12 · the province series this demo already showed as sparklines, now read by the shared trend panel:
  data/trend/visitors.json       visitors per month (person-visits, MOTS), 77 provinces, no national sum
  data/trend/vehicles-new.json   new registrations of vehicle types 1–3 per month (DLT via thai-auto-data), country + 77
  data/trend/local-revenue.json  revenue of the local governments in the province per fiscal year (DLA), 76 provinces

TS-66 · more of the same series and a new context set, read from CSV snapshots of the research tabs (.cache/sources,
git-excluded, each checked against .cache/sources/sources-read.json before it is read):
  data/trend/visitors.json                  now from January 2022: tab 01_VISITORS of the visitors research sheet to
                                            October 2024 (the ministry's files, revised where it revised them), then tab
                                            16 as before
  data/trend/visitors-year.json             visitors per calendar year 2019–2026: the ministry's quarterly files for
                                            2019–2023 (tab 02_VISITORS_OTHER_PERIODS), the months added up from 2024; a
                                            quarter is never split into months, and the two agree on every quarter of
                                            2022–2023 (the build stops if not)
  data/trend/vehicles-new-motorcycle.json   new motorcycles (RY12) per month, January 2022 – October 2026 (tab 24: the
                                            DLT's monthly files, and the CityMETER database for July 2024 and March –
                                            October 2026, which the files lack), country + 77
  data/trend/vehicles-new-all.json          every Motor Vehicle Act type the file lists, added up, same months
  data/trend/companies.json                 businesses registered and dissolved per month (DBD, tab 23), January 2020 –
                                            November 2026, country + 77: a flow (S3), read part by part
  data/trend/companies-capital.json         the registered capital of the new businesses, million baht, same months
The RY1–3 of tab 24 must equal vehicles-new.json in every province-month both hold (the build stops if not).

TS-68 · the province over time beyond its population, read the same way from tabs 31–33 (snapshots 16 December 2026; tabs 32–33 again 17 December 2026):
  data/trend/births-deaths.json             births and deaths notified to the civil register per calendar year (DOPA,
                                            published by NSO), 2011–2025, country + 77: a flow (S3), read part by part
  data/trend/moves.json                     moves into and out of house registers per year from 2012, 77 provinces and
                                            no national sum (moves between provinces cancel out): the source has no
                                            moves-in figure for 2019–2020: those two years come from DOPA's tables NSO publishes as Excel, which equal the tab in every province and year from 2012
  data/trend/employment.json                people employed (NSO labour force survey), the mean of a year's four
                                            quarters, thousand people, 2020–2025; a year with fewer quarters is not_yet
  data/trend/electricity-residential.json   electricity sold to homes per year (Ministry of Energy, PEA and MEA), GWh,
                                            2018–2023, country + 77
  data/trend/electricity-business.json      the same for small, medium, large and specific business service together
Every province must have a figure in every year of each file, and the national births and
deaths must equal DOPA's published totals (2021: 544,570 and 563,650 · 2024: 462,240 and 571,646).

Condominiums (18 Dec 2026; the monthly reports 25 Dec 2026) and household income (25 Dec 2026):
  data/trend/condo-registrations.json              condominiums registered per year from 1980, two segments: the Department
                                                   of Lands' page for each condominium to 2023, its monthly registration
                                                   reports from 2024 (by the date of each registration); never joined
  data/trend/condo-registrations-month.json        the condominiums of each monthly report, January 2024 – November 2026,
                                                   by the month of the report, country + 77
  data/trend/condo-registrations-month-units.json  the homes registered in them, the same months
  data/trend/household-spending.json               average monthly household spending in the same rounds (0.17.0)
  data/trend/household-income.json                 average monthly household income in the survey rounds 2017–2025 (NSO,
                                                   every second year, no year filled in, no direction claimed), country + 77
`--only condo` and `--only household` rebuild these alone, where only their inputs are kept (the two snapshots of
scripts/snapshot-condo-registrations.py; scripts/market/household.json).

  CITYMETER_API_BASE=<api base> python3 -I scripts/build-trend.py --fetch   # read production population (GET only)
  python3 -I scripts/build-trend.py                                          # build every file
  python3 -I scripts/build-trend.py --check                                  # rebuild and compare byte for byte

District addresses come from the hub's area crosswalk (TS-04, by code only): --crosswalk ../CityMETER/.cache/crosswalk.
The raw answers stay out of the repository (.cache/population-trend, about 160 MB); data/trend/population-receipts.json
keeps the route (without host), bytes, SHA-256 and time of every answer read. Checks that stop the build: the districts
of a province add up to the province, and the provinces to the country, in every month of every measure; the province
rows of the per-province answer equal those of the national answer; every province file is at most 300 KB; and the
plan's acceptance (country 65,627,487 people in November 2026, Khon Kaen 408,363 people aged 60 and over in November
2026). A district month production allocates differently from the months on either side (more than 3 % off both
neighbours while the province moves less than 1 %) is `suppressed`, never shown: in June 2014 and February 2015 about 50
districts swing by up to a third and come back, the province unchanged. The TS-12 files must equal the figures the
cards print (registered population in October 2025 and 2026, 12-month visitors, October and January–October
vehicles, fiscal 2024 revenue).
"""
import argparse
import csv
import datetime as dt
import gzip
import hashlib
import io
import json
import os
import subprocess
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'data/trend'
POP = OUT / 'population-pack'
RAW = ROOT / '.cache/population-trend'
SRC = ROOT / '.cache/sources'
ICT = dt.timezone(dt.timedelta(hours=7))
SCHEMA = 'citymeter-trend/1'
PACK_SCHEMA = 'citymeter-trend-pack/1'
MAX_BYTES = 300_000  # one measure of one place
MAX_PACK_BYTES = 1_600_000  # the five measures of one place (Bangkok, 50 districts, about 1.3 MB)
ACCEPT = [('population', 'TH', '2026-11', 65627487), ('age-60-plus', 'KKN', '2026-11', 408363),
          ('population', 'TH', '2013-01', 64280604), ('age-60-plus', 'TH', '2026-11', 14535580),
          ('age-60-plus', 'TH', '2016-11', 9681394)]
SERIES = 'landometer-series-10-v8'
MONTHLY = {'rule': 'monthly-12v12', 'flatPct': 2, 'minMeasured': 22, 'consistency': [80, 60]}
YEARLY = {'rule': 'yearly-first-last', 'flatPct': 2, 'consistency': [80, 60]}

# id → (file suffix, Thai, English, how to read a row, the definition, the question)
MEASURES = {
    'population': ('', 'คนในทะเบียน', 'Registered population', lambda r: r['tot'],
                   'คนในทะเบียนบ้าน รวมคนสัญชาติอื่น ทะเบียนบ้านกลาง และคนระหว่างย้าย',
                   'คนในทะเบียนของพื้นที่นี้เพิ่มหรือลดอย่างไร เทียบกับพื้นที่ที่ใหญ่กว่า',
                   'How has the registered population here changed against the larger area'),
    'age-0-14': ('.age-0-14', 'คนอายุ 0–14 ปี', 'People aged 0–14', lambda r: sum(r['ms'][:15]) + sum(r['fs'][:15]),
                 'คนที่มีอายุในทะเบียน อายุ 0–14 ปี ชายและหญิง',
                 'เด็กอายุ 0–14 ปีในพื้นที่นี้เปลี่ยนอย่างไร เทียบกับพื้นที่ที่ใหญ่กว่า',
                 'How have children aged 0–14 here changed against the larger area'),
    'age-15-59': ('.age-15-59', 'คนอายุ 15–59 ปี', 'People aged 15–59', lambda r: sum(r['ms'][15:60]) + sum(r['fs'][15:60]),
                  'คนที่มีอายุในทะเบียน อายุ 15–59 ปี ชายและหญิง',
                  'คนวัยทำงานอายุ 15–59 ปีในพื้นที่นี้เปลี่ยนอย่างไร เทียบกับพื้นที่ที่ใหญ่กว่า',
                  'How have people aged 15–59 here changed against the larger area'),
    'age-60-plus': ('.age-60-plus', 'คนอายุ 60 ปีขึ้นไป', 'People aged 60 and over', lambda r: sum(r['ms'][60:]) + sum(r['fs'][60:]),
                    'คนที่มีอายุในทะเบียน อายุ 60 ปีขึ้นไป ชายและหญิง',
                    'คนอายุ 60 ปีขึ้นไปในพื้นที่นี้เปลี่ยนอย่างไร เทียบกับพื้นที่ที่ใหญ่กว่า',
                    'How have people aged 60 and over here changed against the larger area'),
    'female-15-59': ('.female-15-59', 'ผู้หญิงอายุ 15–59 ปี', 'Women aged 15–59', lambda r: sum(r['fs'][15:60]),
                     'ผู้หญิงที่มีอายุในทะเบียน อายุ 15–59 ปี',
                     'ผู้หญิงอายุ 15–59 ปีในพื้นที่นี้เปลี่ยนอย่างไร เทียบกับพื้นที่ที่ใหญ่กว่า',
                     'How have women aged 15–59 here changed against the larger area'),
}
DEFINITION_EN = {
    'population': 'people in house registers, with non-Thai nationals, the central house register and people moving register',
    'age-0-14': 'people with an age in the register, aged 0–14, men and women',
    'age-15-59': 'people with an age in the register, aged 15–59, men and women',
    'age-60-plus': 'people with an age in the register, aged 60 and over, men and women',
    'female-15-59': 'women with an age in the register, aged 15–59',
}
# The register's total rises in every province in October 2015 while the people with an age in it do not (Tak +13.5 %,
# Mae Hong Son +9.6 %, the country +0.5 %; the three age groups move as in other months): the total from that month is
# a different count, so the total's files break there. Which group joined the count the source does not say (Inference:
# people outside the age arrays, such as non-Thai nationals in the register).
TOTAL_BREAK = '2015-10'


def dump(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(',', ':')) + '\n'


def sha(b):
    return hashlib.sha256(b).hexdigest()


def fetch(base, route, target):
    request = urllib.request.Request(base.rstrip('/') + '/' + route, headers={'User-Agent': 'CityMETER-AdministrativeArea-trend-build', 'Accept-Encoding': 'identity'})
    with urllib.request.urlopen(request, timeout=300) as response:
        if response.status != 200:
            raise SystemExit(f'{route.split("?")[0]}: HTTP {response.status}')
        body = response.read()
    json.loads(body)  # a body that is not JSON stops here, before it is kept
    target.write_bytes(body)
    path, _, query = route.partition('?')
    if '/lv1/' in path:
        path = path.rsplit('/', 1)[0] + '/{province uuid}'
    return {'endpoint': path, 'query': query or None, 'bytes': len(body), 'sha256': sha(body),
            'retrievedAt': dt.datetime.now(ICT).isoformat(timespec='seconds')}


def month(r):
    return f"{r['y']}-{r['m']:02d}"


def read_raw(raw):
    meta = json.loads((raw / '_reads.json').read_text('utf-8'))
    lv0b = (raw / 'lv0.json').read_bytes()
    if sha(lv0b) != meta['lv0']['sha256']:
        raise SystemExit('lv0.json differs from its receipt')
    lv1 = {}
    for code, rec in meta['lv1'].items():
        body = (raw / f'lv1-{code}.json').read_bytes()
        if sha(body) != rec['sha256']:
            raise SystemExit(f'lv1-{code}.json differs from its receipt')
        lv1[code] = json.loads(body)['value']
    return meta, json.loads(lv0b)['value'], lv1


def point(period, value, state=None):
    if state:
        return [period, None, state]
    return [period, value, 'measured_zero' if value == 0 else 'measured']


def segments_of(mid, code, definition, definition_en, months, split, th):
    """One segment per definition, each saying what holds from its first month (a reader sees it at the break). The
    total breaks at TOTAL_BREAK in every file; a province whose districts production started late (Bangkok: two districts
    from September and October 2017) breaks where it holds them all. The longer story stays in the segment's note."""
    cuts = sorted([(TOTAL_BREAK, 'era')] if mid == 'population' else [] + ([(split[code]['from'], 'coverage')] if code in split else []))
    if mid == 'population' and code in split:
        cuts = sorted([(TOTAL_BREAK, 'era'), (split[code]['from'], 'coverage')])
    unit_th, unit_en = ('เขต', 'district') if code == 'BKK' else ('อำเภอ', 'district')
    edges = [months[0]] + [c for c, _ in cuts]
    out = []
    for i, start in enumerate(edges):
        end = months[months.index(edges[i + 1]) - 1] if i + 1 < len(edges) else months[-1]
        partial = code in split and start < split[code]['from']
        kind = 'first' if i == 0 else cuts[i - 1][1]
        ids, th_bits, en_bits, note = [], [], [], []
        if kind == 'first':
            th_bits.append(definition); en_bits.append(definition_en)
            if mid == 'population':
                th_bits.append(f'ยอดรวมของต้นทางก่อน {th(TOTAL_BREAK)}'); en_bits.append('the source\'s total before Oct 2015'); ids.append('total-2013')
            else:
                ids.append('registered')
        elif kind == 'era':
            th_bits.append('ยอดรวมของต้นทางสูงขึ้นทุกจังหวัดในเดือนเดียว'); en_bits.append('the source\'s total rises in every province in that one month'); ids.append('total')
            note.append('ในเดือนนี้ยอดรวมเพิ่มขึ้นทุกจังหวัด ขณะที่สามกลุ่มอายุเปลี่ยนตามปกติ ต้นทางไม่ได้บอกว่านับกลุ่มใดเพิ่ม (Inference: คนที่ไม่มีอายุในทะเบียน เช่น คนสัญชาติอื่น)')
        else:
            th_bits.append(f'ต้นทางนับครบทุก{unit_th}'); en_bits.append(f'the source counts every {unit_en}'); ids.append('all-districts')
        if partial:
            th_bits.append(f'ยังไม่นับบาง{unit_th}'); en_bits.append(f'some {unit_en}s not yet counted'); ids.append('partial')
            late = ' · '.join(f'{d.split("/")[-1]} เริ่ม {th(m)}' for d, m in sorted(split[code]['late'].items()))
            note.append(f'production เริ่มเก็บบาง{unit_th}ของจังหวัดนี้ทีหลัง ({late}) ยอดจังหวัดช่วงนี้จึงไม่ครบ')
        seg = {'id': '-'.join(ids), 'from': start, 'to': end, 'definition': ' · '.join(th_bits), 'definitionEn': '; '.join(en_bits)}
        if note:
            seg['note'] = ' · '.join(note)
        out.append(seg)
    return out


def population(raw, crosswalk):
    meta, lv0, lv1 = read_raw(raw)
    P = json.loads((crosswalk / 'P.json').read_text('utf-8'))['map']
    D = json.loads((crosswalk / 'D.json').read_text('utf-8'))['map']
    names = json.loads((crosswalk / 'D.json').read_text('utf-8')).get('names', {})
    country = list(lv0['countryDatas'].values())
    if len(country) != 1:
        raise SystemExit('expected one country row set')
    months = [month(r) for r in country[0]['rows']]
    if months != sorted(set(months)):
        raise SystemExit('country months out of order')
    rows = {'TH': {month(r): r for r in country[0]['rows']}}
    for uuid, body in lv0['provinceDatas'].items():
        code = P.get(uuid)
        if not code:
            raise SystemExit(f'province {uuid} is not in the crosswalk')
        rows[code] = {month(r): r for r in body['rows']}
    problems, placed, evidence = [], 0, {}
    for code, value in lv1.items():
        own = list(value['provinceDatas'].values())
        if len(own) != 1 or {month(r): r for r in own[0]['rows']} != rows[code]:
            problems.append(f'{code}: province rows of the province answer differ from the national answer')
        for uuid, body in value['districtDatas'].items():
            at = D.get(uuid)
            if not at or not at.startswith(code + '/D/'):
                raise SystemExit(f'district {uuid} of {code} is not in the crosswalk')
            evidence[body['evidence']] = evidence.get(body['evidence'], 0) + 1
            rows[at] = {month(r): r for r in body['rows']}
            placed += 1
    provinces = sorted(k for k in rows if k != 'TH' and '/' not in k)
    districts = {c: sorted(k for k in rows if k.startswith(c + '/D/')) for c in provinces}
    for k, by in rows.items():
        if set(by) - set(months):
            problems.append(f'{k}: a month outside the country months')
    # production's country is the sum of the province rows it holds: a month without every province is incomplete
    incomplete = {p: [c for c in provinces if p not in rows[c]] for p in months}
    incomplete = {p: v for p, v in incomplete.items() if v}
    for mid, spec in MEASURES.items():
        get = spec[3]
        for p in months:
            if sum(get(rows[c][p]) for c in provinces if p in rows[c]) != get(rows['TH'][p]):
                problems.append(f'{mid} {p}: provinces ≠ country')
            for c in provinces:
                if p in rows[c] and sum(get(rows[d][p]) for d in districts[c] if p in rows[d]) != get(rows[c][p]):
                    problems.append(f'{mid} {p} {c}: districts ≠ province')
            for c in provinces:
                if p not in rows[c] and any(p in rows[d] for d in districts[c]):
                    problems.append(f'{mid} {p} {c}: a district month without its province')
    # a province whose districts are not all in production from the start: its files split where they all are
    split = {}
    for c in provinces:
        full = [p for p in months if p in rows[c] and all(p in rows[d] for d in districts[c])]
        first = next((p for p in months if p in rows[c]), None)
        if full and first and full[0] != first:
            late = [d for d in districts[c] if min(rows[d]) > first]
            split[c] = {'from': full[0], 'late': {d: min(rows[d]) for d in late}}
    # district months production allocates unlike their neighbours, and a partial first month: suppressed everywhere.
    # A spike is a month more than 3 % off both neighbours while the neighbours agree within 1 %, whatever the province
    # does (a swing between districts leaves the province unchanged; a district counted short pulls the province down).
    suppressed, shifts = {}, []
    step = lambda a, b: months.index(b) - months.index(a) == 1
    for c in provinces:
        for d in districts[c]:
            have = [p for p in months if p in rows[d]]
            t = {p: rows[d][p]['tot'] for p in have}
            pv = {p: rows[c][p]['tot'] for p in have}
            if have and have[0] != months[0] and len(have) > 1 and t[have[0]] < 0.5 * t[have[1]]:
                suppressed.setdefault(d, []).append(have[0])
            for a, v, b in zip(have, have[1:], have[2:]):
                if step(a, v) and step(v, b) and t[a] and t[b] and abs(t[v] / t[a] - 1) > 0.03 and abs(t[v] / t[b] - 1) > 0.03 \
                        and abs(t[b] / t[a] - 1) < 0.01:
                    suppressed.setdefault(d, []).append(v)
            for a, v in zip(have, have[1:]):
                if not step(a, v) or a in suppressed.get(d, []) or v in suppressed.get(d, []):
                    continue
                if t[a] and abs(t[v] / t[a] - 1) > 0.03 and abs(pv[v] / pv[a] - 1) < 0.01:
                    shifts.append([d, v, round((t[v] / t[a] - 1) * 100, 1)])
    # a province month counted short: a district of it that production held before is missing that month (Uthai Thani
    # June 2018 holds 4 of 8 districts), or the province is more than 2 % off both neighbours that agree within 1 %
    # (Kamphaeng Phet August 2018): the province is suppressed, and so is the country, which adds the provinces up
    short = {}
    for c in provinces:
        for p in months:
            if p in rows[c] and any(p not in rows[d] and min(rows[d]) < p for d in districts[c]):
                short.setdefault(c, {})[p] = 'districts missing'
        have = [p for p in months if p in rows[c] and p not in short.get(c, {})]
        t = {p: rows[c][p]['tot'] for p in have}
        for a, v, b in zip(have, have[1:], have[2:]):
            if step(a, v) and step(v, b) and abs(t[v] / t[a] - 1) > 0.02 and abs(t[v] / t[b] - 1) > 0.02 and abs(t[b] / t[a] - 1) < 0.01:
                short.setdefault(c, {})[v] = 'off both neighbours'
    country_short = sorted({p for v in short.values() for p in v} | set(incomplete))
    for mid, at, p, want in ACCEPT:
        got = MEASURES[mid][3](rows[at][p])
        if got != want:
            problems.append(f'acceptance {mid} {at} {p}: {got:,} ≠ {want:,}')
    TH_M = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']
    th = lambda p: f'{TH_M[int(p[5:]) - 1]} {int(p[:4]) + 543}'
    n_supp = sum(len(v) for v in suppressed.values())
    supp_months = sorted({p for v in suppressed.values() for p in v})
    gap_note = ('เดือนที่ production ไม่มีข้อมูลของบางจังหวัด: ' + ' · '.join(f'{th(p)} ขาด {len(v)} จังหวัด' for p, v in sorted(incomplete.items()))
                + ' · จังหวัดและอำเภอเหล่านั้นเป็น no_data และยอดประเทศเดือนนั้นปิดไว้ (suppressed) เพราะนับไม่ครบ') if incomplete else None
    short_note = ('ค่าจังหวัดที่นับไม่ครบปิดไว้ (suppressed) พร้อมยอดประเทศเดือนเดียวกัน: '
                  + ' · '.join(f'{c} {th(p)} ({"อำเภอขาด" if why == "districts missing" else "ต่างจากเดือนก่อนและหลังเกิน 2%"})' for c, v in sorted(short.items()) for p, why in sorted(v.items()))) if short else None
    late_bits = [f'{c} ' + ' '.join(f'{d.split("/")[-1]} เริ่ม {th(m)}' for d, m in sorted(v['late'].items())) for c, v in sorted(split.items())]
    th_note = ('ยอดประเทศก่อน ' + ' · '.join(th(v['from']) for v in split.values()) + ' ยังไม่มีอำเภอที่ production เริ่มเก็บทีหลัง (' + ' · '.join(late_bits)
               + ') จึงต่ำกว่าช่วงหลังเล็กน้อย') if split else None
    notes_common = [n for n in [
        'นับตามที่อยู่ในทะเบียนบ้าน ไม่ใช่คนที่อาศัยอยู่จริง',
        gap_note, th_note,
        short_note,
        f'ค่าอำเภอ {n_supp} จุดใน {len(suppressed)} อำเภอปิดไว้ (suppressed): เดือนที่ต่างจากเดือนก่อนและหลังเกิน 3% ขณะที่เดือนก่อนและหลังต่างกันไม่ถึง 1% และเดือนแรกที่อำเภอยังเก็บไม่ครบ · เดือนที่พบ: {" · ".join(th(p) for p in supp_months)}',
        f'อำเภอที่ตัวเลขขยับครั้งเดียวเกิน 3% ขณะที่จังหวัดเปลี่ยนไม่ถึง 1% มี {len(shifts)} จุด (น่าจะเป็นการย้ายพื้นที่ทะเบียนระหว่างอำเภอ · Inference) · รายการอยู่ใน population-receipts.json',
        'คำตอบดิบทุกจังหวัด ขนาด และ SHA-256 อยู่ใน data/trend/population-receipts.json',
    ] if n]
    age_note = 'สามกลุ่มอายุรวมกันเท่ากับคนที่มีอายุในทะเบียน (`ms` + `fs`) ซึ่งน้อยกว่าคนในทะเบียนทั้งหมด เพราะไม่นับคนสัญชาติอื่น ทะเบียนบ้านกลาง และคนระหว่างย้าย · สัดส่วนให้หารด้วยผลรวมสามกลุ่ม'
    th_drop = rows['TH']['2020-09']['tot'] / rows['TH']['2020-08']['tot'] - 1
    total_notes = [
        f'ยอดรวมแยกเส้นที่ {th(TOTAL_BREAK)}: เดือนนั้นยอดรวมเพิ่มขึ้นทุกจังหวัด (ทั้งประเทศ +{(rows["TH"][TOTAL_BREAK]["tot"] / rows["TH"][months[months.index(TOTAL_BREAK) - 1]]["tot"] - 1) * 100:.1f}% · ตาก +13.5% · แม่ฮ่องสอน +9.6%) ขณะที่สามกลุ่มอายุเปลี่ยนตามปกติ · ต้นทางไม่ได้บอกว่านับกลุ่มใดเพิ่ม (Inference: คนที่ไม่มีอายุในทะเบียน เช่น คนสัญชาติอื่น)',
        f'{th("2020-09")} ยอดรวมลดลงทุกจังหวัดในเดือนเดียว (ทั้งประเทศ {th_drop * 100:.2f}%) ขณะที่สามกลุ่มอายุแทบไม่เปลี่ยน · ส่วนที่ลดน่าจะเป็นคนนอกกลุ่มที่มีอายุในทะเบียน (Inference) · ไม่แยกเส้นเพราะไม่ใช่การเปลี่ยนวิธีนับที่ยืนยันได้',
    ]
    boundary = {'level': 'D', 'version': 'CityMETER production base · 77 จังหวัด · 928 อำเภอ',
                'crosswalk': 'hub docs/time-series/crosswalk-summary.json (TS-04)'}

    def pts(a, get):
        out = []
        for p in months:
            if a == 'TH' and p in country_short:
                out.append([p, None, 'suppressed'])
            elif p not in rows[a]:
                out.append([p, None, 'no_data'])
            elif p in suppressed.get(a, []) or p in short.get(a, {}):
                out.append([p, None, 'suppressed'])
            else:
                out.append(point(p, get(rows[a][p])))
        return out
    files = {}
    measure_bytes = []
    for code in ['TH'] + provinces:
        receipt = meta['lv0'] if code == 'TH' else meta['lv1'][code]
        source = {'name': 'CityMETER production · population (ทะเบียนราษฎร)', 'endpoint': receipt['endpoint'] + (f'?{receipt["query"]}' if receipt.get('query') else ''),
                  'retrievedAt': receipt['retrievedAt'], 'sha256': receipt['sha256']}
        if code != 'TH':
            source['reads'] = [{'endpoint': meta['lv0']['endpoint'], 'retrievedAt': meta['lv0']['retrievedAt'], 'sha256': meta['lv0']['sha256']}]
        areas = ['TH'] if code == 'TH' else ['TH', code] + districts[code]
        parents = {} if code == 'TH' else {code: 'TH', **{d: code for d in districts[code]}}
        pack = {'schema': PACK_SCHEMA, 'area': code, 'measures': [], 'docs': {}}
        for mid, (suffix, mth, men, get, definition, q, qen) in MEASURES.items():
            segments = segments_of(mid, code, definition, DEFINITION_EN[mid], months, split, th)
            doc = {
                'schema': SCHEMA,
                'measure': {'id': 'population' if mid == 'population' else f'population-{mid}', 'th': mth, 'en': men, 'unit': 'คน', 'unitEn': 'people',
                            'denominator': None, 'kind': 'S1', 'additive': True, 'stock': True},
                'source': source,
                'time': {'mode': 'MONTH', 'grain': 'month', 'start': months[0], 'end': months[-1], 'preliminaryFrom': None, 'calendar': 'gregorian'},
                'boundary': boundary,
                'segments': segments,
                'areas': {a: pts(a, get) for a in areas},
            }
            if parents:
                doc['parents'] = parents
            doc.update({'display': {'chart': 'line', 'transform': 'index', 'scale': SERIES, 'question': q, 'questionEn': qen, 'table': True},
                        'direction': MONTHLY,
                        'notes': notes_common + (total_notes if mid == 'population' else [age_note])})
            size = len(dump(doc).encode('utf-8'))
            measure_bytes.append(size)
            if size > MAX_BYTES:
                problems.append(f'{code} {doc["measure"]["id"]}: {size:,} bytes > {MAX_BYTES:,}')
            pack['measures'].append(doc['measure']['id'])
            pack['docs'][doc['measure']['id']] = doc
        name = f'population-pack/{code}.json'
        text = dump(pack)
        if len(text.encode('utf-8')) > MAX_PACK_BYTES:
            problems.append(f'{name}: {len(text.encode("utf-8")):,} bytes > {MAX_PACK_BYTES:,}')
        files[name] = text
    receipts = {'schema': 'citymeter-population-trend-receipts/1', 'task': 'TS-13', 'routeHostless': True,
                'lv0': meta['lv0'], 'lv1': [{'province': c, **meta['lv1'][c]} for c in sorted(meta['lv1'])],
                'months': {'from': months[0], 'to': months[-1], 'count': len(months)},
                'areas': {'country': 1, 'provinces': len(provinces), 'districts': placed}, 'evidence': evidence,
                'incompleteMonths': incomplete, 'split': split, 'shortProvinceMonths': short, 'totalBreak': TOTAL_BREAK,
                'suppressed': {d: v for d, v in sorted(suppressed.items())}, 'shifts': shifts,
                'checks': {'districtsSumToProvince': not [p for p in problems if 'districts' in p],
                           'provincesSumToCountry': not [p for p in problems if 'provinces ≠' in p],
                           'maxFileBytes': max(measure_bytes),
                           'pack': {'schema': PACK_SCHEMA, 'files': len(files), 'maxBytes': max(len(t.encode('utf-8')) for t in files.values())},
                           'acceptance': [{'measure': m, 'area': a, 'month': p, 'value': v} for m, a, p, v in ACCEPT]}}
    files['population-receipts.json'] = json.dumps(receipts, ensure_ascii=False, indent=1) + '\n'
    return files, problems, placed


def snapshot(name):
    """The rows of one research-tab snapshot, after its bytes, row count and columns match the read record."""
    record = json.loads((SRC / 'sources-read.json').read_text('utf-8'))
    rec = next((r for r in record['reads'] if r['file'] == f'{name}.csv.gz'), None)
    if not rec:
        raise SystemExit(f'{name}: not in sources-read.json')
    raw = gzip.decompress((SRC / rec['file']).read_bytes())
    if sha(raw) != rec['csvSha256'] or len(raw) != rec['csvBytes']:
        raise SystemExit(f'{name}: the snapshot differs from its read record')
    rows = list(csv.DictReader(io.StringIO(raw.decode('utf-8'))))
    if len(rows) != rec['rows'] or (rows and list(rows[0]) != rec['columns']):
        raise SystemExit(f'{name}: rows or columns differ from the read record')
    return rows, rec


def snap_source(rec, name, url=None, rights=None):
    out = {'name': name}
    if url:
        out['url'] = url
    out.update({'file': f"{rec['workbook']} · แท็บ {rec['tab']} · สำเนา CSV {len(rec['columns'])} คอลัมน์ {rec['rows']:,} แถว",
                'retrievedAt': rec['exportSavedAt'], 'sha256': rec['csvSha256']})
    if rights:
        out['rights'] = rights
    return out


def province_codes():
    """DOPA code → this demo's province id (data/index.json): the research tabs name provinces by code only."""
    index = json.loads((ROOT / 'data/index.json').read_text('utf-8'))
    return {p['code']: p['id'] for p in index['provinces']}


def months_between(a, b):
    y, m = int(a[:4]), int(a[5:7])
    out = []
    while f'{y}-{m:02d}' <= b:
        out.append(f'{y}-{m:02d}')
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)
    return out


def num(v):
    return None if v in (None, '') else float(v)


def whole(v):
    return int(round(v)) if v is not None and abs(v - round(v)) < 1e-9 else v


def visitor_files(prov, codes, base_source, boundary):
    """visitors.json from January 2022 and visitors-year.json from 2019 (TS-66, OD-T16)."""
    code_of = province_codes()
    problems, files = [], {}
    rows01, rec01 = snapshot('visitors01')
    rows02, rec02 = snapshot('visitors02')
    tab16 = {c: dict(prov[c]['monthly']['visitors']) for c in codes}
    m16 = [p for p, _ in prov[codes[0]]['monthly']['visitors']]
    early = {}
    for r in rows01:
        c = code_of.get(r['province_code'])
        if not c:
            problems.append(f"visitors01: unknown province code {r['province_code']}")
            continue
        if r['period'] >= m16[0]:
            continue  # tab 16 holds these months, by code (01_VISITORS has them by name only)
        if r['visitors_total_status'] not in ('measured', 'measured_zero') or num(r['visitors_total']) is None:
            problems.append(f"visitors01: {c} {r['period']} is {r['visitors_total_status']}")
            continue
        if (c, r['period']) in early:
            problems.append(f"visitors01: {c} {r['period']} twice")
        early[(c, r['period'])] = whole(num(r['visitors_total']))
    em = sorted({p for _, p in early})
    months = months_between(em[0], m16[-1])
    if months != em + m16:
        problems.append('visitors: the months of 01_VISITORS do not run on into those of tab 16')
    monthly = {}
    for c in codes:
        row = []
        for p in months:
            v = early.get((c, p)) if p < m16[0] else tab16[c].get(p)
            row.append(point(p, v) if v is not None else [p, None, 'no_data'])
        monthly[c] = row
    missing = sum(1 for c in codes for q in monthly[c] if q[2] == 'no_data')
    if missing:
        problems.append(f'visitors: {missing} province-months without a figure')
    src = snap_source(rec01, 'กระทรวงการท่องเที่ยวและกีฬา · ผู้เยี่ยมเยือนรายจังหวัด (ชีตวิจัยผู้มาเยือน แท็บ 01_VISITORS ม.ค. 2565 – ต.ค. 2567 · ชีตวิจัย Administrative area แท็บ 16_PROVINCE_MONTHLY พ.ย. 2567 – ต.ค. 2569)',
                      rights=base_source['rights'])
    src['reads'] = [{'file': base_source['file'], 'retrievedAt': base_source['retrievedAt'], 'sha256': base_source['sha256']}]
    visitors = {
        'schema': SCHEMA,
        'measure': {'id': 'visitors', 'th': 'ผู้เยี่ยมเยือน', 'en': 'Visitors', 'unit': 'คน-ครั้ง', 'unitEn': 'visits', 'denominator': None, 'kind': 'S1', 'additive': False},
        'source': src,
        'time': {'mode': 'MONTH', 'grain': 'month', 'start': months[0], 'end': months[-1], 'preliminaryFrom': '2026-04', 'calendar': 'gregorian'},
        'boundary': boundary,
        'segments': [{'id': 'mots', 'from': months[0], 'to': months[-1], 'definition': 'ผู้เยี่ยมเยือนไทยและต่างชาติตามนิยามของกระทรวงการท่องเที่ยวและกีฬา นับตามจังหวัดที่ไปเยือน (คน-ครั้ง)',
                      'definitionEn': 'Thai and foreign visitors as the Ministry of Tourism and Sports defines them, counted in the province visited (person-visits)'}],
        'areas': monthly,
        'display': {'chart': 'season', 'transform': 'none', 'scale': SERIES, 'question': 'คนมาเยือนจังหวัดนี้ 12 เดือนล่าสุดมากหรือน้อยกว่าปีก่อน เดือนไหนคึก',
                    'questionEn': 'Did more people visit this province in the latest 12 months than the year before, and which months are busy', 'table': True},
        'direction': MONTHLY,
        'notes': ['นับเป็นคน-ครั้งตามนิยามของกระทรวง คนเดียวเที่ยวหลายจังหวัดนับซ้ำ จึงไม่รวมเป็นยอดประเทศ',
                  'ปี 2566 และ ม.ค.–ต.ค. 2567 เป็นฉบับปรับปรุง (R) ของกระทรวง · ไฟล์ปี 2565 ไม่ได้ระบุ',
                  'เม.ย.–ต.ค. 2569 เป็นตัวเลขเบื้องต้น (P) ของกระทรวง'],
    }
    files['visitors.json'] = dump(visitors)

    # by year: the ministry's quarters for 2019–2023, the months added up from 2024; never a quarter split into months
    quarters = {}
    for r in rows02:
        c = code_of.get(r['province_code'])
        if not c or r['granularity'] != 'quarter':
            problems.append(f"visitors02: row {r['province_code']} {r['period_start']}")
            continue
        start, end = r['period_start'][:10], r['period_end'][:10]
        y, mo = int(start[:4]), int(start[5:7])
        if mo not in (1, 4, 7, 10) or end[:7] != f'{y}-{mo + 2:02d}':
            problems.append(f'visitors02: {c} {start}–{end} is not a calendar quarter')
            continue
        if r['visitors_total_status'] not in ('measured', 'measured_zero'):
            problems.append(f"visitors02: {c} {start} is {r['visitors_total_status']}")
            continue
        key = (c, y, (mo - 1) // 3 + 1)
        if key in quarters:
            problems.append(f'visitors02: {key} twice')
        quarters[key] = whole(num(r['visitors_total']))
    qyears = sorted({y for _, y, _ in quarters})
    mvalue = {(c, q[0]): q[1] for c in codes for q in monthly[c] if q[2] in ('measured', 'measured_zero')}
    # the quarters both hold must agree: a quarter of the ministry's files = its three months
    agree = 0
    for (c, y, q), v in quarters.items():
        ms = [f'{y}-{(q - 1) * 3 + k:02d}' for k in (1, 2, 3)]
        if all((c, m) in mvalue for m in ms):
            if sum(mvalue[(c, m)] for m in ms) != v:
                problems.append(f'visitors: {c} {y} Q{q} quarterly {v} ≠ months {sum(mvalue[(c, m)] for m in ms)}')
            else:
                agree += 1
    if agree != 77 * 8:
        problems.append(f'visitors: {agree} quarters held by both, expected 616 (2022–2023)')
    years = [str(y) for y in range(qyears[0], int(months[-1][:4]) + 1)]
    year_rows = {}
    for c in codes:
        row = []
        for y in years:
            yi = int(y)
            qs = [quarters.get((c, yi, q)) for q in (1, 2, 3, 4)]
            ms = [mvalue.get((c, f'{y}-{m:02d}')) for m in range(1, 13)]
            if yi <= qyears[-1] and all(v is not None for v in qs):
                row.append(point(y, sum(qs)))
            elif all(v is not None for v in ms):
                row.append(point(y, sum(ms)))
            elif y == months[-1][:4]:
                row.append([y, None, 'not_yet'])
            else:
                row.append([y, None, 'no_data'])
        year_rows[c] = row
    ysrc = snap_source(rec02, 'กระทรวงการท่องเที่ยวและกีฬา · ผู้เยี่ยมเยือนรายจังหวัด (ชีตวิจัยผู้มาเยือน แท็บ 02_VISITORS_OTHER_PERIODS รายไตรมาส 2562–2566 · รายเดือนจาก 2567)',
                       rights=base_source['rights'])
    ysrc['reads'] = [{'file': src['file'], 'retrievedAt': src['retrievedAt'], 'sha256': src['sha256']},
                     {'file': base_source['file'], 'retrievedAt': base_source['retrievedAt'], 'sha256': base_source['sha256']}]
    yearly = {
        'schema': SCHEMA,
        'measure': {'id': 'visitors-year', 'th': 'ผู้เยี่ยมเยือนรายปี', 'en': 'Visitors by year', 'unit': 'คน-ครั้ง', 'unitEn': 'visits', 'denominator': None, 'kind': 'S1', 'additive': False},
        'source': ysrc,
        'time': {'mode': 'YEAR', 'grain': 'year', 'start': years[0], 'end': years[-1], 'preliminaryFrom': None, 'calendar': 'gregorian'},
        'boundary': boundary,
        'segments': [{'id': 'mots', 'from': years[0], 'to': years[-1], 'definition': 'ผู้เยี่ยมเยือนไทยและต่างชาติตามนิยามของกระทรวงการท่องเที่ยวและกีฬา นับตามจังหวัดที่ไปเยือน รวมทั้งปีปฏิทิน (คน-ครั้ง)',
                      'definitionEn': 'Thai and foreign visitors as the Ministry of Tourism and Sports defines them, counted in the province visited, by calendar year (person-visits)'}],
        'areas': year_rows,
        'display': {'chart': 'bars', 'transform': 'none', 'scale': SERIES, 'question': 'คนมาเยือนจังหวัดนี้กลับมาเท่าก่อนโควิด-19 หรือยัง',
                    'questionEn': 'Have visits to this province come back to where they were before COVID-19', 'table': True},
        'direction': YEARLY,
        'notes': ['นับเป็นคน-ครั้งตามนิยามของกระทรวง คนเดียวเที่ยวหลายจังหวัดนับซ้ำ จึงไม่รวมเป็นยอดประเทศ',
                  'ปี 2562–2566 รวมจากไฟล์รายไตรมาสของกระทรวง · ปี 2567 เป็นต้นไปรวมจากรายเดือน · ไตรมาสของปี 2565–2566 เท่าผลรวมรายเดือนทุกจังหวัด',
                  'ปี 2569 ยังไม่ครบปี'],
    }
    files['visitors-year.json'] = dump(yearly)
    return files, visitors, problems


DLT_URL = 'https://gdcatalog.dlt.go.th/dataset/c097e3cd-3cea-44cf-9e4e-e0cb3b5439b5'


def vehicle_type_files(cars, codes, boundary):
    """New motorcycles (RY12) and every Motor Vehicle Act type the DLT file lists, by month (TS-66; tab 24)."""
    code_of = province_codes()
    rows, rec = snapshot('tab24')
    problems, files = [], {}
    cover = {r['period']: r['coverage_status'] for r in rows if r['row_kind'] == 'coverage'}
    months = months_between(min(cover), max(cover))
    if sorted(cover) != months:
        problems.append('tab24: the coverage rows skip a month')
    cells = {}
    for r in rows:
        if r['row_kind'] != 'data':
            continue
        if r['vehicle_law'] != 'motor_vehicle_act':
            problems.append(f"tab24: a row under {r['vehicle_law']}")
            continue
        c = code_of.get(r['province_code'])
        if not c:
            problems.append(f"tab24: unknown province code {r['province_code']}")
            continue
        if cover.get(r['period']) != 'measured':
            problems.append(f"tab24: a row in {r['period']}, a month without coverage")
            continue
        if r['new_red_plate_status'] not in ('measured', 'measured_zero') or num(r['new_red_plate']) is None:
            problems.append(f"tab24: {c} {r['period']} {r['vehicle_type_code']} is {r['new_red_plate_status']}")
            continue
        key = (c, r['period'], r['vehicle_type_code'])
        if key in cells:
            problems.append(f'tab24: {key} twice')
        cells[key] = whole(num(r['new_red_plate']))
    # A month comes from the DLT's open files or, where the files lack it, from the CityMETER database: never both
    db_mark = 'ฐานข้อมูล CityMETER'
    by_src = {}
    for r in rows:
        by_src.setdefault(r['period'], set()).add(r['source_file'].startswith(db_mark))
    mixed = sorted(p for p, s in by_src.items() if len(s) > 1)
    if mixed:
        problems.append(f"tab24: {mixed} mix the DLT's files and the CityMETER database")
    db_months = sorted(p for p, s in by_src.items() if s == {True})
    # RY1–3 of the DLT files = thai-auto-data in every province-month both hold
    same = 0
    for c in codes:
        for p in months:
            parts = [cells.get((c, p, t)) for t in ('RY1', 'RY2', 'RY3')]
            if cars[c].get(p) is None or all(v is None for v in parts):
                continue
            if sum(v or 0 for v in parts) != cars[c][p]:
                problems.append(f'tab24: {c} {p} RY1–3 {sum(v or 0 for v in parts)} ≠ vehicles-new {cars[c][p]}')
            else:
                same += 1
    types = sorted({t for _, _, t in cells}, key=lambda t: int(t[2:]))
    listed = {(c, p) for c, p, _ in cells}

    def series(pick):
        areas = {}
        for c in codes:
            row = []
            for p in months:
                if cover[p] != 'measured' or (c, p) not in listed:
                    row.append([p, None, 'no_data'])
                    continue
                v = pick(c, p)
                row.append(point(p, v) if v is not None else [p, None, 'no_data'])
            areas[c] = row
        th = []
        for i, p in enumerate(months):
            vals = [areas[c][i] for c in codes]
            th.append(point(p, sum(q[1] for q in vals)) if all(q[2] in ('measured', 'measured_zero') for q in vals) else [p, None, 'no_data'])
        return {'TH': th, **areas}
    moto = series(lambda c, p: cells.get((c, p, 'RY12')))
    per = {}
    for (c, p, _), v in cells.items():
        per[(c, p)] = per.get((c, p), 0) + v
    every = series(lambda c, p: per.get((c, p)))
    if same < 3700:
        problems.append(f'tab24: only {same} province-months agree with vehicles-new')
    gap = [p for p in months if cover[p] != 'measured']
    th_month = lambda p: f"{['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'][int(p[5:7]) - 1]} {int(p[:4]) + 543}"
    gap_th = ' · '.join(th_month(p) for p in gap)

    def spans(ps):
        out = []
        for p in ps:
            if out and months_between(out[-1][1], p)[1:2] == [p]:
                out[-1][1] = p
            else:
                out.append([p, p])
        return ' · '.join(th_month(a) if a == b else (f"{th_month(a).split()[0]}–{th_month(b)}" if a[:4] == b[:4] else f'{th_month(a)}–{th_month(b)}') for a, b in out)
    common = ['นับตามจังหวัดที่จดทะเบียน ไม่ใช่ที่ใช้รถ · รถใหม่ป้ายแดง',
              f'{gap_th}: ไฟล์ของกรมการขนส่งทางบกที่ลิงก์ชื่อเดือนนี้เป็นข้อมูลของปีก่อน จึงไม่มีข้อมูลเดือนนี้' if gap else None,
              (f'{spans(db_months)}: ไฟล์เปิดของกรมการขนส่งทางบกไม่มีข้อมูลเดือนเหล่านี้ จึงใช้ฐานข้อมูล CityMETER ซึ่งนำเข้าสถิติรถจดทะเบียนใหม่ชุดเดียวกันจากเว็บของกรม · '
               'อ่านเมื่อ 17 ธ.ค. 2569 ตรงกับไฟล์เปิดทุกจังหวัด ทุกประเภท ทุกเดือนที่มีทั้งสองแหล่ง') if db_months else None,
              'รย.1–3 ในแท็บนี้เท่ากับชุด รย.1–3 จาก thai-auto-data ทุกจังหวัดทุกเดือนที่มีทั้งสองแหล่ง']
    src = snap_source(rec, 'กรมการขนส่งทางบก · สถิติรถจดทะเบียนใหม่รายเดือนรายจังหวัด (ชีตวิจัย Administrative area แท็บ 24_DLT_NEW_REGISTRATIONS_BY_TYPE'
                      + (': ไฟล์เปิดของกรม และฐานข้อมูล CityMETER ในเดือนที่ไฟล์เปิดไม่มี)' if db_months else ')'), url=DLT_URL,
                      rights='ไฟล์ข้อมูลเปิดของกรมการขนส่งทางบก (gdcatalog.dlt.go.th)'
                      + (' · เดือนที่ไฟล์เปิดไม่มี: สถิติที่กรมเผยแพร่บนเว็บ นำเข้าโดยฐานข้อมูล CityMETER' if db_months else ''))

    def doc(mid, th, en, seg_th, seg_en, areas, question, question_en, notes):
        return {
            'schema': SCHEMA,
            'measure': {'id': mid, 'th': th, 'en': en, 'unit': 'คัน', 'unitEn': 'vehicles', 'denominator': None, 'kind': 'S1', 'additive': True},
            'source': src,
            'time': {'mode': 'MONTH', 'grain': 'month', 'start': months[0], 'end': months[-1], 'preliminaryFrom': None, 'calendar': 'gregorian'},
            'boundary': boundary,
            'segments': [{'id': 'dlt', 'from': months[0], 'to': months[-1], 'definition': seg_th, 'definitionEn': seg_en}],
            'areas': areas,
            'parents': {c: 'TH' for c in codes},
            'display': {'chart': 'bars', 'transform': 'none', 'scale': SERIES, 'question': question, 'questionEn': question_en, 'table': True},
            'direction': MONTHLY,
            'notes': [n for n in notes if n],
        }
    files['vehicles-new-motorcycle.json'] = dump(doc(
        'vehicles-new-motorcycle', 'รถจักรยานยนต์จดทะเบียนใหม่ รย.12', 'New motorcycle registrations, type 12',
        'รถจักรยานยนต์ส่วนบุคคล (รย.12) จดทะเบียนใหม่ ตามจังหวัดที่จดทะเบียน', 'New private motorcycles (type 12), counted in the province of registration',
        moto, 'รถจักรยานยนต์ใหม่ที่จดทะเบียนในจังหวัดนี้แต่ละเดือนมากหรือน้อยกว่าปีก่อน', 'Are more new motorcycles registered here each month than the year before', common))
    files['vehicles-new-all.json'] = dump(doc(
        'vehicles-new-all', 'รถจดทะเบียนใหม่ทุกประเภทตาม พ.ร.บ.รถยนต์', 'New registrations of every Motor Vehicle Act type',
        'รถทุกประเภทตาม พ.ร.บ.รถยนต์ (รย.) ที่ไฟล์มีแถวในจังหวัดนั้น รวมรถยนต์ รถจักรยานยนต์ รถแทรกเตอร์ และรถพ่วง ตามจังหวัดที่จดทะเบียน',
        'Every Motor Vehicle Act type the file lists for the province — cars, motorcycles, tractors and trailers together — counted in the province of registration',
        every, 'รถใหม่ทุกประเภทที่จดทะเบียนในจังหวัดนี้แต่ละเดือนมากหรือน้อยกว่าปีก่อน', 'Are more new vehicles of every type registered here each month than the year before',
        common + [f"รวม {len(types)} ประเภท ({' '.join('รย.' + t[2:] for t in types)}) · ประเภทที่ไฟล์ไม่มีแถวในจังหวัดนั้นไม่นับ · ไม่รวมรถตาม พ.ร.บ.การขนส่งทางบก"]))
    return files, problems


DBD_URL = 'https://opendata.dbd.go.th/'


def company_files(codes, boundary):
    """Businesses registered and dissolved, and the new businesses' registered capital, by month (TS-66; tab 23)."""
    code_of = province_codes()
    rows, rec = snapshot('tab23')
    problems, files = [], {}
    cells = {}
    for r in rows:
        c = code_of.get(r['province_code'])
        if not c:
            problems.append(f"tab23: unknown province code {r['province_code']}")
            continue
        if (c, r['period']) in cells:
            problems.append(f"tab23: {c} {r['period']} twice")
        cells[(c, r['period'])] = r
    months = months_between(min(p for _, p in cells), max(p for _, p in cells))
    if len(cells) != len(months) * len(codes):
        problems.append(f'tab23: {len(cells)} province-months, expected {len(months) * len(codes)}')

    def cell(c, p, value, status, cap=False):
        r = cells.get((c, p))
        if not r or r[status] not in ('measured', 'measured_zero') or num(r[value]) is None:
            return [p, None, 'no_data']
        v = round(num(r[value]), 2) if cap else whole(num(r[value]))
        return point(p, v)

    def total(rowsets, p_index, period, cap=False):
        vals = [rs[p_index] for rs in rowsets]
        if not all(q[2] in ('measured', 'measured_zero') for q in vals):
            return [period, None, 'no_data']
        return point(period, round(sum(q[1] for q in vals), 2) if cap else sum(q[1] for q in vals))
    new = {c: [cell(c, p, 'new_registrations', 'new_status') for p in months] for c in codes}
    gone = {c: [cell(c, p, 'dissolutions', 'dissolutions_status') for p in months] for c in codes}
    cap = {c: [cell(c, p, 'new_capital_million_thb_raw', 'capital_status', True) for p in months] for c in codes}
    # April 2023: the tab held the new registrations of 46 provinces in each other's rows. The country's sum could not show
    # it, so the table names both values of every such province: the snapshot must hold one of the two, the page the second.
    fix = json.loads((ROOT / 'scripts/companies-corrections.json').read_text('utf-8'))
    at = months.index(fix['period'])
    for c, (before, after) in fix['values'].items():
        if new[c][at][1] not in (before, after):
            problems.append(f"tab23: {c} {fix['period']} holds {new[c][at][1]}, expected {before} (as read) or {after} (corrected)")
        new[c][at] = point(fix['period'], after)
    if sum(new[c][at][1] for c in codes) != fix['country']:
        problems.append(f"tab23: the provinces of {fix['period']} no longer add up to {fix['country']}")
    th_new = [total([new[c] for c in codes], i, p) for i, p in enumerate(months)]
    th_gone = [total([gone[c] for c in codes], i, p) for i, p in enumerate(months)]
    th_cap = [total([cap[c] for c in codes], i, p, True) for i, p in enumerate(months)]
    flows = {a: [q + ['new'] for q in nw] + [q + ['dissolved'] for q in gn] for a, nw, gn in
             [('TH', th_new, th_gone)] + [(c, new[c], gone[c]) for c in codes]}
    src = snap_source(rec, 'กรมพัฒนาธุรกิจการค้า · สถิติการจดทะเบียนนิติบุคคลรายจังหวัดรายเดือน (ชีตวิจัย Administrative area แท็บ 23_DBD_REGISTRATIONS_MONTHLY)', url=DBD_URL,
                      rights='ข้อมูลเปิดของกรมพัฒนาธุรกิจการค้า (opendata.dbd.go.th)')
    seg = 'นิติบุคคลที่จดทะเบียนจัดตั้งใหม่ และที่จดทะเบียนเลิก ในสถิติรายจังหวัดของกรมพัฒนาธุรกิจการค้า'
    seg_en = 'Businesses newly registered, and those whose dissolution was registered, in the Department of Business Development’s statistics by province'
    files['companies.json'] = dump({
        'schema': SCHEMA,
        'measure': {'id': 'companies', 'th': 'นิติบุคคลจดทะเบียนใหม่และเลิก', 'en': 'Businesses registered and dissolved', 'unit': 'ราย', 'unitEn': 'businesses', 'denominator': None,
                    'kind': 'S3', 'additive': True,
                    'parts': [{'id': 'new', 'th': 'จดใหม่', 'en': 'Registered', 'sign': 1}, {'id': 'dissolved', 'th': 'เลิก', 'en': 'Dissolved', 'sign': -1}]},
        'source': src,
        'time': {'mode': 'MONTH', 'grain': 'month', 'start': months[0], 'end': months[-1], 'preliminaryFrom': None, 'calendar': 'gregorian'},
        'boundary': boundary,
        'segments': [{'id': 'dbd', 'from': months[0], 'to': months[-1], 'definition': seg, 'definitionEn': seg_en}],
        'areas': flows,
        'parents': {c: 'TH' for c in codes},
        'display': {'chart': 'inout', 'transform': 'none', 'scale': SERIES, 'question': 'จังหวัดนี้มีนิติบุคคลจดใหม่และเลิกมากหรือน้อยกว่าปีก่อน',
                    'questionEn': 'Are more businesses registered and dissolved in this province than the year before', 'table': True},
        'direction': MONTHLY,
        'notes': ['เลิก = จดทะเบียนเลิกกับกรมพัฒนาธุรกิจการค้า เป็นชุดของแหล่งนี้ ไม่เทียบกับ “เลิก” ของชุดข้อมูลอื่น',
                  'ยอดประเทศคือผลรวม 77 จังหวัดในเดือนที่ทุกจังหวัดมีตัวเลข',
                  'เม.ย. 2566: จำนวนจดใหม่ของ 46 จังหวัดเป็นผลรวมรายอำเภอจากสถิติของกรม แทนค่าที่เคยวางสลับจังหวัด (แก้ 25 ธ.ค. 2569)'],
    })
    files['companies-capital.json'] = dump({
        'schema': SCHEMA,
        'measure': {'id': 'companies-capital', 'th': 'ทุนจดทะเบียนของนิติบุคคลจดใหม่', 'en': 'Registered capital of new businesses', 'unit': 'ล้านบาท', 'unitEn': 'million baht', 'denominator': None,
                    'kind': 'S1', 'additive': True},
        'source': src,
        'time': {'mode': 'MONTH', 'grain': 'month', 'start': months[0], 'end': months[-1], 'preliminaryFrom': None, 'calendar': 'gregorian'},
        'boundary': boundary,
        'segments': [{'id': 'dbd', 'from': months[0], 'to': months[-1], 'definition': 'ทุนจดทะเบียนรวมของนิติบุคคลที่จดทะเบียนจัดตั้งใหม่ในเดือนนั้น ในสถิติรายจังหวัดของกรมพัฒนาธุรกิจการค้า',
                      'definitionEn': 'The registered capital of the businesses newly registered that month, in the Department of Business Development’s statistics by province'}],
        'areas': {'TH': th_cap, **cap},
        'parents': {c: 'TH' for c in codes},
        'display': {'chart': 'bars', 'transform': 'none', 'scale': SERIES, 'question': 'ทุนของนิติบุคคลที่จดใหม่ในจังหวัดนี้มากหรือน้อยกว่าปีก่อน',
                    'questionEn': 'Is more capital registered by new businesses in this province than the year before', 'table': True},
        'direction': MONTHLY,
        'notes': ['ทุนจดทะเบียนไม่ใช่เงินลงทุนจริงหรือรายได้ · นิติบุคคลใหญ่รายเดียวทำให้เดือนนั้นสูงได้',
                  'ยอดประเทศคือผลรวม 77 จังหวัดในเดือนที่ทุกจังหวัดมีตัวเลข'],
    })
    return files, problems


NSO_URL = 'https://ns2-stathub.nso.go.th/'
ENERGY_URL = 'https://gdcatalog.energy.go.th/dataset/7fc9e90f-0433-4612-81ab-7f1d689f9271'
REGISTRY_FROM = '2011'  # Bueng Kan's first year: from here every province keeps one outline
MOVES_FROM = '2012'  # every province-year from 2012 equals DOPA's tables NSO publishes as Excel (moves-in 2019–2020 taken from them, 17 Dec 2026); a reading needs every year of its window
BUSINESS_CLASSES = ('electricity_use_small_general_service', 'electricity_use_medium_general_service',
                    'electricity_use_large_general_service', 'electricity_use_specific_business_service')
ACCEPT_TS68 = [('births-deaths', 'TH', '2024', 'births', 462240), ('births-deaths', 'TH', '2024', 'deaths', 571646),
               ('births-deaths', 'TH', '2021', 'births', 544570), ('births-deaths', 'TH', '2021', 'deaths', 563650)]


def context_files(codes, boundary):
    """TS-68 · the province over time beyond its population, from research tabs 31–33 (CSV snapshots in .cache/sources):
    births and deaths and registered moves by year (DOPA via NSO), people employed by year (NSO labour force survey,
    the mean of a year's four quarters), electricity used by homes and by businesses by year (Ministry of Energy)."""
    code_of = province_codes()
    problems, files = [], {}

    def cells_of(key, metrics):
        rows, rec = snapshot(key)
        cells = {}
        for r in rows:
            if r['unit_type'] != 'province' or r['match_status'] != 'matched':
                problems.append(f"{key}: a row that is not a matched province ({r['unit_type']} · {r['match_status']})")
                continue
            c = code_of.get(r['province_code'])
            if not c:
                problems.append(f"{key}: unknown province code {r['province_code']}")
                continue
            if r['metric'] not in metrics:
                if not r['metric'].startswith('electricity_use_'):
                    problems.append(f"{key}: unknown metric {r['metric']}")
                continue
            k = (c, r['metric'], r['period'])
            if k in cells:
                problems.append(f'{key}: {k} twice')
            cells[k] = r
        return cells, rec

    def value_of(cells, c, metric, period):
        """A cell as a point: measured or measured_zero with its value, else the state the tab gives (missing = no_data)."""
        r = cells.get((c, metric, period))
        if not r or r['value_status'] not in ('measured', 'measured_zero') or num(r['value']) is None:
            return None
        return num(r['value'])

    def sum_point(period, values, digits=None):
        if any(v is None for v in values):
            return [period, None, 'no_data']
        total = sum(values)
        return point(period, round(total, digits) if digits is not None else whole(total))

    # -------------------------------------------------- births and deaths · registered moves (tab 33)
    metrics33 = ('registered_births', 'registered_deaths', 'registered_moves_in', 'registered_moves_out')
    cells, rec33 = cells_of('tab33', metrics33)
    years = [str(y) for y in range(int(REGISTRY_FROM), max(int(p) for _, _, p in cells) + 1)]
    move_years = [y for y in years if y >= MOVES_FROM]
    for c in codes:
        for m in metrics33:
            gaps = [y for y in (move_years if m == 'registered_moves_in' else years) if value_of(cells, c, m, y) is None]
            if gaps:
                problems.append(f'tab33: {c} {m} has no figure in {gaps}')
    src33 = snap_source(rec33, 'กรมการปกครอง ผ่านสำนักงานสถิติแห่งชาติ · สถิติการเกิด การตาย และการย้ายตามทะเบียนบ้าน รายจังหวัดรายปี (ชีตวิจัย Administrative area แท็บ 33_REGISTRY_FLOWS_PROVINCE_ANNU)',
                        url=NSO_URL, rights='ข้อมูลเปิด อ้างกรมการปกครองและสำนักงานสถิติแห่งชาติ (Open Data Common ตามชีตวิจัย)')

    def flow(parts, with_country, years=years):
        areas = {}
        def cell(c, m, y):
            v = value_of(cells, c, m, y)
            return point(y, whole(v)) if v is not None else [y, None, 'no_data']
        for c in codes:
            areas[c] = [cell(c, m, y) + [pid] for m, pid in parts for y in years]
        if with_country:
            areas = {'TH': [sum_point(y, [value_of(cells, c, m, y) for c in codes]) + [pid] for m, pid in parts for y in years], **areas}
        return areas

    births = flow([('registered_births', 'births'), ('registered_deaths', 'deaths')], True)
    seg = 'คนเกิดและคนตายที่แจ้งตามทะเบียนราษฎรในปีปฏิทินนั้น นับตามจังหวัดของทะเบียนบ้าน'
    seg_en = 'Births and deaths notified to the civil register in the calendar year, by the province of the house register'
    files['births-deaths.json'] = dump({
        'schema': SCHEMA,
        'measure': {'id': 'births-deaths', 'th': 'คนเกิดและคนตาย', 'en': 'Births and deaths', 'unit': 'คน', 'unitEn': 'people', 'denominator': None,
                    'kind': 'S3', 'additive': True,
                    'parts': [{'id': 'births', 'th': 'เกิด', 'en': 'Births', 'sign': 1}, {'id': 'deaths', 'th': 'ตาย', 'en': 'Deaths', 'sign': -1}]},
        'source': src33,
        'time': {'mode': 'YEAR', 'grain': 'year', 'start': years[0], 'end': years[-1], 'preliminaryFrom': None, 'calendar': 'gregorian'},
        'boundary': boundary,
        'segments': [{'id': 'dopa', 'from': years[0], 'to': years[-1], 'definition': seg, 'definitionEn': seg_en}],
        'areas': births,
        'parents': {c: 'TH' for c in codes},
        'display': {'chart': 'inout', 'transform': 'none', 'scale': SERIES, 'question': 'จังหวัดนี้มีคนเกิดมากกว่าหรือน้อยกว่าคนตาย และต่างกันมากขึ้นหรือน้อยลง',
                    'questionEn': 'Are more people born than die in this province, and is the gap growing or shrinking', 'table': True},
        'direction': YEARLY,
        'notes': ['ตามทะเบียนราษฎร ไม่ใช่การสำรวจ · ส่วนต่างคือการเพิ่มตามธรรมชาติ ไม่รวมการย้าย',
                  'เริ่มปี 2554 ปีที่ตั้งจังหวัดบึงกาฬ ขอบเขตจังหวัดจึงเท่ากันทุกปีในไฟล์',
                  'ยอดประเทศคือผลรวม 77 จังหวัด'],
    })
    moves = flow([('registered_moves_in', 'in'), ('registered_moves_out', 'out')], False, move_years)
    seg = 'การแจ้งย้ายเข้าและย้ายออกตามทะเบียนบ้านในปีปฏิทินนั้น นับครั้งที่แจ้ง ไม่ใช่จำนวนคนที่อยู่จริง'
    seg_en = 'Moves into and out of house registers notified in the calendar year: notifications, not the people who live there'
    files['moves.json'] = dump({
        'schema': SCHEMA,
        'measure': {'id': 'moves', 'th': 'การย้ายเข้าและย้ายออกตามทะเบียนบ้าน', 'en': 'Registered moves in and out', 'unit': 'ครั้ง', 'unitEn': 'moves', 'denominator': None,
                    'kind': 'S3', 'additive': True,
                    'parts': [{'id': 'in', 'th': 'ย้ายเข้า', 'en': 'Moved in', 'sign': 1}, {'id': 'out', 'th': 'ย้ายออก', 'en': 'Moved out', 'sign': -1}]},
        'source': src33,
        'time': {'mode': 'YEAR', 'grain': 'year', 'start': move_years[0], 'end': move_years[-1], 'preliminaryFrom': None, 'calendar': 'gregorian'},
        'boundary': boundary,
        'segments': [{'id': 'dopa', 'from': move_years[0], 'to': move_years[-1], 'definition': seg, 'definitionEn': seg_en}],
        'areas': moves,
        'display': {'chart': 'inout', 'transform': 'none', 'scale': SERIES, 'question': 'มีคนย้ายทะเบียนเข้าจังหวัดนี้มากกว่าหรือน้อยกว่าที่ย้ายออก',
                    'questionEn': 'Do more people move their registration into this province than out of it', 'table': True},
        'direction': YEARLY,
        'notes': ['ไม่มียอดประเทศ: การย้ายระหว่างจังหวัดหักกันเองเกือบหมด',
                  'เริ่มปี 2555: ทุกจังหวัดทุกปีตั้งแต่ปีนี้ตรงกับตารางของกรมการปกครองที่สำนักงานสถิติแห่งชาติเผยแพร่เป็น Excel ย้ายเข้าปี 2562–2563 นำมาจากตารางนั้นเพราะชุดหลักไม่มี',
                  'ย้ายทะเบียนไม่เท่ากับย้ายที่อยู่จริง คนที่มาทำงานหรือเรียนโดยไม่ย้ายทะเบียนไม่อยู่ในตัวเลขนี้'],
    })

    # -------------------------------------------------- people employed (tab 32): the mean of a year's four quarters
    cells, rec32 = cells_of('tab32', ('employed_female', 'employed_male'))
    quarters = sorted({p for _, _, p in cells})
    qyears = sorted({q[:4] for q in quarters})
    emp, th = {c: [] for c in codes}, {}
    for y in qyears:
        qs = [f'{y}-{m:02d}' for m in (3, 6, 9, 12)]
        present = [q for q in qs if q in quarters]
        for c in codes:
            vals = [value_of(cells, c, m, q) for q in present for m in ('employed_female', 'employed_male')]
            if len(present) == 4 and all(v is not None for v in vals):
                emp[c].append(point(y, whole(round(sum(vals) / 4))))
            elif y == qyears[-1] and len(present) < 4 and all(v is not None for v in vals):
                emp[c].append([y, None, 'not_yet'])  # the year's last quarters are not published yet
            else:
                emp[c].append([y, None, 'no_data'])
                problems.append(f'tab32: {c} {y} misses a quarter')
        pts = [emp[c][-1] for c in codes]
        if all(q[2] in ('measured', 'measured_zero') for q in pts):
            th[y] = point(y, sum(q[1] for q in pts))
        else:
            th[y] = [y, None, 'not_yet' if all(q[2] == 'not_yet' for q in pts) else 'no_data']
    partial = [q for q in quarters if q.startswith(qyears[-1])]
    files['employment.json'] = dump({
        'schema': SCHEMA,
        'measure': {'id': 'employment', 'th': 'ผู้มีงานทำ (เฉลี่ยทั้งปี)', 'en': 'People employed (mean of the year)', 'unit': 'พันคน', 'unitEn': 'thousand people', 'denominator': None,
                    'kind': 'S1', 'additive': True, 'stock': True},
        'source': snap_source(rec32, 'สำนักงานสถิติแห่งชาติ · การสำรวจภาวะการทำงานของประชากร ผู้มีงานทำอายุ 15 ปีขึ้นไป รายจังหวัดรายไตรมาส (ชีตวิจัย Administrative area แท็บ 32_EMPLOYMENT_PROVINCE_QUARTERL)',
                              url=NSO_URL, rights='ข้อมูลเปิด อ้างสำนักงานสถิติแห่งชาติ (Open Data Common ตามชีตวิจัย)'),
        'time': {'mode': 'YEAR', 'grain': 'year', 'start': qyears[0], 'end': qyears[-1], 'preliminaryFrom': None, 'calendar': 'gregorian'},
        'boundary': boundary,
        'segments': [{'id': 'lfs', 'from': qyears[0], 'to': qyears[-1],
                      'definition': 'ผู้มีงานทำอายุ 15 ปีขึ้นไป หญิงและชาย ค่าเฉลี่ยของ 4 ไตรมาสในปี จากการสำรวจภาวะการทำงานของประชากร (ค่าประมาณ ไม่ใช่การนับทุกคน)',
                      'definitionEn': 'People aged 15 and over in work, women and men, the mean of the year’s four quarters, from the Labour Force Survey (an estimate, not a count)'}],
        'areas': {'TH': [th[y] for y in qyears], **emp},
        'parents': {c: 'TH' for c in codes},
        'display': {'chart': 'bars', 'transform': 'none', 'scale': SERIES, 'question': 'คนมีงานทำในจังหวัดนี้มากขึ้นหรือน้อยลง',
                    'questionEn': 'Are more people in work in this province than before', 'table': True},
        'direction': YEARLY,
        'notes': ['ค่าประมาณจากการสำรวจตัวอย่าง จังหวัดเล็กคลาดเคลื่อนได้มากกว่า การเปลี่ยนไม่กี่เปอร์เซ็นต์อาจมาจากการสุ่มตัวอย่าง',
                  f'ปี {int(qyears[-1]) + 543} ต้นทางมีแค่ {len(partial)} ไตรมาส จึงยังไม่นับเป็นค่าทั้งปี' if len(partial) < 4 else 'ทุกปีมีครบ 4 ไตรมาส',
                  'ยอดประเทศคือผลรวม 77 จังหวัด ซึ่งอาจต่างจากตัวเลขระดับประเทศที่สำนักงานสถิติแห่งชาติประมาณแยก'],
    })

    # -------------------------------------------------- electricity used by homes and by businesses (tab 31)
    cells, rec31 = cells_of('tab31', ('electricity_use_residential',) + BUSINESS_CLASSES)
    eyears = sorted({p for _, _, p in cells})
    src31 = snap_source(rec31, 'สำนักงานปลัดกระทรวงพลังงาน · การใช้ไฟฟ้ารายจังหวัดตามประเภทผู้ใช้ รายปี ฐาน กฟภ. และ กฟน. (ชีตวิจัย Administrative area แท็บ 31_ELECTRICITY_USE_PROVINCE_ANN)',
                        url=ENERGY_URL, rights='ข้อมูลเปิด อ้างสำนักงานปลัดกระทรวงพลังงาน (Open Data Common ตามชีตวิจัย)')
    for fid, metrics, th_, en_, seg, seg_en, q, q_en in [
        ('electricity-residential', ('electricity_use_residential',), 'ไฟฟ้าที่บ้านอยู่อาศัยใช้', 'Electricity used by homes',
         'หน่วยไฟฟ้าที่ผู้ใช้ประเภทบ้านอยู่อาศัยใช้ทั้งปี ตามข้อมูลการจำหน่ายของ กฟภ. และ กฟน.',
         'Units of electricity sold to the residential class in the year, from the PEA and MEA figures',
         'บ้านในจังหวัดนี้ใช้ไฟฟ้ามากขึ้นหรือน้อยลง', 'Do homes in this province use more electricity than before'),
        ('electricity-business', BUSINESS_CLASSES, 'ไฟฟ้าที่กิจการใช้', 'Electricity used by businesses',
         'หน่วยไฟฟ้าที่ผู้ใช้ประเภทกิจการขนาดเล็ก กลาง ใหญ่ และกิจการเฉพาะอย่างใช้ทั้งปี รวมกัน ตามข้อมูลการจำหน่ายของ กฟภ. และ กฟน.',
         'Units of electricity sold to small, medium and large general service and specific business service together in the year, from the PEA and MEA figures',
         'กิจการในจังหวัดนี้ใช้ไฟฟ้ามากขึ้นหรือน้อยลง', 'Do businesses in this province use more electricity than before'),
    ]:
        areas = {c: [sum_point(y, [value_of(cells, c, m, y) for m in metrics], 1) for y in eyears] for c in codes}
        areas = {c: [[p[0], whole(round(p[1] / 1e6)), p[2]] if p[1] is not None else p for p in pts] for c, pts in areas.items()}
        for c in codes:
            if any(p[1] is None for p in areas[c]):
                problems.append(f'tab31: {c} {fid} misses a year')
        th = [sum_point(y, [areas[c][i][1] for c in codes]) for i, y in enumerate(eyears)]
        files[f'{fid}.json'] = dump({
            'schema': SCHEMA,
            'measure': {'id': fid, 'th': th_, 'en': en_, 'unit': 'ล้านหน่วย', 'unitEn': 'GWh', 'denominator': None, 'kind': 'S1', 'additive': True},
            'source': src31,
            'time': {'mode': 'YEAR', 'grain': 'year', 'start': eyears[0], 'end': eyears[-1], 'preliminaryFrom': None, 'calendar': 'gregorian'},
            'boundary': boundary,
            'segments': [{'id': 'moen', 'from': eyears[0], 'to': eyears[-1], 'definition': seg, 'definitionEn': seg_en}],
            'areas': {'TH': th, **areas},
            'parents': {c: 'TH' for c in codes},
            'display': {'chart': 'bars', 'transform': 'none', 'scale': SERIES, 'question': q, 'questionEn': q_en, 'table': True},
            'direction': YEARLY,
            'notes': ['1 หน่วย = 1 กิโลวัตต์ชั่วโมง · ล้านหน่วย = กิกะวัตต์ชั่วโมง',
                      'ไม่รวมไฟสาธารณะ ส่วนราชการ สูบน้ำ ไฟสำรอง ไฟชั่วคราว และสถานีอัดประจุ: ไฟสาธารณะเปลี่ยนการจัดประเภทในปี 2563 และบางประเภทมีช่องว่างในปี 2561',
                      'ยอดประเทศคือผลรวม 77 จังหวัด'],
        })

    # acceptance: the national births and deaths DOPA publishes
    bd = json.loads(files['births-deaths.json'])['areas']['TH']
    for _, _, y, part, want in ACCEPT_TS68:
        got = next((p[1] for p in bd if p[0] == y and p[3] == part), None)
        if got != want:
            problems.append(f'acceptance: Thailand {part} {y} = {got}, expected {want}')
    return files, problems


HEALTH_URL = 'https://spd.moph.go.th/'
HEALTH_SECTORS = ('ministry_of_public_health', 'other_ministries', 'state_enterprise', 'independent_organization',
                  'local_government', 'private', 'other')


def health_files(codes, boundary):
    """Doctors and nurses by province and year (the Ministry of Public Health's health-resource reports, GIS Health):
    the people the responding service units report, research tab 26 of the hospital sheet. The tab (10k rows, every
    sector) is too large for the Drive export, so the snapshot tab26h keeps its province totals (sector all_reported)
    read through the sheet's CSV view; its record names the whole tab's rows and SHA-256 and the check made then
    (the sectors add up to the total in every province, profession and year). One file per profession; the nurses
    change definition in 2022 (registered and technical nurses together)."""
    code_of = province_codes()
    problems, files = [], {}
    rows, rec = snapshot('tab26h')
    if rec.get('checks', {}).get('sectorsAddUp') is not True:
        problems.append('tab26h: the record does not say the sectors add up to the totals')
    cells = {}
    for r in rows:
        c = code_of.get(r['province_code'])
        if not c:
            problems.append(f"tab26h: unknown province code {r['province_code']}")
            continue
        k = (c, r['staff_type'], 'all_reported', r['period'])
        if k in cells:
            problems.append(f'tab26h: {k} twice')
        cells[k] = r

    def value(c, staff, sector, y):
        r = cells.get((c, staff, sector, y))
        if not r or r['status'] not in ('measured', 'measured_zero') or num(r['value']) is None:
            return None
        return num(r['value'])

    years = sorted({k[3] for k in cells})
    src = {'name': 'สำนักงานปลัดกระทรวงสาธารณสุข · รายงานทรัพยากรสาธารณสุข (GIS Health) แพทย์และพยาบาลรายจังหวัดรายปี (ชีตวิจัย Hospital แท็บ 26_HEALTH_WORKFORCE_YEAR)',
           'url': HEALTH_URL,
           'file': f"{rec['workbook']} · แท็บ {rec['tab']} · {rec['fullTab']['rows']:,} แถว อ่านยอดรวมทุกสังกัดรายจังหวัด {rec['rows']:,} แถว",
           'retrievedAt': rec['exportSavedAt'], 'sha256': rec['fullTab']['csvSha256'],
           'rights': 'เอกสารเผยแพร่ของสำนักงานปลัดกระทรวงสาธารณสุข อ้างแหล่งทุกครั้ง · ชีตวิจัยไม่ได้บันทึกสัญญาอนุญาตแยก'}
    common = ['นับคนที่หน่วยบริการตอบแบบสำรวจทรัพยากรสาธารณสุข ไม่ใช่ทะเบียนผู้ประกอบวิชาชีพทั้งหมด จำนวนจึงขึ้นลงตามจำนวนหน่วยที่ตอบด้วย',
              f'ยอดประเทศคือผลรวม {len(codes)} จังหวัด ปีที่บางจังหวัดไม่มีตัวเลขไม่มียอดประเทศ']
    for fid, staff_by_year, th_, en_, segs, extra in [
        ('health-doctors', lambda y: 'doctor', 'แพทย์ (ตามหน่วยบริการที่ตอบสำรวจ)', 'Doctors (as responding units report them)',
         [('doctor', 'แพทย์ทุกสังกัดที่หน่วยบริการในจังหวัดรายงานในปีนั้น', 'Doctors of every sector the service units of the province report for the year', None)], []),
        ('health-nurses', lambda y: 'registered_nurse' if y < '2022' else 'registered_nurse_and_technical_nurse',
         'พยาบาล (ตามหน่วยบริการที่ตอบสำรวจ)', 'Nurses (as responding units report them)',
         [('registered_nurse', 'พยาบาลวิชาชีพทุกสังกัดที่หน่วยบริการในจังหวัดรายงานในปีนั้น', 'Registered nurses of every sector the service units of the province report for the year', '2021'),
          ('registered_nurse_and_technical_nurse', 'พยาบาลวิชาชีพรวมพยาบาลเทคนิค ตามที่ต้นทางรวมไว้ตั้งแต่ปี 2565', 'Registered and technical nurses together, as the source counts them from 2022', None)],
         ['ตั้งแต่ปี 2565 ต้นทางนับพยาบาลวิชาชีพรวมพยาบาลเทคนิค จึงแยกเส้นที่ปี 2565 ห้ามอ่านส่วนต่างข้ามรอยต่อเป็นพยาบาลที่เพิ่มขึ้น']),
    ]:
        areas = {c: [] for c in codes}
        th = []
        for y in years:
            staff = staff_by_year(y)
            vals = []
            for c in codes:
                v = value(c, staff, 'all_reported', y)
                areas[c].append(point(y, whole(v)) if v is not None else [y, None, 'no_data'])
                vals.append(v)
            th.append(point(y, whole(sum(vals))) if all(v is not None for v in vals) else [y, None, 'no_data'])
        short = [(i, y, sum(1 for c in codes if areas[c][i][1] is not None)) for i, y in enumerate(years)]
        short = [(y, n) for _, y, n in short if n < len(codes)]
        gap_note = ('ปีที่ต้นทางมีตัวเลขไม่ครบทุกจังหวัด: ' + ' · '.join(f'{int(y) + 543} มี {n} จาก {len(codes)} จังหวัด' for y, n in short)
                    + ' จังหวัดที่ไม่มีเป็นช่องว่าง ไม่ใช่ศูนย์') if short else None
        segments, start = [], years[0]
        for sid, d, d_en, until in segs:
            end = until or years[-1]
            segments.append({'id': sid.replace('_', '-'), 'from': start, 'to': end, 'definition': d, 'definitionEn': d_en})
            start = str(int(end) + 1)
        files[f'{fid}.json'] = dump({
            'schema': SCHEMA,
            'measure': {'id': fid, 'th': th_, 'en': en_, 'unit': 'คน', 'unitEn': 'people', 'denominator': None,
                        'kind': 'S1', 'additive': True, 'stock': True},
            'source': src,
            'time': {'mode': 'YEAR', 'grain': 'year', 'start': years[0], 'end': years[-1], 'preliminaryFrom': None, 'calendar': 'gregorian'},
            'boundary': boundary,
            'segments': segments,
            'areas': {'TH': th, **areas},
            'parents': {c: 'TH' for c in codes},
            'display': {'chart': 'bars', 'transform': 'none', 'scale': SERIES,
                        'question': f"{th_.split(' (')[0]}ในจังหวัดนี้มากขึ้นหรือน้อยลง",
                        'questionEn': f"Does this province have more or fewer {en_.split(' (')[0].lower()} than before", 'table': True},
            'direction': YEARLY,
            'notes': common + ([gap_note] if gap_note else []) + extra,
        })
    return files, problems


HSTAFF_ACCEPT = {'KKN': (321, 1717, 57, 663, 5766, 289), 'TH': (12516, 45099, 2049, 40856, 197130, 11169)}  # production province sums read on 17 Dec 2026 (facilities, full-time doctors and the units with them, part-time doctors, registered nurses and the units with them)


def health_latest_file(codes):
    """Doctors and nurses at each service unit's latest personnel round (GIS Health of the Ministry of Public Health),
    added up by district, province and the country: at the owner's request the figure of an area is our sum of its
    facilities, beside the ministry's yearly provincial tables (health-doctors.json, health-nurses.json). Snapshot hstaff
    is the facility tab of the hospital research sheet; its record says the tab equals the snapshot row for row. Every
    unit reports on its own date, so a sum is the latest round of each unit, never the figure of one year; a blank is
    no figure, never 0."""
    problems = []
    rows, rec = snapshot('hstaff')
    if rec.get('checks', {}).get('sheetParity') is not True:
        problems.append('hstaff: the record does not say the research tab equals the snapshot')
    known, acc, seen = set(codes), {}, set()

    def add(key, r):
        a = acc.setdefault(key, {'facilities': 0, 'withDoctors': 0, 'doctorsFullTime': 0, 'doctorsPartTime': 0, 'withNurses': 0,
                                 'registeredNurses': 0, 'withTechnicalNurses': 0, 'technicalNurses': 0, 'snaps': []})
        a['facilities'] += 1
        has = False
        if r['doctors_full_time'] != '':
            a['withDoctors'] += 1
            a['doctorsFullTime'] += int(r['doctors_full_time'])
            a['doctorsPartTime'] += int(r['doctors_part_time'] or 0)
            has = True
        if r['registered_nurses'] != '':
            a['withNurses'] += 1
            a['registeredNurses'] += int(r['registered_nurses'])
            has = True
        if r['technical_nurses_status'] == 'listed' and r['technical_nurses'] != '':
            a['withTechnicalNurses'] += 1
            a['technicalNurses'] += int(r['technical_nurses'])
        if has and r['personnel_snap_date']:
            a['snaps'].append(r['personnel_snap_date'][:7])

    for r in rows:
        if r['main_code'] in seen:
            problems.append(f"hstaff: {r['main_code']} twice")
        seen.add(r['main_code'])
        p, d = r['province_id'], r['district_code']
        if p not in known or len(d) != 4 or d[:2] != r['province_code']:
            problems.append(f"hstaff: {r['main_code']} has no province or district of this demo")
            continue
        for key in ('TH', p, f'{p}/D/{d}'):
            add(key, r)
    areas = {}
    for key in sorted(acc, key=lambda k: (k != 'TH', k)):
        a = acc[key]
        snaps = sorted(a['snaps'])
        areas[key] = {'facilities': a['facilities'],
                      'withDoctors': a['withDoctors'], 'doctorsFullTime': a['doctorsFullTime'] if a['withDoctors'] else None,
                      'doctorsPartTime': a['doctorsPartTime'] if a['withDoctors'] else None,
                      'withNurses': a['withNurses'], 'registeredNurses': a['registeredNurses'] if a['withNurses'] else None,
                      'withTechnicalNurses': a['withTechnicalNurses'],
                      'technicalNurses': a['technicalNurses'] if a['withTechnicalNurses'] else None,
                      'snapFrom': snaps[0] if snaps else None, 'snapTo': snaps[-1] if snaps else None}
    for c, want in HSTAFF_ACCEPT.items():
        a = areas.get(c) or {}
        got = (a.get('facilities'), a.get('doctorsFullTime'), a.get('withDoctors'), a.get('doctorsPartTime'), a.get('registeredNurses'), a.get('withNurses'))
        if got != want:
            problems.append(f'hstaff: {c} {got} differs from the production province sums {want}')
    missing = [c for c in codes if c not in areas]
    if missing:
        problems.append(f'hstaff: provinces without a facility {missing}')
    src = {'name': f"กระทรวงสาธารณสุข · GIS Health หน้าบุคลากรรายสถานพยาบาล รอบล่าสุดของแต่ละแห่ง (ชีตวิจัย Hospital แท็บ {rec['tab']})",
           'nameEn': "Ministry of Public Health · GIS Health, the personnel page of each service unit at its latest round (hospital research sheet)",
           'url': 'https://gis-health.moph.go.th/healthmap/',
           'file': f"{rec['workbook']} · แท็บ {rec['tab']} · {rec['rows']:,} แห่ง",
           'retrievedAt': rec['exportSavedAt'], 'sha256': rec['csvSha256'],
           'rights': 'ข้อมูลเผยแพร่ของกระทรวงสาธารณสุข อ้างแหล่งทุกครั้ง',
           'note': 'รวมเองจากรายสถานพยาบาล รอบล่าสุดของแต่ละแห่ง (วันที่ต่างกันรายแห่ง)',
           'noteEn': 'Our sum of the service units, each at its own latest round (dates differ by unit)'}
    return {'health-latest.json': dump({
        'schema': 'citymeter-health-latest/1',
        'source': src,
        'boundary': {'level': 'D', 'version': 'อำเภอตามรหัส 4 หลักของสถานพยาบาลในเดโม Hospital · 77 จังหวัด'},
        'fields': {'facilities': 'สถานพยาบาลทั้งหมดในพื้นที่', 'withDoctors': 'แห่งที่มีตัวเลขแพทย์', 'withNurses': 'แห่งที่มีตัวเลขพยาบาลวิชาชีพ',
                   'withTechnicalNurses': 'แห่งที่หน้าบุคลากรแสดงพยาบาลเทคนิค', 'snapFrom': 'เดือนของรอบที่เก่าที่สุดในยอดนี้',
                   'snapTo': 'เดือนของรอบที่ใหม่ที่สุดในยอดนี้'},
        'areas': areas,
        'notes': ['ยอดของพื้นที่รวมเองจากรายสถานพยาบาล แต่ละแห่งรายงานคนละวัน จึงเป็นรอบล่าสุดของแต่ละแห่ง ไม่ใช่ตัวเลขของปีใดปีหนึ่ง และห้ามเทียบกับกราฟรายปีของกระทรวงเป็นปีเดียวกัน',
                  'แพทย์ไม่เต็มเวลาอาจนับซ้ำข้ามแห่ง · พยาบาลวิชาชีพและพยาบาลเทคนิคอ่านตามชื่อแถวในหน้าบุคลากร (เลขตำแหน่งต่างกันตามประเภทสถานพยาบาล) · พยาบาลเทคนิครวมเฉพาะแห่งที่หน้าแสดงแถวนี้',
                  'ช่องว่างคือไม่มีตัวเลข ไม่ใช่ศูนย์'],
        'notesEn': ['An area figure is our sum of its service units; each unit reports on its own date, so it is the latest round of each unit, never one year, and never compared with the ministry yearly chart as the same year.',
                    'Part-time doctors may count twice across units. Registered and technical nurses are read by the name of their row on the personnel page (the row number differs by type of unit); technical nurses are summed only where the page lists them.',
                    'A blank is no figure, never 0.'],
    })}, problems


CONDO_URL = 'https://www.dol.go.th/'
CONDO_LIST_URL = 'https://www.dol.go.th/real-estate/real-estate-info/?cate=condominium-registration'
CONDO_ACT_YEAR = 1979  # the Condominium Act B.E. 2522: a registration dated before it is left out and counted in a note
# read on 18 Dec 2026 from the snapshot by a separate script: registrations, with a date, dated before the Act, and the
# country's registrations in 2020–2024 (every dated row, a province named or not)
CONDO_ACCEPT = {'registrations': 7181, 'dated': 7170, 'beforeAct': 6, 'TH': {'2020': 206, '2021': 130, '2022': 149, '2023': 186, '2024': 143}}
# From this year the department's monthly registration reports are read (25 Dec 2026); the years before it stay as the
# pages of 18 Dec 2026 gave them. The pages' snapshot (dolcondo16, 13 MB) is not kept with every working copy: where it
# is missing, 1980–2023 are taken from the published file itself, whose series must still carry this SHA-256 (the
# areas' points before 2024 as compact JSON with sorted keys), and the read record below is the one that file carried.
CONDO_SPLIT = '2024'
CONDO_PAGES_SHA = '80370251258e555a99b1f3c4ba1011e9a609939f7de1848f4fe732a546a4976b'
CONDO_PAGES_READ = {'file': 'ชีตวิจัย Condominium · แท็บ 16_PLACE_HISTORY_DOL_CONDO · สำเนา CSV 26 คอลัมน์ 21,536 แถว', 'retrievedAt': '2026-12-18T18:40:21+07:00',
                    'sha256': '9553e240b82f0995798c8989b3693a53ae6cd32d549fbfb8d4df980394e05285'}
CONDO_PAGES_LEFT_OUT = {'beforeAct': 6, 'noDate': 11}  # of the pages read on 18 Dec 2026: dated before the Act, and without a date
# One registration is one distinct (condominium name, province code, registration date, registration number): the author's
# judgement of what the department's lists print. A registration number starts again at each land office, so two
# condominiums of one province can share a number and a date and differ in name; the spelling of the district is not part
# of the key, because the lists write it differently from month to month. A registration printed in a second list counts
# once, in its first: six rows (the research list marks five of them; the sixth, no. 5/2568 of Bangkok of 9 Jul 2025 with
# 254 homes, is printed in the lists of August and of September 2025).
# The monthly lists read on 25 Dec 2026: rows, rows that print a registration again, registrations, those by the year of
# their date (the newest year is open and not published as a year), and the homes in all of them.
CONDO_LIST_ACCEPT = {'rows': 391, 'repeated': 6, 'marked': 5, 'registrations': 385, 'years': {'2024': 148, '2025': 128}, 'open': {'2026': 84}, 'units': 150534,
                     'months': ['2024-01', '2026-11']}
TH_MONTH = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']


def has_snapshot(name):
    record = SRC / 'sources-read.json'
    return record.exists() and any(r['file'] == f'{name}.csv.gz' for r in json.loads(record.read_text('utf-8'))['reads']) and (SRC / f'{name}.csv.gz').exists()


def condo_pages(codes):
    """1980–2023: one row per condominium on the department's page for it (research tab 16 of the condominium sheet),
    counted in the year of its registration date. A registration whose page names no province counts in the country
    only; a date before the Condominium Act is left out. Read from the snapshot where it is kept, else from the
    published file; either way the series must be the one published on 18 Dec 2026 (CONDO_PAGES_SHA)."""
    problems = []
    if has_snapshot('dolcondo16'):
        code_of = province_codes()
        rows, rec = snapshot('dolcondo16')
        if rec['csvSha256'] != CONDO_PAGES_READ['sha256']:
            problems.append('dolcondo16: not the snapshot of 18 Dec 2026')
        reg = [r for r in rows if r['measure'] == 'condominium_registration']
        if len({r['place_key'] for r in reg}) != len(reg):
            problems.append('dolcondo16: a condominium twice')
        dated, before = [], 0
        for r in reg:
            if r['value_status'] != 'measured':
                continue
            d = r['period']
            if not (len(d) == 10 and d[4] == d[7] == '-' and (d[:4] + d[5:7] + d[8:]).isdigit()):
                problems.append(f'dolcondo16: registration date {d!r}')
                continue
            if int(d[:4]) < CONDO_ACT_YEAR:
                before += 1
                continue
            c = code_of.get(r['province_code']) if r['province_code'] else None
            if r['province_code'] and not c:
                problems.append(f"dolcondo16: unknown province code {r['province_code']}")
                continue
            dated.append((d, c))
        th_n, by_area = {}, {}
        for d, c in dated:
            th_n[d[:4]] = th_n.get(d[:4], 0) + 1
            if c:
                by_area[(c, d[:4])] = by_area.get((c, d[:4]), 0) + 1
        got = {'registrations': len(reg), 'dated': len(dated) + before, 'beforeAct': before, 'TH': {y: th_n.get(y, 0) for y in CONDO_ACCEPT['TH']}}
        if got != CONDO_ACCEPT:
            problems.append(f'condo: the acceptance figures moved {got}')
        years = [str(y) for y in range(int(min(d for d, _ in dated)[:4]), int(CONDO_SPLIT))]
        first = {'TH': [point(y, th_n.get(y, 0)) for y in years], **{c: [point(y, by_area.get((c, y), 0)) for y in years] for c in codes}}
    else:
        published = json.loads((OUT / 'condo-registrations.json').read_text('utf-8'))
        first = {a: [p for p in pts if p[0] < CONDO_SPLIT] for a, pts in published['areas'].items()}
    if sha(json.dumps(first, ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode('utf-8')) != CONDO_PAGES_SHA or sorted(first) != sorted(['TH', *codes]):
        problems.append('condo: the years before 2024 differ from the series published on 18 Dec 2026')
    return first, problems


def condo_files(codes, boundary):
    """Condominiums registered with the Department of Lands, by province and in the country (at the owner's request,
    18 Dec 2026; the monthly reports added 25 Dec 2026).

    condo-registrations.json              by year. To 2023 from the department's page for each condominium (condo_pages);
                                          from 2024 from the department's monthly registration reports, by the date of
                                          each registration: another source and another definition, so a second segment
                                          that is never joined to the first. The year of the latest registration read
                                          is not complete: not_yet.
    condo-registrations-month.json        condominiums in each monthly report, January 2024 – November 2026, by the
                                          month of the report (most registrations stand in the report of their own or of
                                          the next month, some a year later), never by the month of registration.
    condo-registrations-month-units.json  the homes (ห้องชุด) of those condominiums, the same months.
    A registration printed in a second list counts once, in its first (the key above CONDO_LIST_ACCEPT). Every report
    month must equal the department's own printed totals (rows and homes, the second snapshot). A province without a
    registration in a period is a measured 0: the reports cover the whole country."""
    code_of = province_codes()
    files = {}
    first, problems = condo_pages(codes)
    rows, rec = snapshot('dolcondoreg')
    months_rows, months_rec = snapshot('dolcondomonths')
    key = lambda r: (' '.join(r['condo_name'].split()), r['province_code'], r['registered_on'], r['registration_no'])
    earliest = {}
    for r in sorted(rows, key=lambda r: r['report_month']):
        earliest.setdefault(key(r), r)
    once = [r for r in rows if earliest[key(r)] is r]
    again = [r for r in rows if earliest[key(r)] is not r]
    marked = [r for r in rows if 'รายงานซ้ำกับเดือน' in r['note']]
    if any(r not in again for r in marked):
        problems.append('condo: a row is marked as a repeat but no earlier list prints its registration')
    if any(r['units'] != earliest[key(r)]['units'] or r['report_month'] == earliest[key(r)]['report_month'] for r in again):
        problems.append('condo: a registration is printed twice with different homes, or twice in one list')
    listed = {}
    for r in rows:
        d = r['registered_on']
        if r['value_status'] != 'measured' or not (len(d) == 10 and d[4] == d[7] == '-' and (d[:4] + d[5:7] + d[8:]).isdigit()) or not r['units'].isdigit() or r['province_code'] not in code_of:
            problems.append(f"condo: a row of {r['report_month']} cannot be read ({r['registration_no']})")
            continue
        n = listed.setdefault(r['report_month'], [0, 0])
        n[0], n[1] = n[0] + 1, n[1] + int(r['units'])
    printed = {m['report_month']: m for m in months_rows}
    for m, (n, units) in sorted(listed.items()):
        p = printed.get(m)
        if not p or p['check'] != 'match' or [int(p['listed_rows']), int(p['listed_units']), int(p['printed_units']), int(p['bangkok_count'] or 0) + int(p['region_count'] or 0)] != [n, units, units, n]:
            problems.append(f'condo: the list of {m} differs from the totals the department prints')
    months = months_between(*CONDO_LIST_ACCEPT['months'])
    by_year, by_month, homes = {}, {}, {}
    for r in once:
        c, y, m = code_of.get(r['province_code']), r['registered_on'][:4], r['report_month']
        for a in ('TH', c):
            by_year[(a, y)] = by_year.get((a, y), 0) + 1
            by_month[(a, m)] = by_month.get((a, m), 0) + 1
            homes[(a, m)] = homes.get((a, m), 0) + int(r['units'])
    last = max(r['registered_on'] for r in once)
    early = sum(1 for r in once if r['registered_on'][:4] < CONDO_SPLIT)
    got = {'rows': len(rows), 'repeated': len(again), 'marked': len(marked), 'registrations': len(once), 'years': {y: by_year.get(('TH', y), 0) for y in CONDO_LIST_ACCEPT['years']},
           'open': {y: by_year.get(('TH', y), 0) for y in CONDO_LIST_ACCEPT['open']}, 'units': sum(int(r['units']) for r in once), 'months': [min(listed), max(listed)]}
    if got != CONDO_LIST_ACCEPT or sorted(listed) != months:
        problems.append(f'condo: the acceptance figures of the monthly reports moved {got}')
    if problems:
        return files, problems
    open_year = last[:4] if last[5:] != '12-31' else None
    years2 = [str(y) for y in range(int(CONDO_SPLIT), int(last[:4]) + 1)]
    years = [p[0] for p in first['TH']] + years2
    unnamed = sum(p[1] for p in first['TH']) - sum(p[1] for c in codes for p in first[c])

    def yearly(a):
        return first[a] + [[y, None, 'not_yet'] if y == open_year else point(y, by_year.get((a, y), 0)) for y in years2]
    rights = 'หน้าเผยแพร่สาธารณะของกรมที่ดิน อ้างแหล่งทุกครั้ง · ชีตวิจัยไม่ได้บันทึกสัญญาอนุญาตแยก'
    list_file = f"{rec['workbook']} · แท็บ {rec['tab']} · สำเนา CSV {len(rec['columns'])} คอลัมน์ {rec['rows']:,} แถว"
    reads = [{'file': list_file, 'retrievedAt': rec['exportSavedAt'], 'sha256': rec['csvSha256']},
             {'file': f"{months_rec['workbook']} · แท็บ {months_rec['tab']} · สำเนา CSV {len(months_rec['columns'])} คอลัมน์ {months_rec['rows']:,} แถว", 'retrievedAt': months_rec['exportSavedAt'], 'sha256': months_rec['csvSha256']}]
    source = {'name': 'กรมที่ดิน · รายงานการจดทะเบียนอาคารชุดรายเดือน (กรุงเทพมหานครและภูมิภาค)',
              'nameEn': 'Department of Lands · monthly condominium registration reports (Bangkok and the provinces)', 'url': CONDO_LIST_URL, 'file': list_file, 'retrievedAt': rec['exportSavedAt'], 'sha256': rec['csvSha256'],
              'rights': rights, 'reads': reads}
    day = f'{int(last[8:])} {TH_MONTH[int(last[5:7]) - 1]} {int(last[:4]) + 543}'
    same = 'รายการเดียวกันคือชื่ออาคารชุด จังหวัด วันจดทะเบียน และเลขทะเบียนตรงกัน ไม่ดูตัวสะกดของอำเภอหรือเขต'
    notes = ['ถึงปี 2566 นับจากหน้าข้อมูลอาคารชุดรายแห่งบนเว็บกรมที่ดิน หนึ่งรายการต่อการจดทะเบียนอาคารชุดหนึ่งครั้ง ตามวันจดทะเบียน ไม่ใช่จำนวนห้องชุดหรือโครงการที่เปิดขาย',
             'ตั้งแต่ปี 2567 นับจากรายงานการจดทะเบียนอาคารชุดรายเดือนของกรมที่ดิน ตามวันจดทะเบียนของแต่ละรายการ เป็นคนละแหล่งกับช่วงก่อนหน้า จึงไม่ต่อเป็นเส้นเดียวกัน',
             'รายการถึงปี 2566 คืออาคารชุดที่หน้าเว็บของกรมที่ดินแสดงอยู่ อาคารชุดที่เลิกไปแล้วอาจไม่อยู่ในรายการ',
             f'ถึงปี 2566 มี {unnamed:,} รายการที่ต้นทางไม่ระบุจังหวัด นับในยอดประเทศเท่านั้น ยอดประเทศช่วงนั้นจึงมากกว่าผลรวมรายจังหวัด',
             f"ในการอ่านหน้าอาคารชุดรายแห่ง {CONDO_PAGES_LEFT_OUT['beforeAct']:,} รายการลงวันจดทะเบียนก่อนมีพระราชบัญญัติอาคารชุด พ.ศ. 2522 และ {CONDO_PAGES_LEFT_OUT['noDate']:,} รายการต้นทางไม่แสดงวันจดทะเบียน ไม่นับทั้งสองกลุ่ม",
             f"รายงานรายเดือนที่อ่านคือ ม.ค. 2567 – พ.ย. 2569 รวม {len(rows):,} รายการ · {len(again):,} รายการที่พิมพ์ซ้ำในรายงานเดือนถัดมานับครั้งเดียว ({same}) · {early:,} รายการในรายงานจดทะเบียนก่อนปี 2567 ไม่นับในช่วงนี้"]
    if open_year:
        notes.append(f'วันจดทะเบียนล่าสุดที่อ่านได้คือ {day} ปี {int(open_year) + 543} จึงยังไม่ครบปีและยังไม่แสดงตัวเลข · รายการที่กรมที่ดินรายงานล่าช้าอาจทำให้ยอดปี {int(open_year) + 542} เพิ่มได้อีก')
    files['condo-registrations.json'] = dump({
        'schema': SCHEMA,
        'measure': {'id': 'condo-registrations', 'th': 'อาคารชุดจดทะเบียนใหม่', 'en': 'Condominiums registered', 'unit': 'แห่ง', 'unitEn': 'condominiums',
                    'denominator': None, 'kind': 'S1', 'additive': True},
        'source': {**source, 'name': 'กรมที่ดิน · ข้อมูลอาคารชุดรายแห่ง (ถึงปี 2566) และรายงานการจดทะเบียนอาคารชุดรายเดือน (ตั้งแต่ปี 2567)',
                   'nameEn': 'Department of Lands · the page for each condominium (to 2023) and the monthly condominium registration reports (from 2024)', 'url': CONDO_URL,
                   'reads': [CONDO_PAGES_READ, *reads]},
        'time': {'mode': 'YEAR', 'grain': 'year', 'start': years[0], 'end': years[-1], 'preliminaryFrom': None, 'calendar': 'gregorian'},
        'boundary': boundary,
        'segments': [{'id': 'dol-condominium-pages', 'from': years[0], 'to': str(int(CONDO_SPLIT) - 1),
                      'definition': 'อาคารชุดที่จดทะเบียนกับกรมที่ดินในปีนั้น ตามวันจดทะเบียนในหน้าข้อมูลอาคารชุดรายแห่งของกรมที่ดิน และจังหวัดที่หน้านั้นระบุ',
                      'definitionEn': 'Condominiums registered with the Department of Lands that year, by the registration date and the province on the department’s page for each condominium'},
                     {'id': 'dol-monthly-registration-reports', 'from': CONDO_SPLIT, 'to': years[-1],
                      'definition': 'อาคารชุดในรายงานการจดทะเบียนอาคารชุดรายเดือนของกรมที่ดิน นับในปีของวันจดทะเบียน รายการที่พิมพ์ซ้ำนับครั้งเดียว',
                      'definitionEn': 'Condominiums in the Department of Lands’ monthly registration reports, counted in the year of their registration date; a registration printed twice counts once'}],
        'areas': {a: yearly(a) for a in ['TH', *codes]},
        'parents': {c: 'TH' for c in codes},
        'display': {'chart': 'bars', 'transform': 'none', 'scale': SERIES, 'question': 'อาคารชุดจดทะเบียนใหม่ในจังหวัดนี้มากขึ้นหรือน้อยลง',
                    'questionEn': 'Are more or fewer condominiums registered in this province than before', 'table': True},
        'direction': YEARLY,
        'notes': notes,
    })
    month_notes = ['นับตามเดือนของรายงานการจดทะเบียนอาคารชุดที่กรมที่ดินเผยแพร่ ไม่ใช่เดือนที่จดทะเบียน: รายการส่วนใหญ่อยู่ในรายงานของเดือนที่จดทะเบียนหรือเดือนถัดไป บางรายการช้ากว่านั้นเกินหนึ่งปี',
                   f'{len(again):,} รายการที่พิมพ์ซ้ำในรายงานเดือนถัดมานับเฉพาะเดือนแรกที่รายงาน ({same}) ยอดของเดือนที่มีรายการซ้ำจึงน้อยกว่ายอดที่กรมที่ดินพิมพ์ไว้',
                   'จังหวัดที่ไม่มีรายการในเดือนใด คือไม่มีอาคารชุดของจังหวัดนั้นในรายงานเดือนนั้น (ศูนย์ที่วัดได้) เพราะรายงานครอบคลุมทั้งกรุงเทพมหานครและภูมิภาค',
                   f'ทุกเดือนตรวจกับยอดที่กรมที่ดินพิมพ์ไว้ท้ายรายงาน ทั้งจำนวนรายการและจำนวนห้องชุด ตรงกันทั้ง {len(months)} เดือน']
    boundary_note = {**boundary}
    for name, mid, th, en, unit, unit_en, get, definition, definition_en, question, question_en, more in (
            ('condo-registrations-month.json', 'condo-registrations-month', 'อาคารชุดในรายงานจดทะเบียนรายเดือน', 'Condominiums in the monthly registration reports', 'แห่ง', 'condominiums', by_month,
             'อาคารชุดในรายงานการจดทะเบียนอาคารชุดของกรมที่ดินประจำเดือนนั้น นับตามเดือนของรายงาน รายการที่รายงานซ้ำนับครั้งเดียวในเดือนแรก',
             'Condominiums in the Department of Lands’ registration report of that month, counted by the month of the report; a registration reported twice counts once, in its first report',
             'อาคารชุดที่กรมที่ดินรายงานการจดทะเบียนในจังหวัดนี้แต่ละเดือนมากหรือน้อยกว่าปีก่อน', 'Are more or fewer condominiums in the department’s monthly reports for this province than the year before', []),
            ('condo-registrations-month-units.json', 'condo-registrations-month-units', 'ห้องชุดในอาคารชุดที่จดทะเบียน รายเดือน', 'Homes in the condominiums registered, by month', 'ห้อง', 'homes', homes,
             'จำนวนห้องชุดของอาคารชุดในรายงานการจดทะเบียนอาคารชุดของกรมที่ดินประจำเดือนนั้น ตามที่จดทะเบียน นับตามเดือนของรายงาน',
             'Homes of the condominiums in the Department of Lands’ registration report of that month, as registered, counted by the month of the report',
             'ห้องชุดในอาคารชุดที่กรมที่ดินรายงานการจดทะเบียนในจังหวัดนี้แต่ละเดือนมากหรือน้อยกว่าปีก่อน', 'Are more or fewer homes in the condominiums of the department’s monthly reports for this province than the year before',
             ['ห้องชุดคือจำนวนห้องที่จดทะเบียนในอาคารชุดนั้น ไม่ใช่ห้องที่ขายหรือโอนแล้ว และไม่ใช่ห้องที่เปิดขาย'])):
        files[name] = dump({
            'schema': SCHEMA,
            'measure': {'id': mid, 'th': th, 'en': en, 'unit': unit, 'unitEn': unit_en, 'denominator': None, 'kind': 'S1', 'additive': True},
            'source': source,
            'time': {'mode': 'MONTH', 'grain': 'month', 'start': months[0], 'end': months[-1], 'preliminaryFrom': None, 'calendar': 'gregorian'},
            'boundary': boundary_note,
            'segments': [{'id': 'dol-monthly-registration-reports', 'from': months[0], 'to': months[-1], 'definition': definition, 'definitionEn': definition_en}],
            'areas': {a: [point(m, get.get((a, m), 0)) for m in months] for a in ['TH', *codes]},
            'parents': {c: 'TH' for c in codes},
            'display': {'chart': 'bars', 'transform': 'none', 'scale': SERIES, 'question': question, 'questionEn': question_en, 'table': True},
            'direction': MONTHLY,
            'notes': month_notes[:1] + more + month_notes[1:],
        })
    return files, problems


HOUSEHOLD = ROOT / 'scripts/market/household.json'  # the survey figures as scripts/market/read-household.py reads them from the research export


def household_files(codes, boundary):
    """Average monthly income and (0.17.0) spending per household by province and for the country, the five rounds 2017–2025 of
    the National Statistical Office's Household Socio-Economic Survey (research tab 35 of the province sheet, 25 Dec 2026). The
    survey asks income every second year: a year without a round has no point, and none is filled in; spending is read for the
    same rounds, so the two stand side by side. A sample survey: a small province moves a lot between rounds, so the files give
    no direction of their own (rule none); read the latest round against the one before and against the first. Shared context:
    the market packs (data/market) name the income file."""
    h = json.loads(HOUSEHOLD.read_text('utf-8'))
    problems = []
    rounds = sorted(h['income'], key=int)
    for word, key in (('income', 'income'), ('spending', 'expense')):
        for r in rounds:
            if sorted(h[key].get(r, {})) != sorted(['TH', *codes]) or any(not isinstance(v, int) or v <= 0 for v in h[key][r].values()):
                problems.append(f'household {word}: round {r} does not hold the country and the 77 provinces')
    if rounds != ['2560', '2562', '2564', '2566', '2568'] or [h['income'][r]['TH'] for r in ('2566', '2568') if r in h['income']] != [29030, 28308]:
        problems.append('household income: the rounds or the country figures of 2566 and 2568 (29,030 and 28,308 baht) moved')
    if [h['expense'][r]['TH'] for r in ('2566', '2568') if r in h['expense']] != [23695, 22420]:
        problems.append('household spending: the country figures of 2566 and 2568 (23,695 and 22,420 baht) moved')
    if problems:
        return {}, problems
    years = [str(int(r) - 543) for r in rounds]
    tab = h['export']['tabs'][0]

    def one(key, measure, name, name_en, definition, definition_en, question, question_en, notes):
        return dump({
            'schema': SCHEMA,
            'measure': {**measure, 'unit': 'บาทต่อเดือน', 'unitEn': 'baht a month', 'denominator': 'ครัวเรือน', 'kind': 'S1', 'additive': False, 'stock': True},
            'source': {'name': f"{h['source']['th']} · {name} (ชีตวิจัย Administrative area แท็บ {tab})", 'nameEn': f"{h['source']['en']} · {name_en}", 'url': h['source']['tables']['income'],
                       'file': f"ชีตวิจัย Administrative area · แท็บ {tab} · อ่านด้วย scripts/market/read-household.py", 'retrievedAt': h['export']['savedAt'], 'sha256': h['export']['sha256'],
                       'rights': 'ตารางเผยแพร่สาธารณะของสำนักงานสถิติแห่งชาติ อ้างแหล่งทุกครั้ง'},
            'time': {'mode': 'YEAR', 'grain': 'year', 'start': years[0], 'end': years[-1], 'preliminaryFrom': None, 'calendar': 'gregorian'},
            'boundary': boundary,
            'segments': [{'id': 'nso-ses', 'from': years[0], 'to': years[-1], 'definition': definition, 'definitionEn': definition_en}],
            'areas': {a: [point(str(int(r) - 543), h[key][r][a]) for r in rounds] for a in ['TH', *codes]},
            'parents': {c: 'TH' for c in codes},
            'display': {'chart': 'bars', 'transform': 'none', 'scale': SERIES, 'question': question, 'questionEn': question_en, 'table': True},
            'direction': {'rule': 'none', 'flatPct': 2},
            'notes': notes,
        })
    price = 'ตัวเลขตามราคาของปีที่สำรวจ ไม่ได้ปรับเงินเฟ้อ · ยอดประเทศเป็นค่าเฉลี่ยของการสำรวจเอง ไม่ใช่ค่าเฉลี่ยของ 77 จังหวัด'
    small = 'จังหวัดเล็กมีตัวอย่างน้อย ค่าจึงแกว่งได้มากระหว่างรอบ การเปลี่ยนแปลงรอบเดียวยังไม่ใช่แนวโน้ม ให้อ่านรอบล่าสุดเทียบกับรอบก่อนหน้าและรอบแรก'
    return {
        'household-income.json': one('income', {'id': 'household-income', 'th': 'รายได้เฉลี่ยต่อเดือนของครัวเรือน', 'en': 'Average monthly household income'},
            'รายได้เฉลี่ยต่อเดือนต่อครัวเรือน รายจังหวัด', 'average monthly income per household by province',
            'รายได้ทั้งสิ้นเฉลี่ยต่อเดือนต่อครัวเรือน จากการสำรวจภาวะเศรษฐกิจและสังคมของครัวเรือน สำรวจรายได้ทุกสองปี',
            'Average total monthly income per household, Household Socio-Economic Survey; income is asked every second year',
            'ครัวเรือนในจังหวัดนี้มีรายได้เฉลี่ยมากขึ้นหรือน้อยลง', 'Is the average household income in this province higher or lower than before',
            ['ค่าประมาณจากการสำรวจตัวอย่าง สำรวจรายได้ทุกสองปี ปีที่ไม่มีการสำรวจไม่มีตัวเลขและไม่เติมค่า', small,
             'เป็นค่าเฉลี่ยของครัวเรือนทั้งจังหวัด ไม่ใช่รายได้ของคนในอำเภอหรือตำบลใดโดยเฉพาะ และไม่ใช่กำลังซื้อของลูกค้าร้านใดร้านหนึ่ง', price]),
        'household-spending.json': one('expense', {'id': 'household-spending', 'th': 'รายจ่ายเฉลี่ยต่อเดือนของครัวเรือน', 'en': 'Average monthly household spending'},
            'ค่าใช้จ่ายเฉลี่ยต่อเดือนต่อครัวเรือน รายจังหวัด', 'average monthly expenditure per household by province',
            'ค่าใช้จ่ายทั้งสิ้นเฉลี่ยต่อเดือนต่อครัวเรือน จากการสำรวจภาวะเศรษฐกิจและสังคมของครัวเรือน รวมค่าเช่าที่คิดเทียบให้บ้านของตนเอง และรายจ่ายที่ไม่ใช่การอุปโภคบริโภค เช่น ภาษี เงินที่ให้คนนอกครัวเรือน และดอกเบี้ย',
            'Average total monthly expenditure per household, Household Socio-Economic Survey, with the rent an owned home would cost and non-consumption expenses such as taxes, money given outside the household and interest',
            'ครัวเรือนในจังหวัดนี้ใช้จ่ายเฉลี่ยมากขึ้นหรือน้อยลง', 'Do households in this province spend more or less on average than before',
            ['ค่าประมาณจากการสำรวจตัวอย่าง อ่านเฉพาะรอบที่สำรวจรายได้ด้วย (ทุกสองปี) เพื่อวางคู่กันได้', small,
             'เป็นรายจ่ายของครัวเรือนที่อยู่ในจังหวัด ไม่ใช่ยอดขายของร้านในจังหวัด และไม่แยกหมวดระดับจังหวัด', price]),
    }, problems


def sources_receipts():
    """The read record of the snapshots, for data/trend/sources-receipts.json: what was read, when, and its SHA-256.
    A snapshot that is not in .cache/sources keeps the receipt already published, so that the files of one source can
    be rebuilt where only its snapshots are kept (--only condo)."""
    path = OUT / 'sources-receipts.json'
    reads = {r['file']: r for r in json.loads(path.read_text('utf-8'))['reads']} if path.exists() else {}
    record = json.loads((SRC / 'sources-read.json').read_text('utf-8'))
    for rec in record['reads']:
        rows, _ = snapshot(rec['file'].removesuffix('.csv.gz'))
        fetched = sorted({r['fetched_at_ict'] for r in rows if r.get('fetched_at_ict')})
        reads[rec['file']] = {**{k: rec[k] for k in ('file', 'workbook', 'workbookModified', 'exportSavedAt', 'tab', 'columns', 'rows', 'csvBytes', 'csvSha256')},
                              'sourceReadFrom': fetched[0] if fetched else None, 'sourceReadTo': fetched[-1] if fetched else None}
    return dump({'schema': 'citymeter-trend-sources/1',
                 'note': 'CSV snapshots of the research tabs the TS-66 files read (kept out of the repository in .cache/sources); sourceReadFrom/To is when the research team read the public sources',
                 'reads': list(reads.values())})


def git_time(path):
    out = subprocess.run(['git', '-C', str(ROOT), 'log', '-1', '--format=%H %cI', '--', str(path.relative_to(ROOT))], capture_output=True, text=True, check=True).stdout.split()
    if len(out) != 2:
        raise SystemExit(f'{path.name} is not committed')
    commit, when = out
    return commit, dt.datetime.fromisoformat(when).astimezone(ICT).isoformat(timespec='seconds')


def revenue_file(prov, codes, src, digest, boundary):
    """Revenue of the local governments in a province by fiscal year, Bangkok outside the source. Years to 2024 were read through
    CityMETER production; from 2025 a year is added from the department's own document (scripts/add-local-revenue.py)."""
    years = sorted({y for c in codes for y in (prov[c]['laoIncome'].get('years') or {})})

    def rev(c, y):
        if prov[c]['laoIncome'].get('status') == 'outside_source_scope':
            return [y, None, 'out_of_scope']
        v = (prov[c]['laoIncome'].get('years') or {}).get(y)
        return point(y, v['total']) if v and v.get('total') is not None else [y, None, 'no_data']
    revenue = {
        'schema': SCHEMA,
        'measure': {'id': 'local-revenue', 'th': 'รายได้ อปท. ในจังหวัด', 'en': 'Revenue of the local governments in the province', 'unit': 'ล้านบาท', 'unitEn': 'million baht', 'denominator': None, 'kind': 'S1', 'additive': True},
'source': {'name': 'กรมส่งเสริมการปกครองท้องถิ่น · รายได้ อปท. ในจังหวัด ไม่รวม อบจ. (ปีงบ 2560–2567 ผ่าน CityMETER production · ปีงบ 2568 จากเอกสารของกรมฯ · ชีตวิจัย Administrative area แท็บ 18_PROVINCE_ANNUAL)',
                   'nameEn': 'Department of Local Administration · revenue of the local governments in the province, without the provincial organisation', 'url': src['url'],
                   'file': 'montri-th/administrativearea:data/provinces-data.json', 'retrievedAt': src['readAt'], 'sha256': digest, 'rights': src['rights']},
        'time': {'mode': 'YEAR', 'grain': 'year', 'start': years[0], 'end': years[-1], 'preliminaryFrom': None, 'calendar': 'fiscal-th'},
        'boundary': boundary,
        'segments': [{'id': 'dla', 'from': years[0], 'to': years[-1], 'definition': 'รายได้รวมของ อปท. ที่อยู่ในฐานของจังหวัด (รายได้จัดเก็บเอง ภาษีจัดสรร และเงินอุดหนุน) ตามปีงบประมาณ ต.ค.–ก.ย.'}],
        'areas': {c: [rev(c, y) for y in years] for c in codes},
        'display': {'chart': 'bars', 'transform': 'none', 'scale': SERIES, 'question': 'รายได้ของท้องถิ่นในจังหวัดนี้เพิ่มหรือลดอย่างไรในแต่ละปีงบประมาณ',
                    'questionEn': 'How has the local governments’ revenue in this province changed by fiscal year', 'table': True},
        'direction': YEARLY,
        'notes': ['ปีงบประมาณไทย (ต.ค.–ก.ย.) ปีในไฟล์เป็น ค.ศ. ของปีที่สิ้นสุด',
                  'กรุงเทพมหานครไม่อยู่ในขอบเขตแหล่ง (out_of_scope) จึงไม่มียอดประเทศ',
                  'รวมเฉพาะ อปท. ที่อยู่ในฐานของแหล่ง'],
    }
    return {'local-revenue.json': dump(revenue)}


def province_files():
    path = ROOT / 'data/provinces-data.json'
    body = path.read_bytes()
    data = json.loads(body)
    commit, when = git_time(path)
    meta, prov = data['metadata'], data['provinces']
    codes = sorted(prov)
    src = meta['sources']

    def source(key, name):
        return {'name': name, 'file': f'montri-th/administrativearea@{commit[:12]}:data/provinces-data.json', 'retrievedAt': when, 'sha256': sha(body),
                'rights': src[key]['rights']}
    boundary = {'level': 'province', 'version': 'CityMETER production base · 77 จังหวัด'}
    problems, files = [], {}

    # visitors: 77 provinces, never summed into a national count of people (TS-66: from January 2022, and by year)
    more, visitors, bad = visitor_files(prov, codes, source('mots_visitors_province_month', 'x'), boundary)
    files.update(more)
    problems += bad

    # new vehicles: the country is the sum of the provinces (the file of thai-auto-data reconciles with the national table)
    cm = [p for p, _ in prov[codes[0]]['monthly']['cars']]
    cars = {c: dict(prov[c]['monthly']['cars']) for c in codes}
    if any(list(cars[c]) != cm for c in codes):
        problems.append('vehicles: months differ between provinces')
    th_cars = {p: sum(cars[c][p] for c in codes) for p in cm}
    vehicles = {
        'schema': SCHEMA,
        'measure': {'id': 'vehicles-new', 'th': 'รถจดทะเบียนใหม่ รย.1–3', 'en': 'New vehicle registrations, types 1–3', 'unit': 'คัน', 'unitEn': 'vehicles', 'denominator': None, 'kind': 'S1', 'additive': True},
        'source': source('dlt_ry1_ry2_ry3_province_month', 'กรมการขนส่งทางบก ผ่าน thai-auto-data (ชีตวิจัย Administrative area แท็บ 16_PROVINCE_MONTHLY)'),
        'time': {'mode': 'MONTH', 'grain': 'month', 'start': cm[0], 'end': cm[-1], 'preliminaryFrom': None, 'calendar': 'gregorian'},
        'boundary': boundary,
        'segments': [{'id': 'ry1-3', 'from': cm[0], 'to': cm[-1], 'definition': 'รถจดทะเบียนใหม่ประเภท รย.1 รย.2 และ รย.3 รวมกัน ตามจังหวัดที่จดทะเบียน'}],
        'areas': {'TH': [point(p, th_cars[p]) for p in cm], **{c: [point(p, cars[c][p]) for p in cm] for c in codes}},
        'parents': {c: 'TH' for c in codes},
        'display': {'chart': 'bars', 'transform': 'none', 'scale': SERIES, 'question': 'รถใหม่ที่จดทะเบียนในจังหวัดนี้แต่ละเดือนมากหรือน้อยกว่าปีก่อน',
                    'questionEn': 'Are more new vehicles registered here each month than the year before', 'table': True},
        'direction': MONTHLY,
        'notes': ['นับตามจังหวัดที่จดทะเบียน ไม่ใช่ที่ใช้รถ',
                  'ต้นทางไม่มีระเบียนของบางประเภทรถในบางเดือน 1,316 ช่องจาก 77 จังหวัด × 70 เดือน × 3 ประเภท ยอดรวมนับเฉพาะประเภทที่มีระเบียน'],
    }
    files['vehicles-new.json'] = dump(vehicles)
    more, bad = vehicle_type_files(cars, codes, boundary)
    files.update(more)
    problems += bad
    more, bad = company_files(codes, boundary)
    files.update(more)
    problems += bad
    more, bad = context_files(codes, boundary)
    files.update(more)
    problems += bad
    more, bad = health_files(codes, boundary)
    files.update(more)
    problems += bad
    more, bad = health_latest_file(codes)
    files.update(more)
    problems += bad
    more, bad = condo_files(codes, boundary)
    files.update(more)
    problems += bad
    more, bad = household_files(codes, boundary)
    files.update(more)
    problems += bad
    files['sources-receipts.json'] = sources_receipts()

    files.update(revenue_file(prov, codes, src['lao_income_province_fy'], sha(body), boundary))

    # the cards print the same figures the files hold
    for c in codes:
        v, cr, li = prov[c]['visitors'], prov[c]['cars'], prov[c]['laoIncome']
        months = dict(prov[c]['monthly']['visitors'])
        if sum(list(months.values())[-12:]) != v['twelve'] or sum(list(months.values())[-24:-12]) != v['twelvePrev']:
            problems.append(f'{c}: 12-month visitors on the card ≠ the file')
        if cars[c]['2026-10'] != cr['oct2026'] or sum(cars[c][f'2026-{m:02d}'] for m in range(1, 11)) != cr['janOct2026']:
            problems.append(f'{c}: vehicles on the card ≠ the file')
        if li.get('latestYear') and (li['latestYear'] != max(li['years']) or li['years'][li['latestYear']]['total'] != li['latestMillion']):
            problems.append(f'{c}: the latest revenue on the card ≠ the file')
    if visitors['areas']['BKK'][-1][1] != 5070255 or sum(p[1] for p in visitors['areas']['BKK'][-12:]) != 57287071:
        problems.append('acceptance: Bangkok visitors (October 2026 5,070,255 · 12 months 57,287,071)')
    return files, problems


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--fetch', action='store_true')
    ap.add_argument('--check', action='store_true')
    ap.add_argument('--raw', type=Path, default=RAW)
    ap.add_argument('--crosswalk', type=Path, default=ROOT.parent / 'CityMETER/.cache/crosswalk')
    ap.add_argument('--only', choices=['condo', 'household', 'revenue'], help='build only the files of one source (revenue: local-government revenue, from data/provinces-data.json; condo: the condominium registrations, from their two snapshots; household: household income, from scripts/market/household.json)')
    a = ap.parse_args()
    if a.only:
        codes = sorted(json.loads((ROOT / 'data/provinces-data.json').read_text('utf-8'))['provinces'])
        boundary = {'level': 'province', 'version': 'CityMETER production base · 77 จังหวัด'}
        if a.only == 'revenue':
            text = (ROOT / 'data/provinces-data.json').read_bytes()
            doc = json.loads(text)
            files, problems = revenue_file(doc['provinces'], codes, doc['metadata']['sources']['lao_income_province_fy'], sha(text), boundary), []
        else:
            files, problems = condo_files(codes, boundary) if a.only == 'condo' else household_files(codes, boundary)
        for p in problems[:40]:
            print('PROBLEM', p)
        if problems:
            raise SystemExit(f'{len(problems)} problems; nothing written')
        if a.only == 'condo':
            files['sources-receipts.json'] = sources_receipts()
        if a.check:
            bad = [n for n, text in files.items() if not (OUT / n).exists() or (OUT / n).read_text('utf-8') != text]
            if bad:
                raise SystemExit(f'differs from the committed files: {bad}')
            print(f'OK: {len(files)} files rebuilt byte for byte')
            return
        for n, text in files.items():
            (OUT / n).write_text(text, 'utf-8')
        print(f'{len(files)} files · ' + ' · '.join(f'{n} {len(t.encode("utf-8")):,}' for n, t in files.items()))
        return
    if a.fetch:
        base = os.environ.get('CITYMETER_API_BASE')
        if not base:
            raise SystemExit('set CITYMETER_API_BASE to the production API base')
        a.raw.mkdir(parents=True, exist_ok=True)
        provinces = json.loads((a.crosswalk / 'P.json').read_text('utf-8'))['map']
        meta = {'lv0': fetch(base, 'population/info/lv0', a.raw / 'lv0.json'), 'lv1': {}}
        for uuid, code in sorted(provinces.items(), key=lambda kv: kv[1]):
            meta['lv1'][code] = fetch(base, f'population/info/lv1/{uuid}?currentDetailType=D', a.raw / f'lv1-{code}.json')
            print(code, meta['lv1'][code]['bytes'], flush=True)
            time.sleep(0.4)
        (a.raw / '_reads.json').write_text(json.dumps(meta, indent=1) + '\n', 'utf-8')
    files, problems, districts = population(a.raw, a.crosswalk)
    more, problems2 = province_files()
    files.update(more)
    problems += problems2
    # the population card (BORA, October 2025 and 2026) prints the very values of the monthly file
    cards = json.loads((ROOT / 'data/provinces-data.json').read_text('utf-8'))['provinces']
    for code, d in cards.items():
        pts = {p: v for p, v, _ in json.loads(files[f'population-pack/{code}.json'])['docs']['population']['areas'][code]}
        for m in ('2025-10', '2026-10'):
            if pts.get(m) != d['population'].get(m):
                problems.append(f'{code}: registered population on the card ({m}) ≠ the monthly file')
    for p in problems[:40]:
        print('PROBLEM', p)
    if problems:
        raise SystemExit(f'{len(problems)} problems; nothing written')
    if districts != 928:
        raise SystemExit(f'{districts} districts placed, expected 928')
    if a.check:
        bad = [n for n, text in files.items() if not (OUT / n).exists() or (OUT / n).read_text('utf-8') != text]
        if bad:
            raise SystemExit(f'differs from the committed files: {bad[:10]}')
        print(f'OK: {len(files)} files rebuilt byte for byte · {districts} districts · sums, acceptance and the cards hold')
        return
    POP.mkdir(parents=True, exist_ok=True)
    for n, text in files.items():
        (OUT / n).write_text(text, 'utf-8')
    sizes = sorted(len(t.encode('utf-8')) for t in files.values())
    print(f'{len(files)} files · largest {sizes[-1]:,} bytes · total {sum(sizes):,} bytes')


if __name__ == '__main__':
    main()
