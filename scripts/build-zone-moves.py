#!/usr/bin/env python3
"""CityMETER · Administrative Area — which neighbourhood of a kind of business an id of the last release opens today (DATA_METHOD.md, section 28).

    python3 -I scripts/build-zone-moves.py --since <git revision of the last release> [--check]

An id says where the middle of a neighbourhood lies, so it changes when the middle moves to another cell. For every id of the last
release that no neighbourhood of its kind carries any more, this finds the one that stands on its ground now: the one whose outline
shares most of it, else the one whose middle lies within 250 m; `null` where nothing of that kind gathers there now. Written to
scripts/market/zone-moves.json, which scripts/build-notes.py puts in data/market/zones/index.json (`moved`).
"""
import argparse
import json
import math
from pathlib import Path
import subprocess

from shapely.geometry import Point, Polygon

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'scripts/market/zone-moves.json'
NEAR_M = 250


def ring(text):
    """An encoded polyline ([lat, lon], steps of 0.00001 degree) as a polygon in metres round 13 degrees north."""
    at, out, lat, lon = 0, [], 0, 0
    while at < len(text):
        pair = []
        for _ in range(2):
            shift = value = 0
            while True:
                b = ord(text[at]) - 63
                at += 1
                value |= (b & 31) << shift
                shift += 5
                if b < 32:
                    break
            pair.append(~(value >> 1) if value & 1 else value >> 1)
        lat, lon = lat + pair[0], lon + pair[1]
        out.append(metres(lon / 1e5, lat / 1e5))
    return Polygon(out).buffer(0)


def metres(lon, lat):
    return lon * 111320 * math.cos(math.radians(lat)), lat * 110574


def zones(pack):
    return {z['id']: z for z in (dict(zip(pack['fields'], row)) for row in pack['zones'])}


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--since', required=True)
    ap.add_argument('--check', action='store_true')
    a = ap.parse_args()
    show = lambda path: json.loads(subprocess.run(['git', '-C', str(ROOT), 'show', f'{a.since}:{path}'], capture_output=True, text=True, check=True).stdout)
    was, pairs, now = None, {}, None
    for path in sorted((ROOT / 'data/market/zones').glob('*.json')):
        if path.name == 'index.json':
            continue
        new, old = json.loads(path.read_text(encoding='utf-8')), show(f'data/market/zones/{path.name}')
        was, now = max(was or '', old['builtOn']), max(now or '', new['builtOn'])
        N, O, out = zones(new), zones(old), {}
        shapes = {k: ring(z['ring']) for k, z in N.items()}
        for k, z in O.items():
            if k in N:
                continue
            ground, at = ring(z['ring']), Point(metres(z['lon'], z['lat']))
            share = {i: s.intersection(ground).area for i, s in shapes.items() if s.intersects(ground)}
            best = max(share, key=share.get) if share and max(share.values()) > 0 else None
            if best is None:
                far = {i: at.distance(Point(metres(x['lon'], x['lat']))) for i, x in N.items()}
                near = min(far, key=far.get) if far else None
                best = near if near is not None and far[near] <= NEAR_M else None
            out[k] = best
        if out:
            pairs[path.stem] = dict(sorted(out.items()))
    text = json.dumps({'from': was, 'to': now, 'pairs': pairs}, indent=1) + '\n'
    n = sum(len(v) for v in pairs.values())
    gone = sum(v is None for p in pairs.values() for v in p.values())
    if a.check:
        same = OUT.exists() and OUT.read_text(encoding='utf-8') == text
        print('same bytes' if same else 'differs')
        raise SystemExit(0 if same else 1)
    OUT.write_text(text, encoding='utf-8')
    print(f'{n} ids changed in {len(pairs)} kinds since {was}; {gone} have no neighbourhood of their kind there now')


if __name__ == '__main__':
    main()
