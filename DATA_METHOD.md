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
| รายได้ อปท. | 15 `lao_income_fy2024_million_thb` | FY2024 | CityMETER (DLA source); Bangkok outside scope |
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
- Figure cards keep each source's unit and period (§7) and add its level among the 77, a 12- or 24-month sparkline where the sheet has months, the revenue years 2017–2024 as columns, and parts bars where the sheet splits the figure (Thai/foreign visitors; own, allocated and grant revenue; concrete, asphalt and gravel roads). Nothing is added to or divided by another figure.
- A province's units by type: counts and production areas of its units by type, as two parts bars.

## 13. Pictograms, locators and map labels

- Pictograms: Material Symbols Rounded (Apache-2.0), a static FILL 0 / wght 300 / GRAD 0 / opsz 24 subset of 92 roles (`assets/icons/material-pictogram-300.woff2`, SHA-256 31441679…5f53), built by `scripts/build-pictogram-font.py` from the variable font with SHA-256 7e74e365…c97c — Commercial District's glyph table plus the roles of this page. Each layer has one role (`js/insight.js` LAYER_ICON); the word always stands beside it.
- Locators: the unit's outline drawn in its province (until the province's frame loads, a dot at the unit's label point), and the province highlighted in Thailand, from the same outlines as the map.
- Map labels: with a layer open, every count label carries the layer's pictogram (the glyph's codepoint, `ROLE_CODEPOINT`, tested against the font's manifest).

## 14. Thailand (0.3.0)

- Figure cards: each card is the sum of the provinces' own figure in the same field and period (§7), and says how many provinces it sums — registered population Oct 2026 (77) against Oct 2025; visitors in the 12 months to Oct 2026 (77) against the 12 months before, with the Thai and foreign split of Oct 2026; new vehicles Jan–Oct 2026 (77) against Jan–Oct 2025; GPP 2024 (77, preliminary); local-government revenue FY2024 (76: Bangkok is outside the source) with the years 2017–2024 that all 76 have and its parts (own, allocated, grants); local roads 2024 (76) with their surfaces. Nothing is added to or divided by another card.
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
| `data/trend/local-revenue.json` | revenue of the local governments in the province per fiscal year | 76 provinces; Bangkok out of scope | fiscal 2017–2024 | `data/provinces-data.json` (Department of Local Administration) |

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

## 17. Projection (0.6.0, time-series plan TS-50)

A projection of the people with an age in the register, five Decembers ahead, with an 80 % band from a backtest. It is a model result (`state: modelled`), never a measured figure, an official figure or a count of residents; the block says «ประมาณการ» / “Projection” wherever it prints one. The country and province views show it after the population block; a unit shows none.

| File | What | Areas | Periods | Built by |
| --- | --- | --- | --- | --- |
| `data/trend/population-projection/TH.json` | the projection of the country | the country | measured Dec 2017 – Dec 2025, projected Dec 2026 – Dec 2030 | `scripts/build-projection.py` |
| `data/trend/population-projection/<PROVINCE>.json` | the projection of a province | the province, its districts and the country | same | same |
| `data/trend/population-projection-backtest.json` | the backtest, the bands, the out-of-time coverage, the check against the newest month and gate G-T5 | — | starts Dec 2020 – Dec 2024 | same |

