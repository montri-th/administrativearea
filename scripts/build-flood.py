#!/usr/bin/env python3
"""data/context/flood.json — fourteen years of flooding seen by satellite, for every area this page opens.

  python3 -I scripts/build-flood.py --fetch DIR             read production (public, GET only) into DIR with receipts
  python3 -I scripts/build-flood.py --raw DIR [--built-on YYYY-MM-DD] [--check]

Source: “น้ำท่วมซ้ำซาก” of GISTDA (สำนักงานพัฒนาเทคโนโลยีอวกาศและภูมิสารสนเทศ), 2011–2024, as CityMETER production holds it
(flood-impact/info/lv0 and lv1/{province uuid}): the square metres of an area where satellites saw flooding in a year,
for the country, a province, a district, a subdistrict and a local government — the same outlines and ids this page reads
(base/info/lv1). Production sends a row only for a year with flooding; a year without one is `null` here: none was
seen, which is not proof of a dry year (a satellite sees water in open fields far better than between buildings).

The file keeps the share of the area, in hundredths of a percent, for the country, the 77 provinces, the 928 districts and the units of this
page (อปท., and the แขวง of Bangkok), under the production address of each. A share above the whole area, where production
measured the flood on an older outline (nine subdistricts outside Bangkok, which this file does not hold), would be written
as the whole area and named in `capped`: none today. An area without a row in any year is left out: its panel says that
none was seen.
Written only by this script. At the owner's request of 2026-12-25 (09:27, 11:40, 13:55: point out risks, and use proxies
from every dataset we hold, to the full).
"""
import argparse, datetime, hashlib, json, os, sys, time, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data/context/flood.json')
API = 'https://landometer.com/api/v2/citymeter-v3/'
UA = 'CityMETER-AdministrativeArea-build/1.0'


