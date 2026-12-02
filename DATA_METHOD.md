# CityMETER Administrative Area — data method

Release 0.1.0 · built 2026-12-02 · research sheet “Administrative area” (Google Sheets, 22 tabs; registry row `research.TH.local-administrative-organizations`, R01_DATASETS row 43). The sheet itself is private and never committed; `data/index.json` records the SHA-256 of the export this build read.

## 1. What the page reads

| File | From | What |
| :-- | :-- | :-- |
| `data/index.json` | sheet 01, 03, 04, 10, 13 + CityMETER production base info | 77 provinces; 7,954 units (7,774 อปท. with an outline + 180 แขวง): code, name, type, district, production area, label point, box |
| `data/frames/{CODE}.json` | CityMETER production outlines | the outlines of one province's units, simplified for display |
| `data/metrics.json` | sheet 11_POI_METRICS, 07_POI_SOURCES | points per unit for 46 layers (sparse), each layer's name, unit, period, grain, scope, rights note, totals per province |
| `data/provinces-data.json` | sheet 15, 16, 18, 20 | province indicators with period and status; monthly visitors and new vehicles |
| `data/provinces.geojson` | the family file (montri-th/tourism @8e887ed, from montri-th/pharmacy: production subdistricts dissolved) | province outlines, byte for byte |
| `data/receipts.json` | this build | one receipt per production response (bytes, SHA-256, time) |

## 2. Units and levels

