# CityMETER Administrative Area — Implementation Plan

รุ่น 0.1.0 · 2 ธ.ค. 2569

## สถาปัตยกรรม

Static site, ES modules ผ่าน import map, ไม่มี build step ของหน้าเว็บ ข้อมูลสร้างล่วงหน้าด้วย Python จากชีตวิจัยและ CityMETER production

| โมดูล | หน้าที่ |
| :-- | :-- |
| `js/shell/` | citymeter-shell 0.6.7 (ไบต์เดียวกันทุกเดโม): header เมนูเดโม ที่อยู่ `at=` i18n basemap การโหลด MapLibre |
| `js/model.js` | ถอด `data/index.json` และ `data/metrics.json` · อันดับ · จุดเด่น · ค้นหา · พื้นที่ |
| `js/measures.js` | ตัวเลือกการอ่านแผนที่ · ค่าและสถานะต่อจังหวัด/หน่วย · ขอบเขตของแหล่ง · บรรทัดที่มา |
| `js/scales.js` | LUT 41 ตัวอย่างของ LDS 4 ครอบครัว · ramp ตามอันดับ · diverging รอบศูนย์ |
| `js/maplayers.js` | source/layer ของจังหวัดและหน่วย · feature-state · ป้าย HTML |
| `js/panel.js` | แผงประเทศ จังหวัด หน่วย · ตาราง · ข้อค้นพบแรก |
| `js/app.js` | state · การนำทาง · แผนที่ · คำอธิบายสี · ค้นหา · ตาราง · สัญญา launch |
| `js/lang.js`, `js/lang-en.js` | พจนานุกรมอังกฤษ และชื่อจากข้อมูล |
| `scripts/fetch-base.py`, `fetch-geometry.py`, `build-data.py` | ดึง production + ใบรับ · สร้างข้อมูลและตรวจกับชีต |
| `scripts/check-lds-parity.mjs`, `verify-live.mjs`, `build-handoff.mjs` | ตรวจสี LDS · ตรวจไบต์บนเว็บ · manifest/bundle |

## Backlog (ยังไม่ทำในรุ่นนี้)

1. ชื่ออังกฤษของ อปท. เมื่อชีตมีคอลัมน์ที่ตรวจแล้ว
2. ประชากรระดับ อปท. (ชีตยังไม่มีค่าที่ตรวจแล้ว) — จึงยังไม่มีค่าต่อหัวระดับหน่วย
3. ชั้นที่ชีตยังพัก (หน่วยงานรัฐ จุดนิคมอุตสาหกรรม non-bank) เมื่อมีการจับคู่ที่รับได้
4. ประตู QA-G01/QA-G02 ของชีต: เมื่อปิดแล้ว อัปเดตหมายเหตุสิทธิ์ใน README และ `DATA_METHOD.md`
5. มุมมอง 3 มิติของอาคารรายหน่วย (ครอบครัวเดโมมี แต่ไม่ใช่คำถามของหน้านี้)
