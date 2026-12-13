#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Administrative Area · trend files (time-series plan TS-13 and TS-12) in the citymeter-trend/1 contract.

TS-13 · monthly registered population, the shared context file set other demos read by URL:
  data/trend/population/<PROVINCE>.json               people in the register (production `tot`)
  data/trend/population/<PROVINCE>.age-0-14.json      people aged 0–14 (male + female)
  data/trend/population/<PROVINCE>.age-15-59.json     people aged 15–59
  data/trend/population/<PROVINCE>.age-60-plus.json   people aged 60 and over
  data/trend/population/<PROVINCE>.female-15-59.json  women aged 15–59 (rounds B–C of the new demos)
  data/trend/population/TH*.json                      the same five for the country alone
Each province file holds the country, the province and its districts (district → province → country), January 2013 to
the latest month production holds. One measure per file, as the contract asks; the three age groups add up to the
people with an age in the register (`ms` + `fs`), the denominator of a share, which is smaller than `tot` because `tot`
also counts non-Thai nationals, the central house register and people moving register.

TS-12 · the province series this demo already showed as sparklines, now read by the shared trend panel:
  data/trend/visitors.json       visitors per month (person-visits, MOTS), 77 provinces, no national sum
  data/trend/vehicles-new.json   new registrations of vehicle types 1–3 per month (DLT via thai-auto-data), country + 77
  data/trend/local-revenue.json  revenue of the local governments in the province per fiscal year (DLA), 76 provinces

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
import datetime as dt
import hashlib
import json
import os
import subprocess
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'data/trend'
POP = OUT / 'population'
RAW = ROOT / '.cache/population-trend'
ICT = dt.timezone(dt.timedelta(hours=7))
SCHEMA = 'citymeter-trend/1'
MAX_BYTES = 300_000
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
    for code in ['TH'] + provinces:
        receipt = meta['lv0'] if code == 'TH' else meta['lv1'][code]
        source = {'name': 'CityMETER production · population (ทะเบียนราษฎร)', 'endpoint': receipt['endpoint'] + (f'?{receipt["query"]}' if receipt.get('query') else ''),
                  'retrievedAt': receipt['retrievedAt'], 'sha256': receipt['sha256']}
        if code != 'TH':
            source['reads'] = [{'endpoint': meta['lv0']['endpoint'], 'retrievedAt': meta['lv0']['retrievedAt'], 'sha256': meta['lv0']['sha256']}]
        areas = ['TH'] if code == 'TH' else ['TH', code] + districts[code]
        parents = {} if code == 'TH' else {code: 'TH', **{d: code for d in districts[code]}}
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
            text = dump(doc)
            name = f'population/{code}{suffix}.json'
            if len(text.encode('utf-8')) > MAX_BYTES:
                problems.append(f'{name}: {len(text.encode("utf-8")):,} bytes > {MAX_BYTES:,}')
            files[name] = text
    receipts = {'schema': 'citymeter-population-trend-receipts/1', 'task': 'TS-13', 'routeHostless': True,
                'lv0': meta['lv0'], 'lv1': [{'province': c, **meta['lv1'][c]} for c in sorted(meta['lv1'])],
                'months': {'from': months[0], 'to': months[-1], 'count': len(months)},
                'areas': {'country': 1, 'provinces': len(provinces), 'districts': placed}, 'evidence': evidence,
                'incompleteMonths': incomplete, 'split': split, 'shortProvinceMonths': short, 'totalBreak': TOTAL_BREAK,
                'suppressed': {d: v for d, v in sorted(suppressed.items())}, 'shifts': shifts,
                'checks': {'districtsSumToProvince': not [p for p in problems if 'districts' in p],
                           'provincesSumToCountry': not [p for p in problems if 'provinces ≠' in p],
                           'maxFileBytes': max(len(t.encode('utf-8')) for t in files.values()),
                           'acceptance': [{'measure': m, 'area': a, 'month': p, 'value': v} for m, a, p, v in ACCEPT]}}
    files['population-receipts.json'] = json.dumps(receipts, ensure_ascii=False, indent=1) + '\n'
    return files, problems, placed


