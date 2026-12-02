# CityMETER Administrative Area — handoff

สำหรับนักพัฒนาที่รับงานต่อ เอกสาร Markdown สำหรับคนอ่าน และ `product-brief.json` สำหรับเครื่องตรวจ (เลขรุ่นและ cache tag ตรงกับ `package.json`, `design-intent.json` และ `index.html` — `tests/release.test.js`)

| ไฟล์ | อ่านเพื่อ |
|---|---|
| `../PRODUCT_STATEMENT.md` | คำถาม ผู้ใช้ ปัญหา claim boundary และสมมติฐานที่ต้องทดสอบ |
| `PRODUCT_BRIEF.md` · `product-brief.json` | สัญญาของหน้าจอ: สามระดับ ตัวเลือกการอ่านแผนที่ สี สถานะว่าง แผง ตาราง |
| `IMPLEMENTATION_PLAN.md` | โมดูล ลำดับการทำงาน acceptance criteria และ backlog |
| `VERIFICATION.md` | ผลตรวจของรุ่นนี้: tests, LDS parity, render, live |
| `../DATA_METHOD.md` | ที่มาของทุกตัวเลข หน่วย ขอบ กติกานับ สี และข้อจำกัด |
| `../AGENTS.md` | กติกาของเจ้าของที่ผูกกับ repository นี้ |

## ลำดับการทำงาน

1. แก้ข้อมูลในชีตวิจัยเท่านั้น (ChatGPT ทำตามคำสั่งของ Claude) แล้ว export `.xlsx` (ไม่ commit ไฟล์นี้)
2. `scripts/fetch-base.py` → `scripts/fetch-geometry.py` → `scripts/build-data.py` ตาม `DATA_METHOD.md` §8
3. `npm test` และ `npm run check:lds -- --lds <base> --li <profile>`
4. ขยับ `?v=YYYYMMDD-rN` ใน `index.html` + `package.json` + `design-intent.json` + `handoff/product-brief.json`
5. push `main` → GitHub Pages → `npm run handoff:manifest` → `npm run verify:live`
6. เดินเว็บจริงที่ 1440 และ 393 px ทั้งไทยและอังกฤษ ก่อนบอกว่าเสร็จ

## จุดที่ต้องระวัง

- ช่องว่างไม่ใช่ศูนย์ ห้ามเติม 0 ใน `data/metrics.json` (`tests/data.test.js` ตรวจ)
- เทียบเฉพาะประเภทเดียวกัน (`peersOf` ใน `js/model.js`) และไม่บวกชั้นข้ามกัน
- ขอบของหน่วยต้องเป็นชุดเดียวกับที่ชีตใช้นับ (`outlineSameAsSheet` ใน `data/build-report.json`) ถ้าดึงขอบรอบใหม่แล้ว hash ไม่ตรง ให้หยุดและถามเจ้าของ
- `js/shell/` เป็นไบต์เดียวกันทุกเดโม แก้ที่เดียวไม่ได้ (`AGENTS.md` → Shared shell)
- MapLibre ล็อกที่ 5.6.2 พร้อม SRI อย่าอัปเกรดโดยไม่ตรวจ
- ป้ายบนแผนที่เป็น HTML (MapLibre วางตัวไทยไม่ได้) จำนวนป้ายจำกัดและหลบแผงล่าง (`reservedBottom` ใน `js/app.js`)