- **What is projected.** People with an age in the register (`ms` + `fs`, the denominator of the age-group files) and the three groups 0–14, 15–59, 60 and over, by single year of age and sex. Not the register's total (`tot`), which also holds non-Thai nationals, the central house register and people moving. The measured Decembers in a projection file are the age-group files' own December figures (`tests/projection.test.js`).
- **Method (M9h).** The skill's cohort-change method M9: the ratio of the people entering each single age to the people a year younger, by sex, over the last three years (ratio of sums), taken against the country's ratios (k = 1); births = women aged 15–49 × the ratio of age 0 to them, its fitted trend damped by φ = 0.9; boys by the area's mean share. Then each province is raked to the country and each district to its province, per single age and sex, so the districts add up to their province and the provinces to the country. One step is one December to the next. The base window starts in December 2017 or later: production counts two Bangkok districts only from September and October 2017.
- **Backtest.** Starts every December 2020 – 2024 with the same settings, each projected to every later December up to 2025, against the measured December (15,090 area-start-horizon records; five years ahead has one start, 2020). Five years ahead, districts: median absolute error 0.61 % (90th percentile 2.09 %), ages 0–14 2.42 %, 60 and over 0.71 %; provinces 0.41 %, 2.17 %, 0.50 %. Holding the base (M0) or extending a straight line (M1) misses more in every group (the file holds both).
- **Bands.** q = the 80th percentile of the absolute error by group, horizon and size class (provinces one class, also used for the country; districts by the people at the start: < 30,000 · 30,000–59,999 · 60,000–119,999 · ≥ 120,000), never narrower further out; the actual value then lies in [projection ÷ (1 + q), projection ÷ (1 − q)]. Out of time (leave one start out, horizons with two starts or more) the band held the actual value in 78.6–79.7 % of cases on average by group; the lowest cell is 60 and over, provinces, four years ahead (68.8 %), where the sign of the error turns between the starts before and after COVID-19. A symmetric band is used because it holds better when the sign turns.
- **The newest month.** The projection from December 2025 read at November 2026 (eleven twelfths of the way to the December 2026 point) against the measured November 2026: districts' median absolute error 0.13 %, provinces 0.06 %.
- **Gate G-T5.** The build stops and writes nothing unless every criterion of `GATE` in `scripts/build-projection.py` passes; `tests/projection.test.js` refuses a release until the owner has set the gate (`gate.status` 'owner-set'). Set on 14 December 2026 at the owner's request: set B, the strict one for provinces and districts — five years ahead, districts' total within 1.5 % and provinces' within 1 % (median), districts' 90th percentile within 3 %, ages 0–14 within 5 %, 60 and over within 2 %; the band holds the actual value in 75–85 % of cases on average by group with no cell below 65 %; better than holding the base and a straight line; the newest month within 0.5 %. Every criterion passes (`population-projection-backtest.json` `gate`).
- **Display.** A projected figure is printed to three significant figures with «ราว» / “about”, a measured one in full. The chart draws the measured Decembers as the series line and the projected ones dashed over the band, on the projection's own ground: assets/theme.css `--proj-canvas` (the LDS `confidence` canvas of each theme), `--proj-band` and `--proj-line` (its 41-sample LUT, samples 3 and 40, the same on both themes; `js/scales.js` CONFIDENCE_SCALE, checked by `scripts/check-lds-parity.mjs`). Nothing is drawn after December 2030.
- **Rebuild.** `python3 -I scripts/build-projection.py --crosswalk <hub>/.cache/crosswalk` after `scripts/build-trend.py` (it reads the same `.cache/population-trend`), then `--check` (byte for byte). Needs numpy. A new December in production moves the base and the backtest by one year.
- **Limits.** The register counts where people are registered, not where they live. Every start of the backtest lies across COVID-19, and five years ahead rests on one start. Children have been projected high in most starts (births fell faster than the damped trend). The band is a record of past misses, not a promise. A projection is no proof of spending, a market, sales or footfall.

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

## 19. Condominiums registered (0.8.0)

| File | What it holds | Source | Boundary |
| --- | --- | --- | --- |
| `data/trend/condo-registrations.json` | condominiums registered by year, 1980 to the year of the latest registration read (a flow, one bar a year) | Department of Lands, the page for each condominium on www.dol.go.th, arranged in research tab 16 of the condominium sheet (7,181 condominiums, read by the research team on 17 Dec 2026) | 77 provinces by the province the page names; the country is every dated registration |

- One registration counts once, in the year of its registration date. It is not the number of units, and not projects launched or on sale.
- 38 pages name no province: they count in the country only, so the country is more than the sum of the provinces by that many. 6 pages carry a date before the Condominium Act of 1979 and 11 show no date: neither counts.
- The latest registration read is 30 Sep 2025, so 2025 is `not_yet`, never a low year. A province with no registration in a year is a measured 0 (the pages are the whole list the department shows), but a condominium that has ended may no longer have a page.
- Checks: the snapshot equals its read record (bytes, rows, columns); the build stops when the registrations (7,181), the dated ones (7,170), those before the Act (6) or the country's 2020–2024 figures (206 · 130 · 149 · 186 · 143) move.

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

## 21. ตัวเลขจังหวัดเทียบ 77 จังหวัดสำหรับเดโมอื่น (0.10.0 · ขยายใน 0.11.0 และ 0.12.0)

ตามคำขอของเจ้าของ 25 ธ.ค. 2569: ข้อมูลที่เก็บเป็นรายจังหวัด เช่น รถยนต์จดทะเบียน เป็นบริบทของพื้นที่ที่เล็กกว่าเมื่อเทียบกับจังหวัดอื่น (09:27) · ใช้ตัวชี้วัดแทนจากทุกชุดข้อมูลที่มีให้เต็มที่ (11:40) · แผน VP-01 (ยอดรวมและต่อหัวแยกกัน เพื่อให้ปริมาณและคุณภาพอ่านแยกกัน)

