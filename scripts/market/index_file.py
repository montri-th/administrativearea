"""Market packs: index.json, the vocabulary and the rules a reader of the packs needs (called by scripts/market/write.py)."""
import json

import numpy as np

import likeness as L
import near as N
import points as Pt
import signals as S
import words as W

W_NAMED = {'P': 3, 'D': 3, 'S': 3}       # write.NAMED, repeated here because write imports this module
SITE = 'CityMETER · '


def T(th, en, **more):
    return {'th': th, 'en': en, **more}


def visitors_year(b):
    """The twelve months `visitors.twelve` adds up: the last twelve of the period its source states."""
    last = b.self_json('data/provinces-data.json')['metadata']['sources']['mots_visitors_province_month']['period'][-7:]
    y, m = map(int, last.split('-'))
    return f'{y - (m < 12)}-{m % 12 + 1:02d}/{last}'


def appraised(b):
    """When the Treasury’s lists of the priced condominiums took effect: the newest years that hold 19 in 20 of them, how many are
    older, and how many there are."""
    c = b.R.raw['condominium']
    years = sorted((int(str(x)[:4]) for x, price, on in zip(c['c'], c['a'], c['on']) if on and x and price is not None), reverse=True)
    first = years[int(np.ceil(0.95 * len(years))) - 1]
    return first, years[0], sum(1 for y in years if y < first), len(years)


def day_words(b):
    R, G, on = b.R, b.G, b.as_of
    share = lambda ds, v: [round(float(np.nansum(v[idx]) / np.nansum(v[G.P])), 3) if np.nansum(v[G.P]) else 0 for idx in (G.D, G.S)]
    return {
        'st': T('นักเรียน', 'School students', unitTh='คน', unitEn='students', source=SITE + 'School', asOf=on['school'][:4], placed=share('school', b.d['st']),
                noteTh='เฉพาะโรงเรียนที่แหล่งบันทึกจำนวน', noteEn='schools whose number the source records'),
        'un': T('นักศึกษามหาวิทยาลัย', 'University students', unitTh='คน', unitEn='students', source=SITE + 'University', asOf=on['university'], placed=share('university', b.d['un']),
                noteTh='แหล่งรายงานเป็นรายจังหวัด ระดับอำเภอและตำบลนับเฉพาะมหาวิทยาลัยที่ทุกที่ตั้งอยู่ในพื้นที่นั้น · ux = จำนวนมหาวิทยาลัยที่มีที่ตั้งที่นี่แต่ยังนับคนเรียนรายพื้นที่ไม่ได้',
                noteEn='reported by province; a district or subdistrict counts only a university whose every site stands in it · ux = universities with a site here whose students cannot be placed yet'),
        'fw': T('คนงานโรงงาน', 'Factory workers', unitTh='คน', unitEn='workers', source=SITE + 'Factory', asOf=on['factory'][:7], placed=share('factory', b.d['fw']),
                noteTh='ทะเบียนโรงงานนอกนิคมของการนิคมอุตสาหกรรม', noteEn='the factory register, which leaves out factories inside the Industrial Estate Authority’s estates'),
        'op': T('ผู้ป่วยนอกต่อปี', 'Outpatient visits a year', unitTh='ครั้ง', unitEn='visits', source=SITE + 'Hospital', asOf=f'FY{int(b.op_year) + 543}', placed=share('hospital', b.d['op']),
                noteTh='ผลรวมของสถานพยาบาลที่รายงานปีงบล่าสุด (on = จำนวนแห่ง) บางแห่งไม่รายงาน', noteEn='the sum of the facilities that reported for the latest fiscal year (on = how many); some did not'),
        'bd': T('เตียงโรงพยาบาล', 'Hospital beds', unitTh='เตียง', unitEn='beds', source=SITE + 'Hospital', asOf=on['hospital'][:7], placed=share('hospital', b.d['bd'])),
        'rm': T('ห้องพัก', 'Hotel rooms', unitTh='ห้อง', unitEn='rooms', source=SITE + 'Hotel', asOf=on['hotel'][:7], placed=share('hotel', b.d['rm']), noteTh='เฉพาะที่พักที่รู้จำนวนห้อง', noteEn='lodging with a known number of rooms'),
        'of': T('สำนักงาน', 'Offices', unitTh='แห่ง', unitEn='offices', source=SITE + 'Office', asOf=on['office'][:7], placed=share('office', b.d['of']), noteTh='ทะเบียนวิจัย ยังไม่ครบ', noteEn='a research register, not complete'),
        'tr': T('สถานีระบบราง', 'Rail stations', unitTh='สถานี', unitEn='stations', source=SITE + 'Transit', asOf=on['transit'], placed=share('transit', b.d['tr']),
                noteTh='รถไฟฟ้าในเมืองที่เปิดให้บริการ นับแยกสาย', noteEn='urban rail in service, one per line'),
        'tp': T('แหล่งท่องเที่ยว', 'Tourist places', unitTh='แห่ง', unitEn='places', source=SITE + 'Tourist Destination', asOf=on['touristdestination'], placed=share('touristdestination', b.d['tp'])),
        'vi': T('ผู้มาเยือนต่อปี', 'Visitors a year', unitTh='คน', unitEn='visitors', source='กระทรวงการท่องเที่ยวและกีฬา ผ่าน ' + SITE + 'Administrative Area', asOf=visitors_year(b), placed=[0, 0],
                noteTh='รายจังหวัดเท่านั้น เดือนล่าสุดเป็นค่าเบื้องต้น', noteEn='by province only; the latest months are preliminary'),
    }


