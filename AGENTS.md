# CityMETER Administrative Area — owner preferences

Set 2026-12-02 (release 0.1.0) on the owner request, VERBATIM except the ChatGPT session link, which is not published:
“จาก session [ChatGPT session] ที่สร้าง google sheet = Administrative area ไว้ ช่วยนำมาสร้าง web demo ในลักษณะเดียวกับ https://citymeter.pages.dev/commercialdistrict/ พร้อม publish / ให้ drilldown บนแผนที่ จาก ขอบเขตจังหวัด ไปยังระดับ อปท/แขวง ได้”.
Owner answers the same day: URL and repository “administrativearea (Recommended)”; group “Location (Recommended)” (the registry row `research.TH.local-administrative-organizations` had no `dataset_group` yet).

Changed 2026-12-02 (release 0.2.0) on the owner's review of 0.1.0 at 18:43, VERBATIM:
“ผมดูตัวอย่างใน web browsing แล้ว ไม่เอาแบบนี้ ควรให้มี section "Locale Insight" ในลักษณะเดียวกับ demo web = Commercial district แต่ปรับให้เข้า อปท/แขวง และจังหวัด / เน้น visualization, charts, icon, symbol, images, colors เพื่อลด text ให้กระชับเข้าใจง่าย ได้ aha moment และ user ได้ insight ที่สำคัญอย่างรวดเร็ว”.

Changed 2026-12-02 (release 0.2.1) on the owner's review of 0.2.0 on a phone at 19:40, with a screenshot of Khon Kaen, VERBATIM:
“ยังมี Text ล้น card อยู่นะครับ ฝากตรวจสอบ ประเด็นหน้าจออื่นๆด้วยแล้วปรับแก้ให้เรียบร้อย”.

Changed 2026-12-02 (release 0.3.0) on the owner's review of 0.2.1 at 21:56, with a screenshot of the country view, VERBATIM:
“ตรวจแล้วพบเรื่องขอให้ปรับแก้ 1. ตามภาพแนบ จังหวัดแบบไหน อยู่ · เที่ยว · ค้าขาย เทียบ 77 จังหวัด * ครบสามด้าน26กรุงเทพมหานคร, กาญจนบุรี, ขอนแก่น, ฉะเชิงเทรา … ควรให้คลิกเข้าไปดูจังหวัดต่างๆได้ ตอนนี้ ตรง "..." ควรให้คลิกดูว่า 26 จังหวัดมีจังหวัดอะไรบ้าง ให้ได้ครบด้วย 2. ถ้าอยู่ใน view อปท แล้ว user click ที่ drop down menu = ตัวชี้วัดจังหวัด ให้ map แสดง choropleth ของทุกจังหวัดในประเทศเลย 3. ล็อคแผนที่ไม่ให้ pan ไปไกลเกินประเทศไทยเกินไป 4. พวก dataviz แบบ locale insight ควรจะมีสำหรับมุมมอง = ประเทศไทย ด้วย 5. พวกข้อมูล POI ต่างๆ เช่น ศูนย์การค้า โรงเรียน ร้านอาหาร ควรไล่ดูรายละเอียดราย record ได้ด้วยมั้ย พี่เห็นว่ายังไง จะทำให้โหลดช้ามั้ย ช่วยนำเสนอรูปแบบที่เหมาะสม เช่นผมเข้าไปดู แขวงบางนาเหนือ ผมควรจะเห็น ศูนย์การค้า PARC Bangan, Centra Bangna, Little Walk พวกนี้ได้ด้วยมั้ย 6. ในแผนที่ควรแสดง อาคาร 3 มิติ และ terrain 3 มิติด้วยมั้ย พี่ช่วยนำเสนอรูปแบบที่เหมาะสมหน่อย 7. ข้อมูลกายภาพ เช่น ลักษณะภูมิประเทศ พื้นที่สูงต่ำ, ลำน้ำ, water body, ชายฝั่ง, อื่นๆที่หาได้จาก CityMETER production หรือ แหล่งภายนอกอื่นๆ ของแต่ละพื้นที่ควรนำมาบรรยายเพิ่มด้วยมั้ย พี่แนะนำหน่อยควรทำรูปแบบไหนดี”.
Points 1–4 are built in 0.3.0; points 5–7 asked for a proposal and wait for the owner (below).