- **ไฟล์:** `data/context/province-figures.json` (schema `citymeter-province-figures/2`) เขียนโดย `node scripts/build-province-figures.mjs` · `--check` เทียบโดยไม่เขียน · ไฟล์ระบุ SHA-256 ของทุกไฟล์ที่อ่าน
- **อ่านจาก:** `data/provinces-data.json` (การ์ดจังหวัด) · ไฟล์แนวโน้มใน `data/trend/` (ผู้มีงานทำ ไฟฟ้า นิติบุคคล แพทย์ การเกิด การย้าย รายได้ อปท. อาคารชุด) · ชุดคนในทะเบียนรายเดือน `data/trend/population-pack/` — ชุดเดียวกับที่หน้านี้วาด
- **รูปของค่า:** ต่อจังหวัดต่อตัวเลข `[ค่า, ระดับ, อันดับ, จำนวนจังหวัดที่มีค่า, จำนวนจังหวัดที่ร่วมอันดับ]` · `'outside'` เมื่อแหล่งไม่ครอบคลุม · `null` เมื่อไม่มีค่า · ไม่ใช่ 0
- **ระดับและอันดับ:** ระดับคือ mid-rank percentile (0–100) ในจังหวัดที่มีค่า (`js/levels.js`) · ตัวเลข 5 ตัวของการ์ด (คนในทะเบียน ผู้เยี่ยมเยือน รถ GPP รายได้ อปท.) ใช้ค่าและระดับของการ์ด · อันดับนับจากค่ามากสุด คิดจากค่าก่อนปัด
- **กลุ่ม 1 ขนาดของตลาด (ยอดรวม 10 ตัว):** คนในทะเบียน ต.ค. 2569 · ผู้มีงานทำเฉลี่ยทั้งปี 2568 · ผู้เยี่ยมเยือน 12 เดือน · นักเรียนในโรงเรียนที่มีตัวเลข · GPP ปี 2567 · ไฟฟ้าที่กิจการใช้ ปี 2566 · นิติบุคคลจดใหม่ 12 เดือน (ธ.ค. 2568–พ.ย. 2569) · ทุนจดทะเบียนของนิติบุคคลจดใหม่ 12 เดือน · รถใหม่ที่จดทะเบียนในจังหวัดนี้ รย.1–3 (ม.ค.–ต.ค. 2569) · รายได้ อปท. ปีงบ 2567
- **กลุ่ม 2 สัญญาณกำลังซื้อ (ต่อหัว 5 ตัว):** GPP ต่อหัว (ค่าของแหล่งเอง) · ไฟฟ้าบ้านอยู่อาศัยต่อคน = ไฟฟ้าบ้าน ปี 2566 ÷ คนในทะเบียนเฉลี่ย ปี 2566 · นิติบุคคลจดใหม่ต่อพันคน = 12 เดือน ÷ คนในทะเบียน พ.ย. 2569 · รายได้ อปท. ต่อคน = ปีงบ 2567 ÷ คนในทะเบียนเฉลี่ย ปี 2567 · แพทย์ต่อหมื่นคน = แพทย์ ปี 2567 ÷ คนในทะเบียนเฉลี่ย ปี 2567
- **กลุ่ม 3 คนในจังหวัดเป็นใคร (6 ตัว):** สัดส่วนเด็ก 0–14 ปี และผู้สูงอายุ 60 ปีขึ้นไป (ของคนที่มีอายุในทะเบียน พ.ย. 2569) · ผู้มีงานทำต่อคนในทะเบียนวัย 15–59 ปี 100 คน (ผู้มีงานทำมาจากการสำรวจคนที่อยู่จริง ค่าที่เกิน 100 จึงบอกว่ามีคนทำงานอยู่มากกว่าคนวัยทำงานในทะเบียน) · ผู้เยี่ยมเยือนต่อคนในทะเบียนหนึ่งคน · ย้ายเข้าสุทธิต่อพันคน ปี 2568 · คนเกิดต่อพันคน ปี 2568
- **กลุ่ม 4 ทิศทางเทียบปีก่อน (8 ตัว):** คนในทะเบียน · ผู้มีงานทำ · ผู้เยี่ยมเยือน 12 เดือน · ไฟฟ้าบ้าน · ไฟฟ้ากิจการ · นิติบุคคลจดใหม่ 12 เดือน · รายได้ อปท. (ร้อยละเทียบช่วงก่อนหน้า) · อาคารชุดจดทะเบียนใหม่ 5 ปี (2563–2567 เป็นจำนวนแห่ง)
- **เพิ่มใน 0.12.0 (เจ้าของย้ำ 25 ธ.ค. 2569 13:55 ให้ใช้ตัวชี้วัดแทนจากทุกชุดข้อมูลให้เต็มที่):**
  - ขนาดของตลาด: รายได้จากผู้เยี่ยมเยือน 12 เดือน (กระทรวงการท่องเที่ยวและกีฬา ค่าเบื้องต้น) · คนงานโรงงานตามทะเบียน (CityMETER Factory)
  - สัญญาณกำลังซื้อ: รายได้ต่อผู้เยี่ยมเยือนหนึ่งคน-ครั้ง = รายได้ 12 เดือน ÷ ผู้เยี่ยมเยือน 12 เดือนเดียวกัน
  - คนในจังหวัดเป็นใคร: ชาวต่างชาติในผู้เยี่ยมเยือน (ต.ค. 2569) · ห้องพักต่อพันคน (CityMETER Hotel) · คนงานโรงงานต่อพันคน · นักศึกษาต่อพันคน (CityMETER University นับตามจังหวัดของหน่วยที่รายงาน)
  - ร้านและบริการต่อประชากร (กลุ่มใหม่ 11 ตัว ต่อคนในทะเบียนแสนคน พ.ย. 2569): ศูนย์การค้าและตลาด · ร้านค้าปลีกของใช้ · สาขาธนาคาร · ศูนย์บริการรถยนต์ · เฟอร์นิเจอร์และของแต่งบ้าน · แว่นตา · เครื่องสำอางและความงาม · เสื้อผ้า · ทอง · กีฬา · โรงภาพยนตร์และโรงละคร
  - ทิศทาง: นิติบุคคลเลิกต่อจดใหม่ 100 ราย ใน 12 เดือนเดียวกัน