def git_time(path):
    out = subprocess.run(['git', '-C', str(ROOT), 'log', '-1', '--format=%H %cI', '--', str(path.relative_to(ROOT))], capture_output=True, text=True, check=True).stdout.split()
    if len(out) != 2:
        raise SystemExit(f'{path.name} is not committed')
    commit, when = out
    return commit, dt.datetime.fromisoformat(when).astimezone(ICT).isoformat(timespec='seconds')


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

    # visitors: 77 provinces, never summed into a national count of people
    vm = [p for p, _ in prov[codes[0]]['monthly']['visitors']]
    visitors = {
        'schema': SCHEMA,
        'measure': {'id': 'visitors', 'th': 'ผู้เยี่ยมเยือน', 'en': 'Visitors', 'unit': 'คน-ครั้ง', 'unitEn': 'visits', 'denominator': None, 'kind': 'S1', 'additive': False},
        'source': source('mots_visitors_province_month', 'กระทรวงการท่องเที่ยวและกีฬา · ผู้เยี่ยมเยือนรายจังหวัด (ชีตวิจัย Administrative area แท็บ 16_PROVINCE_MONTHLY)'),
        'time': {'mode': 'MONTH', 'grain': 'month', 'start': vm[0], 'end': vm[-1], 'preliminaryFrom': '2026-04', 'calendar': 'gregorian'},
        'boundary': boundary,
        'segments': [{'id': 'mots', 'from': vm[0], 'to': vm[-1], 'definition': 'ผู้เยี่ยมเยือนไทยและต่างชาติตามนิยามของกระทรวงการท่องเที่ยวและกีฬา นับตามจังหวัดที่ไปเยือน (คน-ครั้ง)'}],
        'areas': {c: [point(p, v) for p, v in prov[c]['monthly']['visitors']] for c in codes},
        'display': {'chart': 'season', 'transform': 'none', 'scale': SERIES, 'question': 'คนมาเยือนจังหวัดนี้ 12 เดือนล่าสุดมากหรือน้อยกว่าปีก่อน เดือนไหนคึก',
                    'questionEn': 'Did more people visit this province in the latest 12 months than the year before, and which months are busy', 'table': True},
        'direction': MONTHLY,
        'notes': ['นับเป็นคน-ครั้งตามนิยามของกระทรวง คนเดียวเที่ยวหลายจังหวัดนับซ้ำ จึงไม่รวมเป็นยอดประเทศ',
                  'เม.ย.–ต.ค. 2569 เป็นตัวเลขเบื้องต้น (P) ของกระทรวง'],
    }
    files['visitors.json'] = dump(visitors)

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

    # local-government revenue: fiscal years, Bangkok outside the source
    years = sorted({y for c in codes for y in (prov[c]['laoIncome'].get('years') or {})})

    def rev(c, y):
        if prov[c]['laoIncome'].get('status') == 'outside_source_scope':
            return [y, None, 'out_of_scope']
        v = (prov[c]['laoIncome'].get('years') or {}).get(y)
        return point(y, v['total']) if v and v.get('total') is not None else [y, None, 'no_data']
    revenue = {
        'schema': SCHEMA,
        'measure': {'id': 'local-revenue', 'th': 'รายได้ อปท. ในจังหวัด', 'en': 'Revenue of the local governments in the province', 'unit': 'ล้านบาท', 'unitEn': 'million baht', 'denominator': None, 'kind': 'S1', 'additive': True},
        'source': source('lao_income_province_fy', 'กรมส่งเสริมการปกครองท้องถิ่น ผ่าน CityMETER production · รายได้ อปท. (ชีตวิจัย Administrative area แท็บ 18_PROVINCE_ANNUAL)'),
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
    files['local-revenue.json'] = dump(revenue)

    # the cards print the same figures the files hold
    for c in codes:
        v, cr, li = prov[c]['visitors'], prov[c]['cars'], prov[c]['laoIncome']
        months = dict(prov[c]['monthly']['visitors'])
        if sum(list(months.values())[-12:]) != v['twelve'] or sum(list(months.values())[-24:-12]) != v['twelvePrev']:
            problems.append(f'{c}: 12-month visitors on the card ≠ the file')
        if cars[c]['2026-10'] != cr['oct2026'] or sum(cars[c][f'2026-{m:02d}'] for m in range(1, 11)) != cr['janOct2026']:
            problems.append(f'{c}: vehicles on the card ≠ the file')
        if li.get('fy2024Million') is not None and li['years']['2024']['total'] != li['fy2024Million']:
            problems.append(f'{c}: fiscal 2024 revenue on the card ≠ the file')
    if visitors['areas']['BKK'][-1][1] != 5070255 or sum(p[1] for p in visitors['areas']['BKK'][-12:]) != 57287071:
        problems.append('acceptance: Bangkok visitors (October 2026 5,070,255 · 12 months 57,287,071)')
    return files, problems


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--fetch', action='store_true')
    ap.add_argument('--check', action='store_true')
    ap.add_argument('--raw', type=Path, default=RAW)
    ap.add_argument('--crosswalk', type=Path, default=ROOT.parent / 'CityMETER/.cache/crosswalk')
    a = ap.parse_args()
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
        pts = {p: v for p, v, _ in json.loads(files[f'population/{code}.json'])['areas'][code]}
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