def price_words(b):
    h = b.house
    year = max(h['income'], key=int)
    classes = h['classes'][max(h['classes'], key=int)]
    on, (first, last, older, lists_n), projects = b.as_of, appraised(b), b.R.meta['housingestate']['projects']
    lists = f'{first}–{last}'
    round_th, round_en = f'รอบประเมินล่าสุดของแต่ละแห่ง ({older:,} จาก {lists_n:,} แห่งเป็นรอบก่อนปี {first + 543})', f'under its latest round ({older:,} of {lists_n:,} have none since {first})'
    appraisal = dict(cuts=S.CONDO_CUTS, upper=3, tiersTh=['ต่ำกว่า 40,000', '40,000–59,999', '60,000–99,999', '100,000–149,999', '150,000 ขึ้นไป'], tiersEn=['under 40,000', '40,000–59,999', '60,000–99,999', '100,000–149,999', '150,000 and more'],
                     perTh='บาทต่อ ตร.ม.', perEn='baht per m²', what='official_appraisal', source=SITE + 'Condominium', asOf=lists)
    priced = sum(1 for x in projects if x['price'] is not None)
    return {
        'cr': T('คอนโดตามราคาประเมิน', 'Condominiums by appraisal price', unitTh='แห่ง', unitEn='condominiums', **appraisal,
                whatTh=f'ราคาประเมินของกรมธนารักษ์ ใช้ราคากลางของห้องพักอาศัยในแต่ละคอนโด {round_th}', whatEn=f'the Treasury Department’s appraisal: the median of each condominium’s homes {round_en}'),
        'co': T('ห้องชุดตามราคาประเมิน', 'Condominium homes by appraisal price', unitTh='ห้อง', unitEn='homes', ready=b.units_known, **appraisal,
                whatTh=f'ราคาประเมินของกรมธนารักษ์ นับทุกห้องของคอนโดที่ราคากลางของคอนโดนั้น {round_th}', whatEn=f'the Treasury Department’s appraisal: every home of a condominium counted at that condominium’s median {round_en}',
                noteTh='cu = จำนวนห้องในคอนโดที่รู้ทั้งจำนวนห้องและราคา', noteEn='cu = homes in condominiums whose number of homes and price are both known'),
        'cm': T('ราคาประเมินคอนโด: ค่ากลางและระดับบน', 'Condominium appraisal: median and upper level', unitTh='บาทต่อ ตร.ม.', unitEn='baht per m²', shape=['median', 'p90'], min=S.MIN['cm'], what='official_appraisal', source=SITE + 'Condominium', asOf=lists),
        're': T('ร้านอาหารตามระดับราคา', 'Restaurants by price level', unitTh='ร้าน', unitEn='restaurants', upper=2, tiersTh=['ไม่เกิน 100', '101–300', '301–500', '501–1,000', 'เริ่ม 1,000 ขึ้นไป'], tiersEn=['up to 100', '101–300', '301–500', '501–1,000', 'from 1,000 up'],
                perTh='บาทต่อคน', perEn='baht a person', what='menu', whatTh='ช่วงราคาที่แผนที่ร้านอาหารระบุ ร้านส่วนใหญ่ไม่ระบุราคา', whatEn='the price range the restaurant map states; most restaurants state none', source=SITE + 'Restaurants', asOf=on['restaurant'], covers=b.cfg['datasets']['restaurant']['covers']),
        'rv': T('รีวิวร้านอาหาร', 'Restaurant reviews', unitTh='รีวิว', unitEn='reviews', noteTh='ความนิยมบนแผนที่ ไม่ใช่ยอดขาย', noteEn='popularity on the map, not sales', source=SITE + 'Restaurants', asOf=on['restaurant']),
        'ht': T('ห้องพักตามราคาต่อคืน', 'Rooms by nightly price', unitTh='ห้อง', unitEn='rooms', cuts=S.ROOM_CUTS, upper=2, tiersTh=['ต่ำกว่า 800', '800–2,499', '2,500–4,999', '5,000 ขึ้นไป'], tiersEn=['under 800', '800–2,499', '2,500–4,999', '5,000 and more'],
                perTh='บาทต่อคืน', perEn='baht a night', what='recorded', whatTh='ราคาที่แหล่งบันทึก ไม่ทราบช่วงเวลา ไม่ใช่ราคาวันนี้', whatEn='the price a source recorded, its period unknown: not today’s rate', source=SITE + 'Hotel', asOf=on['hotel'][:7]),
        'hm': T('ราคาห้องพักกลาง', 'Median nightly price', unitTh='บาทต่อคืน', unitEn='baht a night', min=S.MIN['hm'], what='recorded', source=SITE + 'Hotel', asOf=on['hotel'][:7]),
        'he': T('โครงการบ้านตามราคาเริ่มต้น', 'Housing projects by starting price', unitTh='โครงการ', unitEn='projects', cuts=S.HOUSE_CUTS, upper=3, tiersTh=['ต่ำกว่า 2', '2–2.99', '3–4.99', '5–9.99', '10 ขึ้นไป'], tiersEn=['under 2', '2–2.99', '3–4.99', '5–9.99', '10 and more'],
                perTh='ล้านบาท', perEn='million baht', what='asking', whatTh=f'ราคาเริ่มต้นที่หน้าโครงการแสดง มีราคาเพียง {priced:,} จาก {len(projects):,} โครงการ จึงนับตามช่วง ไม่หาค่ากลาง', whatEn=f'the starting price a project page showed; only {priced:,} of {len(projects):,} projects have one, so they are counted by tier and no median is made', source=SITE + 'Housing Estate', asOf=on['housingestate']),
        'ps': T('นักเรียนโรงเรียนเอกชนและนานาชาติ', 'Students in private and international schools', unitTh='คน', unitEn='students', shape=['private', 'international', 'all'], what='enrolment', source=SITE + 'School', asOf=on['school'][:4]),
        'lx': T('จุดขายแบรนด์หรู', 'Luxury points of sale', unitTh='จุดขาย', unitEn='points of sale', source=SITE + 'Luxury Brands', asOf=on['luxurybrands']),
        'sm': T('ซูเปอร์มาร์เก็ตระดับบนและทั่วไป', 'Upmarket and other supermarkets', unitTh='สาขา', unitEn='stores', shape=['upmarket', 'other'], brands=list(S.UPMARKET), source=SITE + 'Grocery', asOf=on['grocery']),
        'or': T('ค่าเช่าสำนักงานที่ประกาศ', 'Asking office rent', unitTh='บาทต่อ ตร.ม. ต่อเดือน', unitEn='baht per m² a month', min=S.MIN['or'], what='asking', source=SITE + 'Office', asOf=on['office'][:4]),
        'in': T('รายได้เฉลี่ยต่อครัวเรือน', 'Average household income', unitTh='บาทต่อเดือน', unitEn='baht a month', what='official_survey', noteTh='ค่าประมาณจากการสำรวจ รายจังหวัด จังหวัดเล็กแกว่งมากระหว่างรอบ', noteEn='a survey estimate by province; small provinces move a lot between rounds',
                source=h['source']['th'], sourceEn=h['source']['en'], url=h['source']['tables']['income'], asOf=str(year), trend='household-income'),
        'ic': T('ครัวเรือนตามช่วงรายได้', 'Households by income class', unitTh='% ของครัวเรือน', unitEn='% of households', perTh='บาทต่อเดือน', perEn='baht a month', to=classes['to'], upper=7, tiersTh=income_words(classes['to'], True), tiersEn=income_words(classes['to'], False),
                what='official_survey', noteTh='ค่าของภาค (rg) ไม่มีรายจังหวัด จึงต้องบอกชื่อภาคทุกครั้ง', noteEn='the value of the region (rg); none exists by province, so the region is always named', source=h['source']['th'], sourceEn=h['source']['en'], url=h['source']['tables']['classes'], asOf=str(max(h['classes'], key=int)), regions=h['regions']),
        'hs': T('คนต่อครัวเรือน', 'People per household', unitTh='คน', unitEn='people', what='official_survey', source=h['source']['th'], sourceEn=h['source']['en'], url=h['source']['tables']['income'], asOf=str(max(h['size'], key=int))),
        'hh': T('ครัวเรือน', 'Households', unitTh='ครัวเรือน', unitEn='households', what='official_survey', noteTh='ค่าประมาณจากการสำรวจ รายจังหวัด ไม่ใช่จำนวนบ้านในทะเบียน', noteEn='a survey estimate by province, not the houses in the register',
                source=h['source']['th'], sourceEn=h['source']['en'], url=h['source']['tables']['income'], asOf=str(max(h['households'], key=int))),
        'rg': T('ภาคของการสำรวจ', 'Survey region', regions=h['regions'], source=h['source']['th'], sourceEn=h['source']['en'], asOf=str(max(h['classes'], key=int))),
    }


