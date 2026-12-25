#!/usr/bin/env python3
"""(0.13.0 · VP-01) Province totals of the other CityMETER demos, for the province figures' per-head proxies.

At the owner's request of 25 Dec 2026 (11:40 and again 13:55: use proxies from every dataset we hold, to the full), the
province figures (scripts/build-province-figures.mjs) also read what the sibling demos count. This script is the only
reader of those demos: it takes each demo's own published file at a named commit, adds the records up by province the way
that demo counts them, and writes data/context/family-counts.json, so the figures rebuild (and `--check`) without the
checkouts. It counts nothing a demo does not count, never adds two datasets, and keeps the records whose province the
demo does not know as `unknown`, never spread over the provinces.

  python3 -I scripts/read-family-counts.py --district ../commercialdistrict --shopping ../shoppingcenter \
      --factory <checkout> --hotel <checkout> --university <checkout> [--built-on YYYY-MM-DD] [--check]
"""
import argparse, collections, hashlib, json, pathlib, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'data/context/family-counts.json'
MONTHS_TH = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']
MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

# id here → dataset id in Commercial District's file (its registers count every listed record, placed or not, by province).
# Left out: restaurants (records in 7 provinces only), beauty clinics and gift, book and hobby shops (18 % and 12 % of the
# records without a province) — a rank among the 77 provinces would read the coverage, not the provinces.
SHOPS = [
    ('groc', 'grocery', 'ร้านค้าปลีกของใช้', 'Grocery stores', 'Grocery'),
    ('bank', 'bank', 'สาขาธนาคาร', 'Bank branches', 'Bank'),
    ('auto', 'car', 'ศูนย์บริการรถยนต์', 'Car service outlets', 'Car Service'),
    ('opt', 'optical', 'ร้านแว่นตา', 'Optical shops', 'Optical Shops'),
    ('furn', 'furniture', 'ร้านเฟอร์นิเจอร์ ของแต่งบ้าน และ DIY', 'Furniture, home and DIY stores', 'Furniture and DIY'),
    ('beauty', 'beauty', 'ร้านเครื่องสำอางและความงาม', 'Beauty stores', 'Beauty Stores'),
    ('apparel', 'apparel', 'ร้านเสื้อผ้า', 'Apparel stores', 'Apparel'),
    ('gold', 'gold', 'ร้านทอง', 'Gold shops', 'Gold Shops'),
    ('sport', 'sport', 'ร้านกีฬา', 'Sport stores', 'Sport Stores'),
    ('cinema', 'cinema', 'โรงภาพยนตร์และโรงละคร', 'Cinemas and theatres', 'Cinema and Theatre'),
]


def day(iso, en=False):
    y, m, d = iso[:10].split('-')
    return f'{int(d)} {MONTHS_EN[int(m) - 1]} {y}' if en else f'{int(d)} {MONTHS_TH[int(m) - 1]} {int(y) + 543}'


def commit(repo):
    return subprocess.run(['git', '-C', str(repo), 'rev-parse', 'HEAD'], check=True, capture_output=True, text=True).stdout.strip()


def load(repo, rel):
    b = (repo / rel).read_bytes()
    return json.loads(b), {'repo': f'montri-th/{repo.name}', 'commit': commit(repo), 'file': rel, 'sha256': hashlib.sha256(b).hexdigest()}


