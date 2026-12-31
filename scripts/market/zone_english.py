"""An English name for a neighbourhood whose road, market or centre has none on the base map (names-en.json), so no pack leaves
`nameEn` empty. The Thai name stays as it is; a name the base map gives in Latin letters is its own English name."""
import json
from pathlib import Path
import re

NAMES = json.loads((Path(__file__).with_name('names-en.json')).read_text(encoding='utf-8'))['names']
THAI = re.compile('[ก-๙]')
ROUND = 'รอบ'                       # a medical neighbourhood is called after its largest hospital
ROAD = re.compile(r'^(?P<road>.+?) (?:ต\.|แขวง)[^·(]+?(?: · ใกล้(?P<near>.+?))?(?: \(\d+\))?$')


def english(name, sub_en):
    """→ the English name, or '' when names-en.json does not have it."""
    if not THAI.search(name):
        return name
    if name in NAMES:
        return NAMES[name]
    if name.startswith(ROUND) and name[len(ROUND):] in NAMES:
        return f'Round {NAMES[name[len(ROUND):]]}'
    m = ROAD.match(name)
    if not m or m['road'] not in NAMES:
        return ''
    near = NAMES.get(m['near'] or '')
    return f"{NAMES[m['road']]}, {sub_en}" + (f' · near {near}' if near else '')


def pieces(name, sub_en):
    """A name of several pieces with every Thai piece in English, or '' when one is not known."""
    out = []
    for part in name.split(' · '):
        plain = re.sub(r' \(\d+\)$', '', part)
        if THAI.search(plain):
            plain = english(plain, sub_en)
            if not plain:
                return ''
        out.append(plain)
    return ' · '.join(out)


def fill(pack, sub_en):
    """Fill the empty English names of a pack in place, and the Thai pieces of the others; two alike are numbered, as the builder
    numbers them. The places a neighbourhood stands with get theirs where names-en.json has one. → [names still empty]"""
    left = []
    for fields, rows in ((pack['fields'], pack['zones']), (pack['openFields'], pack['openings'])):
        at = {f: i for i, f in enumerate(fields)}
        n, e, s, a = at['name'], at['nameEn'], at['subdistrict'], at['anchors']
        used = {r[e] for r in rows if r[e] and not THAI.search(r[e])}
        for r in rows:
            for place in r[a]:
                if not place[2] and place[1] in NAMES:
                    place[2] = NAMES[place[1]]
            if r[e] and not THAI.search(r[e]):
                continue
            base = pieces(r[e], sub_en.get(r[s], '')) if r[e] else english(r[n], sub_en.get(r[s], ''))
            if not base:
                left.append(r[e] or r[n])
                continue
            name, k = base, 1
            while name in used:
                k += 1
                name = f'{base} ({k})'
            used.add(name)
            r[e] = name
    return left
