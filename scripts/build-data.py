#!/usr/bin/env python3
"""Build the data of CityMETER · Administrative Area from the research sheet and the production outlines.

The analytical units are the ones the research sheet “Administrative area” counts points in
(09_BOUNDARY_RULES GEO-01): every local administrative unit (อปท.: เทศบาลนคร · เทศบาลเมือง · เทศบาลตำบล · อบต. ·
เมืองพัทยา) outside Bangkok and every แขวง of Bangkok. The province (77, Bangkok included) is the level above. อบจ. and
กรุงเทพมหานคร are governing bodies with no area of their own in this layer and are never added to the units.

Inputs (none of them is committed):
  --sheet      xlsx export of the research sheet “Administrative area” (Google Sheets, 22 tabs)
  --api        production base info: scripts/fetch-base.py output (base-lv0.json, base-{uuid}.json + receipts)
  --geom       production outlines: scripts/fetch-geometry.py output ({MUNICIPALITY|SUBDISTRICT}-{uuid}.json + receipts)
  --mapshaper  the mapshaper executable (topology-preserving simplification of each province's units)
Outputs (under --out, the repository root):
  data/index.json            provinces and units: codes, names, types, districts, production area, label point, bbox
  data/frames/{CODE}.json    the display outlines of one province's units (simplified, coordinates to 1e-5°)
  data/metrics.json          point counts per unit and per province for every layer the sheet counts (11_POI_METRICS)
  data/provinces-data.json   province indicators (15, 16, 18, 20) with their period, unit, source and status
  data/receipts.json         one receipt per production response read (url key, bytes, sha256, retrievedAt)
  data/build-report.json     what was read, what was left out and every reconciliation this build checked

Usage: python3 -I scripts/build-data.py --sheet X.xlsx --api DIR --geom DIR --out . [--mapshaper mapshaper]
"""
import argparse, collections, datetime, hashlib, json, math, os, subprocess, sys, tempfile

import openpyxl
from shapely.geometry import shape, mapping, MultiPolygon, Polygon
from shapely.ops import polylabel
from shapely.validation import make_valid

SHEET_NAME = 'Administrative area'
GEOM_URL = 'https://landometer.com/api/v2/citymeter-v3/grocery/info/geom/{uuid}/{kind}'
BASE_URL = 'https://landometer.com/api/v2/citymeter-v3/base/info/'
COUNTED_OUTLINES_AS_OF = '2026-10-04'  # the outline set the sheet counted in (CM-LAO-2026-10-04, 10_DEMO_BOUNDARIES)
SIMPLIFY_INTERVAL_M = 20
PRECISION = 0.00001

# Unit types: the sheet's area_type, in the order of the legend, with the series slot (LDS DATAVIZ-05,
# `landometer-series-10-v8`) that colours them when the map reads the type. The type words are part of every
# อปท. name, so the type is never told by colour alone.
TYPES = [
    {'id': 'city', 'th': 'เทศบาลนคร', 'en': 'City municipality', 'series': 8},
    {'id': 'town', 'th': 'เทศบาลเมือง', 'en': 'Town municipality', 'series': 6},
    {'id': 'subdistrict-municipality', 'th': 'เทศบาลตำบล', 'en': 'Subdistrict municipality', 'series': 5},
    {'id': 'sao', 'th': 'อบต.', 'en': 'Subdistrict administrative organisation', 'series': 3},
    {'id': 'special', 'th': 'รูปแบบพิเศษ', 'en': 'Special local government', 'series': 1},
    {'id': 'pending', 'th': 'อปท. รอตรวจประเภท', 'en': 'Local government, type under review', 'series': 9},
    {'id': 'khwaeng', 'th': 'แขวง', 'en': 'Khwaeng (Bangkok)', 'series': 7},
]
TYPE_INDEX = {t['th']: i for i, t in enumerate(TYPES)}