def income_words(to, thai):
    out, low = [], None
    for t in to:
        if low is None:
            out.append(f'ไม่เกิน {t:,}' if thai else f'up to {t:,}')
        elif t is None:
            out.append(f'เกิน {low:,}' if thai else f'over {low:,}')
        else:
            out.append(f'{low + 1:,}–{t:,}')
        low = t
    return out


def spending(b):
    """What households spend by category: regional averages (the survey has no categories by province), as a tree."""
    h = b.house
    year = max(h['spending'], key=int)
    cats = h['spending'][year]
    for ds, c in b.cfg['datasets'].items():
        b.B.need(all(k in cats for k in c.get('spend', [])), f'{ds}: a spending category that the survey table does not have')
    return {'asOf': str(year), 'unitTh': 'บาทต่อครัวเรือนต่อเดือน', 'unitEn': 'baht per household a month', 'source': h['source']['th'], 'sourceEn': h['source']['en'], 'url': h['source']['tables']['income'],
            'table': {'th': 'ตาราง ค.7 ค่าใช้จ่ายเฉลี่ยต่อเดือนของครัวเรือน จำแนกตามหมวด รายภาค', 'en': 'table C.7, average monthly household expenditure by category and region'},
            'areas': h['regions'], 'categories': cats,
            'boundaryTh': 'ค่าเฉลี่ยของภาค (rg ของจังหวัด) ไม่มีรายจังหวัด จึงต้องบอกชื่อภาคทุกครั้ง ไม่เรียกว่าเป็นค่าของจังหวัดหรืออำเภอนั้นเอง', 'boundaryEn': 'averages of the region (a province’s rg); none exist by province, so the region is always named and the value is never called the province’s or district’s own',
            'model': {'th': 'แบบจำลอง: จำนวนครัวเรือน × ค่าเฉลี่ยของภาค · จังหวัดใช้จำนวนครัวเรือนของการสำรวจ (w.hh) · อำเภอและตำบลใช้คนในทะเบียน ÷ คนต่อครัวเรือนของจังหวัด (w.hs) ซึ่งเป็นค่าประมาณอีกชั้นหนึ่ง',
                      'en': 'Modelled: households × the region’s average · a province uses the survey’s households (w.hh) · a district or subdistrict uses registered residents ÷ the province’s people per household (w.hs), an estimate on an estimate'},
            'sayTh': 'คนในทะเบียนของพื้นที่นี้ใช้จ่ายหมวดนี้ราวเดือนละ … ล้านบาท (แบบจำลอง: จำนวนครัวเรือน × ค่าเฉลี่ยของภาค…)', 'sayEn': 'The registered residents here spend about … million baht a month on this (modelled: households × the average of the … region)',
            'neverTh': 'เป็นรายจ่ายของครัวเรือนที่อยู่ที่นี่ ไม่ใช่ยอดขายของร้านในพื้นที่ · หมวดเป็นชั้น (parent): ไม่บวกหมวดย่อยซ้ำกับหมวดใหญ่ และไม่บวกทุกแถวเข้าด้วยกัน',
            'neverEn': 'spending of the households living here, never the sales of the shops here · categories are nested (parent): a part is never added to its whole, and the rows are never all added up'}