def get(path, out):
    for k in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(API + path, headers={'User-Agent': UA}), timeout=90) as r:
                body, status = r.read(), r.status
            break
        except Exception:  # noqa: BLE001 — retried, then raised
            if k == 3:
                raise
            time.sleep(2 + 3 * k)
    json.loads(body)
    with open(out, 'wb') as fh:
        fh.write(body)
    return {'path': path, 'status': status, 'bytes': len(body), 'sha256': hashlib.sha256(body).hexdigest(),
            'retrievedAt': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')}


def fetch(d):
    os.makedirs(d, exist_ok=True)
    rec = [get('flood-impact/temporalRange', f'{d}/temporal.json'), get('flood-impact/info/lv0', f'{d}/flood-lv0.json'), get('base/info/lv0', f'{d}/base-lv0.json')]
    for p in json.load(open(f'{d}/base-lv0.json'))['value']['provinceInfos']:
        rec.append(get('flood-impact/info/lv1/' + p['id'], f"{d}/flood-{p['id']}.json"))
        rec.append(get('base/info/lv1/' + p['id'], f"{d}/base-{p['id']}.json"))
        time.sleep(0.15)
    with open(f'{d}/receipts.json', 'w') as fh:
        json.dump(rec, fh, indent=0)
    print(f'{len(rec)} responses, {sum(r["bytes"] for r in rec):,} bytes')


def build(raw, built):
    load = lambda f: json.load(open(os.path.join(raw, f), encoding='utf-8'))
    rec = load('receipts.json')
    if any(r['status'] != 200 for r in rec) or len(rec) != 157:
        raise SystemExit('receipts: not every response is here')
    for r in rec:   # the bytes on disk are the bytes the receipt names
        name = r['path'].replace('flood-impact/temporalRange', 'temporal').replace('flood-impact/info/lv0', 'flood-lv0').replace('base/info/lv0', 'base-lv0').replace('flood-impact/info/lv1/', 'flood-').replace('base/info/lv1/', 'base-')
        if hashlib.sha256(open(os.path.join(raw, name + '.json'), 'rb').read()).hexdigest() != r['sha256']:
            raise SystemExit(f'{name}: not the bytes of its receipt')
    span = load('temporal.json')['value']
    years = list(range(span['minY'], span['maxY'] + 1))
    if span['mode'] != 'YEAR' or years != list(range(2011, 2025)):
        raise SystemExit('flood years: another span')
    index = json.load(open(os.path.join(ROOT, 'data/index.json'), encoding='utf-8'))
    u = index['units']
    units = {(u['kind'][i], u['code'][i]): i for i in range(len(u['id']))}
    areas, capped, seen = {}, [], set()

    def put(at, sqm, rows):
        if not rows:
            return
        by = {r['year']: r['floodAreaM'] for r in rows if r['floodAreaM'] > 0}
        if not by:
            return
        if set(by) - set(years):
            raise SystemExit(f'{at}: a year outside the span')
        v = [round(10000 * by[y] / sqm) if y in by else None for y in years]
        if max(x for x in v if x is not None) > 10000:
            capped.append(at)
        areas[at] = [None if x is None else min(10000, x) for x in v]

    lv0, base0 = load('flood-lv0.json')['value'], load('base-lv0.json')['value']['provinceInfos']
    put('TH', sum(p['areaSqm'] for p in base0), next(iter(lv0['countryDatas'].values()))['rows'])
    for p in base0:
        P = p['abbrEn']
        f, b = load(f"flood-{p['id']}.json")['value'], load(f"base-{p['id']}.json")['value']
        put(P, p['areaSqm'], (f['provinceDatas'].get(p['id']) or {}).get('rows'))
        for x in b['districtInfos']:
            put(f"{P}/D/{x['code']}", x['areaSqm'], (f['districtDatas'].get(x['id']) or {}).get('rows'))
        for kind, info, data in (('M', 'municipalityInfos', 'municipalityDatas'), ('S', 'subdistrictInfos', 'subdistrictDatas')):
            for x in b[info]:
                i = units.get((kind, x['code']))
                if i is None:
                    continue
                if u['province'][i] != P:
                    raise SystemExit(f"{kind} {x['code']}: another province")
                seen.add(i)
                put(f"{P}/{kind}/{x['code']}", x['areaSqm'], (f[data].get(x['id']) or {}).get('rows'))
    if len(seen) != len(units):
        raise SystemExit(f'{len(units) - len(seen)} units of this page are not in production')
    order = lambda at: (at != 'TH', at.split('/')[0], 0 if '/' not in at else 1 if '/D/' in at else 2, at)
    days = sorted(r['retrievedAt'] for r in rec)
    doc = {
        'schema': 'citymeter-flood-history/1', 'builtOn': built,
        'measure': {'th': 'พื้นที่ที่ดาวเทียมพบน้ำท่วม', 'en': 'Area where satellites saw flooding', 'unit': '% ของพื้นที่', 'unitEn': '% of the area',
                    'values': 'hundredths of a percent of the area in each year of `years`; null = none seen that year; 0 = seen, under 0.005 %', 'per': 10000},
        'years': years,
        'source': {'th': 'สำนักงานพัฒนาเทคโนโลยีอวกาศและภูมิสารสนเทศ (GISTDA) น้ำท่วมซ้ำซาก ปี 2554–2567 ผ่าน production ของ CityMETER',
                   'en': 'Geo-Informatics and Space Technology Development Agency (GISTDA), repeated flooding 2011–2024, through CityMETER production',
                   'read': 'flood-impact/info/lv0 · flood-impact/info/lv1/{province} · base/info/lv1/{province}', 'retrievedAt': days[-1],
                   'responses': len(rec), 'sha256': hashlib.sha256('\n'.join(f"{r['path']}:{r['sha256']}" for r in sorted(rec, key=lambda r: r['path'])).encode()).hexdigest()},
        'rule': {'th': 'ส่วนของพื้นที่ที่ภาพดาวเทียมพบน้ำท่วมในแต่ละปี รวมทุกครั้งในปีเดียวกัน · ปีที่ไม่มีค่าคือไม่พบจากภาพ ไม่ได้แปลว่าไม่ท่วม เพราะดาวเทียมเห็นน้ำในที่โล่งได้ดีกว่าในเมืองที่มีอาคารบัง · ไม่ใช่ระดับความเสี่ยงของทางการ และไม่บอกว่าจุดใดในพื้นที่ท่วม',
                 'en': 'the share of the area where satellite images showed flooding in a year, every flood of that year together · a year without a figure is a year none was seen, not a dry year: a satellite sees water in the open far better than between buildings · not an official risk rating, and it does not say which spot was under water'},
        'coverage': {'units': len(units), 'unitsWithFlood': sum(1 for a in areas if '/M/' in a or '/S/' in a), 'districtsWithFlood': sum(1 for a in areas if '/D/' in a), 'provincesWithFlood': sum(1 for a in areas if '/' not in a and a != 'TH'),
                     'capped': sorted(capped)},
        'areas': {at: areas[at] for at in sorted(areas, key=order)},
    }
    return json.dumps(doc, ensure_ascii=False, separators=(',', ':')) + '\n'


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--fetch'); ap.add_argument('--raw'); ap.add_argument('--built-on'); ap.add_argument('--check', action='store_true')
    a = ap.parse_args()
    if a.fetch:
        return fetch(a.fetch)
    if not a.raw:
        raise SystemExit('--raw DIR (or --fetch DIR first)')
    prior = open(OUT, encoding='utf-8').read() if os.path.exists(OUT) else ''
    built = a.built_on or (json.loads(prior)['builtOn'] if prior else datetime.date.today().isoformat())
    text = build(a.raw, built)
    if a.check:
        print('data/context/flood.json:', 'same' if text == prior else 'differs from a fresh build')
        sys.exit(0 if text == prior else 1)
    with open(OUT, 'w', encoding='utf-8') as fh:
        fh.write(text)
    c = json.loads(text)['coverage']
    print(f"data/context/flood.json: {len(text):,} characters · {c}")


if __name__ == '__main__':
    main()
