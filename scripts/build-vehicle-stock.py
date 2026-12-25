#!/usr/bin/env python3
"""(0.17.0 · VP-10) data/context/vehicle-stock.json — the vehicles in the register by province, one date.

The Department of Land Transport's open file of the vehicles in the register by vehicle type and fuel on 28 February 2026
(รถจดทะเบียนสะสม จำแนกตามชนิดเชื้อเพลิง; vehicles whose registration is suspended or that are declared out of use for good
are not in it), read into the research sheet, tab 41_DLT_VEHICLE_STOCK_PROVINCE, on 25 December 2026. This script copies the
tab's rows of that date and checks them: 77 provinces, whole numbers, and every column adding up to the tab's own national row.

  python3 -I scripts/build-vehicle-stock.py --tab <rows of the tab as JSON, kept outside the repository> [--check]

A vehicle counts where it was registered, never where it is driven: Pathum Thani and Samut Prakan hold fewer cars per person
in the register than almost any province and Bangkok more cars than people. So the page shows the count and the share of
battery cars with that basis, never cars per person, and neither ever leads (scripts/build-province-figures.mjs).
"""
import argparse, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'data/context/vehicle-stock.json'
DATE = '2026-02-28'
COLUMNS = ['ry1_cars', 'ry2_vans', 'ry3_pickups', 'ry12_motorcycles', 'total_motor_vehicle_act', 'bev_ry1_cars']
NAMES = ['cars', 'vans', 'pickups', 'motorcycles', 'all', 'batteryCars']

p = argparse.ArgumentParser()
p.add_argument('--tab', required=True)
p.add_argument('--check', action='store_true')
a = p.parse_args()
rows = [r for r in json.load(open(a.tab, encoding='utf8')) if r[0] == DATE]
code = {q['code']: q['id'] for q in json.load(open(ROOT / 'data/index.json', encoding='utf8'))['provinces']}
name = {q['id']: q['name'] for q in json.load(open(ROOT / 'data/index.json', encoding='utf8'))['provinces']}
out, national = {}, None
for r in rows:
    values = r[4:10]
    if any(not isinstance(v, (int, float)) or v != int(v) or v < 0 for v in values) or r[10] != 'measured':
        sys.exit(f'{r[3]}: not a whole measured number in every column')
    values = [int(v) for v in values]
    if str(r[2]) == 'TH':
        national = values
        continue
    q = code[str(r[2]).zfill(2)]
    if name[q] != r[3]:
        sys.exit(f'{r[2]}: {r[3]} is not {name[q]}')
    if values[0] + values[1] + values[2] + values[3] > values[4] or values[5] > values[0]:
        sys.exit(f'{r[3]}: the parts pass the whole')
    out[q] = values
if len(out) != 77 or national is None or [sum(v[i] for v in out.values()) for i in range(6)] != national:
    sys.exit('the provinces do not add up to the national row')
doc = {
    'schema': 'citymeter-vehicle-stock/1',
    'asOf': DATE,
    'columns': NAMES,
    'source': {'agency': 'กรมการขนส่งทางบก', 'agencyEn': 'Department of Land Transport', 'dataset': 'สถิติจำนวนรถจดทะเบียนสะสม จำแนกตามชนิดเชื้อเพลิง ณ วันที่ 28 กุมภาพันธ์ 2569', 'file': 'stt_car_fuel_at_25690228.csv',
               'page': 'https://gdcatalog.dlt.go.th/dataset/dataset_1_1_04', 'retrieved': '2026-12-25', 'national': 'the sum of the 77 provinces; the file states no national row'},
    'counted': {'th': 'นับตามจังหวัดที่จดทะเบียน ไม่ใช่จังหวัดที่ใช้รถ', 'en': 'counted where the vehicle was registered, not where it is driven'},
    'provinces': {k: out[k] for k in sorted(out)},
    'TH': national,
}
text = json.dumps(doc, ensure_ascii=False, separators=(',', ':')) + '\n'
if a.check:
    same = OUT.exists() and OUT.read_text(encoding='utf8') == text
    print(f'data/context/vehicle-stock.json: {"same" if same else "differs from a fresh build"}')
    sys.exit(0 if same else 1)
OUT.write_text(text, encoding='utf8')
print(f'data/context/vehicle-stock.json: 77 provinces · TH {dict(zip(NAMES, national))} · {len(text)} characters')
