#!/usr/bin/env python3
"""Market packs: the research sheet of the market layer, from its export to the small file the build reads
(scripts/market/research.json). The export itself is never committed, and nothing of its note columns is read.

usage: python3 -I scripts/market/read-research.py <export.xlsx> [--read-on YYYY-MM-DD]

  02_OPENING_HOURS        published opening hours of brands and places → per dataset and kind of place (mall, street, station,
                          hospital, other) the median opening and closing time on weekdays and at weekends, with how many rows
                          and how many brands stand behind it. A brand counts once: its rows of a day are read as one span
                          (first opening to last closing); a brand open around the clock is counted apart (`allDay`) and
                          never pulled into the median. Evidence of when a place is open, never of how busy it is.
  01_BRAND_STORE_HISTORY  stores a company reports for a brand, by year → one series per brand and scope. A series is the
                          company's own national figure in its own scope: never added to another brand's, never a dataset's total.
  03_MARKET_SITUATION     published figures about a market → lines with publisher, year and unit; a publisher's forecast keeps
                          its status so that a page says whose forecast it is.
Every row used gives its source link to `sources`.
"""
import argparse
import datetime
import hashlib
import json
import statistics
import sys
from pathlib import Path

import openpyxl

HERE = Path(__file__).resolve().parent
ap = argparse.ArgumentParser()
ap.add_argument('export')
ap.add_argument('--read-on', default='2026-12-25')
a = ap.parse_args()
raw = Path(a.export).read_bytes()
book = openpyxl.load_workbook(a.export, read_only=True, data_only=True)
KNOWN = set(json.loads((HERE / 'datasets.json').read_text(encoding='utf-8'))['datasets'])


def stop(why):
    sys.exit(f'STOP: {why}')


def tab(prefix):
    name = next((n for n in book.sheetnames if n.startswith(prefix)), None) or stop(f'no tab {prefix}')
    rows = list(book[name].iter_rows(values_only=True))
    head = rows[0]
    out = [dict(zip(head, tuple(r) + (None,) * (len(head) - len(r)))) for r in rows[1:] if any(v is not None for v in r)]
    for r in out:
        if r['dataset_id'] not in KNOWN:
            stop(f"{name}: dataset {r['dataset_id']}")
        if not str(r['source_url'] or '').startswith('https://'):
            stop(f"{name}: a row of {r['dataset_id']} without a source link")
    return out


text = lambda v: str(v).strip() if v not in (None, '') else ''
def number(v):
    if v in (None, ''):
        return None
    f = float(str(v).replace(',', ''))
    return int(f) if f == int(f) else f
urls = []
def link(u):
    if u not in urls:
        urls.append(u)
    return urls.index(u)


def minutes(v):
    if isinstance(v, datetime.time):
        return v.hour * 60 + v.minute
    h, m = str(v).strip().split(':')[:2]
    return int(h) * 60 + int(m)
clock = lambda m: f'{int(m) // 60 % 24:02d}:{int(m) % 60:02d}'

PLACES = ['mall', 'street', 'station', 'hospital', 'other']
DAYS = {'weekday': ('every_day', 'weekday'), 'weekend': ('every_day', 'saturday', 'sunday')}
hours = {}
for r in tab('02_'):
    if r['place_type'] not in PLACES or r['day_type'] not in ('every_day', 'weekday', 'saturday', 'sunday'):
        stop(f"opening hours: {r['place_type']} {r['day_type']}")
    o, c = minutes(r['open_time']), minutes(r['close_time'])
    if c <= o:
        c += 24 * 60                       # closes after midnight, or is open all day
    hours.setdefault(r['dataset_id'], {}).setdefault(r['place_type'], []).append((text(r['brand']), r['day_type'], o, c, link(r['source_url'])))
evidence = {}
for ds, by in sorted(hours.items()):
    out = []
    for place in PLACES:
        rows = by.get(place)
        if not rows:
            continue
        e = {'place': place, 'rows': len(rows), 'brands': len({b for b, *_ in rows}), 'u': sorted({u for *_, u in rows})}
        round_the_clock = set()
        for key, days in DAYS.items():
            span = {}
            for brand, d, o, c, _ in rows:
                if d not in days:
                    continue
                if c - o >= 24 * 60 - 1:
                    round_the_clock.add(brand)
                else:
                    span[brand] = (min(o, span[brand][0]), max(c, span[brand][1])) if brand in span else (o, c)
            span = {k: v for k, v in span.items() if k not in round_the_clock}
            if span:
                o, c = statistics.median(v[0] for v in span.values()), statistics.median(v[1] for v in span.values())
                e[key] = [clock(o), '24:00' if c == 24 * 60 else clock(c), len(span)] + ([1] if c > 24 * 60 else [])       # brands behind it; a fourth item: closes after midnight
            else:
                e[key] = None
        if round_the_clock:
            e['allDay'] = len(round_the_clock)
        out.append(e)
    evidence[ds] = {'rows': sum(e['rows'] for e in out), 'brands': len({b for rows in by.values() for b, *_ in rows}), 'places': out}

history = {}
for r in tab('01_'):
    year, n = number(r['year_be']), number(r['stores_count'])
    if not isinstance(year, int) or not 2500 < year < 2600 or n is None or r['value_status'] != 'measured':
        stop(f"store history: {r['brand_or_company']} {r['year_be']}")
    key = (r['dataset_id'], text(r['brand_or_company']), text(r['scope_note']))
    history.setdefault(key, []).append((year, n, text(r['period_end'])[:10], link(r['source_url'])))
series = {}
for (ds, brand, scope), pts in history.items():
    pts.sort()
    if len({p[0] for p in pts}) != len(pts):
        stop(f'store history: {brand} has a year twice in one scope')
    series.setdefault(ds, []).append({'brand': brand, 'scope': scope, 'y': [p[0] for p in pts], 'n': [p[1] for p in pts], 'end': [p[2] for p in pts], 'u': sorted({p[3] for p in pts})})
for v in series.values():
    v.sort(key=lambda s: (-len(s['y']), s['brand'], s['scope']))

situation = {}
for r in tab('03_'):
    if r['value_status'] not in ('measured', 'forecast_by_publisher') or not text(r['publisher']):
        stop(f"market situation: {r['dataset_id']} {r['value_status']}")
    e = {'measure': text(r['measure']), 'y': number(r['year_be']), 'value': number(r['value']), 'unit': text(r['unit']), 'growth': number(r['growth_percent']), 'scope': text(r['scope_note']),
         'publisher': text(r['publisher']), 'title': text(r['source_title']), 'status': r['value_status'], 'u': link(r['source_url'])}
    if e['value'] is None and e['growth'] is None:
        stop(f"market situation: {r['dataset_id']} {e['measure']} has no figure")
    situation.setdefault(r['dataset_id'], []).append({k: v for k, v in e.items() if v not in (None, '')})

out = {'export': {'sha256': hashlib.sha256(raw).hexdigest(), 'readOn': a.read_on}, 'urls': urls, 'hours': evidence, 'history': dict(sorted(series.items())), 'situation': dict(sorted(situation.items()))}
(HERE / 'research.json').write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
print('hours', len(evidence), 'datasets', sum(v['rows'] for v in evidence.values()), 'rows · history', len(series), 'datasets', sum(len(v) for v in series.values()), 'series',
      sum(1 for v in series.values() for s in v if len(s['y']) >= 3), 'of 3+ years · situation', len(situation), 'datasets', sum(len(v) for v in situation.values()), 'lines · links', len(urls))