The family rules of CityMETER · Commercial District and CityMETER · Tourism apply (their `AGENTS.md` hold the history of each rule). This file keeps the rules that bind this repository.

## Product

- One question (drafted from the request; to be confirmed by the owner): “แต่ละจังหวัด อปท. และแขวงมีอะไรอยู่บ้าง เทียบกับพื้นที่ชนิดเดียวกัน”.
- Three levels: the country (77 provinces) → a province (its อปท.; Bangkok: its 180 แขวง) → one unit. The address is the production grammar of citymeter-shell (`at=CODE`, `CODE/M/<lao_code>`, `BKK/S/<khwaeng code>`); the back button goes up a level.
- Units are the analytical units of the research sheet “Administrative area” (09_BOUNDARY_RULES GEO-01): เทศบาล, อบต., เมืองพัทยา and Bangkok's แขวง. อบจ. and กรุงเทพมหานคร govern whole provinces and are never added as areas.
- Counts are read from the sheet's 11_POI_METRICS as written: a point counts in one unit when it lies strictly inside it, about 30 m from its edge (JOIN-01, JOIN-06). A blank is “no admitted record in this snapshot”, never 0 (JOIN-03). Layers are never added together (JOIN-02).
- A unit is compared only with units of its own type (a แขวง with the 180 แขวง, a เทศบาลตำบล with the 2,247 เทศบาลตำบล). A rank is not a quality score.
- Province indicators (15, 16, 18, 20 of the sheet) are read per province only; each line keeps its source's unit, period and status (preliminary, outside scope).
- Locale Insight is not aggregated (JOIN-12): a แขวง lists the production locales whose box lies inside it, as links.

## Locale Insight (0.2.0, the owner's review of 18:43)

