# CityMETER Administrative Area — data method

Release 0.3.0 (Locale Insight §10–§14; 0.3.0 adds the Thailand figures §14 and the map frame §15; data unchanged since 0.1.0) · built 2026-12-02 · research sheet “Administrative area” (Google Sheets, 22 tabs; registry row `research.TH.local-administrative-organizations`, R01_DATASETS row 43). The sheet itself is private and never committed; `data/index.json` records the SHA-256 of the export this build read.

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
- Highlights (“เด่นเรื่อง”): the layers where a unit sits in the top 10% of its type nationwide (at least 10 peers with a record), best first, 4 shown (the tile counts them all); for a province, the layers where its counted total is in the top 10% of the provinces with a record (at least 10), at most 6. Top 10% is read both ways: rank within the first tenth and level (§10) 90 or more — a count shared by many peers is not a highlight (30 of the 31 provinces with a counted airport have one: none of them is “top 10%” for airports). They say where an area stands among its peers; they are not a score of the area.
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
| รถจดทะเบียนใหม่ รย.1–3 | 15 `dlt_ry1_ry2_ry3_jan_oct_2026_total`, yoy | Jan–Oct 2026 | DLT via thai-auto-data (CC BY 4.0); the 77 provinces add up to CityMETER Cars' national figure (its model view, types 1–3 only) in every month, 70 of 70, January 2021 – October 2026, and equal the DLT file `dataset_stat_1_008` in every cell with a value (checked 2026-12-12, time-series plan TS-61); the DLT's monthly files (tab 24) equal it in all 3,773 province-months both hold, January 2022 – February 2026 (§16) |
| GPP, GPP ต่อหัว | 15 `gpp_2024_current_price_million_thb`, `gpp_per_capita_2024_thb` | 2024, preliminary | NESDC via the NSO yearbook table 10.1 |
| รายได้ อปท. | 18 `local_income_total_million_thb` and its three parts | FY2025, with the years from FY2017 | Department of Local Administration: FY2017–FY2024 through CityMETER, FY2025 from the department's own document (0.17.2: `scripts/local-revenue-2568.json`, added by `scripts/add-local-revenue.py`). One scope in every year: municipalities, subdistrict administrative organisations and Pattaya, without the provincial administrative organisation; for FY2025 its revenue (printed page 182) is taken from the province totals (pages 33–34) kind by kind. Bangkok is outside the source |
| ถนนท้องถิ่น | 15 `reported_local_road_2024_km` | 2024 | OTP infrastructure report; Bangkok outside scope |
| สถานศึกษา, สถานพยาบาล | 20 source rows, reported students and beds | 2026 snapshots | CityMETER School and Hospital demo exports |

Each line keeps its unit and period; none is added to or divided by another on the page.

A province indicator is read on the 77 provinces whichever level is open (§15): it is a province figure, so a unit's panel shows its province's value and the map paints the provinces, never the units.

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

## 10. Levels (Locale Insight)

- A level is the mid-rank percentile 0–100 of a value among its peers: the share of peers below it plus half the share equal to it (`js/levels.js`, as Commercial District reads its neighbourhoods).
- Peers of a unit and a layer: the units of the same type nationwide with a counted record of the layer. A unit without a record, and the 24 units the sheet has no count for, are not peers and have no level — never level 0.
- Peers of a province: the 77 provinces with a value of the same figure (registered people, visitors, new vehicles, GPP, local-government revenue, local roads). Bangkok has no level for revenue and roads: both are outside their sources' scope.
- A level is printed as a number (and as five steps on the meters); its colour is the LDS 0.9.7 `count` LUT, sample round(level × 40 / 100) of 41 (Commercial District's exception D-V1d). A level is a reading of position, never a score, and two levels are never added.
- “*” marks a layer held by fewer than 10 units of the type: too few to place.

## 11. Profiles («ใครน่าจะอยู่ตรงนี้»)

- Fifteen profiles in three groups (คนอยู่ · ผู้มาเยือน · คนมาทำงานและเรียน), their words, pictograms and weeks from Commercial District's `js/personas.js`, read on a unit's layers (`js/personas.js`).
- A profile holds when every layer it needs has a counted record in the unit (travellers: any one of the layers airports, long-distance rail stops, rail stations, intercity buses or piers). Its clarity is the level of its first layer among units of the same type: ชัดมาก at 80 or more, ชัด at 50 or more, not shown below 50; with fewer than 10 peers it reads ชัด and is marked.
- One profile per group, the clearest, at most three per unit. A profile is an Inference from counts of places, never a count of people, customers, footfall or sales.
- The week strip (Mon–Fri, Sat–Sun × 24 hours) is a Hypothesis written for the profile: no hour is measured; its five steps are relative to the profile's own busiest hour (a daypart, not footfall).

## 12. Province character and figure cards

- The triangle: three levels among the 77 provinces — อยู่ = registered population Oct 2026, เที่ยว = visitors Nov 2025–Oct 2026 (Apr–Oct 2026 preliminary), ค้าขาย = GPP 2024. Each corner is “high” at level 50 or more, which gives eight types (ครบสามด้าน … เบาบาง); the page says how many provinces share the type. Not a score of liveability or investment.
- Figure cards keep each source's unit and period (§7) and add its level among the 77, a 12- or 24-month sparkline where the sheet has months, the revenue years 2017–2025 as columns, and parts bars where the sheet splits the figure (Thai/foreign visitors; own, allocated and grant revenue; concrete, asphalt and gravel roads). Nothing is added to or divided by another figure.
- A province's units by type: counts and production areas of its units by type, as two parts bars.

## 13. Pictograms, locators and map labels

- Pictograms: Material Symbols Rounded (Apache-2.0), a static FILL 0 / wght 300 / GRAD 0 / opsz 24 subset of 92 roles (`assets/icons/material-pictogram-300.woff2`, SHA-256 31441679…5f53), built by `scripts/build-pictogram-font.py` from the variable font with SHA-256 7e74e365…c97c — Commercial District's glyph table plus the roles of this page. Each layer has one role (`js/insight.js` LAYER_ICON); the word always stands beside it.
- Locators: the unit's outline drawn in its province (until the province's frame loads, a dot at the unit's label point), and the province highlighted in Thailand, from the same outlines as the map.
- Map labels: with a layer open, every count label carries the layer's pictogram (the glyph's codepoint, `ROLE_CODEPOINT`, tested against the font's manifest).

## 14. Thailand (0.3.0)

- Figure cards: each card is the sum of the provinces' own figure in the same field and period (§7), and says how many provinces it sums — registered population Oct 2026 (77) against Oct 2025; visitors in the 12 months to Oct 2026 (77) against the 12 months before, with the Thai and foreign split of Oct 2026; new vehicles Jan–Oct 2026 (77) against Jan–Oct 2025; GPP 2024 (77, preliminary); local-government revenue FY2025 (76: Bangkok is outside the source) with the years 2017–2025 that all 76 have and its parts (own, allocated, grants); local roads 2024 (76) with their surfaces. Nothing is added to or divided by another card.
- Visitors: the provinces' counts are added as published, so a visitor to several provinces is counted in each; the sum is visits to provinces, not people, and the card says so. Monthly lines use only the months that all 77 provinces have.
- Spread bar: the share of the sum held by the first province, the next four and the others (`countryFigures` in `js/insight.js`), in three samples of the LDS `count` LUT (34, 20, 6), the same on both themes. Snapshot: registered people 65.6 million, Bangkok 8.2%; new vehicles 606,387, Bangkok 57.4%; GPP Bangkok 34.0%.
- «กระจุกตัวที่ไหน»: for each point layer with at least 50 counted records, the first province's share of the national count and the smallest number of provinces that hold half (`layerConcentration`); the six largest shares are buttons that open the layer, the three most spread are named below. Extent layers (parks in ไร่ from 40 m cells, industrial estates by outline) are another grain and are left out, as are the Bangkok-only layers (condominiums, motorcycle taxis). Snapshot: rail stations 69% in Bangkok; schools the most spread (first province 5%).
- «จังหวัดแบบไหน»: every province of a type is a button that opens it; the first four by name are in view, the rest behind «อีก N จังหวัด» — never an ellipsis (owner 2026-12-02 21:56, point 1).
- The units by type, nationwide: counts and production areas of the 7,954 units by type, as two parts bars; อบจ. and กรุงเทพมหานคร are not areas (GEO-01).

## 15. Map frame (0.3.0)

- A province indicator paints the 77 provinces whichever level is open (owner 21:56, point 2): from a province or a unit the camera frames Thailand, the open province keeps its dark outline, the colour is the rank among the 77 (§6), and the legend and the table read “จังหวัด”. Layers and area types keep the open province's units.
- The map stays on Thailand (point 3; `js/bounds.js`): no world copies; the zoom floor is the zoom that fits Thailand (97.34°E 5.61°N – 105.64°E 20.47°N) in the space the panel leaves — a phone's open sheet leaves a strip — less 0.6, kept between 2 and 3.6; after a pan, a view that keeps less than 60% of its span (or of Thailand's, whichever is smaller) over Thailand's box widened by 0.5° eases back.

## 16. Over time (0.4.0 and 0.5.0, time-series plan TS-13, TS-12 and TS-66)

The shared trend panel (citymeter-shell 0.7.2 `js/shell/trend.js`) reads files in the hub's `citymeter-trend/1` format; `js/trend-view.js` chooses the blocks of a view and `scripts/build-trend.py` builds every file.