- Units are the sheet's analytical units (09_BOUNDARY_RULES GEO-01): every อปท. with an outline (เทศบาลนคร 30 · เทศบาลเมือง 195 · เทศบาลตำบล 2,247 · อบต. 5,300 · รูปแบบพิเศษ 1 · รอตรวจประเภท 1) and Bangkok's 180 แขวง in 50 เขต. อบจ. (76) and กรุงเทพมหานคร are governing bodies with no area in this layer (GEO-01).
- A unit is addressed as production writes it: `CODE/M/<lao_code>` (the sheet's `lao_code`, text with its leading zero), `BKK/S/<khwaeng code>`.
- Type: the sheet's `area_type`. Where 01_LAO names a newer type with evidence (`current_type_th`), the unit's panel says so with the evidence link; the map keeps the sheet's type.
- District: 01_LAO `amphoe_th` for an อปท. (the first district the register gives; GEO-06 notes units that cross districts), 03_KHWAENG `ชื่อเขต` for a แขวง. English names: provinces from 13_PROVINCES, แขวง and เขต from 03_KHWAENG; the sheet has no English name for an อปท., so they stay Thai.
- Area: production `areaSqm` (base info), shown in ตร.กม. and ไร่ (1 ไร่ = 1,600 ตร.ม.); never recomputed from the simplified outline.

## 3. Outlines

- อปท.: `https://landometer.com/api/v2/citymeter-v3/grocery/info/geom/{uuid}/MUNICIPALITY`, read 2026-12-02 for the 7,774 UUIDs of 10_DEMO_BOUNDARIES. **Every response has the SHA-256 the sheet recorded for the outline its points were counted in** (10_DEMO_BOUNDARIES `source_geometry_sha256`, 7,774 / 7,774, `data/build-report.json` `outlineSameAsSheet`): the display outlines are the counting outlines (CM-LAO-2026-10-04), simplified.
- แขวง: CityMETER production SUBDISTRICT outlines (`…/geom/{uuid}/SUBDISTRICT`) for the 180 UUIDs of 03_KHWAENG. The sheet's display outline for แขวง is BMA layer 23 (redistribution not established); its counting rule requires a point to lie inside both the BMA and the CityMETER outline (JOIN-06), so the CityMETER outline is a valid frame for the counts and is the one production already serves.
- Provinces: the family's province outlines (every CityMETER demo draws the same file). The sheet's display reference for provinces is geoBoundaries ADM1 2017 (ODbL); the family file is used so a province and its units come from the same production source and the menu of demos reads one map.
- Simplification: mapshaper `-simplify interval=20 keep-shapes` per province (shared edges stay shared), coordinates to 1e-5°. Outlines are for navigation and reading, not legal boundaries (10_DEMO_BOUNDARIES `legal_status` not_statutory_verified).

## 4. Counts (11_POI_METRICS)

- Rule of the sheet: a point counts in a unit when it lies strictly inside one unit, about 30 m or more from its edge; points on an edge, over two units, outside, or with conflicting data are left out of every count (JOIN-01, JOIN-06). Each layer is counted in its own grain and never added to another (JOIN-02).
- A blank is “no admitted record in this snapshot”, not 0: the sheet writes no zero (JOIN-03), and the province context tab names the same state `no_admitted_record_in_snapshot`. The map hatches it (LDS EVID-05 no-data), the tables write “—”.
- 24 units carry `result_state` = `no_admitted_record`; their panels say there is no count for the unit in this snapshot.
- Province totals are the sums of their units; `scripts/build-data.py` checks them against 14_PROVINCE_POI_CONTEXT (`observed_records`): every one of the 43 point layers of that tab equals the sums.
- Point-layer totals equal 07_POI_SOURCES `matched_lao` + `matched_khwaeng` (`tests/data.test.js`).
- Bangkok-only layers: วินมอเตอร์ไซค์รับจ้าง (Bangkok's register) and คอนโดมิเนียม (appraisal records with the source's own แขวง code, JOIN-07); every other province is outside their scope (no fill, not hatched).
- Extents: สวนสาธารณะ in ไร่ (40 × 40 m grid cells whose centre is a strict interior point, JOIN-08); นิคมอุตสาหกรรม counts whole estate outlines that lie in one unit.
- Not shown (07_POI_SOURCES `held_no_eligible_point_match`): หน่วยงานรัฐ (government offices), the points of the industrial estates, and the non-bank offices — no admitted match yet.

### Names, units and groups

Names, units and groups follow the dataset list of CityMETER · Commercial District 0.10.3 and the registry's `dataset_group` (read 2026-12-02). Layers that list lacks are named from the sheet's grain and the Transit demo's layer files. สถานีบริการน้ำมัน (CityMETER production fuel stations) has no registry row; it is placed in Location in this demo.

## 5. Comparison and highlights

- Rank: among units of the same type with a counted record of the layer (the province's, and the country's). A unit without a record is not ranked.
- Highlights (“จุดเด่น”): the layers where a unit sits in the top 10% of its type nationwide (at least 10 peers with a record), best first, at most 3. They say where a unit stands among its peers; they are not a score of the unit.
- First finding (country, area type): outside Bangkok, the share of a layer's counted records in เทศบาลนคร and เทศบาลเมือง against their share of the production area of all อปท. (restaurants 44% in 1.3% of the area; schools 7%).
- Concentration (a layer): the smallest number of units holding half of the counted records.

## 6. Colour

- LDS 0.9.7 families, exact 41-sample LUTs (`js/scales.js`, parity-checked): `count` for points, units, people, visitors, vehicles and kilometres; `price` for GPP and local-government revenue (million baht); `density.capita` for GPP per person; `delta` for the change in registered population (pivot 0 on sample 20; a decrease takes samples 0–19 by rank, an increase 21–40).
- The colour of a value is the sample of its rank among the areas being read: the 77 provinces, or the units of the open province. The legend shows all 41 samples with value ticks.
- Area type: LDS categorical series per type; the type word is in every name and every map label (ทน. ทม. ทต. อบต.).

## 7. Province indicators

| Line | Field | Period | Source (via the research sheet) |
| :-- | :-- | :-- | :-- |
| คนในทะเบียนราษฎร | 15 `registered_population_2026_10`, `…_yoy_pct` | Oct 2026 against Oct 2025 | BORA, checked against the registry offices 154/154 |
| ผู้เยี่ยมเยือน | 15 `visitors_12m_to_2026_10`, month and Thai/foreign, occupancy | Nov 2025–Oct 2026; Apr–Oct 2026 preliminary | Ministry of Tourism and Sports |
| รถจดทะเบียนใหม่ รย.1–3 | 15 `dlt_ry1_ry2_ry3_jan_oct_2026_total`, yoy | Jan–Oct 2026 | DLT via thai-auto-data (CC BY 4.0); not yet compared with CityMETER Cars |
| GPP, GPP ต่อหัว | 15 `gpp_2024_current_price_million_thb`, `gpp_per_capita_2024_thb` | 2024, preliminary | NESDC via the NSO yearbook table 10.1 |
| รายได้ อปท. | 15 `lao_income_fy2024_million_thb` | FY2024 | CityMETER (DLA source); Bangkok outside scope |
| ถนนท้องถิ่น | 15 `reported_local_road_2024_km` | 2024 | OTP infrastructure report; Bangkok outside scope |
| สถานศึกษา, สถานพยาบาล | 20 source rows, reported students and beds | 2026 snapshots | CityMETER School and Hospital demo exports |

Each line keeps its unit and period; none is added to or divided by another on the page.

## 8. Rebuild

```
python3 -I scripts/fetch-base.py --out BUILD/api
python3 -I scripts/fetch-geometry.py --api BUILD/api --out BUILD/geom
python3 -I scripts/build-data.py --sheet "Administrative area.xlsx" --api BUILD/api --geom BUILD/geom --out . --mapshaper mapshaper
npm test
```

## 9. Limits

- Every layer lists what its source lists: not a census of places (07_POI_SOURCES `coverage_scope` partial_coordinate_coverage_not_census).
- The sheet's release gates are open (05_REVIEW_QUEUE): the DLA register has not been compared code by code (QA-G01), and the rights and legal standing of the outlines are not established (QA-G02).
- The 30 m edge rule leaves out real places near a unit's edge; a small unit with long edges loses more of them.