- Every panel opens with pictures, not paragraphs: a locator map in the head (the unit in its province; the province in Thailand), tiles of one pictogram and one number each, then cards and charts. Words are short; a pictogram always has its word beside it (owner on Commercial District, 2026-11-29: icon-only fingerprints are hard to read).
- Unit: tiles (area · layers with a record n/46 · highlights · units of the same type) → «เด่นเรื่อง» (top 10% of the type nationwide, at least 10 peers) → «ใครน่าจะอยู่ตรงนี้» (Commercial District's profiles with their week strips) → «เทียบ N {type} ทั้งประเทศ» by Land / Location / Living with a level track per layer → the full table, folded.
- Province: tiles → its units by type in count and in area → the triangle อยู่ · เที่ยว · ค้าขาย (levels among the 77 provinces: registered people Oct 2026, visitors 12 months, GPP 2024; eight types split at 50) → six figure cards (level meter, sparkline or parts bar) → «เด่นเรื่อง» (top 10% of the provinces with a record).
- Country (0.3.0, owner 21:56 point 4): the first finding as two bars (share of the records against share of the area) → tiles (million people · km² · อปท. with an outline + แขวง · layers) → the provinces by the type of their triangle → six figure cards, each the sum of the provinces' own figure (same field and period; the card names how many provinces, 76 where Bangkok is outside the source) with the share of the first province, the next four and the rest → «กระจุกตัวที่ไหน» (point layers only) → the units by type in count and in area → the province ranking.
- Every province of a triangle type is a button that opens it: the first four by name in view, the rest behind «อีก N จังหวัด»; never an ellipsis that hides a province (point 1).
- A level is the mid-rank percentile among peers (`js/levels.js`, `DATA_METHOD.md` §10); it is printed as a number and coloured with the LDS `count` LUT (41 samples), Commercial District's exception D-V1d until an LDS release has a scale for a level within a declared group. Levels are never added.
- Profiles are an Inference and their weeks a Hypothesis (`DATA_METHOD.md` §11): never people counts, customers, footfall or sales.
- The map labels carry the open layer's pictogram before their count.

## Map (0.3.0)

- A province indicator paints the 77 provinces whichever level is open (point 2): from a province or a unit the camera frames Thailand, the open province keeps its dark outline, the legend and the table read “จังหวัด”. A province figure is never spread over units.
- The map stays on Thailand (point 3, `js/bounds.js`): no world copies; the zoom floor fits the whole country in the space the panel leaves (a phone's open sheet leaves a strip), less 0.6; a pan that leaves Thailand eases back.

## Design (LDS 0.9.7 and the owner's standing rules)

- LDS 0.9.7 `standalone-0.9.7-r1` (SHA-256 d3085cbc…96); families `count`, `price`, `density.capita`, `delta` copied exactly into `js/scales.js`; `npm run check:lds -- --lds … --li …` binds the values. The full LDS library and the profile are never distributed here.
- Colour scales always use the full 41 LDS samples (owner: “Color scale ขอให้ใช้ 41 scales ตาม LDS เสมอ”); the same HEX on both themes; no decorative bracket or coloured left rail.
- Secondary items (credits, counters, badges) never cover content. Every demo is bilingual TH/EN. Thai area units are ไร่ / ตร.กม., never hectares.
- One provenance line per panel view: dataset · source · date · boundary + “วิธีนับ”.

## Discovery and group

- `<meta name="robots" content="noindex, nofollow">` (owner 2026-11-08). The panel eyebrow `CITYMETER · LOCATION` follows the owner's answer of 2026-12-02; change it only when the registry gives the row a group.
- The registry has no `product_dataset_id` for this row: the page writes no `d` (citymeter-shell 0.4.3).

## Shared shell

- `js/shell/` is citymeter-shell 0.6.9 (`js/shell/manifest.json`), the same bytes in every CityMETER demo. 0.6.9 (release 0.3.2, 2026-12-09; owner 2026-12-09, VERBATIM: “…ขอให้ทำแบบเดียวกันให้กับ CityMETER: Optical shops แล้ว publish ที่ https://github.com/montri-th/opticalshops และ https://citymeter.pages.dev/opticalshops …”) adds Optical Shops to the dataset picker (Location, as the registry groups `research.TH.optical`, read 2026-12-09, with English), so the picker matches the 22 demos of the hub; 0.6.8 (release 0.3.1, 2026-12-04) added Road (Living, with English); 0.6.7 added Administrative Area (Location, with English); everything else is 0.6.6's bytes. Never edit it in one repository: the family sync (skill `citymeter-demo-family-sync`) changes it everywhere at once.
- Since release 0.3.3 (citymeter-shell 0.6.10; owner 2026-12-12, VERBATIM: “ปรับ 1) URL จาก tourism ไปเป็น touristdestination …”) the dataset picker lists Tourist Destination in place of Tourism (Location, the same dataset registry row `research.TH.tourism_supply`, with English; montri-th/touristdestination, formerly montri-th/tourism: tourist destinations and how ready their surroundings are), so the picker on this page matches the 22 demos of the hub. 0.6.10 differs from 0.6.9 only in `js/shell/datasets.js`, its manifest and `tests/shell.test.js` (Tourist Destination carries the same bytes since its 0.2.0 of 2026-12-12); nothing else changes here.
- Since release 0.3.4 (citymeter-shell 0.6.11; owner 2026-12-12, VERBATIM: “…แล้วพี่ publish demo web ให้สำเร็จ ใน https://citymeter.pages.dev/”) the dataset picker lists Company (Location, the dataset registry row research.TH.company, product dataset id company, with English).
- Since release 0.3.5 (citymeter-shell 0.7.0, 2026-12-12; time-series plan TS-02, TS-03 and TS-05 in the hub's docs/time-series, on the owner's approval of the plan) the shell carries time: `t` in the address (`yyyy` or `yyyy-mm`, Christian era, after `m`; an invalid value is dropped) and the trend panel `js/shell/trend.js` with `trend.css`. This page shows no trend panel yet: nothing loads `js/shell/trend.js` or `trend.css` until the demo has a trend file of its own. 0.7.0 adds `js/shell/trend.js` and `trend.css` and changes `js/shell/url.js`, its manifest and `tests/shell.test.js`; nothing else changes here.
- Since release 0.3.6 (citymeter-shell 0.7.1, 2026-12-13, at the owner's request) the launch card waits 3 minutes for the page to start (60 s before) and reloads the page once by itself when the page has not started by then or a data file did not arrive (`citymeter:load-error` with phase `data` and no 4xx status: a timeout, the network or 5xx); a second failure within 10 minutes, a 4xx or a file of the wrong shape shows the card. `trend.css` lets a wide trend table scroll inside its fold. 0.7.1 changes `js/shell/launch.js`, `trend.css`, its manifest and `tests/shell.test.js`; this demo's data loader in `js/app.js` waits at least 90 s for each file (`DATA_WAIT_MS`; its startup data has a file over 1 MB) and marks a failed data file with phase `data`; nothing else changes here.

## Release and publication

- One cache tag `?v=YYYYMMDD-rN` on every entry and module (`tests/release.test.js`), with `package.json` and `design-intent.json` versions.
- Never commit the research sheet or its export, private Drive/Sheet links, credentials, the full LDS library or the profile; never put prices, contracts, proposals or pipeline here.
- Local renders are not proof of a live release: `npm run verify:live` and a live walk (Thai and English, desktop and 393 px) before calling a release done.
- No text leaves its card and no view scrolls sideways (owner 19:40): `scripts/audit-panel-overflow.mjs` must report 0 issues at 320, 360 and 393 px and on a desktop, in Thai and English, with folds open. The sheet on a phone is its own scroll box, so a page-level check is not enough. `button` defaults to `nowrap` and `table` to `min-width: 820px` in the family stylesheet: a card that is a button and a table on this page say otherwise (`tests/layout.test.js`).
- Sheet work is ChatGPT's on Claude's instruction (owner 2026-11-29): the registry row, 12_LAYER_RELEASES and the dataviz tab 30_DEMO_DATAVIZ_METHODS are updated by ChatGPT after each web change.

## Waiting for the owner (2026-12-02)

- Confirm the question above.
- Profiles: Commercial District wrote them for neighbourhoods; here they are read on the counts of a whole อปท. or แขวง, which can be far larger than a neighbourhood. Keep, narrow or drop them for these units.
- Rights: the sheet records its release gates as open (05_REVIEW_QUEUE QA-G01 DLA code comparison, QA-G02 rights and legal outlines) and most layers as `internal staging; public redistribution pending layer review`. The page publishes outlines that CityMETER production already serves and counts per area, not points; keep or withdraw is the owner's call.
- The sheet's display outlines are geoBoundaries ADM1 for provinces and BMA layer 23 for แขวง; this page draws the family's province outlines and CityMETER's แขวง outlines (`DATA_METHOD.md` §3).
- Point 5, records per area (proposal, not built): a list in the unit panel, layer by layer, of the records behind each count, each name linking to its record in the family demo (`?venue=`, `?hotel=`, `?school=` …), loaded only when opened: one file per province, Bangkok one per เขต (126 files; about 25 bytes a record compressed — 182,809 records, Chonburi 9,603 ≈ 240 KB, the median province 1,689 ≈ 42 KB, Bang Na Nuea 205 records). The list must be the very records the sheet counted: the sheet's crosswalk (08_POI_CROSSWALK) holds 26 sample rows, and the Shopping Center demo (data of 25 Nov 2026) has 10 venues inside Bang Na Nuea — malls, community malls, markets, a host store and one planned — where this page's layer counts 5 (registry snapshot to 7 Nov 2026, 505 records). First the 22 layers that already have a public demo; the other 21 wait for the layer rights review (QA-G02). Per-unit files are ruled out: Cloudflare Pages Free allows 20,000 files and the family site held 16,619 at the 0.2.1 publish.
- Point 6, 3D (proposal, not built): only at the unit level and only when the 3D button is on — the family's buildings (OpenFreeMap from zoom 13; CityMETER Building V4 where it beats OSM) and the shell's terrain rule (zoom 12.5+, relief 30 m+, never in Bangkok, the choropleth off while terrain is on). Never at the country or province level, where it would hide the colours this page is read by.
- Point 7, physical facts (proposal, not built): a «กายภาพ» card per province and unit computed once at build, not prose — elevation (median and range), share of steep ground, land cover (built-up, crop, tree, water; ESA WorldCover 2021, CC BY 4.0), coastline km, the river basin (22 basins, the 2021 Royal Decree; ONWR on data.go.th), and flood exposure if CityMETER's flood layer can be joined — each with dataset · source · date · boundary and a level among peers; a sentence only from fixed thresholds.
- The park layer's largest unit is เทศบาลนครเกาะสมุย: 70,011 ไร่, 47% of the national park area in this layer and about half of the island — likely an OSM area that is not a public park. Reported to the sheet (ChatGPT brief); the country view's concentration block reads point layers only.
