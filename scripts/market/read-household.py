#!/usr/bin/env python3
"""Market packs: the National Statistical Office's household figures, from an export of the province research sheet to the
small file the build reads (scripts/market/household.json). The export itself is never committed.

usage: python3 -I scripts/market/read-household.py <export.xlsx> [--read-on YYYY-MM-DD]

Tabs: 35 income, expenditure and household size by province · 36 households by income class and region · 37 spending by
category and region · 38 minutes a day by activity and day of the week. Read and checked here: 77 provinces and the country in
every income round, the country's published income of 2566 and 2568, classes that add to 100 within rounding. What fails is
named and left out, never repaired (`held`); the build stops when the households of the provinces do not add up to the
country's row, or the parts of a spending category do not add up to it.
"""
import argparse
import datetime
import hashlib
import json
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
PROVINCES = {p['code']: p['id'] for p in json.loads((HERE.parent.parent / 'data' / 'index.json').read_text(encoding='utf-8'))['provinces']}


def stop(why):
    sys.exit(f'STOP: {why}')


def tab(prefix):
    name = next((n for n in book.sheetnames if n.startswith(prefix)), None) or stop(f'no tab {prefix}')
    rows = list(book[name].iter_rows(values_only=True))
    head = rows[0]
    out = [dict(zip(head, tuple(r) + (None,) * (len(head) - len(r)))) for r in rows[1:] if any(v is not None for v in r)]
    return name, out


num = lambda v: None if v in (None, '') else float(v)
whole = lambda v: None if num(v) is None else int(round(num(v)))
def code(v):
    text = str(v).strip()
    return text if text == 'TH' else PROVINCES.get(str(int(float(text)))) or stop(f'province code {text}')


name35, T = tab('35_')
rounds = {}
for r in T:
    rounds.setdefault(whole(r['year_be']), {})[code(r['province_code'])] = r
income, expense = {}, {}
for y in (2560, 2562, 2564, 2566, 2568):
    if len(rounds.get(y, {})) != 78 or any(num(r['income_thb_month']) is None for r in rounds[y].values()):
        stop(f'income of {y}: not the country and 77 provinces')
    income[y] = {k: whole(r['income_thb_month']) for k, r in sorted(rounds[y].items())}
    expense[y] = {k: whole(r['expense_thb_month']) for k, r in sorted(rounds[y].items())}
if (income[2566]['TH'], income[2568]['TH']) != (29030, 28308):
    stop('the country differs from the published 29,030 (2566) and 28,308 (2568) baht')
size = {k: num(r['household_size']) for k, r in sorted(rounds[2568].items())}
if len(size) != 78 or not all(v and 1.5 <= v <= 5 for v in size.values()):
    stop('household size of 2568')
households = [whole(r['households']) for k, r in rounds[2568].items() if k != 'TH']

name36, T = tab('36_')
AREAS = ['TH', 'BKK3', 'C', 'N', 'NE', 'S']
classes, held = {}, []
for y in sorted({whole(r['year_be']) for r in T}):
    R = [r for r in T if whole(r['year_be']) == y]
    steps = list(dict.fromkeys((num(r['class_from_thb']), num(r['class_to_thb'])) for r in R))
    share = {k: [next((0.0 if r['value_status'] == 'measured_zero' else num(r['share_percent'])) for r in R
                      if r['area_code'] == k and (num(r['class_from_thb']), num(r['class_to_thb'])) == s) for s in steps] for k in AREAS}
    off = [k for k in AREAS if abs(sum(v or 0 for v in share[k]) - 100) > 0.35]
    if off:
        held.append(f'income classes {y}: ' + ', '.join(off) + ' do not add to 100')
        continue
    # the upper bound of a class is one baht under the next class's lower bound (the 2568 table writes its first class as "under 1,501")
    upper = [None if j + 1 == len(steps) else int(steps[j + 1][0]) - 1 for j in range(len(steps))]
    if any(s[1] is not None and int(s[1]) not in (u, u + 1) for s, u in zip(steps, upper) if u is not None):
        stop(f'income classes {y}: the classes do not follow each other')
    classes[y] = {'to': upper, 'share': share}