PLACE = {'mall': ('สาขาในศูนย์การค้า', 'branches in malls'), 'street': ('สาขาริมถนน', 'street branches'), 'station': ('สาขาในสถานี', 'branches at stations'), 'hospital': ('ในโรงพยาบาล', 'in hospitals'), 'other': ('ที่ตั้งแบบอื่น', 'other sites')}
PLACES_NOT_BRANDS = ('marketfoodcourt', 'office', 'condominium', 'touristdestination', 'shoppingcenter')


def evidence(ds, mode, ev):
    """The published opening hours of a dataset in words (grade C wording under three rows), and the same as data."""
    noun = ('แห่ง', 'place', 'places') if mode != 'market' or ds in PLACES_NOT_BRANDS else ('แบรนด์', 'brand', 'brands')
    some = lambda n, one, many: f'{n} {one if n == 1 else many}'
    th, en = [], []
    for p in ev['places']:
        thin = p['rows'] < 3
        span = lambda v: (f"{v[0]}–{v[1]}" + (' (ปิดหลังเที่ยงคืน)' if len(v) > 3 else ''), f"{v[0]}–{v[1]}" + (' (closing after midnight)' if len(v) > 3 else ''))
        wd, we = p.get('weekday'), p.get('weekend')
        t, e = [], []
        if wd and we and wd[:2] == we[:2]:
            t.append(f'ทุกวัน {span(wd)[0]}'), e.append(f'every day {span(wd)[1]}')
        else:
            if wd:
                t.append(f'วันธรรมดา {span(wd)[0]}'), e.append(f'weekdays {span(wd)[1]}')
            if we:
                t.append(f'เสาร์–อาทิตย์ {span(we)[0]}'), e.append(f'weekends {span(we)[1]}')
            elif wd:
                t.append('ยังไม่มีข้อมูลเสาร์–อาทิตย์'), e.append('no weekend rows yet')
        n = max((v[2] for v in (wd, we) if v), default=0)
        place_th, place_en = PLACE[p['place']]
        if t and thin:
            th.append(f"{place_th} อย่างน้อย {n} {noun[0]}เผยแพร่ว่าเปิด" + ' '.join(t) + f" (มีเพียง {p['rows']} แถว ยังสรุปเป็นเวลาทั่วไปไม่ได้)")
            en.append(f"{place_en}: at least {some(n, noun[1], noun[2])} publish{'es' if n == 1 else ''} " + ', '.join(e) + f" (only {some(p['rows'], 'row', 'rows')}, not enough to call it typical)")
        elif t:
            th.append(f"{place_th}เปิด" + ' '.join(t) + f" (ค่ากลางของ {n} {noun[0]} จาก {p['rows']} แถว)")
            en.append(f"{place_en}: " + ', '.join(e) + f" (median of {some(n, noun[1], noun[2])}, {some(p['rows'], 'row', 'rows')})")
        if p.get('allDay'):
            least = ('อย่างน้อย ', 'at least ') if thin else ('', '')
            th.append(f"{place_th} {least[0]}{p['allDay']} {noun[0]}เปิด 24 ชั่วโมง")
            en.append(f"{place_en}: {least[1]}{some(p['allDay'], noun[1], noun[2])} open around the clock")
    return {'rows': ev['rows'], 'brands': ev['brands'], 'nounTh': noun[0], 'nounEn': noun[2], 'grade': 'C' if ev['rows'] < 3 else 'B', 'places': ev['places'], 'th': '; '.join(th), 'en': '; '.join(en)}


FIELDS = {
    'pop': ('คนในทะเบียน', 'Registered residents', 'p[0]'), 'density': ('คนต่อ ตร.กม.', 'Residents per km²', 'p[0] / k'), 'students': ('นักเรียน', 'School students', 'd.st'), 'university': ('นักศึกษา', 'University students', 'd.un'),
    'workers': ('คนงานโรงงาน', 'Factory workers', 'd.fw'), 'rooms': ('ห้องพัก', 'Hotel rooms', 'd.rm'), 'beds': ('เตียง', 'Hospital beds', 'd.bd'),
    'condo_upper': ('คอนโดราคาประเมิน 100,000 บาทต่อ ตร.ม. ขึ้นไป', 'Condominiums appraised at 100,000 baht per m² or more', 'w.co[3] + w.co[4] when price.co.ready, else w.cr[3] + w.cr[4]'),
    'condo_median': ('ราคาประเมินคอนโดกลาง', 'Median condominium appraisal', 'w.cm[0]'), 'rest_upper': ('ร้านอาหารราคาเกิน 300 บาทต่อคน', 'Restaurants over 300 baht a person', 'w.re[2] + w.re[3] + w.re[4]'),
    'hotel_median': ('ราคาห้องพักกลาง', 'Median nightly price', 'w.hm'), 'hotel_upper': ('ห้องพักราคา 2,500 บาทขึ้นไป', 'Rooms at 2,500 baht or more', 'w.ht[2] + w.ht[3]'),
    'private_share': ('สัดส่วนนักเรียนเอกชนและนานาชาติ (%)', 'Share of students in private and international schools (%)', '100 * (w.ps[0] + w.ps[1]) / w.ps[2], only from 300 students'),
    'luxury': ('จุดขายแบรนด์หรู', 'Luxury points of sale', 'w.lx'), 'work': ('สำนักงานและหน่วยงานรัฐ', 'Offices and government offices', "c.office + c['governmentoffice.office']"),
    'office_rent': ('ค่าเช่าสำนักงานที่ประกาศ', 'Asking office rent', 'w.or'), 'supermarket_upper': ('ซูเปอร์มาร์เก็ตระดับบน', 'Upmarket supermarkets', 'w.sm[0]'),
}