# The layers of 11_POI_METRICS shown in this demo. Names, units and groups follow the dataset list of
# CityMETER · Commercial District 0.10.3 (montri-th/commercialdistrict data/neighborhoods.json → datasets) and the
# dataset registry R01_DATASETS.dataset_group (read 2026-12-02); the layers that list has not got are named from the
# sheet's own grain (07_POI_SOURCES) and the Transit demo's layer files (montri-th/transit data/layer-*.json).
# kind: point = points matched inside one unit (JOIN-01/06) · extent = a measured area or whole outlines (JOIN-08)
#       · declared = the source's own khwaeng code (JOIN-07, Bangkok only)
LAYERS = [
    # Land
    ('hotel', 'research.TH.hotel', 'ที่พัก', 'Accommodation', 'Land', 'แห่ง', 'places', 'hotel', 'point'),
    ('shoppingcenter', 'research.TH.shopping', 'ศูนย์การค้าและตลาด', 'Shopping centres and markets', 'Land', 'แห่ง', 'places', 'shoppingcenter', 'point'),
    ('market', 'research.TH.market_food_court', 'ตลาดและศูนย์อาหาร', 'Markets and food courts', 'Land', 'แห่ง', 'places', None, 'point'),
    ('office', 'research.TH.office', 'สำนักงาน', 'Offices', 'Land', 'รายการ', 'records', 'office', 'point'),
    ('housingestate', 'research.TH.housing_estate', 'บ้านจัดสรร', 'Housing estates', 'Land', 'ใบอนุญาต', 'permits', 'housingestate', 'point'),
    ('industrialestate', 'research.TH.industrial_estates/entire_outline_count', 'นิคมอุตสาหกรรม', 'Industrial estates', 'Land', 'แห่ง', 'estates', 'industrialestate', 'extent'),
    ('condo', 'research.TH.condominium/declared_bkk', 'คอนโดมิเนียม', 'Condominiums', 'Land', 'ระเบียนราคาประเมิน', 'appraisal records', None, 'declared'),
    # Location
    ('camera', 'research.TH.camera', 'ร้านกล้อง', 'Camera shops', 'Location', 'สาขา', 'outlets', 'camera', 'point'),
    ('factory', 'research.TH.factory', 'โรงงาน', 'Factories', 'Location', 'ทะเบียน', 'registrations', 'factory', 'point'),
    ('fitness', 'research.TH.fitness', 'ฟิตเนส', 'Fitness', 'Location', 'สาขา', 'branches', 'fitness', 'point'),
    ('grocery', 'research.TH.grocery', 'ร้านค้าปลีกของใช้', 'Grocery', 'Location', 'ร้าน', 'stores', 'grocery', 'point'),
    ('luxurybrands', 'research.TH.luxury', 'แบรนด์หรู', 'Luxury brands', 'Location', 'จุดขาย', 'points of sale', 'luxurybrands', 'point'),
    ('pharmacy', 'research.TH.pharmacy', 'ร้านยา', 'Pharmacies', 'Location', 'ร้าน', 'pharmacies', 'pharmacy', 'point'),
    ('restaurant', 'research.TH.restaurants', 'ร้านอาหาร', 'Restaurants', 'Location', 'ร้าน', 'restaurants', 'restaurant', 'point'),
    ('tourism', 'research.TH.tourism_supply', 'แหล่งท่องเที่ยว', 'Tourist attractions', 'Location', 'แห่ง', 'attractions', 'tourism', 'point'),
    ('fuel', 'production.TH.gasStation', 'สถานีบริการน้ำมัน', 'Fuel stations', 'Location', 'สถานี', 'stations', None, 'point'),
    ('bank', 'research.TH.bank', 'ธนาคาร', 'Banks', 'Location', 'สาขา', 'branches', None, 'point'),
    ('gold', 'research.TH.gold', 'ร้านทอง', 'Gold shops', 'Location', 'สาขา', 'branches', None, 'point'),
    ('optical', 'research.TH.optical', 'ร้านแว่นตา', 'Optical shops', 'Location', 'ร้าน', 'shops', None, 'point'),
    ('apparel', 'research.TH.apparel', 'ร้านเสื้อผ้า', 'Apparel shops', 'Location', 'ร้าน', 'stores', None, 'point'),
    ('beauty', 'research.TH.beauty', 'ร้านเครื่องสำอางและความงาม', 'Beauty stores', 'Location', 'จุดขาย', 'points of sale', None, 'point'),
    ('sport', 'research.TH.sport', 'ร้านกีฬา', 'Sport shops', 'Location', 'ร้าน', 'stores', None, 'point'),
    ('furniture', 'research.TH.furniture', 'เฟอร์นิเจอร์ ของแต่งบ้าน และ DIY', 'Furniture, home and DIY', 'Location', 'ร้าน', 'stores', None, 'point'),
    ('hobby', 'research.TH.hobby', 'ร้านของขวัญ หนังสือ และงานอดิเรก', 'Gifts, books and hobbies', 'Location', 'ร้าน', 'stores', None, 'point'),
    ('clinic', 'research.TH.beauty_clinic', 'คลินิกความงาม', 'Beauty clinics', 'Location', 'สาขา', 'branches', None, 'point'),
    ('massage', 'research.TH.massage_spa', 'นวด สปา และออนเซ็น', 'Massage, spa and onsen', 'Location', 'แห่ง', 'places', None, 'point'),
    ('salon', 'research.TH.salon_barber', 'ร้านทำผมและตัดผม', 'Hair salons and barbers', 'Location', 'ร้าน', 'shops', None, 'point'),
    ('nail', 'research.TH.nail', 'ร้านทำเล็บ', 'Nail salons', 'Location', 'ร้าน', 'salons', None, 'point'),
    ('pet', 'research.TH.pet', 'ร้านและบริการสัตว์เลี้ยง', 'Pet shops and services', 'Location', 'แห่ง', 'places', None, 'point'),
    ('car', 'research.TH.car_service', 'บริการรถยนต์', 'Car services', 'Location', 'แห่ง', 'places', None, 'point'),
    ('playground', 'research.TH.playground', 'สนามเด็กเล่นและเกมเซ็นเตอร์', 'Play and family entertainment', 'Location', 'แห่ง', 'places', None, 'point'),
    ('cinema', 'research.TH.cinema_theatre', 'โรงภาพยนตร์และโรงละคร', 'Cinemas and theatres', 'Location', 'แห่ง', 'sites', None, 'point'),
    ('misc', 'research.TH.miscellaneous', 'ร้านอื่น ๆ (Apple Store)', 'Other stores (Apple Store)', 'Location', 'ร้าน', 'stores', None, 'point'),
    # Living
    ('school', 'research.TH.school', 'สถานศึกษา', 'Schools', 'Living', 'แห่ง', 'schools', 'school', 'point'),
    ('hospital', 'research.TH.hospital', 'สถานพยาบาล', 'Health facilities', 'Living', 'แห่ง', 'facilities', 'hospital', 'point'),
    ('university', 'research.TH.university', 'มหาวิทยาลัย', 'Universities', 'Living', 'แห่ง', 'sites', 'university', 'point'),
    ('temple', 'research.TH.temple', 'ศาสนสถาน', 'Places of worship', 'Living', 'แห่ง', 'places', None, 'point'),
    ('arts', 'research.TH.arts_edutainment', 'พิพิธภัณฑ์ ศิลปะ และแหล่งเรียนรู้', 'Museums, arts and learning', 'Living', 'แห่ง', 'places', None, 'point'),
    ('park', 'research.TH.park/approx_area_rai_40m_interior_cells', 'สวนสาธารณะ', 'Parks', 'Living', 'ไร่', 'rai', None, 'extent'),
    ('rail', 'research.TH.transit', 'สถานีราง', 'Rail stations', 'Living', 'สถานี–สาย', 'station-line records', 'transit', 'point'),
    ('srt', 'research.TH.transit/srt', 'รถไฟทางไกล (รฟท.)', 'Long-distance rail stops (SRT)', 'Living', 'จุดจอด', 'stops', 'transit', 'point'),
    ('intercity', 'research.TH.transit/intercity', 'รถโดยสารระหว่างเมือง (บขส. · สถานีขนส่ง)', 'Intercity buses (BKS · bus terminals)', 'Living', 'จุด', 'points', 'transit', 'point'),
    ('air', 'research.TH.transit/air', 'ท่าอากาศยาน', 'Airports', 'Living', 'แห่ง', 'airports', 'transit', 'point'),
    ('boat', 'research.TH.transit/boat', 'ท่าเรือ', 'Piers', 'Living', 'ท่า', 'piers', 'transit', 'point'),
    ('brt', 'research.TH.transit/brt', 'สถานี BRT', 'BRT stations', 'Living', 'สถานี', 'stations', 'transit', 'point'),
    ('moto', 'research.TH.transit/motorcycle_taxi', 'วินมอเตอร์ไซค์รับจ้าง', 'Motorcycle-taxi stands', 'Living', 'จุด', 'stands', 'transit', 'point'),
]
# Layers the sheet lists with no admitted match (07_POI_SOURCES assignment_status held_no_eligible_point_match):
# named on the method page, never drawn as a measure.
HELD = ['research.TH.government_office', 'research.TH.industrial_estates', 'production.TH.nonBank']


