#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Administrative Area · the snapshots of the condominium registration lists that scripts/build-trend.py reads.

  python3 -I scripts/snapshot-condo-registrations.py <export.xlsx>

The export is the workbook the research team keeps of the Department of Lands' monthly condominium registration
reports: its first tab lists every condominium of every monthly report (one row a registration), its second tab the
department's own counts per report month. Each tab becomes a CSV snapshot in .cache/sources (git-excluded, never
committed) with its read record in .cache/sources/sources-read.json: bytes, rows, columns and SHA-256, the same record
the other snapshots carry. Cells are written as the workbook holds them; a whole number loses its ".0", nothing else
changes.
"""
import csv
import datetime as dt
import gzip
import hashlib
import io
import json
import sys
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / '.cache/sources'
ICT = dt.timezone(dt.timedelta(hours=7))
TABS = [('dolcondoreg', 0, 'report_month'), ('dolcondomonths', 1, 'report_month')]


def cell(v):
    if v is None:
        return ''
    if isinstance(v, float) and v == int(v):
        return str(int(v))
    return str(v)


def main():
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    path = Path(sys.argv[1])
    saved = dt.datetime.fromtimestamp(path.stat().st_mtime, ICT).isoformat(timespec='seconds')
    book = openpyxl.load_workbook(path, read_only=True, data_only=True)
    SRC.mkdir(parents=True, exist_ok=True)
    record_path = SRC / 'sources-read.json'
    record = json.loads(record_path.read_text('utf-8')) if record_path.exists() else {'reads': []}
    for name, at, first in TABS:
        sheet = book[book.sheetnames[at]]
        rows = [r for r in sheet.iter_rows(values_only=True) if any(v is not None for v in r)]
        head = [cell(v) for v in rows[0]]
        if head[0] != first:
            raise SystemExit(f'{book.sheetnames[at]}: the first column is {head[0]!r}, expected {first!r}')
        out = io.StringIO()
        w = csv.writer(out, lineterminator='\n')
        w.writerow(head)
        for r in rows[1:]:
            w.writerow([cell(v) for v in tuple(r) + (None,) * (len(head) - len(r))][:len(head)])
        raw = out.getvalue().encode('utf-8')
        (SRC / f'{name}.csv.gz').write_bytes(gzip.compress(raw, mtime=0))
        rec = {'file': f'{name}.csv.gz', 'workbook': 'สำเนารายงานการจดทะเบียนอาคารชุดรายเดือนของกรมที่ดิน', 'workbookModified': saved, 'exportSavedAt': saved,
               'tab': book.sheetnames[at], 'columns': head, 'rows': len(rows) - 1, 'csvBytes': len(raw), 'csvSha256': hashlib.sha256(raw).hexdigest()}
        record['reads'] = [r for r in record['reads'] if r['file'] != rec['file']] + [rec]
        print(rec['file'], rec['rows'], 'rows', rec['csvBytes'], 'bytes', rec['csvSha256'][:12])
    record_path.write_text(json.dumps(record, ensure_ascii=False, indent=1) + '\n', 'utf-8')


if __name__ == '__main__':
    main()