# a rule is read in a list of who is around, so it names people; Commercial District words this one as a remark on the curve
RULE_WORDS = {'visitors_daily': ('ผู้มาเยือน ทั้งวันธรรมดาและวันหยุด', 'Visitors, on weekdays and at weekends alike')}


def hours(b):
    base = b.hoods['base']
    b.B.need(set(RULE_WORDS) <= {x['id'] for x in base['rules']}, 'hours: a rule that RULE_WORDS names is gone from js/daypart.js')
    r = [{**x, **dict(zip(('th', 'en'), RULE_WORDS.get(x['id'], (x['th'], x['en']))))} for x in base['rules']]
    m = b.house['minutes']['2558']
    wk = lambda k: (sum(m[k]['min'][:5]) / 5, sum(m[k]['min'][5:]) / 2)
    leisure = ['Hobbies, games and other pastime activities', 'Cultural, entertainment and sports events', 'Socializing and community participation', 'Sports participation']
    ratios = {k: round(wk(k)[1] / wk(k)[0], 2) for k in leisure}
    return {
        'label': T('สมมติฐาน', 'Hypothesis'), 'neverTh': 'ไม่ใช่จำนวนคน คนเดินผ่าน ลูกค้า หรือยอดขาย', 'neverEn': 'never people counted, footfall, customers or sales',
        'from': 'CityMETER · Commercial District js/daypart.js', 'days': base['days'], 'levels': base['levels'], 'cuts': base['cuts'], 'floor': 0.02,
        'base': {'weekday': b.base_hours[0], 'weekend': b.base_hours[1]}, 'rules': r,
        'strength': {'level': {'th': 'แรงของระดับ = (เปอร์เซ็นไทล์ − 40) ÷ 50 อยู่ระหว่าง 0–1 ปัดสองตำแหน่ง ไม่มีเลย = 0', 'en': 'strength of a level = (percentile − 40) ÷ 50, within 0–1, two decimals; none at all = 0', 'from': 40, 'span': 50},
                     'count': [[1, 0.25], [3, 0.5], [10, 1]]},
        # where an area reads each signal (a neighbourhood has its own grid from its own page, built from what stands within 1 km)
        'groups': {'res': {'field': 'pop'}, 'gst': {'field': 'rooms'}, 'ctr': {'field': 'c:shoppingcenter', 'value': 'c.shoppingcenter'}, 'work': {'field': 'work'}, 'factory': {'field': 'workers'}, 'school': {'field': 'students'},
                   'university': {'count': 'university'}, 'rail': {'count': 'transit.operating'}},
        'check': {'ratios': ratios, 'sourceTh': 'สำนักงานสถิติแห่งชาติ การสำรวจการใช้เวลาของประชากร พ.ศ. 2558', 'sourceEn': 'National Statistical Office, Time Use Survey 2015', 'url': b.house['source']['tables']['time'],
                  'th': 'คนที่ทำกิจกรรมยามว่างใช้เวลาวันเสาร์–อาทิตย์นานกว่าวันธรรมดา ทิศเดียวกับตารางที่ให้วันหยุดคึกกว่า แต่การสำรวจไม่มีรายชั่วโมงและไม่มีกิจกรรมซื้อของแยกไว้ จึงใช้แทนกติกาไม่ได้',
                  'en': 'People who do a leisure activity spend longer on it at weekends, the same direction as the grid; the survey has no hours of the day and no shopping activity of its own, so it cannot replace the rules'},
    }


def filled_words(b):
    """Whose first December is not production's snapshot (scripts/build-market.py people): read from the register's own files, or missing."""
    G = b.G
    rows = [i for i in G.D if b.PT[i]['t'][0] is None and b.PT[i]['y0'][0] is not None]
    anew = sum(1 for i in G.S if b.PT[i]['y0'][0] is None)
    label = lambda i, thai: (f"{'เขต' if G.addr[G.p_of[i]] == 'BKK' else 'อำเภอ'}{G.name[i]}" if thai else G.name_en[i])
    b.B.need(rows and anew, 'people: no December is filled or missing any more, so filled_words has nothing to say')
    return {'filledTh': f"ธันวาคม 2556 ของ{' '.join(label(i, True) for i in rows)} มาจากไฟล์รายอายุของกรมการปกครองโดยตรงตามหน้า Population จึงไม่มียอดรวม (t) · {anew} ตำบลและแขวงที่แบ่งเขตใหม่หลังจากนั้นไม่มีค่าของปี 2556",
            'filledEn': f"December 2013 of {W.listing([label(i, False) for i in rows], ' and ')} comes straight from the department’s files by single age, as on the Population page, so it has no total (t) · {anew} subdistricts drawn anew since have no figure for 2013"}