def sha256_bytes(b):
    return hashlib.sha256(b).hexdigest()


def rows_of(wb, tab):
    ws = wb[tab]
    rows = [list(r) for r in ws.iter_rows(values_only=True)]
    while rows and all(c is None for c in rows[-1]):
        rows.pop()
    hdr = rows[0]
    out = []
    for r in rows[1:]:
        r = r + [None] * (len(hdr) - len(r))
        out.append(dict(zip(hdr, r)))
    return hdr, out


def num(v):
    if v is None or v == '':
        return None
    try:
        x = float(v)
    except (TypeError, ValueError):
        return None
    return x if math.isfinite(x) else None


def intish(x):
    return int(round(x)) if x is not None and abs(x - round(x)) < 1e-9 else x


def text(v):
    return '' if v is None else str(v).strip()


def polygonal(geom):
    """make_valid, then keep the polygonal parts only (GEO-04: polygon/multipolygon)."""
    g = make_valid(geom) if not geom.is_valid else geom
    if g.geom_type == 'Polygon':
        return g
    if g.geom_type == 'MultiPolygon':
        return g
    polys = []
    for part in getattr(g, 'geoms', []):
        if part.geom_type == 'Polygon':
            polys.append(part)
        elif part.geom_type == 'MultiPolygon':
            polys.extend(part.geoms)
    return MultiPolygon(polys) if polys else None


