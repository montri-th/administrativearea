#!/usr/bin/env python3
"""CityMETER · Administrative Area — what another reader needs beside the packs of data/market (DATA_METHOD.md, section 29).

    python3 -I scripts/build-notes.py --family <folder of the demos' checkouts> [--noted-on YYYY-MM-DD] [--check]

  data/market/zones/index.json    what the neighbourhoods of 31 kinds are made of: how an id is made and kept, what the letter of
                                  a name's source means, the licence of the outlines, and for each kind its file with SHA-256,
                                  the day of its data, how much of the register had a point, which rows were left out, how many
                                  differences from other businesses were found and how many surveys of customers were read; and
                                  the same for the clusters of factories and new companies (data/market/clusters)
  data/market/count-rules.json    one sentence for each dataset that says which rows are counted, which are not, and the field
                                  that tells them apart in the demo's own file
  data/market/zones/<kind>.json   the English names the base map does not have are filled in (scripts/market/zone_english.py)

Every number is counted here from the files; the sentences are the demos' own rules.
"""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts' / 'market'))
from zone_english import fill          # noqa: E402

read = lambda p: json.loads(Path(p).read_text(encoding='utf-8'))
dumps = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
pretty = lambda o: json.dumps(o, ensure_ascii=False, indent=1, allow_nan=False) + '\n'
SHOPS = 'apparel bank beautyclinic beautystores carservice cinematheatre furniture goldshops hobbystores massagespa nail nonbank pet playground salonbarber sportstores'.split()
PLACED = {'own': {'th': 'จุดของร้านเองที่แหล่งหรือชีตวิจัยระบุ', 'en': "the shop's own point, as its source or the research sheet states it"},
          'venue': {'th': 'จุดของศูนย์หรือสถานที่ที่ร้านตั้งอยู่ ตามทะเบียนศูนย์การค้าของ CityMETER', 'en': 'the point of the centre or place the shop is in, from the venue register of CityMETER · Shopping Center'},
          'host': {'th': 'จุดของสถานที่ที่ร้านตั้งอยู่ ตามชีตวิจัย', 'en': 'the point of the place the shop is in, from the research sheet'},
          'unverified': {'th': 'จุดที่ยังไม่ยืนยัน แสดงบนแผนที่ได้แต่ไม่ใช้วัดระยะ', 'en': 'a point nobody has confirmed: shown on the map, not used to measure'}}