name37, T = tab('37_')
# Table ค.7 is nested: a category holds its parts, so the rows are never all added. The tree is written here and checked
# against the table: in every area the parts of a category add up to it (within the rounding of the printed baht).
TREE = [
    ('total', None, 'Total monthly expenditure'), ('consumption', 'total', 'Consumption expenditure'), ('food', 'consumption', 'Food and beverages excluding alcoholic'),
    ('food_home', 'food', 'Food prepared at home'), ('food_ready', 'food', 'Prepared food'), ('food_takehome', 'food_ready', 'Food taken home'), ('food_away', 'food_ready', 'Food eaten away from home'),
    ('drinks_home', 'food', 'Non-alcoholic beverages at home'), ('alcohol', 'consumption', 'Alcoholic beverages'), ('alcohol_home', 'alcohol', 'Drink at home'), ('alcohol_away', 'alcohol', 'Drink away from home'),
    ('tobacco', 'consumption', 'Tobacco products'), ('cigarettes', 'tobacco', 'Cigarette, electronic cigarette, tobacco, etc.'), ('betel', 'tobacco', 'Betel nut, snuff, etc.'),
    ('housing', 'consumption', 'Household operation, furniture and equipment'), ('rent', 'housing', 'Rent of dwelling'), ('rent_imputed', 'housing', 'Estimated rental value of dwelling'),
    ('home_repair', 'housing', 'Repair and maintenance of dwelling'), ('furniture', 'housing', 'Furniture and household textiles/major equipment'), ('utilities', 'housing', 'Fuel, lighting and water supply'),
    ('cleaning', 'housing', 'Cleaning supplies'), ('household_help', 'housing', 'Service workers in household'), ('apparel', 'consumption', 'Apparel and footwear'), ('clothing', 'apparel', 'Cloth and clothing'),
    ('footwear', 'apparel', 'Footwear'), ('personal', 'consumption', 'Personal care'), ('personal_supplies', 'personal', 'Personal supplies'), ('personal_services', 'personal', 'Personal services'),
    ('medical', 'consumption', 'Medical and health care'), ('medicine', 'medical', 'Medicine and supplies'), ('outpatient', 'medical', 'Medical services (outpatients)'), ('inpatient', 'medical', 'Medical services (inpatients)'),
    ('transport_comm', 'consumption', 'Transport and communication'), ('vehicle_purchase', 'transport_comm', 'Vehicles purchase'), ('vehicle_upkeep', 'transport_comm', 'Vehicle repairing and maintenance'),
    ('local_transport', 'transport_comm', 'Local transportation'), ('travel', 'transport_comm', 'Special occasion travelling and tour'), ('communication', 'transport_comm', 'Communication'),
    ('education', 'consumption', 'Education'), ('recreation', 'consumption', 'Recreation, reading and religious activities'), ('recreation_equipment', 'recreation', 'Recreation equipment and sports'),
    ('toys_pets', 'recreation', 'Toys, pets, shrubs and recreation'), ('admission', 'recreation', 'Admission and sports fee'), ('reading_religious', 'recreation', 'Reading/religious activities'),
    ('ceremony', 'consumption', 'Special ceremony expenses'), ('non_consumption', 'total', 'Non-consumption expenditure'), ('taxes', 'non_consumption', 'Taxes/charge/fees and fine'),
    ('membership', 'non_consumption', 'Career membership expense'), ('remittances', 'non_consumption', 'Money/material given to persons outside household'), ('donations', 'non_consumption', 'Contributions to NGO institutions'),
    ('merit', 'non_consumption', 'Other contributions'), ('insurance', 'non_consumption', 'Insurance premiums, cremation fees etc.'), ('lottery', 'non_consumption', 'Lottery tickets and other gambling'),
    ('interest', 'non_consumption', 'Interest payment'), ('other', 'non_consumption', 'Other expenses'),
]
years = sorted({whole(r['year_be']) for r in T})
if years != [2568] or len(T) != len(TREE) * len(AREAS):
    stop(f'spending: {len(T)} rows of {years}')