- **ตัวเลขจากเดโมพี่น้อง:** `data/context/family-counts.json` (schema `citymeter-family-counts/1`) เขียนโดย `scripts/read-family-counts.py` เท่านั้น อ่านไฟล์ที่แต่ละเดโมเผยแพร่ที่ commit ที่ระบุ รวมตามจังหวัดด้วยวิธีนับของเดโมนั้น ยอดรวมต้องเท่ากับยอดของเดโม รายการที่ไม่รู้จังหวัดเก็บเป็น `unknown` ไม่กระจายให้จังหวัดใด
- **เกณฑ์รับชุดเข้าเทียบ 77 จังหวัด:** รายการที่ไม่รู้จังหวัดไม่เกิน 5% และชุดครอบคลุมทั้งประเทศ · ที่ไม่รับ: ร้านอาหาร (มีรายการใน 7 จังหวัด) คลินิกความงาม (ไม่รู้จังหวัด 180 จาก 1,003) ร้านของขวัญ หนังสือ และงานอดิเรก (304 จาก 2,449) เพราะอันดับจะบอกความครบของชุดข้อมูล ไม่ใช่จังหวัด
- **ตัวหาร:** คนในทะเบียนราษฎรของช่วงเดียวกัน (ตัวเลขรายปีใช้ค่าเฉลี่ยของเดือนในปีนั้น อย่างน้อย 6 เดือน) · จังหวัดที่มีคนอยู่จริงมากกว่าทะเบียน เช่น ปริมณฑลและเมืองท่องเที่ยว จึงอ่านค่าต่อหัวได้สูงกว่าจริง · ไฟล์บอกตัวหารของทุกตัวเลขต่อหัว
- **นับเฉพาะค่าที่วัดได้:** สถานะ `measured` และ `measured_zero` เท่านั้น · ช่วง 12 เดือนหรือ 5 ปีที่ขาดเดือนหรือปีใดไม่มีค่า ไม่รวมบางส่วน
- **ที่ไม่ใช้ และเหตุผล:** รถใหม่ต่อพันคน (รถที่ซื้อผ่านสินเชื่อมักจดในจังหวัดของผู้ให้สินเชื่อ ปทุมธานีจะอ่านได้อันดับท้ายสุด จึงคงเป็นจำนวนที่บอกฐานการนับบนบรรทัด ไม่เป็นตัวนำ) · ธงโรงเรียนนานาชาติของชุดโรงเรียน (ยังไม่ได้ตรวจความครบ) · ทุนจดทะเบียนเฉลี่ยต่อราย (รายใหญ่รายเดียวทำให้ค่าเฉลี่ยเพี้ยน)
- **ป้ายหลักฐาน:** ค่าของแหล่งเป็น Observed fact · ค่าต่อหัวเป็นค่าที่คำนวณจากสองแหล่ง · การอ่านว่าเป็นสัญญาณกำลังซื้อเป็น Inference ไม่ใช่รายได้ รายจ่าย หรือยอดขาย · ระดับไม่ใช่คะแนนคุณภาพ และไม่นำตัวเลขมาบวกกัน
- **ยังไม่มี:** รายได้และรายจ่ายครัวเรือนรายจังหวัด (แท็บ 35–37 ของชีต งานชุดเวลา) จะเข้าไฟล์นี้เมื่อมีไฟล์แนวโน้มของชุดนั้น