def main():
    ap = argparse.ArgumentParser()
    for k in ('district', 'shopping', 'factory', 'hotel', 'university'):
        ap.add_argument(f'--{k}', required=True, type=lambda p: pathlib.Path(p).resolve())
    ap.add_argument('--built-on', default='')
    ap.add_argument('--check', action='store_true')
    a = ap.parse_args()
    codes = sorted(json.loads((ROOT / 'data/provinces-data.json').read_text('utf-8'))['provinces'])
    sets = {}

    def put(key, th, en, by, unit, unit_en, date, counts, unknown, total, src):
        if set(counts) - set(codes):
            sys.exit(f'{key}: unknown province {sorted(set(counts) - set(codes))[:3]}')
        if sum(counts.values()) + unknown != total:
            sys.exit(f'{key}: {sum(counts.values())} + {unknown} is not the demo’s own total {total}')
        sets[key] = {'th': th, 'en': en, 'by': f'CityMETER {by}', 'unit': unit, 'unitEn': unit_en, 'date': date, 'dateTh': day(date), 'dateEn': day(date, True),
                     'total': total, 'unknown': unknown, 'source': src, 'p': {c: counts.get(c, 0) for c in codes}}

    hoods, src = load(a.district, 'data/neighborhoods.json')
    by_id = {d['id']: d for d in hoods['datasets']}
    for key, ds, th, en, demo in SHOPS:
        d = by_id[ds]
        c = collections.Counter(d['byProvince'])
        c.update({k: v for k, v in (d.get('unplaced') or {}).items() if k in codes})
        dates = d['dates']
        put(key, th, en, demo, d['unitTh'], d['unitEn'], dates.get('asOf') or dates.get('checkedOn') or dates.get('builtOn'), c, d['records'] - sum(c.values()), d['records'], src)

    venues, src = load(a.shopping, 'data/venues.json')
    c, unknown, total = collections.Counter(), 0, 0
    for r in venues['rows']:
        if not r['countable'] or r['status'] != 'supply':
            continue
        total += 1
        if r.get('provinceCode'):
            c[r['provinceCode']] += 1
        else:
            unknown += 1
    put('centre', 'ศูนย์การค้าและตลาด', 'Shopping centers and markets', 'Shopping Center', 'แห่ง', 'places', venues['meta']['asOf'], c, unknown, total, src)

    f, src = load(a.factory, 'data/factories.json')
    c = collections.Counter()
    for p, w in zip(f['cols']['province'], f['cols']['workers']):
        c[f['provinces'][p]] += w or 0
    put('facwk', 'คนงานโรงงานตามทะเบียน', 'Factory workers in the register', 'Factory', 'คน', 'workers', f['meta']['checkedOn'], c, 0, f['meta']['counts']['workers'], src)

    h, src = load(a.hotel, 'data/hotels.json')
    c, unknown = collections.Counter(), 0
    for p, n in zip(h['cols']['province'], h['cols']['rooms']):
        if n and n > 0:
            if isinstance(p, int) and p >= 0:
                c[h['provinces'][p]] += n
            else:
                unknown += n
    put('rooms', 'ห้องพักที่บันทึก', 'Rooms on record', 'Hotel', 'ห้อง', 'rooms', h['meta']['checkedOn'], c, unknown, h['meta']['counts']['rooms.sum'], src)

    u, src = load(a.university, 'data/universities.json')
    c = collections.Counter()
    for p, n in zip(u['units']['province'], u['units']['students']):
        c[u['provinces'][p]] += n or 0
    put('unistu', 'นักศึกษามหาวิทยาลัย', 'University students', 'University', 'คน', 'students', u['meta']['readOn'], c, 0, u['meta']['counts']['students'], src)

    prior = json.loads(OUT.read_text('utf-8')) if OUT.exists() else {}
    doc = {'schema': 'citymeter-family-counts/1', 'builtOn': a.built_on or prior.get('builtOn') or '2026-12-25',
           'note': 'Province totals of sibling CityMETER demos, each as that demo counts it; `unknown` = records whose province the demo does not know, never spread over the provinces. Written only by scripts/read-family-counts.py.',
           'sets': sets}
    text = json.dumps(doc, ensure_ascii=False, separators=(',', ':')) + '\n'
    if a.check:
        same = OUT.exists() and OUT.read_text('utf-8') == text
        print(f'{OUT.relative_to(ROOT)}: {"same" if same else "differs"}')
        sys.exit(0 if same else 1)
    OUT.write_text(text, 'utf-8')
    print(f'{OUT.relative_to(ROOT)}: {len(sets)} sets, {len(text.encode())} bytes')
    for k, s in sets.items():
        print(' ', k, s['total'], 'unknown', s['unknown'], s['date'], '| PTE', s['p']['PTE'], '| zero in', sum(1 for v in s['p'].values() if v == 0))


main()
