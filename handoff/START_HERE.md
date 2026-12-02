# CityMETER Administrative Area — Developer Handoff

รุ่นเผยแพร่ 0.3.0 · 2 ธ.ค. 2569 (มุมมองประเทศไทยมี Locale Insight · ตัวชี้วัดจังหวัดลงสีทั้งประเทศ · แผนที่อยู่กับประเทศไทย) · ชีตวิจัยอ่าน 2 ธ.ค. 2569

เริ่มอ่าน `source/handoff/README.md` จากนั้น `source/PRODUCT_STATEMENT.md`, `source/handoff/PRODUCT_BRIEF.md` (+ `product-brief.json`) และ `source/handoff/IMPLEMENTATION_PLAN.md`

เข้าโฟลเดอร์ `source` แล้วรัน `npm test` และ `npm start` เปิด http://127.0.0.1:4173/

ชุดนี้มี source code (ES modules มีคอมเมนต์สัญญาทุกโมดูล), datasets (77 จังหวัด 7,954 หน่วย ขอบรายจังหวัด จำนวน 46 ชั้น ตัวชี้วัดจังหวัด ใบรับ), assets ที่ตรวจ hash แล้ว, unit tests บนข้อมูลจริง, สคริปต์ดึงข้อมูล/สร้างข้อมูล/manifest/bundle ตรวจ LDS parity และตรวจ live bytes อ่าน `source/AGENTS.md` ก่อนแก้ไข

เว็บจริง: https://montri-th.github.io/administrativearea/
Repository: https://github.com/montri-th/administrativearea