rows = {(r['area_code'], r['category_en'].strip()): r for r in T}
spend = {}
for key, parent, en in TREE:
    r = [rows.get((k, en)) for k in AREAS]
    if None in r or any(num(x['thb_month']) is None for x in r):
        stop(f'spending: {en}')
    spend[key] = {'th': r[0]['category_raw'].strip(), 'en': en, 'parent': parent, 'baht': {k: whole(x['thb_month']) for k, x in zip(AREAS, r)}}
for key, e in spend.items():
    parts = [v for v in spend.values() if v['parent'] == key]
    for k in AREAS:
        if parts and abs(sum(v['baht'][k] for v in parts) - e['baht'][k]) > len(parts):
            stop(f"spending: the parts of {key} in {k} add to {sum(v['baht'][k] for v in parts)}, not {e['baht'][k]}")
if spend['total']['baht']['TH'] != whole(rounds[2568]['TH']['expense_thb_month']):
    stop('spending: the total is not the expenditure of tab 35')
spend = {2568: spend}

name38, T = tab('38_')
days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
minutes = {}
for r in T:
    if r['day_type'] in days and num(r['minutes_per_day']) is not None:
        minutes.setdefault(r['activity_en'].strip(), {'th': r['activity_raw'].strip(), 'min': [None] * 7})['min'][days.index(r['day_type'])] = num(r['minutes_per_day'])
minutes = {k: v for k, v in minutes.items() if None not in v['min']}

north = 'CMI LPN LPG UTT PRE NAN PYO CRI MSN NSN UTI KPT TAK STI PLK PCT PNB'.split()
northeast = 'NMA BRM SRN SSK UBN YST CPM ACR BKN NBP KKN UDN LEI NKI MKM RET KSN SNK NPM MDH'.split()
south = 'NST KBI PNA PKT SNI RNG CPN SKA STN TRG PLG PTN YLA NWT'.split()
region = {p: 'BKK3' if p in ('BKK', 'NBI', 'PTE', 'SPK') else 'N' if p in north else 'NE' if p in northeast else 'S' if p in south else 'C' for p in PROVINCES.values()}
if [sum(v == k for v in region.values()) for k in ('BKK3', 'C', 'N', 'NE', 'S')] != [4, 22, 17, 20, 14]:
    stop('the regions of the survey')
hh = {k: whole(r['households']) for k, r in sorted(rounds[2568].items())}
if sum(households) != hh['TH']:
    stop(f"households by province: their sum is {hh['TH'] - sum(households):,} off the country's row")
out = {
    'source': {'th': 'สำนักงานสถิติแห่งชาติ การสำรวจภาวะเศรษฐกิจและสังคมของครัวเรือน', 'en': 'National Statistical Office, Household Socio-Economic Survey',
               'tables': {'income': 'https://www.nso.go.th/nsoweb/downloadFile/survey/fZl/20260505141117_55523.pdf', 'classes': 'https://www.nso.go.th/nsoweb/downloadFile/survey/f8Q/20240702120458_45133.pdf',
                          'time': 'https://www.nso.go.th/nsoweb/storage/ebook/2023/20230510153644_99301.pdf'}},
    'export': {'sha256': hashlib.sha256(raw).hexdigest(), 'readOn': a.read_on, 'savedAt': datetime.datetime.fromtimestamp(Path(a.export).stat().st_mtime, datetime.timezone(datetime.timedelta(hours=7))).isoformat(timespec='seconds'),
               'tabs': [name35, name36, name37, name38]},
    'held': held, 'region': region, 'regions': {'TH': ['ทั่วประเทศ', 'Thailand'], 'BKK3': ['กรุงเทพฯ และ 3 จังหวัด', 'Bangkok and 3 provinces'], 'C': ['ภาคกลาง', 'Central'], 'N': ['ภาคเหนือ', 'North'], 'NE': ['ภาคตะวันออกเฉียงเหนือ', 'Northeast'], 'S': ['ภาคใต้', 'South']},
    'income': income, 'expense': expense, 'size': {'2568': size}, 'households': {'2568': hh}, 'classes': classes, 'spending': spend, 'minutes': {'2558': minutes},
}
(HERE / 'household.json').write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
print('rounds', list(income), 'classes', list(classes), 'spending', {y: len(c) for y, c in spend.items()}, 'activities', len(minutes), 'households', hh['TH'], 'held:', held)
