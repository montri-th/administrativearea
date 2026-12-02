# CityMETER Administrative Area — Verification

รุ่น 0.1.0 · cache tag `20261202-r1`

## Local (2 ธ.ค. 2569)

- `npm test`: 53 / 53 ผ่าน (data 5 · model 8 · release 3 · shell 37)
- `npm run check:lds -- --lds Landometer-Design-System-v0.9.7.md --li Location-Intelligence-Profile-for-LDS-v0.9.7.md`: 174 ok, 0 failed (count, price, density.capita, delta ทั้งสองธีม; theme.css; series; cues)
- `scripts/build-data.py`: 0 problems · ขอบ อปท. 7,774 / 7,774 เท่ากับ SHA-256 ที่ชีตบันทึก · ผลรวมรายจังหวัดเท่ากับ 14_PROVINCE_POI_CONTEXT ทุกชั้น
- Render (Playwright + Google Chrome + MapLibre 5.6.2 จาก npm, OpenFreeMap stub ไม่มี basemap): ประเทศ ไทย/อังกฤษ · เชียงใหม่ (สถานศึกษา, ธีมมืด) · กรุงเทพฯ (ที่พัก, GPP) · ชลบุรี เทศบาลนครแหลมฉบัง (โรงงาน, อังกฤษ) · แขวงพระบรมมหาราชวัง (แหล่งท่องเที่ยว, อังกฤษ) · สงขลา ทต.สะบ้าย้อย · โทรศัพท์ 393 × 740 อังกฤษ — ไม่มี console error ไม่มีเลื่อนแนวนอน `window.__citymeterI18n.missing` ว่างทุกหน้า

## Live

ยังไม่ได้ตรวจ — เติมหลังเผยแพร่