def commit(folder):
    return subprocess.run(['git', '-C', str(folder), 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip()


def zones(noted):
    """→ {file name: text}: the packs with their English names, and their index"""
    subs = {s[0]: s[2] for s in read(ROOT / 'data/market/names.json')['subdistricts']}
    index = read(ROOT / 'data/market/index.json')
    files, kinds, left = {}, {}, []
    for path in sorted((ROOT / 'data/market/zones').glob('*.json')):
        if path.name == 'index.json':
            continue
        pack = read(path)
        left += fill(pack, subs)
        text = dumps(pack)
        files[path.name] = text
        by = pack['fields'].index('by')
        names = {}
        for z in pack['zones']:
            names[z[by]] = names.get(z[by], 0) + 1
        cfg, share = index['datasets'][pack['dataset']], pack['placed'] / pack['counted']
        kinds[pack['dataset']] = {'th': cfg['th'], 'en': cfg['en'], 'file': path.name, 'sha256': hashlib.sha256(text.encode()).hexdigest(), 'builtOn': pack['builtOn'], 'asOf': pack['asOf'],
                                  'counted': pack['counted'], 'placed': pack['placed'], 'placedShare': round(share, 3), 'use': 'count' if share >= .7 else 'atLeast' if share >= .3 else 'whereOnly',
                                  'neighbourhoods': len(pack['zones']), 'alike': len(pack['openings']), 'likenessAuc': (pack.get('fit') or {}).get('auc'), 'namesFrom': dict(sorted(names.items())),
                                  **({'readBy': pack['rule']} if pack.get('rule') else {}), 'whyRows': len(pack['why']['rows']) if pack.get('why') else None, 'askedRows': len(pack.get('asked') or []),
                                  'pointsFrom': {'th': cfg['sourceTh'], 'en': cfg['sourceEn']}}
    if left:
        raise SystemExit('no English name in scripts/market/names-en.json: ' + ' | '.join(sorted(set(left))[:20]))
    files['index.json'] = pretty({
        'schema': 'citymeter-zones-index/1', 'notedOn': noted,
        'id': {'th': 'Z ตามด้วย geohash 8 ตัวของจุดกลางย่าน ส่วนบริเวณที่คล้ายกันแต่ยังไม่มีร้านขึ้นต้นด้วย O · สร้างใหม่ทุกรอบข้อมูล รหัสคงเดิมเมื่อจุดกลางยังอยู่ในช่องเดิม (ราว 38 × 19 ม.) · รหัสเก่าที่ย้ายแล้วยังเปิดย่านที่อยู่ตรงนั้นวันนี้ได้ เพราะรหัสบอกตำแหน่งในตัว และ moved บอกคู่เก่า→ใหม่ของรอบล่าสุด',
               'en': 'Z and the eight-letter geohash of the middle of the neighbourhood; O for a place that looks the same and has none. Built again in every data round: an id stays while the middle stays in its cell (about 38 × 19 m). An id that has moved still opens the neighbourhood that stands there today, because it says where it is, and `moved` lists the pairs of the latest round, old → new.'},
        'moved': {**read(ROOT / 'scripts/market/zone-moves.json'), 'note': {'th': 'รหัสของรุ่นก่อนที่จุดกลางย่านย้ายช่อง แยกตามชนิดธุรกิจ เก่า → ใหม่ · null คือตรงนั้นไม่มีย่านของธุรกิจนั้นแล้ว',
                                                                             'en': 'ids of the release before whose middle went to another cell, by kind of business, old → new; null where no neighbourhood of that kind stands there any more'}},
        'nameFrom': {'r': {'th': 'ชื่อย่านในทะเบียนย่านของ CityMETER', 'en': 'the neighbourhood registry of CityMETER', 'draft': True},
                     'c': {'th': 'ชื่อศูนย์การค้าที่ตั้งอยู่ตรงนั้น', 'en': 'the centre that stands there', 'draft': True}, 'm': {'th': 'ชื่อตลาดที่ตั้งอยู่ตรงนั้น', 'en': 'the market that stands there', 'draft': True},
                     's': {'th': 'ชื่อสถานีที่ใกล้ที่สุด', 'en': 'the nearest station', 'draft': True}, 'w': {'th': 'ชื่อถนนหรือซอยที่ร้านเรียงอยู่ กับตำบลหรือแขวง', 'en': 'the road or lane the shops stand on, with the subdistrict', 'draft': True},
                     'a': {'th': 'ชื่อตำบลหรือแขวง เมื่อไม่มีชื่ออื่น', 'en': 'the subdistrict, when there is no other name', 'draft': True},
                     'p': {'th': 'ชื่อโรงพยาบาลที่ใหญ่สุดในย่าน', 'en': 'the largest hospital of the neighbourhood', 'draft': True}},
        'nameState': {'th': 'ทุกชื่อเป็นชื่อร่าง ชื่อ r มาจากทะเบียนย่านซึ่งยังรอคนในพื้นที่ตรวจ ชื่ออื่นยืมจากสิ่งที่อยู่ตรงนั้น ใช้บอกตำแหน่งได้ ไม่ใช่ชื่อย่านที่คนในพื้นที่ยืนยัน',
                      'en': 'Every name is a draft. A name from r is the registry’s, which waits for local people; the others are borrowed from what stands there: good for saying where, not a neighbourhood name local people have confirmed.'},
        'outline': {'th': 'ผูกร้านกับอาคารก่อน แล้ววาดตามขอบอาคารบวกราว 11 ม. ช่อง ring เป็นเส้นย่อ', 'en': 'shops are tied to their buildings first; the line follows the building edges plus about 11 m; `ring` holds it in short form',
                    'license': 'ODbL 1.0', 'credit': '© OpenStreetMap contributors', 'also': 'CityMETER Building V4 where the unit rules say so'},
        'points': {'th': 'จุดของร้านอ่านจากไฟล์ของเดโมแต่ละชุด ซึ่งมาจากรายชื่อที่แบรนด์ ผู้ค้าปลีก หรือหน่วยงานเผยแพร่ และชีตวิจัยของ CityMETER ที่เก็บแหล่งของทุกแถว · เป็นข้อเท็จจริงเรื่องที่ตั้ง ไม่ได้อ้างสิทธิ์อนุญาตให้ใช้รายชื่อทั้งชุดของแหล่งใด',
                   'en': 'The points are read from the files of each demo: lists that brands, retailers or agencies publish, and the research sheets of CityMETER, which hold the source of every row. They state where a place is; no licence to reuse the whole list of any source is claimed.'},
        'use': {'count': {'th': 'มีจุดตั้งแต่ 70% ของรายการ ใช้นับและเรียงได้', 'en': '70% of the records or more have a point: count and rank'}, 'atLeast': {'th': 'มีจุด 30–69% พูดว่าอย่างน้อย ไม่ใช้จัดอันดับ', 'en': '30–69%: say “at least”, do not rank'},
                'whereOnly': {'th': 'มีจุดไม่ถึง 30% ใช้บอกได้ว่าอยู่ตรงไหน ไม่ใช้บอกว่าที่ไหนมากกว่า', 'en': 'under 30%: says where some stand, not where there are more'}},
        'why': {'th': 'why คือสิ่งที่รอบร้านของชนิดนั้นมีต่างจากธุรกิจอื่นสองแห่งในอำเภอเดียวกัน ซึ่งอยู่ในหรือนอกศูนย์การค้าเหมือนกัน เป็นค่ากลางของที่พบ ไม่ใช่สาเหตุ · asked คือคำตอบของลูกค้าที่แบบสอบถามหรืองานวิจัยเผยแพร่ พร้อมประเทศ ปี และลิงก์',
                'en': '`why` holds what the shops of the kind have round them that two other businesses of the same district have not, both inside or both outside a shopping centre: middle values of what is there, not a cause. `asked` holds what customers told a survey or a study that published it, with its country, year and page.'},
        'clusters': clusters(index),
        'kinds': kinds})
    return files


def clusters(index):
    """The clusters of factories and new companies: subdistricts, not streets; their own file each."""
    out = {}
    for path in sorted((ROOT / 'data/market/clusters').glob('*.json')):
        pack, cfg = read(path), index['datasets'][path.stem]
        out[path.stem] = {'th': cfg['th'], 'en': cfg['en'], 'file': f'../clusters/{path.name}', 'sha256': hashlib.sha256(path.read_bytes()).hexdigest(), 'builtOn': pack['builtOn'], 'asOf': pack['asOf'], 'counted': pack['counted'], 'readAsALine': pack['read'],
                          'inside': pack['inside'], 'lines': len(pack['groups']), 'clusters': len(pack['clusters']), 'rule': pack['rule']}
    return {'read': {'th': 'คลัสเตอร์คือตำบลที่ติดกัน ซึ่งสายธุรกิจเดียวหนาแน่นกว่าส่วนแบ่งทั้งประเทศของมันชัดเจน บอกที่อยู่ตามทะเบียน ไม่ได้บอกว่าซื้อขายกัน · รหัสเป็นแบบเดียวกับย่าน', 'en': 'A cluster is subdistricts that touch, where one line of business is clearly thicker than its share of the whole country. It states registered addresses, not that they trade with each other. Its id is made as a neighbourhood’s.'}, 'files': out}


def count_rules(family, noted, market):
    index, out = read(ROOT / 'data/market/index.json'), {}
    for name in SHOPS:
        folder = family / name
        meta = read(folder / 'data/shops.json')['meta']
        placed = {k: v for k, v in meta['listedPlacedBy'].items() if v}
        out[name] = {'file': 'data/shops.json', 'asOf': meta['asOf'], 'records': meta['records'], 'onThePage': meta['inTotals'], 'checked': meta['listed'], 'waiting': meta['review'],
                     'counted': {'th': meta['countRuleTh'], 'en': meta['countRule']}, 'page': {'th': 'หน้าเว็บนับทุกรายการที่ไม่ใช่ส่วนหนึ่งของรายการอื่น พร้อมบอกว่าตรวจแล้วกี่รายการ', 'en': 'the page counts every record that is not part of another and says how many are checked'},
                     'field': {'checked': 'cohort = "listed"', 'onThePage': 'nonAdditive is blank', 'point': 'placed = "own", "venue" or "host"'}, 'checkedPoints': dict(sorted(placed.items()))}
    P = read(family / 'park/data/parks.json')['meta']
    out['park'] = {'file': 'data/parks.json', 'asOf': P['checkedOn'], 'records': P['records'], 'onThePage': P['inTotals'], 'checked': P['counted'], 'waiting': P['review'], 'counted': {'th': P['countRule']['th'], 'en': P['countRule']['en']},
                   'page': {'th': 'หน้าเว็บแสดงสวนที่รอตรวจด้วย โดยไม่นับส่วนประกอบของสวนอื่น', 'en': 'the page also shows parks that wait to be checked, without the parts of another park'}, 'field': {'checked': 'meta.countRule'}}
    A = read(family / 'artsedutainment/data/arts-edutainment.json')['meta']
    out['artsedutainment'] = {'file': 'data/arts-edutainment.json', 'asOf': index['datasets']['artsedutainment']['asOf'], 'records': A['rows'], 'onThePage': None, 'checked': A['listed'], 'waiting': A['review'], 'counted': {'th': A['countRuleTh'], 'en': A['countRule']},
                              'page': {'th': 'หน้าเว็บแสดงทุกรายการพร้อมสถานะ', 'en': 'the page shows every record with its state'}, 'field': {'checked': 'meta.countRule'}}
    L = read(family / 'luxurybrands/data/luxury.json')
    now = sum(r['origin'] == 'market_refresh' and r['status'] != 'closure_conflict_review' for r in L['rows'])
    out['luxurybrands'] = {'file': 'data/luxury.json', 'asOf': L['meta']['asOf'], 'records': len(L['rows']), 'onThePage': now, 'checked': now, 'waiting': sum(r['status'] == 'closure_conflict_review' for r in L['rows']),
                           'counted': {'th': 'นับหนึ่งรายการต่อแบรนด์ต่อจุดขาย ตามตัวค้นหาร้านของแบรนด์ในรอบตรวจล่าสุด ไม่นับจุดขายที่ปิดถาวรหรือรายการเดิมที่ซ้ำกับรอบล่าสุด', 'en': 'one count per brand and point of sale in the latest round of the brands’ own store finders; points of sale closed for good and older rows that repeat one of the latest round are not counted'},
                           'page': {'th': 'หน้าเว็บนับเท่ากัน', 'en': 'the page counts the same'}, 'field': {'checked': 'origin = "market_refresh" and status is not "closure_conflict_review"'}}
    O = read(family / 'office/data/offices.json')['meta']
    out['office'] = {'file': 'data/offices.json', 'asOf': O['checkedOn'], 'records': O['rows'], 'onThePage': O['rows'], 'checked': O['rows'], 'waiting': 0,
                     'counted': {'th': 'นับหนึ่งรายการต่ออาคารหรือโครงการสำนักงานในทะเบียนวิจัย จากหน้าเว็บของอาคารหรือนายหน้าและข้อมูลเดิมของ CityMETER ไม่นับรายการที่ทะเบียนกันออก', 'en': 'one count per office building or project of the research register, from the building’s or an agent’s own page and CityMETER’s earlier record; records the register leaves out are not counted'},
                     'page': {'th': 'หน้าเว็บนับเท่ากัน', 'en': 'the page counts the same'}, 'field': {'checked': 'projects[]'}}
    R, N = read(family / 'restaurant/data/restaurants.json')['meta'], read(family / 'restaurant/data/chains.json')['meta']
    out['restaurant'] = {'file': 'data/restaurants.json · data/chains.json', 'asOf': R['asOf'], 'records': R['rows'] + N['outlets'], 'onThePage': None, 'checked': None, 'waiting': None, 'parts': {'map': R['rows'], 'chains': N['outlets']},
                         'counted': {'th': 'นับสองส่วนที่ไม่ซ้ำกัน: ร้านในสำเนาแผนที่ร้านอาหารของ CityMETER ซึ่งครอบคลุม 7 จังหวัดและตัดร้านที่ยืนยันว่าปิดแล้ว กับสาขาของร้านเครือในทะเบียนเครือทั่วประเทศ ร้านนอก 7 จังหวัดที่ไม่ใช่ร้านเครือยังไม่ได้เก็บ', 'en': 'two parts that do not repeat each other: the restaurants of CityMETER’s restaurant map, which covers seven provinces, less those confirmed closed, and the outlets of the national chain register. A restaurant outside the seven provinces that is no chain has not been collected.'},
                         'page': {'th': 'หน้าเว็บบอกสองส่วนนี้แยกกัน', 'en': 'the page tells the two parts apart'}, 'field': {'checked': 'data/restaurants.json rows and data/chains.json outlets'}}
    for name, r in out.items():
        r['market'] = market.get(name)
        r.update(repository=f'montri-th/{name}', commit=commit(family / name), th=index['datasets'][name]['th'], en=index['datasets'][name]['en'])
    return pretty({'schema': 'citymeter-count-rules/1', 'notedOn': noted,
                   'read': {'th': 'checked คือแถวที่ผ่านกติกานับของชุดนั้น ใช้เป็นจำนวนที่ยืนยันได้ · onThePage คือที่หน้าเว็บแสดงรวมแถวรอตรวจ พร้อมบอกจำนวนที่ตรวจแล้วเสมอ · market คือที่ส่วนอ่านตลาดนับ รวมแถวรอตรวจ · จังหวัดที่ไม่มีแถวแปลว่ายังไม่ได้เก็บ ไม่ใช่ไม่มี',
                            'en': '`checked` are the rows that pass the counting rule of the dataset: the number to rely on. `onThePage` is what the page shows with the rows that still wait, always beside the number checked; `market` is what the market section counts, waiting rows too. A province without a row has not been collected; it does not mean there is none.'},
                   'datasets': dict(sorted(out.items()))})


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--family', required=True)
    ap.add_argument('--noted-on', default='')
    ap.add_argument('--check', action='store_true')
    a = ap.parse_args()
    old = ROOT / 'data/market/zones/index.json'
    noted = a.noted_on or (read(old)['notedOn'] if old.exists() else '')
    if not noted:
        raise SystemExit('--noted-on is needed the first time')
    files = {f'data/market/zones/{k}': v for k, v in zones(noted).items()}
    files['data/market/count-rules.json'] = count_rules(Path(a.family), noted, {k: v['counted'] for k, v in json.loads(files['data/market/zones/index.json'])['kinds'].items()})
    if a.check:
        bad = [k for k, v in files.items() if not (ROOT / k).exists() or (ROOT / k).read_text(encoding='utf-8') != v]
        print('differs: ' + ', '.join(bad) if bad else f'same bytes, {len(files)} files')
        raise SystemExit(1 if bad else 0)
    for k, v in files.items():
        (ROOT / k).write_text(v, encoding='utf-8')
    print(len(files), 'files written')


if __name__ == '__main__':
    main()
