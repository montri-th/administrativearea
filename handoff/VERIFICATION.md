# CityMETER Administrative Area — Verification

รุ่น 0.2.0 · cache tag `20261202-r2` · Locale Insight ทั้งสามระดับ (คำเจ้าของ 18:43 ใน `AGENTS.md`)

## Local (2 ธ.ค. 2569)

- `npm test`: 62 / 62 ผ่าน (data 5 · insight 10 · model 7 · release 3 · shell 37) — insight ตรวจระดับ (mid-rank, ไม่มีระเบียน = ไม่มีระดับ), โปรไฟล์ (ชั้นที่อ่านมีจริง กลุ่มละหนึ่ง ≥ 50), ไอคอนทุกชั้นอยู่ในฟอนต์และ codepoint ตรง manifest, สามเหลี่ยม 77 จังหวัด 8 แบบ (26 · 1 · 4 · 5 · 8 · 7 · 4 · 22), กรุงเทพฯ ไม่มีระดับรายได้ อปท./ถนน (ไม่ใช่ 0), จุดเด่นต้องผ่านทั้งอันดับ 10% แรกและระดับ ≥ 90 (สนามบิน 1 แห่งของ 30 จังหวัดไม่เป็นจุดเด่น), และแผงประเทศ แผงทุกจังหวัด × 5 ตัวเลือก และแผงหน่วยทุก ๆ 37 หน่วย (215 หน่วย) ไม่มี `undefined` `NaN` หรือ `null` ในหน้า
- `npm run check:lds -- --lds Landometer-Design-System-v0.9.7.md --li Location-Intelligence-Profile-for-LDS-v0.9.7.md`: 174 ok, 0 failed (count, price, density.capita, delta ทั้งสองธีม; theme.css; series; cues) · ไฟล์ LDS SHA-256 d3085cbc…96 · profile 5d485604…3c · ไม่มีค่า HEX พิมพ์เองในโมดูลใหม่ (สีระดับมาจาก LUT `count` 41 ตัวอย่าง)
- `scripts/build-data.py` (0.1.0, ข้อมูลไม่เปลี่ยนใน 0.2.0): 0 problems · ขอบ อปท. 7,774 / 7,774 เท่ากับ SHA-256 ที่ชีตบันทึก · ผลรวมรายจังหวัดเท่ากับ 14_PROVINCE_POI_CONTEXT ทุกชั้น
- Render (Playwright + Google Chrome + MapLibre 5.6.2 จาก npm, OpenFreeMap stub ไม่มี basemap): ประเทศ ไทย/อังกฤษ/ธีมมืด · เชียงใหม่ ไทย/อังกฤษ และชั้นที่พัก (ไอคอนบนป้ายแผนที่) · ขอนแก่น · ภูเก็ต อังกฤษ · กรุงเทพฯ ธีมมืด · เทศบาลนครแหลมฉบัง ไทย/อังกฤษ · แขวงคลองเตย · แขวงพระบรมมหาราชวัง (แหล่งท่องเที่ยว ธีมมืด) · โทรศัพท์ 393 × 740: ขอนแก่น, แหลมฉบัง, คลองเตย อังกฤษ, อปท. ในสงขลา อังกฤษ — ไม่มี console error ไม่มีเลื่อนแนวนอน `window.__citymeterI18n.missing` ว่างทุกหน้าอังกฤษ

## Live (2 ธ.ค. 2569 · หน้าเว็บของรุ่น 0.2.0 = commit `bb536e0`)

- GitHub Pages: deployment ของ `bb536e0` สำเร็จ · `npm run verify:live` 165 ok, 0 failed (ไฟล์บน https://montri-th.github.io/administrativearea/ เท่ากับ commit ทุกไบต์)
- citymeter.pages.dev: workflow `cloudflare-pages.yml` (publish) run 46879967252 สำเร็จ · 126 / 126 live checks · Demo family check (live; pass): administrativearea `bb536e0` shell 0.6.7 เมนู 20 ไม่มีขาด/เกิน · hub = 20 เดโม shell รุ่นเดียว
- เดินหน้าจริงใน Chrome (https://citymeter.pages.dev/administrativearea/): แหลมฉบัง ไทย (cache tag `20261202-r2`, Locale Insight 4 ไทล์ แผนที่ระบุตำแหน่งมีขอบหน่วย ไม่มี `undefined`/`NaN` ไม่มีเลื่อนแนวนอน) · เชียงใหม่ อังกฤษ (สามเหลี่ยม · การ์ดตัวเลข 6 ใบ · เด่นเรื่อง 6 การ์ด · ป้ายช่วงเวลา “split in Oct 2026” · 294 billion baht · `missing` ว่าง) · คลองเตย อังกฤษ ชั้นที่พัก (ไอคอนที่พัก `\EFDF` บนป้ายแผนที่ 135 ป้าย · `missing` ว่าง) · โทรศัพท์ iframe 393 × 740 (`?lean=phone`): ขอนแก่น ไทย และแหลมฉบัง อังกฤษ — ไทล์ 2 คอลัมน์ ไม่มีเลื่อนแนวนอน · ไม่มี console error
