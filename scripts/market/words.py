"""Market packs: the figures and the dates inside the sentences of datasets.json, read from the pinned data at build time.

A sentence there names a figure by a placeholder and never types it, so that a register that grows corrects its own words:

  {n} records counted · {rows} records listed · {passed} those no check holds back · {waiting} those the register holds for a check
  {brands} brands of the counted records · {inCentre} counted records in a named centre · {provinces} provinces with one
  {inProvinces} "ครบทั้ง 77 จังหวัด" / "in all 77 provinces", or "ใน 22 จังหวัด" / "in 22 provinces"
  {kind:a+b} records of a kind · {records} documents behind the rows · {rounds} rounds of checks
  {covered} {coveredNames} the provinces a register covers · {year} the year of its date (Buddhist era in Thai)

`asOfFrom` names the field of the demo's own data file that holds the date of the register: "data/shops.json#meta.asOf".
"""
import re

SLOT = re.compile(r'\{([a-zA-Z]+)(?::([a-z_+]+))?\}')
# digits that belong to a name or to a fact of the trade, not to a register
PLAIN = ('ขย.1', 'อายุ 45 ปี', 'people of 45')
LEVELS = 77


def as_of(b):
    """{dataset: the date its own data states}; the people carry the month of the civil register."""
    out = {}
    for ds, c in b.cfg['datasets'].items():
        if 'asOfFrom' not in c:
            b.B.need(ds == 'population', f'{ds}: no asOfFrom in datasets.json')
            out[ds] = b.month
            continue
        name, _, path = c['asOfFrom'].partition('#')
        o = b.self_json(name) if ds == 'administrativearea' else b.pinned.json(ds, name)
        for key in path.split('.'):
            o = o[int(key)] if isinstance(o, list) else o[key]
        b.B.need(isinstance(o, str) and re.fullmatch(r'\d{4}-\d\d(-\d\d)?|25\d\d/[1-3]', o), f"{ds}: {c['asOfFrom']} is no date: {o!r}")
        out[ds] = o
    return out


def listing(names, last):
    return names[0] if len(names) == 1 else last.join((', '.join(names[:-1]), names[-1]))


def figures(b, ds, thai):
    """The figures a sentence about a dataset may name, each a function, so that one a register has not is asked for by nobody."""
    G, c, meta = b.G, b.R.raw.get(ds), b.R.meta.get(ds, {})
    on = c['on'] if c else None
    held = lambda i: c['held'][i] or ''
    rows = range(len(on)) if c else range(0)
    provinces = int(sum(b.C[ds][G.P] > 0))
    num = lambda v: f'{int(v):,}'
    short = lambda p: ('กรุงเทพฯ' if thai else 'Bangkok') if G.addr[p] == 'BKK' else (G.name if thai else G.name_en)[p]

    def in_provinces():
        if provinces == LEVELS:
            return f'ครบทั้ง {LEVELS} จังหวัด' if thai else f'in all {LEVELS} provinces'
        return f'ใน {provinces} จังหวัด' if thai else f"in {provinces} province{'' if provinces == 1 else 's'}"

    def covered_names():
        names = [short(G.p_index[p]) for p in meta['covered']]
        return ' '.join(names) if thai else listing(names, ' and ')

    return {
        'n': lambda _: num(b.C[ds][0]), 'rows': lambda _: num(len(on)), 'records': lambda _: num(meta['records']),
        'passed': lambda _: num(sum(1 for i in rows if on[i] and not held(i))), 'waiting': lambda _: num(sum(1 for i in rows if held(i) == 'held')),
        'brands': lambda _: num(len({c['a'][i] for i in rows if on[i] and c['a'][i]})), 'inCentre': lambda _: num(sum(1 for i in rows if on[i] and c['b'][i])),
        'provinces': lambda _: num(provinces), 'inProvinces': lambda _: in_provinces(), 'kind': lambda k: num(sum(b.K[ds][x][0] for x in k.split('+'))),
        'rounds': lambda _: num(len(meta['rounds'])), 'covered': lambda _: num(len(meta['covered'])), 'coveredNames': lambda _: covered_names(),
        'year': lambda _: str(int(b.as_of[ds][:4]) + (543 if thai else 0)),
    }


def fill(b, ds, text, thai):
    bare = SLOT.sub('', text)
    for x in PLAIN:
        bare = bare.replace(x, '')
    b.B.need(not re.search(r'\d', bare), f'{ds}: a figure is typed in datasets.json: {text[:80]}')
    have = figures(b, ds, thai)

    def one(m):
        b.B.need(m[1] in have, f'{ds}: datasets.json asks for {{{m[1]}}}, which words.py does not know')
        value = have[m[1]](m[2])
        b.B.need(value != '0', f'{ds}: {{{m[1]}}} is 0, so the sentence says nothing: {text[:80]}')
        return value

    out = SLOT.sub(one, text)
    if thai:                       # a Thai figure keeps a space on both sides; "ครบทั้ง" and "ใน" follow the word before them
        out = re.sub(r'(?<=\S)(?=ครบทั้ง \d)', ' ', out)
    return re.sub(r'  +', ' ', out)


def filled(b, ds, o):
    """A copy of a dataset's settings with every sentence filled: {th, en} pairs and the fields that end in Th or En."""
    def walk(v, key):
        if isinstance(v, dict):
            return {k: walk(x, k) for k, x in v.items()}
        if isinstance(v, str) and (key in ('th', 'en') or key.endswith(('Th', 'En'))):
            return fill(b, ds, v, key == 'th' or key.endswith('Th'))
        return v
    return walk(o, '')