Since release 0.6.2 (time-series plan OD-T33 ข, 16 December 2026) the population measures of a place are one pack, `data/trend/population-pack/<CODE>.json` (`citymeter-trend-pack/1`: `area`, `measures`, `docs` by measure id), where there were five files: 78 files instead of 390 on the CityMETER Pages site, which counts files against a limit. Each measure inside is the whole `citymeter-trend/1` file it was before, equal to it value for value (checked on all 390 when the pack was made); a reader takes its measure out with `trendFromPack` of the shared module (citymeter-shell 0.7.4). What a reader sees does not change; a page that shows only the total now downloads the five measures (Bangkok's pack is about 1.3 MB, the total alone about 270 KB, before compression).

| File | Measure | Areas | Periods | Source |
| --- | --- | --- | --- | --- |
| `data/trend/population-pack/<CODE>.json` measure `population` | people in the register, total (a level) | the country, the province, its districts | Jan 2013 – 2026-11 (167 months) | CityMETER production population, read 2026-12-13 |
| same pack, measures `population-age-0-14` · `population-age-15-59` · `population-age-60-plus` | people with an age in the register, by age group | same | same | same (men + women by single year of age) |
| same pack, measure `population-female-15-59` | women aged 15–59 with an age in the register | same | same | same |
| `data/trend/visitors.json` | visitors per month (person-visits) | 77 provinces, no national sum | Jan 2022 – Oct 2026 (58 months; since 0.5.0, 24 before), preliminary from Apr 2026 | the visitors research sheet, tab `01_VISITORS` (the ministry's files: 2022 not marked, 2023 and Jan–Oct 2024 revised), to Oct 2024; `data/provinces-data.json` (tab 16) from Nov 2024 (Ministry of Tourism and Sports) |
| `data/trend/visitors-year.json` | visitors per calendar year (person-visits) | 77 provinces, no national sum | 2019–2025; 2026 `not_yet` | the ministry's quarterly files (tab `02_VISITORS_OTHER_PERIODS`) for 2019–2023; the months of `visitors.json` added up from 2024 |
| `data/trend/vehicles-new.json` | new registrations of vehicle types 1–3 per month | the country and 77 provinces | Jan 2021 – Oct 2026 | `data/provinces-data.json` (Department of Land Transport via thai-auto-data) |
| `data/trend/vehicles-new-motorcycle.json` | new motorcycles (type 12) per month | the country and 77 provinces | Jan 2022 – Oct 2026 | the Department of Land Transport's monthly files (`sttt_car_tax_mm`, new red-plate registrations); for Jul 2024 (the file linked under that month holds Jul 2023) and Mar – Oct 2026 (no open file yet), the CityMETER database, which imports the same statistics from the department's website and equals the open files in every province, type and month both hold (64,141 cells, Jan 2022 – Feb 2026, read 17 Dec 2026); all in research sheet tab `24_DLT_NEW_REGISTRATIONS_BY_TYPE`, a month never mixing the two |
| `data/trend/vehicles-new-all.json` | new registrations of every Motor Vehicle Act type the file lists, added up (cars, motorcycles, tractors, trailers …) | same | same | same |
| `data/trend/companies.json` | businesses registered and dissolved per month — a flow (S3): `new` (+) and `dissolved` (−) | the country and 77 provinces | Jan 2020 – Nov 2026 | the Department of Business Development's open data by province, research sheet tab `23_DBD_REGISTRATIONS_MONTHLY`; the new businesses of April 2023 in 46 provinces are the sums of the department's district figures (corrected 2026-12-25: they had stood in each other's rows; both values in `scripts/companies-corrections.json`) |
| `data/trend/companies-capital.json` | the registered capital of the businesses registered that month, million baht | same | same | same |
| `data/trend/local-revenue.json` | revenue of the local governments in the province per fiscal year | 76 provinces; Bangkok out of scope | fiscal 2017–2025 | `data/provinces-data.json` (Department of Local Administration); alone with `python3 -I scripts/build-trend.py --only revenue` |

- **Reading.** A monthly file compares the latest 12 months with the 12 before, month by month where both are measured (at least 22 of 24); within ±2 % is flat; the counts are printed beside the word. Population is a level (`measure.stock`), so the panel reads its 12-month averages — twelve monthly levels are never added up; visitors and registrations are counts per month and are read by their 12-month totals. Revenue compares the latest fiscal year with the first. Nothing is drawn after the last measured month.
- **Population rows.** The total is production's `tot` (people in house registers, with non-Thai nationals, the central house register and people moving register); an age group sums the single years of age of `ms` and `fs` (0–14 · 15–59 · 60 and over); the three groups add up to the people with an age in the register, the denominator of a share, which is smaller than `tot`.
- **Breaks.** The total rises in every province in October 2015 (the country +0.5 %, Tak +13.5 %, Mae Hong Son +9.6 %) while the three age groups move as in any month: the total's files break there (Inference: the source began counting people without an age record, such as non-Thai nationals). Bangkok's files break in October 2017, when production holds all 50 districts (two from September–October 2017). The age groups break only for Bangkok. In September 2020 the total falls in every province in one month (the country −0.45 %) while the age groups barely move; the files keep it, without a break, and say so in their notes (Inference: people outside the age records).
- **Withheld months.** A month production lacks a province is `no_data` for the province and its districts (2018-06, 2018-08, 2018-11); a province counted short is `suppressed` (KPT 2018-08; PCT 2018-11; UTI 2018-06), and the country is `suppressed` in every such month because production's country adds the provinces up. A district more than 3 % off both neighbours that agree within 1 % is `suppressed` (110 points in 63 districts, mostly June 2014 and February 2015); one-off district steps of more than 3 % while the province moves less than 1 % are listed in `data/trend/population-receipts.json` (Inference: register areas moved between districts).
- **Checks that stop the build.** Districts add up to their province and provinces to the country in every month of every measure; the province rows of each province answer equal the national answer; every population file is at most 300 KB; the country is 65,627,487 and Khon Kaen aged 60 and over 408,363 in November 2026; the files equal the figures the cards print (population in October 2025 and 2026, 12-month visitors, October and January–October registrations, fiscal 2024 revenue). `--check` rebuilds byte for byte; the hub's `scripts/check-trend.mjs` passes every file.
- **Limits.** The register counts where people are registered, not where they live. Visitors to two provinces count in both. Registered population is no proof of spending or of a market.

### TS-66 (release 0.5.0)

- **Snapshots.** The TS-66 files read CSV snapshots of four research tabs, exported from the two research sheets on 2026-12-14 (the sheets last changed on 2026-12-12) and kept out of the repository in `.cache/sources/` with `sources-read.json`; the build stops when a snapshot's bytes, rows or columns differ from that record. `data/trend/sources-receipts.json` keeps, per tab, the columns, rows, bytes and SHA-256 of the snapshot and when the research team read the public sources (2026-12-12). A new snapshot means a new release; data changes are made in the research sheets, never patched in `data/`.
- **Places by code only.** Every tab names a province by its DOPA code, mapped through `data/index.json`. `01_VISITORS` holds November 2024 – October 2026 by Thai name alone (two names misspelt), so those months stay with tab 16, which is keyed by code; the two agree on every value both hold.
- **Visitors by year (OD-T16).** The monthly file stays the default; the yearly view answers whether visits came back to 2019, the year before COVID-19 (the latest year against the first). 2019–2023 are the sums of the ministry's quarters; from 2024 the sums of twelve measured months. A quarter is never split into months. The two agree on all 616 quarters of 2022–2023 (77 provinces × 8; the build stops if not). The ministry's monthly CKAN series of 2015–2021 counts differently (in January–March 2022 it agrees with the ministry's files in 12–22 of the 77 provinces, outside OD-T14) and is not drawn.
- **Vehicles by type.** `new_red_plate` of the DLT's monthly files is the figure thai-auto-data publishes: RY1 + RY2 + RY3 equal `vehicles-new.json` in all 3,773 province-months both hold (the build stops if not), so the default view keeps thai-auto-data, which runs to October 2026. The file linked as July 2024 holds July 2023 (the research sheet's note), so July 2024 is `no_data` in both new views. A type the file does not list for a province is not counted (never 0); the every-type view names the 17 types it adds and says it holds motorcycles. Vehicles under the Land Transport Act (trucks and buses for hire) are not in these files.
- **Businesses.** Registered and dissolved are the department's monthly counts by province; the country is the sum of the 77 provinces in a month every province has (March 2024: Pattani's dissolutions are blank in the source, so the country's are `no_data`). They equal the department's published national figures where checked (registered: December 2024 4,377, January 2025 8,862, November 2025 5,554, December 2025 5,187, the year 2025 85,251; dissolved: December 2024 6,065, December 2025 6,112, the years 2023 23,380 and 2025 22,783; capital of the new businesses in 2025 264,237 million baht). A flow is read part by part — a sentence and a badge for the registered and for the dissolved — while the chart keeps the net line: a percent of a net that changes sign says nothing (P-T36). “เลิก” here is the department's registered dissolution: its own series, never compared with the dissolutions or closures of another dataset. Registered capital is not money invested, revenue or a sign of size; one large registration can lift a month.
- **Checks that stop the build (TS-66).** The snapshot record; one row per province and period; the months run on without a gap; the quarters agree with the months; RY1–3 agree with thai-auto-data; every country figure is the sum of its provinces or `no_data`. `--check` rebuilds the 400 files byte for byte; the hub's `scripts/check-trend.mjs` passes every trend file (run it by its real path).

### TS-68 (release 0.7.0)

At the owner's request (16 December 2026) the province view reads four more series from research tabs 31–33 of the province sheet, read the same way as TS-66 (CSV snapshots, never committed, each checked against its record in `.cache/sources/sources-read.json`; `data/trend/sources-receipts.json` keeps the record):

| File | Measure | Years | Places | Source (as the tab records it) |
|---|---|---|---|---|
| `births-deaths.json` | births and deaths notified to the civil register, a flow (`births` +, `deaths` −) | 2011–2025 | country + 77 | DOPA, published by NSO (SDMX `DF_01POP_BD`) |
| `moves.json` | moves into and out of house registers, a flow (`in` +, `out` −) | 2012–2025 | 77, no national figure | the same; moves-in for 2019–2020 from DOPA's tables NSO publishes as Excel |
| `employment.json` | people aged 15 and over in work, women and men, the mean of the year's four quarters, thousand people | 2020–2025 | country + 77 | NSO Labour Force Survey (SDMX `DF_02TSUP`; the fourth quarter of 2025 from NSO's provincial tables) |
| `electricity-residential.json` | electricity sold to the residential class, GWh | 2018–2023 | country + 77 | Ministry of Energy, from PEA and MEA |
| `electricity-business.json` | electricity sold to small, medium, large general service and specific business service together, GWh | 2018–2023 | country + 77 | the same |

- Births and deaths start in 2011, the year Bueng Kan was made a province, so every province keeps one outline in the file (Nong Khai held Bueng Kan before). The national figure is the sum of the 77 provinces and equals DOPA's published totals (2021: 544,570 births and 563,650 deaths · 2024: 462,240 and 571,646; the build stops if not).
- Moves are notifications to house registers, not people who live in a place; someone who comes to work or study without moving their registration is not in them. The source has moves from 1998, but no moves-in for 2019–2020. Those two years come from DOPA's tables that NSO publishes as Excel (one file for moves-in, one for moves-out, 2012–2024); every province and year of the tab from 2012 equals them, moves-in and moves-out (compared on 17 December 2026), so the file starts in 2012 — a reading needs every year of its window. Moves between provinces cancel out, so there is no national figure (the country view leaves the block out).
- Employment is a survey estimate: small provinces carry larger sampling error, and a change of a few percent can come from the sample. A year is the mean of its four quarters; a year with fewer quarters in the source is `not_yet` (2025 was until its fourth quarter, taken from NSO's provincial tables on 17 December 2026). The national figure is the sum of the provinces, which can differ from NSO's own national estimate.
- Electricity keeps the classes with a figure in every province and year: public lighting changed class in 2020 (its national share rose from 0.3 % to 2 %), and standby, interruptible, government, water pumping and EV charging have gaps or start later, so they are left out of both views.
- Figures are rounded to whole units of the file (people, moves, thousand people, GWh) and read with the shared module's yearly rule (the latest year against the first of the window, ±2 % is flat).

## 17. Projection (0.6.0, time-series plan TS-50; corrected and its ranges widened in 0.16.0)

A projection of the people with an age in the register, five Decembers ahead, with the range the actual figure should fall in 8 times in 10. It is a model result (`state: modelled`), never an actual figure, an official figure or a count of residents; the block says «ประมาณการ» / “Projection” wherever it prints one. The country and province views show it after the population block; a unit shows none.

| File | What | Areas | Periods | Built by |
| --- | --- | --- | --- | --- |
| `data/trend/population-projection/TH.json` | the projection of the country | the country | actual Dec 2017 – Dec 2025, projected Dec 2026 – Dec 2030 | `scripts/build-projection.py` |
| `data/trend/population-projection/<PROVINCE>.json` | the projection of a province; `adjusted` names the Decembers put on today's count | the province, its districts and the country | same | same |
| `data/trend/population-projection-backtest.json` | the recent backtest, the bands, their out-of-time coverage, the check against the newest month and gate G-T5 | — | starts Dec 2020 – Dec 2024 | same |
| `data/trend/population-projection-record.json` | the long record: the same method tried from every December since 2010 | — | starts Dec 2010 – Dec 2024 | `scripts/build-projection-record.py` |
| `data/trend/population-projection-fill.json` | the people of municipalities' parts production counted elsewhere, or not at all, by single age and sex (`parts`), and those it moved who are no line of the register's files (`steps`) | 11 districts in 6 provinces | from Dec 2013, so the Population demo can put its subdistricts on today's count from the same file | same |

- **What is projected.** People with an age in the register (`ms` + `fs`, the denominator of the age-group files) and the three groups 0–14, 15–59, 60 and over, by single year of age and sex. Not the register's total (`tot`), which also holds non-Thai nationals, the central house register and people moving.
- **Every December on today's count (0.16.0).** Production changed where it counts some lines of the register and left the earlier months as they were, so a district seemed to gain or lose people in one month and the projection carried that on. The Department of Provincial Administration's own files (one per province and December, by single age; `stat.bora.dopa.go.th`) list every part of a municipality on its own line. `scripts/register_lines.py` places each line on today's subdistrict; its exceptions are written out in `scripts/register-lines.json`. Placed as production counted them then, the lines equal production's answers for 12,035 of 12,041 district Decembers since 2013, every single age and both sexes; the other six are the two districts of Kanchanaburi below, and three provinces whose file of December 2019 holds one line are taken from production. The parts:

| Part | Production | Here |
| --- | --- | --- |
| the part of Sam Krathai in Rai Mai municipality (Kui Buri, Prachuap Khiri Khan), 1,439–1,472 people | not counted before July 2023 | added, Dec 2017 – 2022, to the district, the province and the country |
| some of the people of Bang Na (600) and Bang Bon (353) | not counted in Dec 2017 | added |
| the part of Bang Lamung subdistrict in Laem Chabang municipality, 13,209–15,887 people | in Si Racha before July 2023 | in Bang Lamung throughout; Dec 2019 is halfway between its cohorts a year before and after |
| the part of Map Kha in Map Ta Phut municipality, 2,261–2,737 | in Mueang Rayong before July 2023 | in Nikhom Phatthana |
| the part of Mae Khri in Mae Khri municipality, 5,561–5,723 | in Bang Kaeo before June 2020 | in Tamot |
| the part of Khok Sak in Mae Khri municipality, 600–623 | in Tamot from June 2020 to June 2023 | in Bang Kaeo |
| about 1,300 people of Tha Makham (Mueang Kanchanaburi) | in Tha Lo (Tha Muang) from July 2023 | they are no line of the files, which count them in Tha Makham throughout, so no December is changed: the two districts take their ratios with these people in Mueang Kanchanaburi in every December, and their people from production |

  The projections this moved most, change to December 2030: Bang Lamung +16.2 % → +7.3 %, Si Racha −2.6 % → +5.8 %, Nikhom Phatthana +31.3 % → +22.6 %, Kui Buri +3.0 % → −2.4 %, Bang Kaeo +2.7 % → −1.1 %, Tamot −6.5 % → −3.4 %. The country stays at −2.1 %. The monthly population files (§16) still hold production's own series, with the step.
- **Method (M9h, unchanged).** The skill's cohort-change method M9: the ratio of the people entering each single age to the people a year younger, by sex, over the last three years (ratio of sums), taken against the country's ratios (k = 1); births = women aged 15–49 × the ratio of age 0 to them, its fitted trend damped by φ = 0.9; boys by the area's mean share. Then each province is raked to the country and each district to its province, per single age and sex, so the districts add up to their province and the provinces to the country. One step is one December to the next. The base, December 2025, is production's everywhere. The build stops when a December holds fewer than half of the newborn of the year before in a province: the register's yearly files have lacked them before (December 1998 and 2003).
- **Two records.** The recent backtest starts every December 2020 – 2024 (15,090 records). The long record starts every December 2010 – 2024 on the register's lines on today's districts (65,390 records; five years ahead has eleven starts, 2010 – 2020). Median absolute error five years ahead, recent start and all since 2010:

| Five years ahead | All ages | 0–14 | 15–59 | 60 and over |
| --- | --- | --- | --- | --- |
| Districts, Dec 2020 | 0.61 % | 2.46 % | 0.56 % | 0.70 % |
| Districts, since 2010 | 0.73 % | 2.37 % | 0.72 % | 1.18 % |
| Provinces, Dec 2020 | 0.41 % | 2.17 % | 0.39 % | 0.50 % |
| Provinces, since 2010 | 0.42 % | 1.44 % | 0.47 % | 0.91 % |
| Districts since 2010, extending a straight line | 1.24 % | 3.84 % | 1.98 % | 3.30 % |

  Holding the base or extending a straight line misses more in every group in both records.
- **Bands.** The 80th percentile of the absolute error by group, horizon and size class (provinces one class, also used for the country; districts by the people at the start: < 30,000 · 30,000–59,999 · 60,000–119,999 · ≥ 120,000) is taken over the recent starts and over every start since December 2010; q is the larger of the two, never narrower further out; the actual value then lies in [projection ÷ (1 + q), projection ÷ (1 − q)]. Until 0.13 only the recent starts counted: over every start since 2010 those ranges held the actual figure 75–83 % of the time for all ages and children, 72–75 % for 15–59 and only 55–65 % for 60 and over. Out of time (leave one start out, build the band from the others by the same rule) the ranges now hold 79.0–82.2 % on average by group; the lowest cell is 60 and over, provinces, two years ahead (77.7 %).
- **The newest month.** The projection from December 2025 read at November 2026 (eleven twelfths of the way to the December 2026 point) against the actual November 2026: districts' median absolute error 0.13 %, provinces 0.06 %.
- **Gate G-T5.** The build stops and writes nothing unless every criterion of `GATE` in `scripts/build-projection.py` passes; `tests/projection.test.js` refuses a release until the owner has set the gate (`gate.status` 'owner-set'). Set on 14 December 2026 at the owner's request: set B, the strict one for provinces and districts — five years ahead, districts' total within 1.5 % and provinces' within 1 % (median), districts' 90th percentile within 3 %, ages 0–14 within 5 %, 60 and over within 2 %; the band holds the actual value in 75–85 % of cases on average by group with no cell below 65 %; better than holding the base and a straight line; the newest month within 0.5 %. No figure of a criterion changed in 0.16.0. What the coverage is counted on did: every start since December 2010 in place of the four starts December 2020 – 2023, because the band is now made for all of them (`gate.coverageBasis`, set on 25 December 2026 at the owner's request). Every criterion passes.
- **Display.** Everyday words, the Population page's: ตัวเลขจริง, ประมาณการ, ช่วงที่น่าจะเป็น, น่าจะอยู่ระหว่าง. A projected figure is printed to three significant figures with «ราว» / “about”, an actual one in full. Where the last actual figure lies inside the range, the sentence says it is not clear whether the number will rise or fall. The chart draws the actual Decembers as the series line and the projected ones dashed over the range, on the projection's own ground: assets/theme.css `--proj-canvas` (the LDS `confidence` canvas of each theme), `--proj-band` and `--proj-line` (its 41-sample LUT, samples 3 and 40, the same on both themes; `js/scales.js` CONFIDENCE_SCALE, checked by `scripts/check-lds-parity.mjs`). Nothing is drawn after December 2030. The Decembers that hold added people are named under the table.
- **Rebuild.** `scripts/build-trend.py` first (it reads production into `.cache/population-trend`). When the register's yearly files, production's answers or the method change: `python3 -I scripts/build-projection-record.py --register <the yearly files> --names <the hub's .cache/base-lv1> --crosswalk <hub>/.cache/crosswalk`, which stops when a district December differs from production and nothing explains it. Then `python3 -I scripts/build-projection.py --crosswalk <hub>/.cache/crosswalk`, and both with `--check` (byte for byte). Needs numpy. The yearly files are never committed; `source.sha256` in both files is their digest. A new December moves the base and both records by one year.
- **Limits.** The register counts where people are registered, not where they live. The range is a record of past misses, not a promise, and the years differ: starts from December 2010 to 2015 held 46–62 % of the figures for 60 and over, starts from December 2016 96–98 %. One December explains most of it: in the year to December 2013 the people of 80 and over in the register grew 13.9 %, against 1.7–7.6 % in every other year since 2006 (Inference: a correction of the register), so a start before it came out too low and a start with it in its base years too high. Children have been projected high in most starts (births fell faster than the damped trend). A projection is no proof of spending, a market, sales or footfall.

## 18. Doctors and nurses (0.7.2, time-series plan TS-99)

Two sources, two files each with its own label; they are never joined into one line and never read as the same year.

| File | What it holds | Source | Boundary |
| --- | --- | --- | --- |
| `data/trend/health-doctors.json` | doctors by province and year, 2015–2024 | Ministry of Public Health, health-resource reports (GIS Health), research tab 26 of the hospital sheet | 77 provinces; the country is their sum only in a year every province has a figure |
| `data/trend/health-nurses.json` | registered nurses 2015–2021; registered and technical nurses together 2022–2024 (two segments) | the same | the same |
| `data/trend/health-latest.json` | our sum of each service unit's latest personnel round: full-time and part-time doctors, registered and technical nurses, with the number of units behind each figure and the months of the oldest and newest round | GIS Health personnel page of each unit, read from CityMETER production on 17 Dec 2026 and arranged in research tab 27 of the hospital sheet (12,516 units) | the 928 districts by the unit's district code, the 77 provinces and the country |

- The yearly tables count the people the responding service units report, so a year can rise or fall with the number of units that answered. 2019 has figures for 4 provinces only; nurses miss 2 provinces in 2015. A missing figure is `no_data`, never 0.
- The sectors of tab 26 add up to the total in every province, profession and year (read 17 Dec 2026, 10,160 rows); the snapshot keeps the totals (`sector = all_reported`, 1,392 cells).
- The latest sums: each unit reports on its own date (2015–2026, most in 2025–2026), so the sum is the latest round of each unit, never one year's figure. Part-time doctors can count at more than one unit. Registered and technical nurses are read by the name of their row on the unit's personnel page, because the row number differs by type of unit; technical nurses are summed only where the page lists them.
- Checks: the research tab equals the snapshot cell for cell; the country and Khon Kaen equal production's own sums of the same rounds. Production places a unit in a district by its point while this file uses the unit's district code, so 40 provinces differ from production by a few units (the country is the same).

## 19. Condominiums registered (0.8.0; the monthly reports added 25 Dec 2026)

| File | What it holds | Source | Boundary |
| --- | --- | --- | --- |
| `data/trend/condo-registrations.json` | condominiums registered by year, 1980 to the year of the latest registration read (a flow, one bar a year), in two segments | to 2023: Department of Lands, the page for each condominium on www.dol.go.th, arranged in research tab 16 of the condominium sheet (7,181 condominiums, read by the research team on 17 Dec 2026). From 2024: the department's monthly condominium registration reports for Bangkok and the provinces (PDF, 35 reports January 2024 – November 2026, read on 25 Dec 2026) | 77 provinces by the province the source names; the country is every dated registration |
| `data/trend/condo-registrations-month.json` | the condominiums of each monthly report, January 2024 – November 2026 | the monthly reports | the same; the provinces add up to the country in every month |
| `data/trend/condo-registrations-month-units.json` | the homes (ห้องชุด) registered in those condominiums, the same months | the monthly reports | the same |

- One registration counts once. It is not the number of units, and not projects launched or on sale.
- Two sources, two definitions, so the yearly file has two segments that are never joined: the pages to 2023 as they were published on 18 Dec 2026, the monthly reports from 2024 by the date of each registration (2024: 148 · 2025: 128). The pages had given 143 for 2024. The pages' snapshot is 13 MB and is not kept with every working copy: where it is missing, `condo_pages()` takes 1980–2023 from the published file itself, and either way those years must carry the SHA-256 pinned in the code (`CONDO_PAGES_SHA`).
- To 2023, 37 pages name no province: they count in the country only, so the country is more than the sum of the provinces by that many. 6 pages carry a date before the Condominium Act of 1979 and 11 show no date: neither counts. A condominium that has ended may no longer have a page. From 2024 every report row names its province.
- The reports list 391 rows. One registration is one distinct (condominium name, province code, registration date, registration number): the author's judgement of what the lists print. A registration number starts again at each land office, so two condominiums of one province can share a number and a date and differ in name (seven such pairs); the spelling of the district is not part of the key, because the lists write it differently from month to month. Six rows print a registration that an earlier list already holds (the research list marks five of them; the sixth stands in the lists of August and of September 2025): each counts once, in its first report, so October and November 2024 and January, September and October 2025 are below the totals the department prints. That leaves 385 registrations with 150,534 homes. Twenty-five rows of the 2024 reports are registrations dated before 2024: the monthly files count them in their report month, the yearly file leaves them to the first segment as published.
- The monthly files count by the month of the report, never by the month of registration: most registrations stand in the report of their own month or the next (301 of 385), some more than a year later. The page says so under the chart and the table (`CONDO_MONTH_LINE`, `CONDO_UNITS_LINE`).
- The latest registration read is 16 Nov 2026, so 2026 is `not_yet`, never a low year; a late report can still add to 2025. A province with no registration in a period is a measured 0: the reports cover the whole country.
- One row of the May 2024 report carries a registration date of June 2024, as the source prints it. The year that is open holds 84 registrations to the newest list; it is not published as a year.
- Checks: each snapshot equals its read record (bytes, rows, columns); every report month equals the department's own printed totals, rows and homes, in all 35 months; the build stops when the rows (391), the rows printed again (6, of which the research list marks 5), the registrations (385), the homes (150,534), the years 2024–2025, the open year or the series before 2024 move, when a marked row has no earlier list that prints its registration, or when a registration is printed twice with different homes. `python3 -I scripts/snapshot-condo-registrations.py <export.xlsx>` writes the two snapshots (`dolcondoreg`, `dolcondomonths`) into `.cache/sources`; `python3 -I scripts/build-trend.py --only condo [--check]` rebuilds the three files and the receipts where only these snapshots are kept.

## 20. ศูนย์และย่านในแต่ละหน่วย (0.9.0)

ตามคำขอของเจ้าของ 25 ธ.ค. 2569 09:27 (พื้นที่เล็กเป็นสมาชิกของพื้นที่ใหญ่ 1 > 2 > 3 และข้อมูลของพื้นที่ใหญ่เป็นบริบทของพื้นที่เล็ก 3 > 2 > 1) · แผน VP-05 และ VP-06

- **ไฟล์:** `data/context/members.json` (schema `citymeter-area-members/1`) เขียนโดย `python3 scripts/build-members.py --shopping <checkout ของ Shopping Center> --district <checkout ของ Commercial District> --write-demos` · ไฟล์ระบุ repo, commit, รุ่น และ SHA-256 ของ `data/venues.json` และ `data/neighborhoods.json` ที่ใช้
- **กติกา:** ศูนย์หรือสถานที่ค้าปลีกนับใน อปท. หรือแขวงที่ขอบตามที่หน้านี้วาดครอบจุดของสถานที่ (`within`) · ย่านนับในหน่วยที่ครอบจุดอ้างอิงของย่าน (ย่านอาจคร่อมหลายหน่วย) · จุดที่ไม่มีขอบใดครอบใช้หน่วยที่ใกล้ที่สุดในจังหวัดเดียวกันไม่เกิน 100 ม. · ไม่ผูกด้วยชื่อ · นับครั้งเดียวต่อสถานที่
- **สิ่งที่นับ:** สถานที่ที่ Shopping Center นับ มีจุด และเปิดอยู่หรือกำลังจะเปิด · ศูนย์การค้า คอมมูนิตี้มอลล์ และเอาท์เล็ตแสดงเป็นรายชื่อ (510 แห่ง ใน 251 หน่วย) · กลุ่มอื่น (ตลาด ห้างที่มีร้านเช่า สถานีบริการ พื้นที่ค้าปลีกในโครงการ อื่น ๆ) นับตามกลุ่ม (5,749 แห่ง) · ย่านการค้า 904 ย่าน ใน 549 หน่วย · รวม 2,367 หน่วยที่มีสมาชิก
- **ที่วางไม่ได้:** สถานที่ 1 แห่งไม่มีขอบครอบในระยะ 100 ม. และ 1 แห่งอยู่ในจังหวัดอื่นตามขอบ (ไม่นับ) · ย่าน 3 ย่านบนเกาะที่ไม่มีขอบหน่วย · ใช้หน่วยที่ใกล้ที่สุด 4 แห่ง (`stats` ในไฟล์)
- **ตรวจกับ Shopping Center:** ศูนย์ที่มีข้อมูลพื้นที่ของรอบศูนย์นี้ 506 แห่ง อยู่ในหน่วยเดียวกับรหัส อปท. หรือแขวงที่รอบศูนย์นี้ใช้ ครบ 506 แห่ง
- **ไฟล์ของสองเดโม:** `data/admin-units.json` (schema `citymeter-admin-units/1`) ใน Shopping Center (831 สถานที่ที่มีกล่องพื้นที่) และ Commercial District (904 ย่าน) จากรอบเดียวกัน · แผงศูนย์และแผงย่านลิงก์กลับมาที่หน่วยที่มีรายชื่อนั้น
- **ความต่างจากชั้นในชีต:** ชั้นศูนย์การค้าในชีตของหน้านี้อ่านถึง 7 พ.ย. 2569 (505 แห่ง วางได้ 449) ส่วนรายชื่ออ่านทะเบียนปัจจุบันของ Shopping Center · แผงหน่วยบอกความต่างเมื่อสองตัวเลขไม่เท่ากัน · VP-11 ให้ ChatGPT อัปเดตชีต แล้ว Claude ตรวจ
- **สร้างใหม่เมื่อ:** `data/venues.json` ของ Shopping Center, `data/neighborhoods.json` ของ Commercial District หรือขอบของหน้านี้เปลี่ยน · commit ทั้งสาม repo ในรอบเดียวกัน · `--check` เทียบโดยไม่เขียน
- **ข้อจำกัด:** ขอบเป็นของ CityMETER สำหรับนำทาง ไม่ใช่ขอบตามกฎหมาย · การนับเป็นจำนวนสถานที่ ไม่ใช่พื้นที่ขาย ยอดขาย หรือคนเข้า

## 21. ตัวเลขจังหวัดเทียบ 77 จังหวัด (0.10.0 · ขยายใน 0.11.0 0.13.0 0.15.0 และ 0.17.0)

ตามคำขอของเจ้าของ 25 ธ.ค. 2569: ข้อมูลที่เก็บเป็นรายจังหวัด เช่น รถยนต์จดทะเบียน เป็นบริบทของพื้นที่ที่เล็กกว่าเมื่อเทียบกับจังหวัดอื่น (09:27) · ใช้ตัวชี้วัดแทนจากทุกชุดข้อมูลที่มีให้เต็มที่ (11:40) · แผน VP-01 (ยอดรวมและต่อหัวแยกกัน เพื่อให้ปริมาณและคุณภาพอ่านแยกกัน)

- **ไฟล์:** `data/context/province-figures.json` (schema `citymeter-province-figures/2`) เขียนโดย `node scripts/build-province-figures.mjs` · `--check` เทียบโดยไม่เขียน · ไฟล์ระบุ SHA-256 ของทุกไฟล์ที่อ่าน
- **อ่านจาก:** `data/provinces-data.json` (การ์ดจังหวัด) · ไฟล์แนวโน้มใน `data/trend/` (ผู้มีงานทำ ไฟฟ้า นิติบุคคล แพทย์ การเกิด การย้าย รายได้ อปท. อาคารชุด) · ชุดคนในทะเบียนรายเดือน `data/trend/population-pack/` — ชุดเดียวกับที่หน้านี้วาด
- **รูปของค่า:** ต่อจังหวัดต่อตัวเลข `[ค่า, ระดับ, อันดับ, จำนวนจังหวัดที่มีค่า, จำนวนจังหวัดที่ร่วมอันดับ]` · `'outside'` เมื่อแหล่งไม่ครอบคลุม · `null` เมื่อไม่มีค่า · ไม่ใช่ 0
- **ระดับและอันดับ:** ระดับคือ mid-rank percentile (0–100) ในจังหวัดที่มีค่า (`js/levels.js`) · ตัวเลข 5 ตัวของการ์ด (คนในทะเบียน ผู้เยี่ยมเยือน รถ GPP รายได้ อปท.) ใช้ค่าและระดับของการ์ด · อันดับนับจากค่ามากสุด คิดจากค่าก่อนปัด
- **กลุ่ม 1 ขนาดของตลาด (ยอดรวม 10 ตัว):** คนในทะเบียน ต.ค. 2569 · ผู้มีงานทำเฉลี่ยทั้งปี 2568 · ผู้เยี่ยมเยือน 12 เดือน · นักเรียนในโรงเรียนที่มีตัวเลข · GPP ปี 2567 · ไฟฟ้าที่กิจการใช้ ปี 2566 · นิติบุคคลจดใหม่ 12 เดือน (ธ.ค. 2568–พ.ย. 2569) · ทุนจดทะเบียนของนิติบุคคลจดใหม่ 12 เดือน · รถใหม่ที่จดทะเบียนในจังหวัดนี้ รย.1–3 (ม.ค.–ต.ค. 2569) · รายได้ อปท. ปีงบ 2568
- **กลุ่ม 2 สัญญาณกำลังซื้อ (ต่อหัว 5 ตัว):** GPP ต่อหัว (ค่าของแหล่งเอง) · ไฟฟ้าบ้านอยู่อาศัยต่อคน = ไฟฟ้าบ้าน ปี 2566 ÷ คนในทะเบียนเฉลี่ย ปี 2566 · นิติบุคคลจดใหม่ต่อพันคน = 12 เดือน ÷ คนในทะเบียน พ.ย. 2569 · รายได้ อปท. ต่อคน = ปีงบ 2568 ÷ คนในทะเบียนเฉลี่ย ปี 2568 · แพทย์ต่อหมื่นคน = แพทย์ ปี 2567 ÷ คนในทะเบียนเฉลี่ย ปี 2567
- **กลุ่ม 3 คนในจังหวัดเป็นใคร (6 ตัว):** สัดส่วนเด็ก 0–14 ปี และผู้สูงอายุ 60 ปีขึ้นไป (ของคนที่มีอายุในทะเบียน พ.ย. 2569) · ผู้มีงานทำต่อคนในทะเบียนวัย 15–59 ปี 100 คน (ผู้มีงานทำมาจากการสำรวจคนที่อยู่จริง ค่าที่เกิน 100 จึงบอกว่ามีคนทำงานอยู่มากกว่าคนวัยทำงานในทะเบียน) · ผู้เยี่ยมเยือนต่อคนในทะเบียนหนึ่งคน · ย้ายเข้าสุทธิต่อพันคน ปี 2568 · คนเกิดต่อพันคน ปี 2568
- **กลุ่ม 4 ทิศทางเทียบปีก่อน (8 ตัว):** คนในทะเบียน · ผู้มีงานทำ · ผู้เยี่ยมเยือน 12 เดือน · ไฟฟ้าบ้าน · ไฟฟ้ากิจการ · นิติบุคคลจดใหม่ 12 เดือน · รายได้ อปท. (ร้อยละเทียบช่วงก่อนหน้า) · อาคารชุดจดทะเบียนใหม่ 5 ปี (2563–2567 เป็นจำนวนแห่ง)
- **เพิ่มใน 0.13.0 (เจ้าของย้ำ 25 ธ.ค. 2569 13:55 ให้ใช้ตัวชี้วัดแทนจากทุกชุดข้อมูลให้เต็มที่):**
  - ครัวเรือนจากการสำรวจภาวะเศรษฐกิจและสังคม สำนักงานสถิติแห่งชาติ ปี 2568 (§23): จำนวนครัวเรือน (ขนาดของตลาด) · รายได้เฉลี่ยของครัวเรือนต่อเดือน (สัญญาณกำลังซื้อ) · คนต่อครัวเรือน (คนในจังหวัดเป็นใคร) · เป็นค่าประมาณของทั้งจังหวัด
  - ขนาดของตลาด: รายได้จากผู้เยี่ยมเยือน 12 เดือน (กระทรวงการท่องเที่ยวและกีฬา ค่าเบื้องต้น) · คนงานโรงงานตามทะเบียน (CityMETER Factory)
  - สัญญาณกำลังซื้อ: รายได้ต่อผู้เยี่ยมเยือนหนึ่งคน-ครั้ง = รายได้ 12 เดือน ÷ ผู้เยี่ยมเยือน 12 เดือนเดียวกัน
  - คนในจังหวัดเป็นใคร: ชาวต่างชาติในผู้เยี่ยมเยือน (ต.ค. 2569) · ห้องพักต่อพันคน (CityMETER Hotel) · คนงานโรงงานต่อพันคน · นักศึกษาต่อพันคน (CityMETER University นับตามจังหวัดของหน่วยที่รายงาน)
  - ร้านและบริการต่อประชากร (กลุ่มใหม่ 11 ตัว ต่อคนในทะเบียนแสนคน พ.ย. 2569): ศูนย์การค้าและตลาด · ร้านค้าปลีกของใช้ · สาขาธนาคาร · ศูนย์บริการรถยนต์ · เฟอร์นิเจอร์และของแต่งบ้าน · แว่นตา · เครื่องสำอางและความงาม · เสื้อผ้า · ทอง · กีฬา · โรงภาพยนตร์และโรงละคร
  - ทิศทาง: นิติบุคคลเลิกต่อจดใหม่ 100 ราย ใน 12 เดือนเดียวกัน
- **เพิ่มใน 0.15.0:** รายได้เฉลี่ยของครัวเรือนเทียบปี 2560 (สัญญาณกำลังซื้อ) · กลุ่มใหม่ «พื้นที่และน้ำท่วม» 3 ตัว: คนในทะเบียนต่อตารางกิโลเมตร (พ.ย. 2569) พื้นที่ที่ดาวเทียมพบน้ำท่วมเฉลี่ย 14 ปี และปีที่มากที่สุด (§26) · รวม 55 ตัวเลขในหกกลุ่ม (13 · 8 · 11 · 11 · 3 · 9) · ผู้มีงานทำเทียบคนวัยทำงานในทะเบียนเขียนหน่วยเป็น “ต่อ 100 คน” · หน้าของ Administrative Area เองแสดงบล็อกนี้ในแผงจังหวัดและแผงหน่วยเป็นครั้งแรก (`js/province-context.js` ไบต์เดียวกับสองเดโม)
- **เพิ่มใน 0.17.0 — ครัวเรือนใช้จ่ายเท่าไร (§23):** รายจ่ายของครัวเรือนทั้งจังหวัดต่อปี = รายจ่ายเฉลี่ยต่อครัวเรือน × 12 เดือน × จำนวนครัวเรือนของการสำรวจเดียวกัน (ขนาดของตลาด) · รายจ่ายเฉลี่ยของครัวเรือนต่อเดือน และรายจ่ายเทียบรายได้ (สัญญาณกำลังซื้อ) · ทั้งประเทศ 6.67 ล้านล้านบาทต่อปี กรุงเทพมหานคร 18.1% · เป็นรายจ่ายของคนที่อยู่ในจังหวัด ไม่ใช่ยอดขายของร้านในจังหวัด ไม่รวมผู้มาเยือน และรวมค่าเช่าที่คิดเทียบให้บ้านของตนเอง (ทั้งประเทศ 2,397 จาก 22,420 บาทต่อเดือน) · รายจ่ายเทียบรายได้ที่สูงแปลว่าครัวเรือนเหลือเงินน้อย จึงไม่ขึ้นเป็นตัวนำ
- **เพิ่มใน 0.17.0 — ที่อยู่ของคนและการเข้าถึงทางถนน (§27):** คนในทะเบียนต่อตารางกิโลเมตรของที่ดินที่มีบ้าน (กรุงเทพมหานคร 5,212 · ทั้งจังหวัดรวมป่าและที่ว่างอยู่ในตัวเลขความหนาแน่นเดิม) และส่วนของวง 3 กม. ที่รถขับมาถึงจุดทั่วไปในจังหวัดได้โดยไม่เกิน 3 กม. (สมุทรปราการ 23% ต่ำสุด · กรุงเทพมหานคร 25% · บึงกาฬ 59% สูงสุด) · เป็นแบบจำลองทั้งคู่ ไม่ขึ้นเป็นตัวนำ
- **เพิ่มใน 0.17.0 — รถในทะเบียน (แผน VP-10):** รถยนต์นั่ง (รย.1) ที่จดทะเบียนไว้ในจังหวัด ณ 28 ก.พ. 2569 และสัดส่วนรถไฟฟ้าล้วนในจำนวนนั้น จากไฟล์เปิดของกรมการขนส่งทางบก (แท็บ 41 ของชีตวิจัย `data/context/vehicle-stock.json` เขียนโดย `python3 -I scripts/build-vehicle-stock.py --tab <แถวของแท็บ>` ตรวจว่า 77 จังหวัดบวกเท่ายอดประเทศทุกคอลัมน์) · ทั้งประเทศ 12,610,527 คัน กรุงเทพมหานคร 5,894,114 คัน มากกว่าคนในทะเบียนของกรุงเทพฯ ขณะที่ปทุมธานี 39,777 คัน เพราะนับตามจังหวัดที่จดทะเบียน จึงแสดงเป็นจำนวนพร้อมฐานการนับ ไม่หารต่อประชากร ไม่ขึ้นเป็นตัวนำ และไม่อยู่ในข้อหลักฐาน · ยอดย้อนหลังรายจังหวัดยังหาไฟล์ของกรมที่ยืนยันได้ไม่ครบ จึงยังไม่มีแนวโน้มของรถสะสม (มีของรถจดใหม่รายเดือน)
- **เพิ่มใน 0.17.0 — ร้านและบริการนับจากทะเบียนล่าสุดของแต่ละเดโม:** ตัวเลขต่อประชากรของชุดในครอบครัวอ่านจากชุดอ่านตลาด (`data/market`, §22) ซึ่งนับด้วยวิธีของเดโมนั้นเอง ตัวเลขจึงตรงกับหน้าเดโมนั้นและกับการเทียบพื้นที่ที่คล้ายกัน (§25) · เดิมใช้ทะเบียน 29 พ.ย. 2569 ที่ยังไม่ครบ เช่น ร้านทอง 875 → 2,953 แห่ง (อันดับของ 31 จังหวัดเปลี่ยนเกิน 15 อันดับ) ธนาคาร 5,141 → 7,280 สาขา (ฉบับใหม่รวมธนาคารรัฐจากตัวค้นหาสาขาของธนาคารเอง) ร้านแว่นตา 3,135 → 4,258 · เพิ่มสาขาร้านอาหารและเครื่องดื่มเครือ (28,306 สาขาของ 982 เครือ) ร้านยา (ใบอนุญาต ขย.1 18,136 ใบ) ร้านหนังสือ ของเล่น และของขวัญ (3,302) และสถานประกอบการในทะเบียน VAT ต่อพันคน (1,047,140 แห่ง) · ถอดร้านกีฬา เพราะทะเบียนยังเป็นเกรด C
- รวม 65 ตัวเลขในหกกลุ่ม (15 · 12 · 11 · 13 · 5 · 9)
- **ตัวเลขจากเดโมพี่น้อง:** อ่านจาก `data/market` ด้วย `scripts/market/decode.mjs` เท่านั้น (0.17.0 แทน `data/context/family-counts.json` เดิม) · ทุกบรรทัดบอกเดโม commit ที่ปักไว้ วันที่ของข้อมูล และสิ่งที่ทะเบียนนั้นครอบคลุม · รายการที่ไม่รู้จังหวัดไม่นับในจังหวัดใดและเขียนจำนวนไว้
- **เกณฑ์รับชุดเข้าเทียบ 77 จังหวัด:** เกณฑ์เดียวกับการเทียบพื้นที่ที่คล้ายกัน (§25): ทะเบียนเกรด A หรือ B ครอบคลุมทั้งประเทศ และรู้จังหวัดอย่างน้อย 9 ใน 10 รายการ · ที่ไม่รับ: ร้านอาหารทั้งหมด (ชั้นแผนที่มี 7 จังหวัด จึงใช้เฉพาะสาขาร้านเครือ) ร้านกีฬา ฟิตเนส คลินิกความงาม ร้านทำผม ร้านทำเล็บ นวดและสปา สัตว์เลี้ยง ที่เล่นของครอบครัว สำนักงาน (เกรด C) แบรนด์หรูและร้านกล้อง (จำนวนน้อย มีใน 39 และ 64 จังหวัด) เพราะอันดับจะบอกความครบของชุดข้อมูล ไม่ใช่จังหวัด
- **ตัวหาร:** คนในทะเบียนราษฎรของช่วงเดียวกัน (ตัวเลขรายปีใช้ค่าเฉลี่ยของเดือนในปีนั้น อย่างน้อย 6 เดือน) · จังหวัดที่มีคนอยู่จริงมากกว่าทะเบียน เช่น ปริมณฑลและเมืองท่องเที่ยว จึงอ่านค่าต่อหัวได้สูงกว่าจริง · ไฟล์บอกตัวหารของทุกตัวเลขต่อหัว
- **นับเฉพาะค่าที่วัดได้:** สถานะ `measured` และ `measured_zero` เท่านั้น · ช่วง 12 เดือนหรือ 5 ปีที่ขาดเดือนหรือปีใดไม่มีค่า ไม่รวมบางส่วน
- **ที่ไม่ใช้ และเหตุผล:** รถใหม่ต่อพันคน (รถที่ซื้อผ่านสินเชื่อมักจดในจังหวัดของผู้ให้สินเชื่อ ปทุมธานีจะอ่านได้อันดับท้ายสุด จึงคงเป็นจำนวนที่บอกฐานการนับบนบรรทัด ไม่เป็นตัวนำ) · ธงโรงเรียนนานาชาติของชุดโรงเรียน (ยังไม่ได้ตรวจความครบ) · ทุนจดทะเบียนเฉลี่ยต่อราย (รายใหญ่รายเดียวทำให้ค่าเฉลี่ยเพี้ยน)
- **ป้ายหลักฐาน:** ค่าของแหล่งเป็น Observed fact · ค่าต่อหัวเป็นค่าที่คำนวณจากสองแหล่ง · การอ่านว่าเป็นสัญญาณกำลังซื้อเป็น Inference ไม่ใช่รายได้ รายจ่าย หรือยอดขาย · ระดับไม่ใช่คะแนนคุณภาพ และไม่นำตัวเลขมาบวกกัน
- **ยังไม่มี:** รายจ่ายครัวเรือนแยกหมวดรายจังหวัด (การสำรวจให้ค่าแยกหมวดเป็นรายภาคเท่านั้น ส่วนยอดรวมมีรายจังหวัดและใช้แล้วใน 0.17.0) และรถจดทะเบียนสะสม

## 22. Market packs (`data/market`, `citymeter-market/1`, 25 Dec 2026)

One question for a shop owner: who is in this area, by day and by night, what price level it carries, and how many places of each of the family's 48 datasets it holds against areas like it. The packs are read by the family's shared market module and by nobody's server: 156 static files, built by `scripts/build-market.py`.

| File | What it holds | Limit |
| --- | --- | --- |
| `index.json` | the vocabulary: the 48 datasets with their words, grade, mode, hours and what stands near them; the percentile tables; the hour rules; household spending; sources and dates | 400 KB (315 KB) |
| `TH.json` | the country and the 77 provinces | 300 KB |
| `areas/<CODE>.json` | a province, its districts and its subdistricts (77 files; 8,442 areas with the country) | 380 KB (Nakhon Ratchasima 354 KB) |
| `points/<CODE>.json` | the points the demos already publish, the neighbourhoods and the centres with a shop list (77 files, 305,210 points in 40 sets), and apart from them (`edge`) the places of the neighbouring provinces near the line (70,850) | 1.5 MB (Bangkok 1.2 MB) |

All 156 files together are 15.0 MB (limit 20 MB). The records are written small (counts as a list in the order of `index.order`, ranges by threes in the order of `index.ranged`, areas by code, points as steps of 0.00001 degree); `scripts/market/decode.mjs` gives back the record of the contract and is what the tests read through.

### 21.1 Sources and boundary

- The 47 sibling demos, each at the commit pinned in `scripts/market/pins.json` (their released commits: the two shophouse demos read on 30 Dec 2026, when their registers grew to 1,272 and 2,307 listings; ten on 26 Dec 2026, when Hotel, Grocery, Restaurants, Hospital, School, Camera and Park changed their data; the others on 25 Dec 2026), read with the demo's own decoder and its own default filter (`scripts/market/records.mjs`), so a count here is what that page counts. `index.json.sources` keeps every commit and the SHA-256 of every data file read. The outlines of the 7,436 subdistricts are the family's `citymeter-subdistricts/1` release; they are read, not copied here.
- Areas are the 77 provinces, 928 districts and 7,436 subdistricts of the Department of Provincial Administration's codes. A record stands in an area by its own code first (a district by its code or by its exact official name inside the province), else by its point, read with 150 m of tolerance at an outline. A record whose point lies in another district than the one it states keeps its district and has no subdistrict. A point a register has not verified, or one its page calls approximate (the shophouse listings), places nothing. Temple places a listing in a subdistrict by the code of its own detail files alone, as its page does. A demo that counts its own districts has decided for each record: one it leaves without a district stays without (the chain outlets of Restaurants outside its seven provinces are the exception, placed by their point). A chain outlet that stands at the point of its centre (1,593 of them, since 0.17.3) is placed by that point: its centre is known, its shopfront is not. Company publishes counts by area and no records: its own figures are taken as they are.
- `count.placed` is the share of a dataset's records that stand in a district and in a subdistrict; a level is in `count.compare` when at least 90 % are placed. Below that a count is a lower bound: no percentile table and no range exist for it. A province and a district also carry `u`, the records that stand in none of their smaller areas.
- A province whose register holds another set of places than the others is counted and not compared (`apart` in `datasets.json`): Bangkok's government offices, where schools, religious and community places are not collected. Its areas stand in no percentile table and get no range.
- 0 is “none in the register”. `null` is “no figure”: the dataset does not cover the province (the restaurant map covers 7 provinces, Transit the 17 with urban rail or a rail project) or cannot be counted at the level (roads and expropriation decrees lie in several provinces and are counted by province only).
- Rebuild: `python3 -I scripts/build-market.py --repos <map.json> --subdistricts <folder> --cache <folder outside the repository>`; `--check` rebuilds and compares every byte; `--parity <file.md>` writes the table of each dataset against its own demo. The build stops when a count differs from the demo's own total (country, provinces, and districts and subdistricts where the demo counts them), when the people differ from the Population page, when a neighbourhood's hour grid differs from its own page, or when a file is over its limit.

### 21.2 People (`p`, `pt`, `pf`)

- `p`: people in the civil register in the latest month (November 2026), the total and ten age bands, with women aged 15–59; the Population demo's files. The total is larger than the bands: it holds non-Thai nationals, the central house register and people moving register.
- `pt`: December 2013, 2018, 2021 and the latest month, the total and three age groups. The age groups are the Decembers the Population page itself counts (`js/years.js`): on today's areas, with the rows production lacks read from the register's own files. Where those are not the ones of production's snapshot (the country, Bangkok, Uttaradit, three districts and one subdistrict in December 2013) the total is `null`; 18 subdistricts drawn anew since have no figure for 2013 at all. The total of 2013 follows the definition before October 2015 and is never compared with later years.
- `pf`: the projection of December 2030 (low, mid, high and three age groups), by the Population demo's own code and published model files (`scripts/market/forecast.mjs` runs its `outlookOf`): 8,077 areas have one, 17 a total only, 348 none: 339 subdistricts and, since 0.17.3, the 9 districts whose register moved 3 % or more in one of the three base years, as on the Population page. It is a model result, labelled «ประมาณการ». There is no figure after 2030: the model is tested over five years only.
- Acceptance pinned in the builder: the country and Khon Kaen in the latest month, in December 2018 and in the projection, each with its three age groups, and equality with this repository's own population pack (in December 2018 the country counts 1,442 people more than that pack: a part of Prachuap Khiri Khan that production has no row for before 2023).

### 21.3 Who is here by day (`d`) and price signals (`w`)

- `d` holds what a dataset already measures, each in its own unit and never added together: school students, university students (the source reports them by province; a district or subdistrict counts only a university whose every site stands in it, and `ux` says how many universities with a site there could not be counted), factory workers (the register leaves out factories inside the Industrial Estate Authority's estates), outpatient visits of fiscal 2568 as each facility reported them (`on` = how many reported), hospital beds, hotel rooms, offices, rail stations in service, tourist places, and visitors of 12 months (provinces only).
- `w` is a set of signals, each a count by tier with its own meaning, never one money score and never “the income of the people here”: condominiums by the Treasury's appraisal per m² (under 40,000 · 40,000–59,999 · 60,000–99,999 · 100,000–149,999 · 150,000 and more), the homes in them by the same tiers (`co`, 970,905 homes in the condominiums whose homes and price are both known, `index.price.co.ready`), the median and the upper appraisal, restaurants by the price a map states (7 provinces), hotel rooms by a recorded nightly rate (under 800 · 800–2,499 · 2,500–4,999 · 5,000 and more), housing projects by starting price (few projects show one, so tiers and no median; `index.price.he.whatTh` says how many), students in private and international schools, luxury points of sale, upmarket and other supermarkets, and asking office rent. `index.price[key].what` says what a price is: an official appraisal, an asking price, a recorded rate or a menu level.
- On the country and the provinces only: average household income (`in`), people per household (`hs`), households (`hh`), and the income classes of the province's survey region (`ic`, `rg`). They are estimates of the National Statistical Office's Household Socio-Economic Survey (§22); classes and spending exist by region only and are always shown with the region's name.
- Household spending (`index.spending`): 55 nested categories of table C.7 of the 2568 round, by region. A dataset names the categories that pay for it (`spend`). The module may say “the registered residents here spend about … a month on this” as a model (households × the region's average; a district or subdistrict uses residents ÷ the province's people per household); it is spending of the households living there, never the sales of the shops there, and a part is never added to its whole.

### 21.4 Grades, modes and words

- Every dataset has a mode (`market` 34 · `service` 8 · `base` 5) and a grade with its reason: A (14) a register that is whole for what it counts, B (18) a list that is fairly complete for the brands or kinds it names, C (15) a research list that is still being filled, whose count is a lower bound and never proves a gap. The words (`whoTh`, `gradeWhy`, `hoursBasis`) are the author's, written for a shop owner; `scripts/market/datasets.json` is their source. No figure and no date of a register is typed there: a sentence names it by a placeholder, a date by the field of the demo's data file that holds it (`asOfFrom`), and `scripts/market/words.py` reads both at the pinned commit; a sentence with a figure about the whole country begins with «ทั้งประเทศ». `count.rate: false` marks the four datasets whose customers are not the residents (Hotel, Tourist Destination, Factory, Industrial Estate): no count per 10,000 residents is shown for them. `lasting: true` marks the three whose records are buildings or ground that do not close (Condominium, Housing Estate, Industrial Estate): the section never names a falling count of them as the condition that would change its reading. `drawn` names the series among `trends` that the dataset's own page draws (new vehicles on Road, condominium registrations on Condominium): the build leaves them out of the index, so that the section does not show them a second time.

### 21.5 Areas alike (`s`) and the range among them (`x`)

- An area is compared with areas of its own level. Alike means alike in people and setting, never in the number of shops of the dataset compared: residents (log), people per km² (log), the shares aged 60 and over and 0–14, school students, factory workers and hotel rooms per 1,000 residents (log), the median condominium appraisal and the median room rate (log), the share of students in private schools, the malls it holds (log), and the distance to the nearest of 140 city centres (a subdistrict with a mall and at least 1,000 people per km²).
- Each feature is scaled by its median and interquartile range within the level, clipped at ±5 and weighted (residents 2.2 · rooms 1.6 · density 1.3 · malls 1.3 · workers 1.2 · distance 1.0 · students 0.8 · older people 0.5 · private students 0.5 · children 0.4 · home price 0.4 · room price 0.4); a price nobody records is read as the middle of the same density class. The 20 nearest by Euclidean distance are kept, looked for only in the density classes that touch the area's own (cuts at 60, 150, 400, 1,500 and 5,000 people per km²), so a Bangkok district is read among dense urban districts.
- The weights are a judgement, tuned on two tests: how well the count of nine registers in an area is met by the median of its 20 areas (mean absolute log10 error: districts 0.140 against 0.190 with residents alone, subdistricts 0.103 against 0.145), and reading twenty results by eye. Where the 20th area is farther than 6.7 (provinces), 4.9 (districts) or 3.9 (subdistricts), the error doubles: the area gets `sx` and no range (8 provinces, 19 districts of which 10 in Bangkok, 152 subdistricts).
- `x` is the 25th percentile, the median and the 75th percentile of a dataset's count among the similar areas the dataset covers (at least 10), for datasets of grade A or B outside the base mode, at the levels the dataset can be compared. It is an Inference, and it names its 20 peers.
- `sn` gives the first three of them by name, Thai and English, at every level (provinces, districts and subdistricts), so that a page that holds no file of another province can print them (`NAMED` in `scripts/market/write.py`). A district or subdistrict of another province carries the province (ในเมือง (หนองคาย)), since many share a name, unless its own name says it.
- Percentile tables (`index.scale`): 41 samples (0, 2.5, … 100 %) of a field or of a count (`c:` the count, `c10k:` per 10,000 residents) among the areas of a level, at least 10 of them; a level is the mid-rank percentile of a value in its table.

### 21.6 What stands near what (`near`)

- For a dataset a and a set b: the share of a's places with a b within 300 m (straight line), against the same share for all business places of the same subdistricts, weighted to where a's places are. Kept: at least 50 places (30 for a register under 400), a share of at least 10 %, a lift of at least 1.25, and a share three standard errors above the expected one (with some 1,500 pairs tried, chance alone would otherwise give dozens). The strongest eight per dataset.
- Places inside a shopping centre are read apart. A centre has one point and no outline, so a place the register says stands in a centre, or one within 200 m of a centre's point, is left out of the street reading on both sides. Inside centres the question is which centres' shop lists hold both, against centres of the same size class (cuts at 10, 30 and 100 shops): only four pairs are left (`mall: true`).
- One shop in two registers is never its own neighbour: the same brand within 60 m, or the very same point. Between registers of destinations (tourist places, arts, parks, temples, markets, playgrounds, cinemas) any place within 60 m is taken as the same place.
- 66 street pairs in 18 datasets. The strongest: beauty stores with apparel (2.95), industrial estates with factories (2.66), salons with furniture and DIY (2.21), gold shops with beauty stores, optical shops and apparel (about 2.0), stations with offices (1.99), temples with schools (1.94). They describe old town streets and retail strips; a temple and its school share one ground, and a large centre's outer shops can still count as street. An observation, never a cause; the wording is «มักอยู่ใกล้กันมากกว่าที่คาด».

### 21.7 Hours

- `index.hours` is Commercial District's rule family (`js/daypart.js`) as data: two base days, the rules with their signal, days, hours and weight, the cuts and the floor. A neighbourhood's signals and the grid its own page makes are read at the pinned commit (`scripts/market/hoods.mjs`); the build stops unless the rules here give the same 168 digits for all 907 neighbourhoods, and five of them stand in `hours.examples` for the tests. An area's own signals come from its levels (`signalsOf` in the decoder). A Hypothesis: never people counted, footfall, customers or sales.
- A dataset's `hours` are the author's judgement of when its kind of place is used, levels 0–4. `hoursEvidence` is something else: the opening hours brands and places publish (research sheet of the market layer, 109 rows for 36 datasets), the median opening and closing time by kind of site, a brand counted once and a brand open around the clock counted apart; under three rows the wording is “at least”. Eleven datasets have no published opening hour and claim no hours. The National Statistical Office's Time Use Survey of 2015 is used for one check only, that leisure takes longer at weekends: it has no hours of the day.
- `history` (stores a company reports for a brand, one series per brand, never added across brands and never the dataset's total) and `situation` (figures a publisher states about a market; a publisher's forecast keeps the words “คาดการณ์ของ <publisher>”) come from the same sheet; every row keeps its link in `index.research.urls`. Nothing of the sheet's note columns is read.

### 21.8 Points

- A point pack holds only what a demo already shows with a coordinate, and only places its default view counts. Left out and counted in `index.withheld` by reason (435,042 points): places held for review, not verified or only approximate, a point outside the province its record states (114), Optical Shops (its register keeps the position of each shop private), and the 419,437 places of education, religion and community of Government Office, which stay in that demo. Company has no points.
- `edge` holds the published places of the neighbouring provinces within 3 km of the province's line (Industrial Estate 20 km), measured to its subdistricts, so that what stands round a point near the line is counted whole; a count, a rank and a percentile of the province never read it.
- Each pack also lists the neighbourhoods of the province (907 in the country, with their week) and the centres with a shop list (763), by category. A register whose records name their centre (the fifteen shop demos, Luxury Brands, Camera, Optical Shops) is counted itself: the records that enter that page's totals; the other categories come from Shopping Center's own list of shops.
- No label of a point comes from a register of operators. The Shopping Center demo names a fuel station of the fuel-station register by its registered operator, and a registered name can be a person's name: the reader does not read that name at all (`scripts/market/records.mjs`), and the 42 fuel stations with a shop list carry their kind of place («สถานีบริการน้ำมัน» · “Fuel station”), their point and their shops, with no name and no id (`index.points.unnamed`). The sets of points carry no label at all.

### 21.9 Limits

- A count is a register's count, not the number of shops that exist: grade C lists are lower bounds, and a place missing from a register is missing here.
- Distances are straight lines. A level is a rank among peers, not a quality score. Groups of people are never added. A projection, a similar area, a co-location and an hour grid are a model, two inferences and a hypothesis, and are labelled so in the index.
- The packs follow the demos at their pinned commits: a demo that changes its data is read again only by a new build.

## 23. Household income and spending by province (survey rounds, 25 Dec 2026)

| File | What it holds | Source | Boundary |
| --- | --- | --- | --- |
| `data/trend/household-income.json` | average monthly income per household in the rounds 2017, 2019, 2021, 2023 and 2025 | National Statistical Office, Household Socio-Economic Survey, the provincial table of each round, arranged in research tab 35 of the province sheet (read 25 Dec 2026) | 77 provinces and the country (the survey's own national average, not the mean of the provinces) |
| `data/trend/household-spending.json` (0.17.0) | average monthly expenditure per household in the same five rounds | the same survey, the expenditure column of the same research tab | the same |

- Spending is the survey's total monthly expenditure: every category, with the rent an owned home would cost (an estimate, 2,397 of the country's 22,420 baht in 2025) and non-consumption expenses such as taxes, money given outside the household and interest. The survey publishes the categories by region only, so a province has the total alone. It is what the households living there spend, wherever they spend it: never the sales of the province's shops. The page draws it as a second view of the income block.
- A sample survey that asks income every second year. A year without a round has no point and none is filled in; the file gives no direction of its own (`direction.rule` none), because a small province moves a lot between rounds. Read the latest round against the one before and against the first.
- On the page since 0.15.0: the block «รายได้เฉลี่ยของครัวเรือน» of the country and the provinces draws the five rounds as bars, with two comparisons in words (the round before, the first round) and no direction; the evidence cards read the same file (§25).
- Current prices of each round, not adjusted for inflation. It is the average of all households of a province: not the income of one district, and not the purchasing power of a shop's customers.
- `scripts/market/read-household.py <export.xlsx>` reads the survey tabs (35 income and households, 36 income classes by region, 37 spending by category and region, 38 time use) into `scripts/market/household.json` and stops when a round misses a province, the country figures of 2566 and 2568 (29,030 and 28,308 baht) move, the households of the provinces do not add up to the country (24,791,289 in 2568) or a spending category does not equal the sum of its parts; a round whose income classes do not add to 100 in a region is left out and named in `held` (none today). `python3 -I scripts/build-trend.py --only household [--check]` writes the trend file from it. Shared context: the market packs name this file (`index.price.in.trend`).

## 24. Subdistrict outlines for the family (citymeter-shell 0.8.0)

`data/subdistricts/<CODE>.json` is a shared set: the other demos read one province by URL on the same site when a reader opens a district (`js/shell/subareas.js`). This page does not read it.

- What a file holds: the code, Thai name, English name, area and label point of every district and subdistrict of the province, and the outline of every subdistrict. 77 provinces, 928 districts, 7,436 subdistricts. The first four digits of a subdistrict code are its district; the edge of a district is the outer edge of its subdistricts, so it has no outline of its own.
- Source: the outlines CityMETER · Pharmacy publishes (`data/frames/`, commit `d23ef7d`, read from the CityMETER boundaries on 23 Oct 2026, simplified once for the whole country with shared edges kept shared). The coordinates are the same, rounded to whole numbers of 0.00001 degree and written as steps from the point before, about a quarter of the GeoJSON. The area is the value of the CityMETER base, never computed from the simplified outline.
- English names: all district names and 267 subdistrict names come from CityMETER · Population (commit `d1a74b3`), each only where the code and the Thai name are the same. 32 subdistricts have none in either, or Thai letters in its place: their names were read on 25 Dec 2026, by the official code, in two national area-code lists (the water data standard, `standard.thaiwater.net`, and the Thai Industrial Standards Institute, `service.tisi.go.th`); five Bangkok names that these lists spell in another way follow the spelling of the same words elsewhere in the file (Bang Na Nuea, not Bangna Nue). Every subdistrict has an English name; the build stops at one that has not.
- An outline is for navigation and for counting points, never an official boundary certificate.
- Rebuild: `scripts/build-subdistricts.py` (the command is at the top of the file; `--check` compares every byte). It writes nothing when a province, a district or a subdistrict is missing. `tests/subdistricts.test.js` checks the counts, the codes, that every outline closes and that a label stands in its own subdistrict.

## 25. โอกาส อุปสรรค ความเสี่ยงของทุกพื้นที่ (0.15.0)

ตามคำขอของเจ้าของ 25 ธ.ค. 2569: ชี้ให้เห็นโอกาส อุปสรรค ความเสี่ยง (09:27) และใช้ตัวชี้วัดแทนจากทุกชุดข้อมูลที่มีให้เต็มที่ (11:40 และย้ำ 13:55) · แผน VP-07

- **ไฟล์:** `data/lens-cards.json` (schema `citymeter-lens-cards/1`) เขียนโดย `node scripts/build-lens-cards.mjs --family <โฟลเดอร์ของเดโมพี่น้อง>` เท่านั้น · `--check` เทียบโดยไม่เขียน · ไฟล์ระบุ SHA-256 ของทุกไฟล์ที่อ่าน · 13,082 ข้อ: ประเทศ 8 · จังหวัด 437 · อำเภอและเขต 2,675 · อปท. และแขวง 9,962 (5,510 จาก 7,954 หน่วยมีข้อของตัวเอง)
- **แหล่งที่ช้า (0.17.2):** การ์ดไม่จัดอันดับจากแหล่งที่จะเลยสองรอบก่อนรอบข้อมูลเดือนถัดไป · `scripts/late-figures.mjs` อ่านรอบของแหล่งจาก `data/freshness.json` แล้วมองไปข้างหน้า 35 วันจากวันที่สร้างไฟล์ · การ์ดหนึ่งใบรวมหลายตัวเลขในประโยคเดียว หน้าเว็บจึงตัดทีละตัวเลขในวันจริงไม่ได้ · รอบนี้คือไฟฟ้าปี 2566 สี่ตัวเลข ค่ายังอยู่ใน «จังหวัดนี้เทียบ 77 จังหวัด»
- **หนึ่งข้อ = ข้อเท็จจริงหนึ่งข้อของชุดข้อมูล CityMETER หนึ่งชุด** จัดเข้ามุมด้วยเกณฑ์ตายตัว 62 ข้อที่เขียนไว้ในไฟล์ แต่ละข้อมีชุดข้อมูล แหล่ง วันที่ ขอบเขต เกณฑ์ที่เข้า และสิ่งที่ควรตรวจต่อ · มุม โอกาส และ อุปสรรค/ความเสี่ยง คือมุมมองหลักฐาน `li.opportunity` และ `li.threat` ของ Location Intelligence Profile (LDS 0.9.7): จัดประเภท ไม่มีคะแนน ไม่มีไล่สี ไม่มีความน่าจะเป็น
- **เขียนครั้งเดียวในระดับที่ข้อนั้นพูดถึง:** ข้อของหน่วยอยู่ใต้รหัสหน่วย ข้อของอำเภออยู่ใต้รหัสอำเภอ ข้อของจังหวัดอยู่ใต้รหัสจังหวัด · แผงของหน่วยรวมข้อของตัวเอง อำเภอ และจังหวัด (`js/area-cards.js`) เรียงตามเกณฑ์ · เรื่องน้ำท่วม ที่อยู่ของคน และการเข้าถึงทางถนน พูดครั้งเดียวจากพื้นที่ที่ใกล้ที่สุดที่เข้าเกณฑ์ (หน่วย → อำเภอ → จังหวัด)
- **อำเภอของหน่วย:** 4 หลักแรกของรหัสแขวง หรือหลักที่ 3–6 ของรหัส อปท. (เติม 0 ให้ครบ 8 หลัก) ตรวจกับชื่ออำเภอในทะเบียนครบทุกหน่วย

| ข้อเกี่ยวกับ | อ่านจาก | เกณฑ์ |
| :-- | :-- | :-- |
| ขนาดตลาด กำลังซื้อ คน ร้านต่อประชากร ทิศทางเทียบปีก่อน (จังหวัด) | `data/context/province-figures.json` (§21) | อันดับใน 10% แรกหรือ 10% ท้ายของจังหวัดที่มีค่า |
| แหล่งคนและร้านค้าในหน่วย | ชั้นของชีตวิจัย | ข้อที่หน้านี้แสดงใน «เด่นเรื่อง» เฉพาะชั้นที่วางตำแหน่งได้ตั้งแต่ 85% ของระเบียน: ที่พัก หมู่บ้านจัดสรร สถานศึกษา สถานพยาบาล ท่องเที่ยว ศาสนสถาน ขนส่ง สนามบิน ตลาด ร้านของใช้ ปั๊มน้ำมัน |
| สถานีรถไฟฟ้า สายที่กำลังสร้าง | CityMETER Transit | สถานีในขอบ · สถานีกำลังสร้างในขอบหรือไม่เกิน 1 กม. |
| ที่อยู่ของคน (0.17.0) | CityMETER Resident (§27) | อำเภอ เขต และแขวง: คนต่อ ตร.กม. บนพื้นที่เล็กที่สุดที่มีคนครึ่งหนึ่ง อยู่ในหนึ่งในห้าบนหรือล่างของพื้นที่ชนิดเดียวกัน · อปท. อ่านของอำเภอ |
| รถเข้าถึงได้แค่ไหน (0.17.0) | CityMETER Road Accessibility (§27) | ส่วนของวง 3 กม. ที่ขับมาถึงได้ อยู่ในหนึ่งในห้าบน (โอกาส) หรือล่าง (อุปสรรค) ของหน่วยชนิดเดียวกันหรือของ 928 อำเภอและเขต · ผลของถนนเดินรถทางเดียวและเกาะกลางอยู่ในหนึ่งในห้าบนและตั้งแต่ 10 จุดร้อยละ (อุปสรรค) |
| ปริมาณรถ ทิศทางของรถ จุดสำรวจ | CityMETER Road (ยอดนับของกรมทางหลวงและกรุงเทพมหานคร · ตั้งแต่ 0.17.0 จุดสำรวจของ กทม. 822 จุดที่สำรวจตั้งแต่ปี 2566 เดิม 43 จุด) | ตั้งแต่ 30,000 คันต่อวัน (จุดของ กทม. 30,000 คันใน 12 ชั่วโมง) ในขอบหรือไม่เกิน 50 ม. · เฉลี่ยสองปีล่าสุดเทียบสองปีก่อนโควิดอยู่ในหนึ่งในห้าบนหรือล่างของช่วงที่นับครบ · ไม่ใช้ค่าประมาณ |
| ถนนใหม่ เขตที่จะเวนคืน | CityMETER Land Expropriation | กำลังสร้างและเส้นผ่านพื้นที่ · พระราชกฤษฎีกาที่ยังไม่หมดอายุและเส้นร่างผ่านพื้นที่ |
| ศูนย์การค้าหนาแน่น ศูนย์ที่กำลังจะเปิด | `data/context/members.json` (§20) | หนึ่งในห้าบนสุดของหน่วยชนิดเดียวกัน · สถานะกำลังจะเปิด |
| ราคาที่บันทึกในพื้นที่ น้อยหรือมากกว่าพื้นที่ที่คล้ายกัน | `data/market/` (§22) | สองด้านขึ้นไปในหนึ่งในห้า · นอกช่วงปกติของ 20 พื้นที่ที่คล้ายกัน **ทั้งเมื่อนับเป็นจำนวนและเมื่อหารด้วยคนในทะเบียน** |
| ธุรกิจต่อประชากร จดใหม่ และเลิก (อำเภอ) | CityMETER Company (ทะเบียน VAT และนิติบุคคล) | หนึ่งในห้าบนหรือล่างของ 928 อำเภอ · เปลี่ยนเกินความแกว่งปกติของจำนวนนับ |
| คนในทะเบียน | ชุดคนในทะเบียนรายเดือน (§16) | เปลี่ยนเกิน 2% เฉลี่ย 12 เดือนล่าสุดเทียบ 12 เดือนก่อนหน้า |
| คนในทะเบียนอีก 5 ปี | ประมาณการ (§17) | ช่วง 80% ทั้งช่วงอยู่ข้างเดียวของค่าที่วัดได้ และค่ากลางเปลี่ยนเกิน 2% · ติดป้าย «ประมาณการ» · ไม่มีการ์ดนี้ในอำเภอที่ทะเบียนเคยเปลี่ยนเกิน 3% ในปีเดียวของช่วงฐาน (0.17.3) |
| รายจ่ายของครัวเรือน (0.17.0) | `data/trend/household-spending.json` (§23) | ห้าจังหวัดที่ครัวเรือนใช้จ่ายรวมกันมากที่สุด · รายจ่ายเทียบรายได้ใน 10% แรกของ 77 จังหวัด (อุปสรรค: เหลือเงินน้อย) |
| รายได้เฉลี่ยของครัวเรือน | `data/trend/household-income.json` (§23) | เพิ่มจากปี 2560 ในหนึ่งในห้าบนสุดและสูงกว่ารอบก่อนเกิน 2% · หรือต่ำกว่าทั้งสองรอบเกิน 2% |
| น้ำท่วมที่ดาวเทียมพบ | `data/context/flood.json` (§26) | ตั้งแต่ 1% ของพื้นที่อย่างน้อย 5 ปีจาก 14 ปี หรือปีที่มากสุดตั้งแต่ 25% |

- **ระยะจากขอบ:** `data/context/nearby-proxies.json` เขียนโดย `scripts/build-nearby-proxies.mjs` ซึ่งเรียกสคริปต์เดียวกับ Shopping Center ด้วยขอบของหน่วย (ถนนและแยก 50 ม. · รถไฟฟ้า 1 กม. · เขตเวนคืนและถนนใหม่ต้องผ่านพื้นที่)
- **เทียบกับพื้นที่ที่คล้ายกันต้องจริงทั้งสองแบบ:** เกณฑ์เดิมนับเป็นจำนวนอย่างเดียว พื้นที่ที่คนมากกว่ากลุ่มจึงดู “มีมากกว่า” ทุกเรื่อง · เมื่อเพิ่มเกณฑ์ต่อคน ข้อของอำเภอหายไป 24 จาก 116 (น้อยกว่า) และ 66 จาก 170 (มากกว่า)
- **ที่ไม่ใช้ และเหตุผล:** รถใหม่และทุนจดทะเบียนไม่ขึ้นเป็นอันดับ (รถจดตามจังหวัดของผู้ให้สินเชื่อ · ทุนถูกรายใหญ่รายเดียวดึง) · ชั้นของชีตที่วางตำแหน่งได้ต่ำกว่า 85% (เช่น ธนาคาร 7.8% ร้านแว่น 11.2% ร้านยา 13.3% โรงงาน 20.4% ร้านอาหาร 62.1%) · ค่าประมาณปริมาณรถของ Road (ช่วง 80% กว้างเกินใช้ตัดสิน) · ประกาศเช่าและขายอาคารพาณิชย์ (46 และ 34 รายการ) · แผ่นดินไหวของ production (ทุกพื้นที่อ่าน 0)
- **ข้อจำกัด:** ไม่มีข้อไม่ได้แปลว่าไม่มีโอกาสหรือไม่มีความเสี่ยง แปลว่าข้อมูลที่ถืออยู่ไม่เข้าเกณฑ์ · จำนวนข้อเทียบกันระหว่างพื้นที่ไม่ได้ (เมืองมีข้อมูลมากกว่า) · ทุกข้อเป็นตัวชี้วัดแทน ไม่ใช่รายได้ของลูกค้า ยอดขาย หรือการรับรองพื้นที่

## 26. น้ำท่วมที่ดาวเทียมพบ รายปี 2554–2567 (0.15.0)

- **ไฟล์:** `data/context/flood.json` (schema `citymeter-flood-history/1`) เขียนโดย `python3 -I scripts/build-flood.py` (`--fetch` อ่าน production ด้วย GET · `--raw` สร้างจากคำตอบที่เก็บไว้ · `--check`) · 157 คำตอบ อ่าน 25 ธ.ค. 2569 ไฟล์เก็บ SHA-256 ของชุดคำตอบ
- **แหล่ง:** ข้อมูลน้ำท่วมซ้ำซากของ GISTDA ปี 2554–2567 ผ่าน CityMETER production (`flood-impact/info`) เป็นตารางเมตรที่พบน้ำท่วมในแต่ละปี ในขอบเดียวกับที่หน้านี้วาด
- **ค่า:** สัดส่วนของพื้นที่ที่พบน้ำท่วมในปีนั้น เป็นหนึ่งในหมื่น (`per` 10000) รวมทุกครั้งในปีเดียวกัน · ประเทศ 77 จังหวัด 928 อำเภอและเขต และ 7,954 หน่วย
- **ความครอบคลุม:** พบอย่างน้อยหนึ่งปีใน 6,663 หน่วย 854 อำเภอและเขต และ 76 จังหวัด · ปีที่ไม่มีแถวเป็น `null` คือไม่พบจากภาพ ไม่ใช่ปีที่แห้ง
- **อ่านอย่างไร:** ดาวเทียมเห็นน้ำในที่โล่งได้ดีกว่าระหว่างอาคาร เมืองจึงอ่านได้ต่ำกว่าจริง (เทศบาลนครรังสิตไม่ถึง 1% ในปีใด ขณะที่อำเภอธัญบุรีพบ 18% และจังหวัดปทุมธานี 31% ในปี 2554) แผงของหน่วยจึงบอกค่าของอำเภอและจังหวัดคู่กันเสมอ
- **ไม่อ้าง:** จุดใดท่วม ลึกเท่าไร ท่วมอีกเมื่อไร หรือระดับความเสี่ยงของทางการ
- **บนหน้า:** กราฟแท่งรายปีเมื่อมีปีที่พบตั้งแต่ 1% ต่ำกว่านั้นเป็นประโยคและตาราง (`js/flood-view.js`) · เป็นชุดเวลารายปีชุดแรกของ อปท. และแขวง · ค่าเฉลี่ย 14 ปีและปีที่มากสุดอยู่ในตัวเลขจังหวัด (§21)

## 27. ที่อยู่ของคนและการเข้าถึงทางถนน (0.17.0)

ตามคำขอของเจ้าของ 25 ธ.ค. 2569 (11:40 และย้ำ 13:55) ให้ใช้ตัวชี้วัดแทนจากทุกชุดข้อมูลให้เต็มที่ · สองเดโมที่เผยแพร่ในวันเดียวกัน

- **ไฟล์:** `data/context/ground.json` (schema `citymeter-ground/1`) เขียนโดย `node scripts/read-family-ground.mjs --family <โฟลเดอร์ของเดโมพี่น้อง>` เท่านั้น · คัดลอกตัวเลขของสองเดโมที่ commit ที่ไฟล์ระบุ ตรวจ SHA-256 กับรายการไฟล์ของรุ่นนั้น ไม่คำนวณใหม่ · ประเทศ 77 จังหวัด 928 อำเภอและเขต และ 180 แขวง · อปท. ไม่มีแถว เพราะทั้งสองเดโมไม่นับราย อปท.
- **CityMETER Resident 0.1.3:** คนในทะเบียนราษฎร พ.ย. 2569 ของแต่ละตำบลแบ่งลงอาคารที่น่าจะเป็นบ้าน (แบบจำลอง) ให้ที่ดินที่มีบ้าน (`livedKm2`) และพื้นที่เล็กที่สุดที่มีคนครึ่งหนึ่ง (`halfKm2`) · ทั้งประเทศคนครึ่งหนึ่งอยู่บนพื้นที่ราว 6,546 ตร.กม. · เป็นคนที่มีชื่อในทะเบียน ไม่ใช่คนที่อยู่จริงทุกคน
- **CityMETER Road Accessibility 0.1.0 (ชุดข้อมูล):** ในวง 3 กม. รอบจุดหนึ่ง มีกี่ส่วนของจุดที่มีถนนที่ขับมาถึงได้โดยไม่เกิน 3 กม. ตามทิศเดินรถที่ OpenStreetMap บันทึก · ถนนตารางสมบูรณ์ได้ราว 64% · `reach3` คือค่ากลางของทุกจุดกว้างราว 380 ม. ที่มีถนนในพื้นที่ · เป็นแบบจำลองระยะ ไม่ใช่เวลาเดินทาง ไม่รวมรถติด
- **ค่าของหน่วย:** `scripts/build-nearby-proxies.mjs` หาค่ากลางจากเซลล์ชุดเดียวกันที่ศูนย์กลางอยู่ในขอบหน่วย · แขวงที่คำนวณแบบนี้เท่ากับค่าของเดโม 178 จาก 180 แขวง อีกสองแขวงต่างไม่เกิน 2 จุด
- **ทำไมสำคัญ:** วงกลมบนแผนที่กว้างกว่าพื้นที่ที่รถมาถึงได้จริง ในกรุงเทพฯ จุดทั่วไปมีรถขับมาถึงได้จาก 25% ของวง 3 กม. ทั้งประเทศ 44% · ถนนเดินรถทางเดียว เกาะกลาง คลอง และหมู่บ้านทางเข้าเดียวทำให้ส่วนนี้เล็กลง
- **ไม่อ้าง:** เวลาเดินทาง จำนวนรถ จำนวนลูกค้า คนที่อยู่จริง หรือว่าทำเลใดดีกว่า
- **สัญญาอนุญาต:** ค่าทั้งสองชุดได้จากข้อมูล © OpenStreetMap contributors ภายใต้ ODbL 1.0 ทุกข้อบนหน้าและไฟล์บอกที่มา ผู้ที่นำไฟล์ไปใช้ต่อต้องทำตามสัญญาเดียวกัน