def label_point(g):
    biggest = max(g.geoms, key=lambda p: p.area) if g.geom_type == 'MultiPolygon' else g
    try:
        p = polylabel(biggest, tolerance=0.0002)
    except Exception:  # noqa: BLE001 — a degenerate ring falls back to the representative point
        p = biggest.representative_point()
    if not g.contains(p):
        p = g.representative_point()
    return [round(p.x, 5), round(p.y, 5)]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--sheet', required=True)
    ap.add_argument('--api', required=True)
    ap.add_argument('--geom', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--mapshaper', default='mapshaper')
    a = ap.parse_args()
    report = {'problems': [], 'notes': []}
    problem = report['problems'].append

    sheet_bytes = open(a.sheet, 'rb').read()
    wb = openpyxl.load_workbook(a.sheet, read_only=True)
    tabs = [ws.title for ws in wb.worksheets]

    # ---------- production gazetteer ----------
    lv0 = json.load(open(os.path.join(a.api, 'base-lv0.json'), encoding='utf-8'))['value']
    prov_by_uuid, prov_by_code2 = {}, {}
    muni, subd = {}, {}
    for p in lv0['provinceInfos']:
        base = json.load(open(os.path.join(a.api, f"base-{p['id']}.json"), encoding='utf-8'))['value']
        prov_by_uuid[p['id']] = p
        prov_by_code2[p['code']] = p
        for m in base.get('municipalityInfos') or []:
            muni[m['id']] = {**m, 'province': p['abbrEn']}
        if p['abbrEn'] == 'BKK':
            for s in base.get('subdistrictInfos') or []:
                subd[s['id']] = {**s, 'province': 'BKK'}
            bkk_districts = {d['code']: d for d in base.get('districtInfos') or []}

    # ---------- the sheet ----------
    _, provinces13 = rows_of(wb, '13_PROVINCES')
    _, lao01 = rows_of(wb, '01_LAO')
    _, khw03 = rows_of(wb, '03_KHWAENG')
    _, cross04 = rows_of(wb, '04_SOURCE_CROSSWALK')
    _, bound10 = rows_of(wb, '10_DEMO_BOUNDARIES')
    metric_hdr, metrics11 = rows_of(wb, '11_POI_METRICS')
    _, sources07 = rows_of(wb, '07_POI_SOURCES')
    _, context14 = rows_of(wb, '14_PROVINCE_POI_CONTEXT')
    _, ind15 = rows_of(wb, '15_PROVINCE_INDICATORS')
    _, monthly16 = rows_of(wb, '16_PROVINCE_MONTHLY')
    _, annual18 = rows_of(wb, '18_PROVINCE_ANNUAL')
    _, service20 = rows_of(wb, '20_PROVINCE_SERVICE_SOURCES')
    _, releases12 = rows_of(wb, '12_LAYER_RELEASES')
    _, locales19 = rows_of(wb, '19_LOCALE_INSIGHT_LINKS')

    code3_of_code2 = {}
    provinces = []
    for r in provinces13:
        c2 = text(r['province_code'])
        p = prov_by_code2.get(c2)
        if not p:
            problem(f'13_PROVINCES {c2}: not in production lv0')
            continue
        if text(r['citymeter_code3']) != p['abbrEn'] or text(r['citymeter_uuid']) != p['id']:
            problem(f'13_PROVINCES {c2}: code3/uuid differ from production ({r["citymeter_code3"]} {r["citymeter_uuid"]})')
        code3_of_code2[c2] = p['abbrEn']
        provinces.append({'id': p['abbrEn'], 'code': c2, 'uuid': p['id'], 'name': text(r['ชื่อจังหวัด']) or p['nameTh'],
                          'nameEn': text(r['province_name_en']) or p['nameEn'], 'areaSqm': p['areaSqm']})
    if len(provinces) != 77:
        problem(f'{len(provinces)} provinces in 13_PROVINCES')

    # The family's province outlines (same file as every CityMETER demo): label and bbox for the camera.
    fam = json.load(open(os.path.join(a.out, 'data/provinces.geojson'), encoding='utf-8'))
    fam_props = {f['properties']['id']: f['properties'] for f in fam['features']}
    for p in provinces:
        fp = fam_props.get(p['id'])
        if not fp:
            problem(f'{p["id"]}: no outline in data/provinces.geojson')
            continue
        p['label'], p['bbox'] = fp['label'], fp['bbox']

    lao_by_code = {text(r['lao_code']): r for r in lao01}
    khw_by_code = {text(r['khwaeng_code']): r for r in khw03}
    cross_by_id = {text(r['area_id']): r for r in cross04}
    metrics_by_id = {text(r['area_id']): r for r in metrics11}

    # ---------- units: every analytical outline of 10_DEMO_BOUNDARIES ----------
    units = []
    receipts = []
    for r in bound10:
        area_id = text(r['area_id'])
        if area_id.startswith('TH-PROV-'):
            continue
        typ = text(r['area_type'])
        if typ not in TYPE_INDEX:
            problem(f'{area_id}: area_type {typ!r} unknown')
            continue
        cw = cross_by_id.get(area_id) or {}
        code2 = text(cw.get('province_code'))
        prov = code3_of_code2.get(code2)
        key = text(r['source_key'])
        if area_id.startswith('TH-LAO-'):
            uuid = text(r['geometry_key'])
            m = muni.get(uuid)
            if not m:
                problem(f'{area_id}: production municipality {uuid} not found')
                continue
            if m['code'] != key:
                problem(f'{area_id}: production code {m["code"]} ≠ sheet {key}')
            if prov and m['province'] != prov:
                problem(f'{area_id}: production province {m["province"]} ≠ sheet {prov}')
            prov = prov or m['province']
            l1 = lao_by_code.get(key) or {}
            district = text(l1.get('amphoe_th'))
            unit = {'id': area_id, 'code': key, 'kind': 'M', 'type': TYPE_INDEX[typ], 'name': text(r['ชื่อพื้นที่']) or m['nameTh'],
                    'nameEn': '', 'province': prov, 'district': district, 'districtEn': '', 'areaSqm': m['areaSqm'],
                    'uuid': uuid, 'geomKind': 'MUNICIPALITY'}
            if text(l1.get('current_type_th')) and text(l1.get('current_type_th')) != typ:
                unit['currentType'] = text(l1['current_type_th'])
                unit['currentTypeUrl'] = text(l1.get('current_type_evidence_url'))
        else:
            k = khw_by_code.get(key)
            if not k:
                problem(f'{area_id}: no 03_KHWAENG row')
                continue
            uuid = text(k['citymeter_area_uuid'])
            s = subd.get(uuid)
            if not s:
                problem(f'{area_id}: production subdistrict {uuid} not found')
                continue
            if s['code'] != key:
                problem(f'{area_id}: production code {s["code"]} ≠ sheet {key}')
            prov = 'BKK'
            unit = {'id': area_id, 'code': key, 'kind': 'S', 'type': TYPE_INDEX[typ], 'name': text(k['ชื่อแขวง']) or s['nameTh'],
                    'nameEn': text(k['khwaeng_name_en']) or (s.get('nameEn') or ''), 'province': 'BKK',
                    'district': text(k['ชื่อเขต']), 'districtEn': text(k['khet_name_en']), 'districtCode': text(k['khet_code']),
                    'areaSqm': s['areaSqm'], 'uuid': uuid, 'geomKind': 'SUBDISTRICT'}
        # production outline + receipt
        path = os.path.join(a.geom, f"{unit['geomKind']}-{unit['uuid']}.json")
        meta_path = path[:-5] + '.meta.json'
        if not os.path.exists(path):
            problem(f'{area_id}: outline not fetched')
            continue
        body = open(path, 'rb').read()
        meta = json.load(open(meta_path, encoding='utf-8'))
        if sha256_bytes(body) != meta['sha256']:
            problem(f'{area_id}: outline bytes differ from their receipt')
        receipts.append([unit['geomKind'][0], unit['uuid'], meta['bytes'], meta['sha256'], meta['retrievedAt']])
        # The sheet records the SHA-256 of the production response it counted points in (10_DEMO_BOUNDARIES,
        # GEO-07): an outline read today with the same bytes is the outline the counts were made in.
        if unit['kind'] == 'M':
            same = text(r['source_geometry_sha256']) == meta['sha256']
            report.setdefault('outlineSameAsSheet', collections.Counter())['same' if same else 'differs'] += 1
            if not same:
                report['notes'].append(f'{area_id}: production outline differs from the one the sheet counted in')
        geom = polygonal(shape(json.loads(json.loads(body)['value'])))
        if geom is None or geom.is_empty:
            problem(f'{area_id}: outline has no polygon')
            continue
        unit['geom'] = geom
        unit['label'] = label_point(geom)
        b = geom.bounds
        unit['bbox'] = [round(b[0], 5), round(b[1], 5), round(b[2], 5), round(b[3], 5)]
        units.append(unit)

    # Order: province (gazetteer order), then type, then name — stable index for the columnar arrays.
    porder = {p['id']: i for i, p in enumerate(provinces)}
    units.sort(key=lambda u: (porder.get(u['province'], 99), u['district'], u['type'], u['name'], u['id']))
    index_of = {u['id']: i for i, u in enumerate(units)}
    report['units'] = len(units)
    report['unitsByType'] = dict(collections.Counter(TYPES[u['type']]['th'] for u in units))

    # ---------- metrics (11_POI_METRICS), sparse per layer ----------
    sources_by_col = {}
    for s in sources07:
        if text(s.get('source_kind')) in ('spatial_staging', 'extent_staging') and s.get('layer_id'):
            sources_by_col[text(s['layer_id'])] = s
    states = collections.Counter()
    no_result = []
    for u in units:
        mr = metrics_by_id.get(u['id'])
        if not mr:
            problem(f'{u["id"]}: no 11_POI_METRICS row')
            continue
        states[text(mr['result_state'])] += 1
        if text(mr['result_state']) != 'partial_snapshot_observed':
            no_result.append(index_of[u['id']])
    report['metricStates'] = dict(states)

    ctx_by = collections.defaultdict(dict)
    for r in context14:
        ctx_by[text(r['layer_id'])][code3_of_code2.get(text(r['province_code']))] = r

    layers = []
    for key, col, th, en, group, unit_th, unit_en, demo, kind in LAYERS:
        if col not in metric_hdr:
            problem(f'layer {key}: column {col} not in 11_POI_METRICS')
            continue
        src = sources_by_col.get(col) or {}
        pairs, total = [], 0
        per_prov = collections.Counter()
        for u in units:
            v = num((metrics_by_id.get(u['id']) or {}).get(col))
            if v is None:
                continue
            if v <= 0:
                problem(f'layer {key}: {u["id"]} has {v}')
                continue
            v = intish(v)
            pairs.append([index_of[u['id']], v])
            total += v
            per_prov[u['province']] += v
        # Province rows of 14_PROVINCE_POI_CONTEXT must equal the sums (JOIN-10).
        ctx = ctx_by.get(col, {})
        mism = []
        for p in provinces:
            want = num((ctx.get(p['id']) or {}).get('observed_records'))
            got = per_prov.get(p['id'], 0)
            if ctx and (want or 0) != got:
                mism.append(f"{p['id']} sheet {want} vs units {got}")
        if mism:
            report['notes'].append(f'layer {key}: 14_PROVINCE_POI_CONTEXT differs from the unit sums in {len(mism)} provinces ({"; ".join(mism[:4])})')
        layers.append({
            'key': key, 'column': col, 'th': th, 'en': en, 'group': group, 'unitTh': unit_th, 'unitEn': unit_en,
            'demo': demo, 'kind': kind, 'name': text(src.get('ชื่อชุดข้อมูล')), 'period': text(src.get('reference_period')),
            'grain': text(src.get('grain')), 'inputRecords': intish(num(src.get('input_records'))),
            'matchedLao': intish(num(src.get('matched_lao'))), 'matchedKhwaeng': intish(num(src.get('matched_khwaeng'))),
            'status': text(src.get('assignment_status')), 'scope': text(src.get('coverage_scope')).split(' · review=')[0],
            'rights': text(src.get('rights')), 'total': intish(total), 'units': len(pairs),
            'province': {p: intish(v) for p, v in sorted(per_prov.items())}, 'values': pairs,
        })
    held = []
    for col in HELD:
        s = sources_by_col.get(col) or {}
        held.append({'column': col, 'name': text(s.get('ชื่อชุดข้อมูล')), 'inputRecords': intish(num(s.get('input_records'))),
                     'status': text(s.get('assignment_status'))})

    # ---------- province indicators ----------
    ind_by = {code3_of_code2.get(text(r['province_code'])): r for r in ind15}
    svc_by = {code3_of_code2.get(text(r['province_code'])): r for r in service20}
    ann_by = collections.defaultdict(dict)
    for r in annual18:
        y = intish(num(r['year']))
        ann_by[code3_of_code2.get(text(r['official_province_code']))][y] = r
    mon_by = collections.defaultdict(list)
    for r in monthly16:
        mon_by[code3_of_code2.get(text(r['province_code']))].append(r)

    def series(rows, field):
        return [[text(r['period']), intish(num(r[field]))] for r in sorted(rows, key=lambda r: text(r['period'])) if num(r[field]) is not None]

    pdata = {}
    for p in provinces:
        i, s, ann = ind_by.get(p['id']) or {}, svc_by.get(p['id']) or {}, ann_by.get(p['id']) or {}
        v = lambda row, f: intish(num(row.get(f)))  # noqa: E731
        income = {}
        for y in sorted(ann):
            r = ann[y]
            if num(r.get('local_income_total_million_thb')) is not None:
                income[str(y)] = {'total': num(r['local_income_total_million_thb']), 'self': num(r.get('self_collected_million_thb')),
                                  'allocated': num(r.get('state_allocated_million_thb')), 'grants': num(r.get('state_funded_grants_million_thb')),
                                  'status': text(r.get('status'))}
        road = ann.get(2024) or {}
        pdata[p['id']] = {
            'population': {'2025-10': v(i, 'registered_population_2025_10'), '2026-10': v(i, 'registered_population_2026_10'),
                           'yoyPct': num(i.get('registered_population_yoy_pct'))},
            'visitors': {'month': v(i, 'visitors_2026_10'), 'thai': v(i, 'thai_visitors_2026_10'), 'foreign': v(i, 'foreign_visitors_2026_10'),
                         'occupancyPct': num(i.get('occupancy_pct_2026_10')), 'receiptsMillion': num(i.get('tourism_revenue_million_thb_2026_10')),
                         'monthPrev': v(i, 'visitors_2025_10'), 'twelve': v(i, 'visitors_12m_to_2026_10'), 'twelvePrev': v(i, 'visitors_12m_to_2025_10'),
                         'twelveReceiptsMillion': num(i.get('tourism_revenue_million_thb_12m_to_2026_10')), 'status': text(i.get('mot_status_2026_10'))},
            'cars': {'oct2026': v(i, 'dlt_ry1_ry2_ry3_oct_2026_total'), 'ry1': v(i, 'dlt_ry1_ry2_ry3_oct_2026_ry1'), 'ry2': v(i, 'dlt_ry1_ry2_ry3_oct_2026_ry2'),
                     'ry3': v(i, 'dlt_ry1_ry2_ry3_oct_2026_ry3'), 'oct2025': v(i, 'dlt_ry1_ry2_ry3_oct_2025_total'), 'octYoyPct': num(i.get('dlt_ry1_ry2_ry3_oct_yoy_pct')),
                     'janOct2026': v(i, 'dlt_ry1_ry2_ry3_jan_oct_2026_total'), 'janOct2025': v(i, 'dlt_ry1_ry2_ry3_jan_oct_2025_total'),
                     'janOctYoyPct': num(i.get('dlt_ry1_ry2_ry3_jan_oct_yoy_pct')),
                     'fy': {str(y): v(i, f'dlt_ry1_ry2_ry3_fy_{y}_total') for y in (2021, 2022, 2023, 2024, 2025)}},
            'gpp': {'million': num(i.get('gpp_2024_current_price_million_thb')), 'perCapita': v(i, 'gpp_per_capita_2024_thb'), 'revision': text(i.get('gpp_revision'))},
            # the newest year of tab 18; a year the sheet took from the department's document is in the tab too
            'laoIncome': {'rows': v(i, 'lao_fy2024_rows'), 'status': text(i.get('lao_fy2024_status')), 'years': income, 'latestYear': max(income) if income else None,
                          'latestMillion': income[max(income)]['total'] if income else None},
            'roads': {'km': num(i.get('reported_local_road_2024_km')), 'status': text(i.get('local_road_2024_status')),
                      'records': v(road, 'reported_local_route_records'), 'concrete': num(road.get('concrete_km')), 'asphalt': num(road.get('asphalt_km')),
                      'gravel': num(road.get('gravel_km'))},
            'schools': {'rows': v(s, 'school_and_child_centre_source_rows'), 'schools': v(s, 'school_source_rows_excl_child_centres'),
                        'childCentres': v(s, 'child_centre_source_rows'), 'obec': v(s, 'obec_public_school_source_rows'), 'international': v(s, 'international_source_rows'),
                        'studentsRows': v(s, 'source_rows_with_positive_reported_students'), 'students': v(s, 'reported_students_partial_sum'),
                        'teachersRows': v(s, 'source_rows_with_positive_reported_teachers'), 'teachers': v(s, 'reported_teachers_partial_sum'),
                        'snapshot': text(s.get('snapshot_retrieved_on')), 'year': v(s, 'source_year_ce')},
            'health': {'citymeter': v(s, 'citymeter_facility_source_rows'), 'hcode': v(s, 'supplemental_hcode_source_rows'),
                       'hospitals': v(s, 'citymeter_hospital_type_source_rows'), 'subdistrictHealth': v(s, 'citymeter_subdistrict_health_promoting_hospital_source_rows'),
                       'primaryCare': v(s, 'citymeter_primary_care_and_health_center_source_rows'), 'clinics': v(s, 'citymeter_clinic_source_rows'),
                       'bedsRows': v(s, 'citymeter_source_rows_with_reported_beds'), 'beds': v(s, 'citymeter_source_rows_reported_beds_sum')},
            'monthly': {'visitors': series(mon_by.get(p['id'], []), 'mots_visitors'),
                        'cars': series(mon_by.get(p['id'], []), 'dlt_ry1_ry2_ry3_reported_sum')},
        }

    # ---------- frames: one file per province, topology-preserving simplification ----------
    by_prov = collections.defaultdict(list)
    for u in units:
        by_prov[u['province']].append(u)
    frame_hashes = {}
    os.makedirs(os.path.join(a.out, 'data/frames'), exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for p in provinces:
            feats = [{'type': 'Feature', 'properties': {'i': index_of[u['id']]}, 'geometry': mapping(u['geom'])} for u in by_prov.get(p['id'], [])]
            src = os.path.join(tmp, f"{p['id']}-in.json")
            dst = os.path.join(tmp, f"{p['id']}-out.json")
            json.dump({'type': 'FeatureCollection', 'features': feats}, open(src, 'w'))
            cmd = [a.mapshaper, '-i', src, '-simplify', f'interval={SIMPLIFY_INTERVAL_M}', 'keep-shapes', '-o', dst, f'precision={PRECISION}', 'format=geojson']
            res = subprocess.run(cmd, capture_output=True, text=True)
            if res.returncode != 0:
                sys.exit(f"mapshaper failed for {p['id']}: {res.stderr}")
            out = json.load(open(dst))
            features = []
            for f in out['features']:
                i = f['properties']['i']
                if f.get('geometry') is None:
                    problem(f"{units[i]['id']}: outline lost in simplification")
                    continue
                features.append({'type': 'Feature', 'id': i, 'properties': {'i': i}, 'geometry': f['geometry']})
            if len(features) != len(feats):
                problem(f"{p['id']}: {len(feats)} units in, {len(features)} outlines out")
            frame = {'metadata': {'province': p['id'], 'units': len(features),
                                  'source': 'CityMETER production outlines (public read-only API, grocery/info/geom/{uuid}/MUNICIPALITY · SUBDISTRICT for Bangkok)',
                                  'simplification': f'mapshaper -simplify interval={SIMPLIFY_INTERVAL_M} keep-shapes (shared edges kept shared), precision {PRECISION}°',
                                  'limits': 'Outlines for navigation and for reading this dataset; not an official boundary certificate.'},
                     'units': {'type': 'FeatureCollection', 'features': features}}
            path = os.path.join(a.out, f"data/frames/{p['id']}.json")
            with open(path, 'w', encoding='utf-8') as fh:
                json.dump(frame, fh, ensure_ascii=False, separators=(',', ':'))
            frame_hashes[p['id']] = sha256_bytes(open(path, 'rb').read())

    # ---------- index ----------
    for p in provinces:
        mine = by_prov.get(p['id'], [])
        p['level'] = 'S' if p['id'] == 'BKK' else 'M'
        p['units'] = len(mine)
        p['types'] = {TYPES[t]['id']: n for t, n in sorted(collections.Counter(u['type'] for u in mine).items())}
        if p['id'] == 'BKK':
            p['districts'] = len({u['district'] for u in mine})
    cols = {k: [] for k in ('id', 'code', 'kind', 'type', 'name', 'nameEn', 'province', 'district', 'districtEn', 'areaSqm', 'label', 'bbox')}
    extra = {}
    for i, u in enumerate(units):
        for k in cols:
            cols[k].append(u.get(k, ''))
        if u.get('currentType'):
            extra[str(i)] = {'currentType': u['currentType'], 'evidence': u.get('currentTypeUrl', '')}
    # Production locales tied to one แขวง (19_LOCALE_INSIGHT_LINKS khwaeng_id: the locale's box lies inside one แขวง of
    # both the BMA and the CityMETER outlines, JOIN-12). A link to the locale's production page, never a value.
    locales = collections.defaultdict(list)
    for r in locales19:
        kid = text(r.get('khwaeng_id'))
        if not kid or kid not in index_of:
            continue
        locales[str(index_of[kid])].append([text(r['locale_id']), text(r['locale_name_th']), text(r['locale_name_en'])])
    report['localesLinked'] = sum(len(v) for v in locales.values())
    receipts.sort()
    receipts_sha = sha256_bytes(json.dumps(receipts, separators=(',', ':')).encode())
    base_receipts = {}
    for f in sorted(os.listdir(a.api)):
        if f.endswith('.meta.json'):
            m = json.load(open(os.path.join(a.api, f)))
            base_receipts[f[:-10]] = [m['bytes'], m['sha256'], m['retrievedAt']]
    retrieved = sorted(r[4] for r in receipts)
    sheet_release = [text(r['release_id']) for r in releases12 if text(r['release_id']).startswith('ADMIN-')]
    built_on = datetime.date.today().isoformat()
    index = {
        # `meta`: the dates this file states, under keys the family's release record reads (citymeter-pages-deploy
        # assemble.py describe_demo: keys ending asOf/On/From/To); `metadata` keeps the full provenance.
        'meta': {'sheetReadOn': built_on, 'baseInfoReadOn': min(v[2] for v in base_receipts.values())[:10],
                 'outlinesFrom': retrieved[0][:10], 'outlinesTo': retrieved[-1][:10],
                 'countedOutlinesAsOf': COUNTED_OUTLINES_AS_OF, 'builtOn': built_on},
        'metadata': {
            'dataset': 'Administrative area', 'registryId': 'research.TH.local-administrative-organizations', 'builtOn': built_on,
            'sheet': {'name': SHEET_NAME, 'exportSha256': sha256_bytes(sheet_bytes), 'tabs': len(tabs), 'releases': sheet_release},
            'gazetteer': {'source': 'CityMETER production base info (public read-only API): codes, Thai names, areaSqm',
                          'endpoint': BASE_URL + 'lv0 · lv1/{province uuid}', 'receipts': len(base_receipts),
                          'retrievedOn': min(v[2] for v in base_receipts.values())[:10]},
            'outlines': {'source': 'CityMETER production outlines (public read-only API)', 'endpoint': GEOM_URL,
                         'units': len(receipts), 'receiptsSha256': receipts_sha, 'retrievedFrom': retrieved[0][:10], 'retrievedTo': retrieved[-1][:10],
                         'simplification': f'mapshaper interval={SIMPLIFY_INTERVAL_M} m keep-shapes, precision {PRECISION}°'},
            'provinceOutlines': 'data/provinces.geojson — the province outlines of every CityMETER demo (montri-th/tourism@8e887ed, from montri-th/pharmacy: production subdistricts dissolved), byte for byte',
            'areaSqm': 'production value from base info; never recomputed from the simplified outline',
            'frames': frame_hashes,
            'limits': 'Administrative units for navigation and for reading this dataset; not an official boundary certificate (sheet 10_DEMO_BOUNDARIES legal_status not_statutory_verified).',
        },
        'types': TYPES,
        'provinces': provinces,
        'units': cols,
        'typeEvidence': extra,
        'locales': dict(locales),
    }
    with open(os.path.join(a.out, 'data/index.json'), 'w', encoding='utf-8') as fh:
        json.dump(index, fh, ensure_ascii=False, separators=(',', ':'))

    metrics = {
        'metadata': {
            'dataset': 'Administrative area', 'builtOn': built_on, 'tab': '11_POI_METRICS',
            'rule': 'A point counts in a unit when it lies strictly inside one unit, at least about 30 m from its edge (09_BOUNDARY_RULES JOIN-01, JOIN-06); edge, overlap and conflicting points are left out of every count. Layers are counted in their own units and never added together (JOIN-02).',
            'missing': 'A unit with no value for a layer has no record of that layer counted under the rule in this snapshot; it is not a measured zero (JOIN-03).',
            'snapshot': 'Each layer is read as the sheet recorded it (07_POI_SOURCES reference_period).',
            'noResult': no_result,
        },
        'layers': layers,
        'held': held,
    }
    with open(os.path.join(a.out, 'data/metrics.json'), 'w', encoding='utf-8') as fh:
        json.dump(metrics, fh, ensure_ascii=False, separators=(',', ':'))

    sources = {}
    for s in sources07:
        if text(s.get('source_kind')) in ('official_province_indicator', 'production_province_indicator', 'external_province_indicator'):
            sources[text(s['layer_id'])] = {'name': text(s.get('ชื่อชุดข้อมูล')), 'url': text(s.get('source_url')) if 'docs.google.com' not in text(s.get('source_url')) else '',
                                            'period': text(s.get('reference_period')), 'grain': text(s.get('grain')), 'scope': text(s.get('coverage_scope')),
                                            'rights': text(s.get('rights')), 'status': text(s.get('assignment_status'))}
    with open(os.path.join(a.out, 'data/provinces-data.json'), 'w', encoding='utf-8') as fh:
        json.dump({'metadata': {'dataset': 'Administrative area', 'builtOn': built_on, 'tabs': ['15_PROVINCE_INDICATORS', '16_PROVINCE_MONTHLY', '18_PROVINCE_ANNUAL', '20_PROVINCE_SERVICE_SOURCES'],
                                'sources': sources},
                   'provinces': pdata}, fh, ensure_ascii=False, separators=(',', ':'))

    with open(os.path.join(a.out, 'data/receipts.json'), 'w', encoding='utf-8') as fh:
        json.dump({'about': 'One receipt per production response this build read: [kind M|S, uuid, bytes, sha256, retrievedAt] for outlines; {name: [bytes, sha256, retrievedAt]} for base info.',
                   'outlines': receipts, 'outlinesSha256': receipts_sha, 'baseInfo': base_receipts}, fh, ensure_ascii=False, separators=(',', ':'))

    report.update({'builtOn': built_on, 'sheetExportSha256': sha256_bytes(sheet_bytes), 'layers': len(layers), 'held': [h['column'] for h in held],
                   'noResultUnits': len(no_result), 'frames': len(frame_hashes)})
    with open(os.path.join(a.out, 'data/build-report.json'), 'w', encoding='utf-8') as fh:
        json.dump(report, fh, ensure_ascii=False, indent=1)
    print(json.dumps({k: v for k, v in report.items() if k != 'notes'}, ensure_ascii=False, indent=1)[:3000])
    for n in report['notes']:
        print('note:', n)
    if report['problems']:
        sys.exit(f"{len(report['problems'])} problems")


if __name__ == '__main__':
    main()
