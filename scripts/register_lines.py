"""The register's own December files by single age, every line placed on today's ตำบล and district (used by scripts/build-projection-record.py).

The statistics site of the Department of Provincial Administration (กรมการปกครอง · stat.bora.dopa.go.th · สถิติจำนวนประชากรแยกรายอายุ)
serves one text file per province and December: new_stat/file/<YYMM>/<YYMM>cc<PP>.txt (Buddhist year, PP = the province's two digits). A
line is one place: the province first, then each registration office (อำเภอ, เขต, เทศบาล …) followed by its ตำบล or แขวง. Fields are
separated by "|": the name, men and women by single age 0-100 and over 100 (204 figures), then five groups of three (men, women, both):
born in a lunar year without a date, in the central house register, not Thai, moving, and everybody. CityMETER production counts the
204 figures, and so does everything here. The files are public and large; they stay outside Git.

A line has names, no codes. It goes to the ตำบล of its name in its office's district, or to the only one of that name in the province.
What a name does not settle is in scripts/register-lines.json, each line with the code production counts it under today and, where that
differs, the one it was counted under before. Placed so, the lines equal production for every district and December (the record says
where not, and by how many).
"""
import json
import re
from collections import Counter, defaultdict, namedtuple
from hashlib import sha256
from pathlib import Path

import numpy as np

FIELDS = 221
Row = namedtuple('Row', 'name kind ages')          # kind: P province · O office · S ตำบล or แขวง; ages [sex, 102]
Line = namedtuple('Line', 'province office name today before ages')   # codes of two (province) to six digits (ตำบล); before: where production counted it that December, None = nowhere
TABLE = Path(__file__).with_name('register-lines.json')


def path(root, year, province):
    """The file of a province (two digits) for December of a Gregorian year."""
    yy = (year + 543) % 100
    return Path(root) / f'{yy:02d}12' / f'{yy:02d}12cc{province}.txt'


def read(file):
    """Every whole line of a file. A line that is cut short is left out; the first whole line is the province."""
    rows = []
    for line in file.read_bytes().decode('utf-8').lstrip('\ufeff').split('\n'):
        parts = line.rstrip('\r').split('|')
        if len(parts) != FIELDS:
            continue
        name = parts[0].strip()
        kind = 'P' if not rows else 'S' if name.startswith(('ตำบล', 'แขวง')) else 'O'
        rows.append(Row(name, kind, np.array([int(x) for x in parts[1:205]], np.int64).reshape(102, 2).T.copy()))
    if not rows:
        raise SystemExit(f'{file}: no line of {FIELDS} fields')
    return rows


def norm(s):
    return re.sub(r'\s+', '', s).strip()


def bare(s):
    s = norm(s)
    for word in ('กิ่งอำเภอ', 'อำเภอ', 'เขต', 'ตำบล', 'แขวง'):
        if s.startswith(word):
            return s[len(word):]
    return s


class Places:
    """Names of today's districts and ตำบล by province, from production's base answers ({abbr}.json of base/info/lv1)."""

    def __init__(self, folder):
        self.code, self.district, self.tambon, self.names = {}, {}, {}, {}
        for file in sorted(Path(folder).glob('[A-Z][A-Z][A-Z].json')):
            doc = json.loads(file.read_text('utf-8'))
            doc = doc.get('value', doc)
            abbr = file.stem
            self.code[abbr] = doc['provinceInfo']['code']
            self.district[abbr] = [(x['code'], bare(x['nameTh'])) for x in doc['districtInfos']]
            self.tambon[abbr] = [(x['code'], bare(x['nameTh'])) for x in doc['subdistrictInfos']]
            self.names.update({x['code']: x['nameTh'] for x in doc['districtInfos'] + doc['subdistrictInfos']})
        if len(self.code) != 77:
            raise SystemExit(f'{len(self.code)} provinces of names, expected 77')
        self.table = {(r['province'], r['office'], r['line'], r.get('n', 0)): r for r in json.loads(TABLE.read_text('utf-8'))['lines']}
        self.used = set()

    def inside(self, abbr, year):
        """The provinces whose places a file names: บึงกาฬ stood in the file of หนองคาย until December 2010."""
        return ['NKI', 'BKN'] if abbr == 'NKI' and year < 2011 else [abbr]


def place(places, abbr, year, rows):
    """Every line under the province row -> Line. A line nothing places stops the build unless it holds under ten people."""
    districts, tambon = defaultdict(list), defaultdict(list)
    for a in places.inside(abbr, year):
        for code, name in places.district[a]:
            districts[name].append(code)
        for code, name in places.tambon[a]:
            tambon[name].append(code)
    offices, out, seen = [], [], Counter()
    for row in rows[1:]:
        if row.kind == 'O':
            offices.append((row, []))
        elif offices:
            offices[-1][1].append(row)
    for office, lines in offices:
        home = districts.get(bare(office.name), []) if norm(office.name).startswith(('อำเภอ', 'กิ่งอำเภอ', 'เขต')) else []
        near = {tambon[bare(l.name)][0][:4] for l in lines if len(tambon.get(bare(l.name), [])) == 1}
        for l in lines:
            key = (abbr, norm(office.name), norm(l.name))
            n = seen[key]
            seen[key] += 1
            known, codes = places.table.get(key + (n,)), tambon.get(bare(l.name), [])
            if known:
                places.used.add(key + (n,))
                today, was = known['today'], known.get('production')
                before = was['code'] if was and was.get('from', 0) <= year <= was['until'] else today
            else:
                own = [c for c in codes if c[:4] in home]
                close = [c for c in codes if c[:4] in near]
                today = before = own[0] if len(own) == 1 else codes[0] if len(codes) == 1 else close[0] if len(close) == 1 else None
            if today is None and l.ages.sum() >= 10:
                raise SystemExit(f'{year} {abbr} {office.name} · {l.name}: {int(l.ages.sum())} people without a place (scripts/register-lines.json)')
            out.append(Line(abbr, office.name, l.name, today, before, l.ages))
    return out


def fold(ages):
    """[..., 102] -> [..., 101]: 100 = 100 and over, as the projection counts."""
    out = ages[..., :101].copy()
    out[..., 100] += ages[..., 101]
    return out


def digest(files):
    """One SHA-256 over the names and digests of the files, with how many and how many bytes."""
    each = {f.name: sha256(f.read_bytes()).hexdigest() for f in files}
    size = sum(f.stat().st_size for f in files)
    return {'files': len(each), 'bytes': size, 'sha256': sha256(''.join(f'{n} {h}\n' for n, h in sorted(each.items())).encode()).hexdigest()}
