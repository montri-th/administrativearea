#!/usr/bin/env python3
"""Fetch the production outline of every local administrative unit (อปท.) and every Bangkok แขวง, with receipts.

  https://landometer.com/api/v2/citymeter-v3/grocery/info/geom/{uuid}/MUNICIPALITY   อปท. (the UUIDs of base info lv1
                                                                                     municipalityInfos)
  https://landometer.com/api/v2/citymeter-v3/grocery/info/geom/{uuid}/SUBDISTRICT    แขวง of Bangkok (subdistrictInfos
                                                                                     of the BKK lv1 response)

The endpoint answers {"value": "<GeoJSON geometry as a string>"}. Each body is written unchanged to
`{kind}-{uuid}.json` with `{kind}-{uuid}.meta.json` = {url, status, bytes, sha256, retrievedAt}. A unit already fetched
is not fetched again (delete the directory to start over). Requests run a few at a time and are retried.

Usage: python3 -I scripts/fetch-geometry.py --api DIR (fetch-base.py output) --out DIR [--workers 6]
"""
import argparse, concurrent.futures as cf, datetime, hashlib, json, os, sys, time, urllib.request

GEOM = 'https://landometer.com/api/v2/citymeter-v3/grocery/info/geom/{uuid}/{kind}'
UA = 'CityMETER-AdministrativeArea-build/1.0'


def fetch(url, path):
    if os.path.exists(path) and os.path.exists(path[:-5] + '.meta.json'):
        return 'kept'
    last = None
    for attempt in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=90) as r:
                body, status = r.read(), r.status
            value = json.loads(body).get('value')
            if not value:
                raise ValueError('empty value')
            json.loads(value)
            break
        except Exception as e:  # noqa: BLE001 — retried, then reported
            last = e
            time.sleep(1.5 + attempt * 2.5)
    else:
        return f'failed: {last}'
    with open(path, 'wb') as fh:
        fh.write(body)
    meta = {'url': url, 'status': status, 'bytes': len(body), 'sha256': hashlib.sha256(body).hexdigest(),
            'retrievedAt': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')}
    with open(path[:-5] + '.meta.json', 'w', encoding='utf-8') as fh:
        json.dump(meta, fh, ensure_ascii=False)
    return 'fetched'


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--api', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--workers', type=int, default=6)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    lv0 = json.load(open(os.path.join(a.api, 'base-lv0.json'), encoding='utf-8'))['value']
    jobs = []
    for p in lv0['provinceInfos']:
        base = json.load(open(os.path.join(a.api, f"base-{p['id']}.json"), encoding='utf-8'))['value']
        for m in base.get('municipalityInfos') or []:
            jobs.append(('MUNICIPALITY', m['id']))
        if p['abbrEn'] == 'BKK':
            for s in base.get('subdistrictInfos') or []:
                jobs.append(('SUBDISTRICT', s['id']))
    print('units to fetch', len(jobs), flush=True)
    results = {}
    with cf.ThreadPoolExecutor(max_workers=a.workers) as ex:
        futs = {ex.submit(fetch, GEOM.format(uuid=u, kind=k), os.path.join(a.out, f'{k}-{u}.json')): (k, u) for k, u in jobs}
        for i, f in enumerate(cf.as_completed(futs), 1):
            results[futs[f]] = f.result()
            if i % 500 == 0:
                print(i, flush=True)
    failed = {k: v for k, v in results.items() if v.startswith('failed')}
    print('fetched', sum(v == 'fetched' for v in results.values()), 'kept', sum(v == 'kept' for v in results.values()), 'failed', len(failed))
    for k, v in list(failed.items())[:20]:
        print(k, v)
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
