#!/usr/bin/env python3
"""Add a fiscal year of local-government revenue to data/provinces-data.json (0.17.2).

  python3 -I scripts/add-local-revenue.py scripts/local-revenue-2568.json [--check]

The yearly file (one per fiscal year) holds, for the 76 provinces outside Bangkok, the revenue in million baht (total, own
collection, allocated taxes, grants), the number of local governments behind it, the public source, the day it was read and
how the figures keep the scope of the years before. Each province gains the year; `latestYear` and `latestMillion` say which
year the cards, the map and the figures print. The total must equal its three parts to the rounding of the source. A second
run changes nothing. Then: `python3 -I scripts/build-trend.py --only revenue` and `node scripts/build-province-figures.mjs`.
"""
import argparse, json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('file', type=Path)
    ap.add_argument('--check', action='store_true')
    a = ap.parse_args()
    add = json.loads(a.file.read_text('utf-8'))
    path = ROOT / 'data/provinces-data.json'
    before = path.read_text('utf-8')
    data = json.loads(before)
    code3 = {p['code']: p['id'] for p in json.loads((ROOT / 'data/index.json').read_text('utf-8'))['provinces']}
    if sorted(code3[c] for c in add['provinces']) != sorted(c for c in data['provinces'] if c != 'BKK'):
        raise SystemExit('STOP: the file does not hold the 76 provinces outside Bangkok')
    for c2, (total, own, allocated, grants, n) in add['provinces'].items():
        if abs(total - own - allocated - grants) > 0.03:
            raise SystemExit(f'STOP: {c2}: the parts do not add up to the total')
        r = data['provinces'][code3[c2]]['laoIncome']
        r['years'][add['year']] = {'total': total, 'self': own, 'allocated': allocated, 'grants': grants, 'status': 'observed_source_snapshot'}
        r['rows'] = n
    for d in data['provinces'].values():
        r = d['laoIncome']
        r.pop('fy2024Million', None)
        if r['status'] == 'outside_source_scope':
            r['latestYear'], r['latestMillion'] = None, None
        else:
            r['latestYear'] = max(r['years'])
            r['latestMillion'] = r['years'][r['latestYear']]['total']
    src = data['metadata']['sources']['lao_income_province_fy']
    first = min(y for d in data['provinces'].values() for y in d['laoIncome']['years'])
    src.update({'name': 'รายได้ อปท. ตามจังหวัด · กรมส่งเสริมการปกครองท้องถิ่น', 'url': add['source']['url'], 'period': f"FY{first}–FY{add['year']}",
                'scope': f"76 จังหวัดนอก กทม. ไม่รวม อบจ. · ปีงบ {int(first) + 543}–{add['fiscalYear'] - 1} ผ่าน CityMETER production · ปีงบ {add['fiscalYear']} จากเอกสารของกรมฯ", 'readAt': add['source']['readAt']})
    after = json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ('\n' if before.endswith('\n') else '')
    if a.check:
        raise SystemExit(0 if after == before else 'data/provinces-data.json lacks the year: run scripts/add-local-revenue.py')
    path.write_text(after, 'utf-8')
    print(f"{add['year']}: {len(add['provinces'])} provinces · {sum(v[0] for v in add['provinces'].values()):,.2f} {add['unit']}")


if __name__ == '__main__':
    main()