def build(b, withheld, near):
    G, cfg = b.G, b.cfg['datasets']
    digits = lambda h: [int(x) for x in h]
    research = b.research
    datasets = {}
    for ds, c in cfg.items():
        c = {('asOf' if k == 'asOfFrom' else k): (b.as_of[ds] if k == 'asOfFrom' else v) for k, v in W.filled(b, ds, c).items()}
        e = {k: v for k, v in c.items() if k not in ('hours', 'covers', 'spend', 'trends', 'drawn', 'core', 'hoursBasis', 'rate') and v is not None}
        e['core'] = c.get('core')
        ev = evidence(ds, c['mode'], research['hours'][ds]) if ds in research['hours'] else None
        if c.get('hours'):
            e['hours'] = {'weekday': digits(c['hours']['weekday']), 'weekend': digits(c['hours']['weekend'])}
            e['hoursBasis'] = {'th': 'ระดับรายชั่วโมงเป็นสมมติฐานจากวิจารณญาณของผู้เขียน ไม่ได้มาจากการนับคน' + (' · เวลาเปิด–ปิดที่เผยแพร่: ' + ev['th'] if ev else ''),
                               'en': 'The hourly levels are a hypothesis by the author’s judgement, not a count of people' + (' · published opening hours: ' + ev['en'] if ev else '')}
        if ev:
            e['hoursEvidence'] = ev
        if ds in research['history']:
            e['history'] = research['history'][ds]
        if ds in research['situation']:
            e['situation'] = research['situation'][ds]
        drawn = c.get('drawn', [])                     # series the page of the dataset draws itself: the section does not name them a second time
        assert set(drawn) <= set(c.get('trends', [])), f'{ds}: `drawn` names a series that is not in `trends`'
        e['trends'], e['spend'] = [t for t in c.get('trends', []) if t not in drawn], c.get('spend', [])
        if c.get('covers'):
            e['covers'] = {**c['covers'], 'provinces': c['covers']['provinces'] if c['covers'].get('box') else [G.addr[p] for p in G.P if b.covered(ds)[p]]}
        e['count'] = {'TH': int(b.C[ds][0]), 'noProvince': int(b.C[ds][0] - b.C[ds][G.P].sum()) if ds not in ('road', 'landexpropriation') else None, 'placed': b.placed[ds],
                      'compare': [lv for lv in 'PDS' if b.compare[ds][lv]], **({'rate': False} if c.get('rate') is False else {})}
        if (c.get('covers') or {}).get('box'):   # records of the sheet in provinces it covers in part: in the country’s figure, in no province’s
            own = [k for k, v in c.get('kinds', {}).items() if v.get('of') == ['#register']]
            e['count']['partly'] = int(sum(b.C[ds][p] - sum(b.K[ds][k][p] for k in own) for p in G.P if not b.covered(ds)[p]))
        e['near'] = near.get(ds, [])
        if ds in Pt.WEIGHT:
            e['weight'] = T(*Pt.WEIGHT[ds][1:])
        datasets[ds] = e
    return {
        'schema': b.B.SCHEMA, 'builtOn': b.a.built_on, 'month': b.month,
        'record': {
            'th': 'ค่าที่ไม่ปรากฏใน d และ w คือไม่มีตัวเลข ไม่ใช่ศูนย์ ยกเว้นที่ note บอก · c เรียงตาม order (ประเทศ จังหวัด และอำเภอใช้ order.D ตำบลใช้ order.S; ชุดที่ไม่อยู่ใน order.S คือยังนับรายตำบลไม่ได้ ไม่ใช่ศูนย์): 0 = ไม่พบในทะเบียน, null = ไม่มีตัวเลข เพราะชุดข้อมูลไม่ครอบคลุมจังหวัดนี้ หรือยังนับในระดับนี้ไม่ได้ · x เรียงตาม ranged ของระดับนั้น ชุดละสามค่า [p25, กลาง, p75] · s ใช้รหัสพื้นที่ · sn = ชื่อ [ไทย, อังกฤษ] ของพื้นที่คล้ายสามแห่งแรก มีในระเบียนจังหวัดและอำเภอ (ตำบลไม่มี เพราะขนาดไฟล์) · sx = ไม่มีพื้นที่ที่คล้ายพอ จึงไม่ให้ช่วง · u = รายการในพื้นที่นี้ที่ยังไม่รู้พื้นที่ย่อย · scripts/market/decode.mjs แปลงกลับเป็นรูปของสัญญา',
            'en': 'what is absent from d and w has no figure, which is not zero · c follows `order` (the country, provinces and districts order.D, subdistricts order.S; a dataset outside order.S cannot be counted by subdistrict yet, which is not zero): 0 = none in the register, null = no figure, because the dataset does not cover the province or cannot be counted at this level · x follows `ranged` of the level, three values each [p25, median, p75] · s holds area codes · sn = the names [Thai, English] of the first three similar areas, on provinces and districts (none on subdistricts: the size of the file) · sx = no areas are alike enough, so no range is given · u = records here whose smaller area is not known · scripts/market/decode.mjs gives the contract’s shape back',
        },
        'boundary': T('จังหวัด 77 · อำเภอและเขต 928 · ตำบลและแขวง 7,436 ตามชุดขอบเขตของ CityMETER · Administrative Area (รหัสกรมการปกครอง) · ระเบียนอยู่ในพื้นที่ตามรหัสหรือชื่อทางการของมันเองก่อน มิฉะนั้นตามจุดที่ตั้ง (ผ่อนให้ 150 เมตรจากเส้นเขต)',
                      '77 provinces · 928 districts · 7,436 subdistricts of CityMETER · Administrative Area (Department of Provincial Administration codes) · a record stands in an area by its own code or official name first, else by its point (within 150 m of the outline)', asOf=b.sub_as_of, limitTh='ใช้นำทางและนับจุด ไม่ใช่เอกสารรับรองแนวเขต', limitEn='for navigation and for counting points, not a boundary certificate'),
        'order': {'D': b.order['D'], 'S': b.order['S']}, 'ranged': b.ranged,
        'provinces': {G.dopa[c]: c for c in G.codes},
        'levels': {'P': T('จังหวัด', 'provinces', n=77), 'D': T('อำเภอและเขต', 'districts', n=928), 'S': T('ตำบลและแขวง', 'subdistricts', n=7436)},
        'people': {
            'source': SITE + 'Population', 'sourceTh': 'ทะเบียนราษฎร กรมการปกครอง', 'sourceEn': 'civil register, Department of Provincial Administration', 'month': b.month,
            'bands': ['all', '0–4', '5–9', '10–14', '15–19', '20–24', '25–34', '35–44', '45–59', '60–69', '70+', 'women 15–59'], 'ids': ['all', 'a0_4', 'a5_9', 'a10_14', 'a15_19', 'a20_24', 'a25_34', 'a35_44', 'a45_59', 'a60_69', 'a70', 'f15_59'],
            'noteTh': 'ยอดรวมของแหล่งมากกว่าผลรวมช่วงอายุ เพราะรวมคนสัญชาติอื่น ทะเบียนบ้านกลาง และคนระหว่างย้าย', 'noteEn': 'the source’s total is larger than the age bands: it holds non-Thai nationals, the central house register and people moving register',
            'past': {'y': [2013, 2018, 2021, int(b.month[:4])], 'th': 'ธันวาคมของแต่ละปี ปีสุดท้ายคือเดือนล่าสุด', 'en': 'December of each year; the last is the latest month',
                     'breakTh': 'ยอดรวมปี 2556 ใช้นิยามก่อนตุลาคม 2558 จึงไม่เทียบ t กับปีหลัง ใช้กลุ่มอายุ (y0 y1 y2) เมื่อย้อนถึงปี 2556', 'breakEn': 'the total of 2013 follows the definition before October 2015: never compare t of 2013 with later years, read the age groups (y0, y1, y2) instead',
                     **filled_words(b)},
            'forecast': {'label': T('ประมาณการ', 'Projection'), 'y': 2030, 'shape': ['low', 'mid', 'high'], 'base': b.forecast['base'], 'assumption': [b.forecast['published'], b.forecast['assumption']],
                         'th': 'คนที่มีอายุในทะเบียน ธันวาคม 2573 จากแบบจำลองของหน้า Population ช่วงคือที่ค่าจริงตก 8 ใน 10 ครั้งเมื่อทดสอบย้อนหลัง · ปัดตัวเลขเหลือสามหลักนำแบบหน้านั้น · เทียบกับผลรวมช่วงอายุ ไม่ใช่ยอดรวม',
                         'en': 'people with an age in the register, December 2030, by the Population demo’s own model; the range is where the actual value fell 8 times in 10 when tested on past years · print three leading digits as that page does · compare with the sum of the age bands, not with the total',
                         'horizonTh': 'แบบจำลองทดสอบย้อนหลังไว้ห้าปี จึงไม่มีค่าหลังปี 2573', 'horizonEn': 'the model is tested over five years, so there is no figure after 2030', 'none': b.forecast['status']},
        },
        'day': day_words(b), 'price': price_words(b), 'spending': spending(b), 'datasets': datasets,
        'scale': b.scale, 'fields': {k: T(v[0], v[1], value=v[2]) for k, v in FIELDS.items()},
        'similar': {'keep': L.KEEP, 'named': W_NAMED, 'weights': L.WEIGHTS, 'clip': L.CLIP, 'densityClasses': L.DENSITY_CLASSES['D'], 'far': L.FAR, 'centres': b.centres, 'label': T('ข้อสรุปจากข้อมูล (Inference)', 'Inference'),
                    'th': 'พื้นที่ระดับเดียวกันที่คล้ายที่สุด 20 แห่ง เทียบจากคนในทะเบียน ความหนาแน่น สัดส่วนผู้สูงอายุและเด็ก นักเรียน คนงานโรงงาน และห้องพักต่อคนในทะเบียนพันคน ระดับราคาคอนโดและที่พัก สัดส่วนนักเรียนเอกชน การมีศูนย์การค้า และระยะถึงศูนย์กลางเมือง ไม่ใช้จำนวนร้านที่กำลังเทียบ',
                    'en': 'the 20 most alike areas of the same level by residents, density, the shares of older people and children, students, factory workers and hotel rooms per 1,000 residents, the price level of condominiums and lodging, the share of private students, holding a mall and the distance to a city centre; never by the number of shops compared',
                    'howTh': 'ปรับสเกลด้วยค่ากลางและช่วงควอไทล์ ใช้ลอการิทึมกับจำนวน ตัดที่ ±5 ถ่วงน้ำหนักตามที่ทดลองกับจำนวนร้านของเก้าชุดข้อมูล วัดระยะแบบยุคลิด หาเฉพาะในพื้นที่ที่ความหนาแน่นใกล้กัน (กรุงเทพฯ จึงเทียบกับเขตเมืองหนาแน่นด้วยกัน) · พื้นที่ที่แห่งที่ 20 ยังห่างเกิน far ของระดับนั้นได้ sx แทนช่วง',
                    'howEn': 'scaled by the median and the interquartile range, logarithms for counts, clipped at ±5, weights tried against the shop counts of nine datasets, Euclidean distance, looked for among areas of a like density only (so Bangkok is read among dense urban districts) · an area whose 20th neighbour is farther than `far` of its level gets sx instead of a range',
                    'peersTh': 'ช่วง x คือ p25 ค่ากลาง p75 ของจำนวนในพื้นที่คล้าย 20 แห่ง (เฉพาะแห่งที่ชุดข้อมูลครอบคลุม และต้องมีอย่างน้อย 10 แห่ง)', 'peersEn': 'x is p25, the median and p75 of the count among the 20 alike areas (those the dataset covers, at least 10 of them)'},
        'hours': {**hours(b), 'examples': b.examples},
        'nearRule': {'radiusM': int(N.RADIUS), 'minN': 50, 'minNSmall': 30, 'minLift': 1.25, 'minShare': 0.1, 'keep': 8, 'keepMall': 5, 'twinM': int(N.TWIN_M), 'mallM': int(N.MALL_M), 'base': b.near_base, 'label': T('ข้อสรุปจากข้อมูล (Inference)', 'Inference'), 'th': 'มักอยู่ใกล้กันมากกว่าที่คาด', 'en': 'often stands nearer than expected',
                     'howTh': 'สัดส่วนที่มีอีกชนิดในระยะ 300 เมตร (เส้นตรง) เทียบกับร้านทุกชนิดในตำบลเดียวกัน · mall = อ่านเฉพาะร้านในศูนย์เดียวกัน · เป็นข้อสังเกต ไม่ใช่สาเหตุ', 'howEn': 'the share with the other kind within 300 m (straight line) against all businesses of the same subdistricts · mall = read among the shops of one centre · an observation, never a cause'},
        'points': {'th': 'xy คือก้าวจากจุดก่อนหน้า หน่วย 0.00001 องศา [ลองจิจูด, ละติจูด] · k คือลำดับใน kinds ของชุดนั้น เลขที่เกินคืออื่น ๆ หรือไม่ระบุ · w คือน้ำหนัก (weight) · edge คือสถานที่ของจังหวัดข้างเคียงที่อยู่ไม่เกิน m เมตรจากแนวเขต (far = ชุดที่ให้ไกลกว่านั้น) ใช้นับรอบจุดเท่านั้น ไม่นับเป็นของจังหวัดและไม่ใช้จัดอันดับ · byCategory ของศูนย์ นับจากทะเบียนที่ระบุศูนย์ของร้านเอง ชุดอื่นนับจากรายชื่อร้านของ Shopping Center', 'en': 'xy are steps from the point before in 0.00001 degree [longitude, latitude] · k is the place in the dataset’s kinds, one past the last means other or not stated · w is the weight · edge holds the places of the neighbouring provinces within m metres of the line (far = the sets that reach further): for what stands round a point only, never counted or ranked in the province · byCategory of a centre is counted from the registers that name the centre of a shop, the other sets from Shopping Center’s own list of shops',
                   'hood': ['id', 'name', 'nameEn', 'lon', 'lat', 'areaM2', 'priceLevel', 'profiles', 'grid'], 'venue': ['id', 'name', 'nameEn', 'group', 'lon', 'lat', 'stores', 'byCategory', 'grid'],
                   'unnamed': {'n': b.unnamed, 'labels': {k: T(*v) for k, v in Pt.KIND_LABEL.items()},
                               'th': 'ศูนย์ที่ทะเบียนต้นทางเรียกด้วยชื่อผู้ประกอบการที่จดทะเบียน (สถานีบริการน้ำมัน) ไม่มีชื่อและไม่มีรหัสในไฟล์นี้ มีเพียงชนิดของสถานที่และจุด เพราะชื่อที่จดทะเบียนอาจเป็นชื่อบุคคล',
                               'en': 'a centre its register names by the registered operator (fuel stations) has no name and no id here, only its kind of place and its point: a registered name can be a person’s name'},
                   'leftOut': {k: T(*v) for k, v in Pt.LEFT_OUT.items()}},
        'withheld': withheld,
        'research': {'urls': research['urls'], 'readOn': research['export']['readOn'], 'sha256': research['export']['sha256'],
                     'historyTh': 'history = จำนวนสาขาที่บริษัทรายงานเอง ทั้งประเทศ ตามขอบเขตของแต่ละบริษัท (scope) · หนึ่งเส้นต่อหนึ่งแบรนด์ ไม่รวมข้ามแบรนด์ และไม่ใช่ยอดของชุดข้อมูล · ปีเป็น พ.ศ.',
                     'historyEn': 'history = stores a company reports itself, nationwide, in its own scope · one series per brand, never added across brands and never the dataset’s total · years in the Buddhist era',
                     'situationTh': 'situation = ตัวเลขตลาดที่ผู้เผยแพร่ระบุ พร้อมปี หน่วย และขอบเขตของแหล่ง · status forecast_by_publisher ให้เขียนว่า “คาดการณ์ของ <publisher>” ไม่ใช่ค่าที่วัดได้',
                     'situationEn': 'situation = figures a publisher states about a market, with the source’s year, unit and scope · status forecast_by_publisher is written “forecast by <publisher>”, never as measured',
                     'hoursTh': 'hoursEvidence = เวลาเปิด–ปิดที่แบรนด์หรือสถานที่เผยแพร่ ค่ากลางรายชนิดที่ตั้ง [เปิด, ปิด, จำนวนแบรนด์(, 1 = ปิดหลังเที่ยงคืน)] · allDay = จำนวนที่เปิด 24 ชั่วโมง นับแยก · เป็นหลักฐานว่าเปิดเมื่อใด ไม่ใช่ว่าคึกคักเมื่อใด · น้อยกว่า 3 แถวใช้คำว่า “อย่างน้อย”',
                     'hoursEn': 'hoursEvidence = opening hours a brand or place publishes, the median by kind of site [open, close, brands(, 1 = closes after midnight)] · allDay = how many are open around the clock, counted apart · evidence of when a place is open, never of how busy it is · under 3 rows the wording is “at least”',
                     'u': 'u = positions in urls'},
        'household': {'sha256': b.house['export']['sha256'], 'readOn': b.house['export']['readOn'], 'source': b.house['source']},
        'sources': b.source_list(),
    }
