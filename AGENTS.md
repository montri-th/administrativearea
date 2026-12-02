# CityMETER Administrative Area — owner preferences

Set 2026-12-02 (release 0.1.0) on the owner request, VERBATIM except the ChatGPT session link, which is not published:
“จาก session [ChatGPT session] ที่สร้าง google sheet = Administrative area ไว้ ช่วยนำมาสร้าง web demo ในลักษณะเดียวกับ https://citymeter.pages.dev/commercialdistrict/ พร้อม publish / ให้ drilldown บนแผนที่ จาก ขอบเขตจังหวัด ไปยังระดับ อปท/แขวง ได้”.
Owner answers the same day: URL and repository “administrativearea (Recommended)”; group “Location (Recommended)” (the registry row `research.TH.local-administrative-organizations` had no `dataset_group` yet).

The family rules of CityMETER · Commercial District and CityMETER · Tourism apply (their `AGENTS.md` hold the history of each rule). This file keeps the rules that bind this repository.

## Product

- One question (drafted from the request; to be confirmed by the owner): “แต่ละจังหวัด อปท. และแขวงมีอะไรอยู่บ้าง เทียบกับพื้นที่ชนิดเดียวกัน”.
- Three levels: the country (77 provinces) → a province (its อปท.; Bangkok: its 180 แขวง) → one unit. The address is the production grammar of citymeter-shell (`at=CODE`, `CODE/M/<lao_code>`, `BKK/S/<khwaeng code>`); the back button goes up a level.
- Units are the analytical units of the research sheet “Administrative area” (09_BOUNDARY_RULES GEO-01): เทศบาล, อบต., เมืองพัทยา and Bangkok's แขวง. อบจ. and กรุงเทพมหานคร govern whole provinces and are never added as areas.
- Counts are read from the sheet's 11_POI_METRICS as written: a point counts in one unit when it lies strictly inside it, about 30 m from its edge (JOIN-01, JOIN-06). A blank is “no admitted record in this snapshot”, never 0 (JOIN-03). Layers are never added together (JOIN-02).
- A unit is compared only with units of its own type (a แขวง with the 180 แขวง, a เทศบาลตำบล with the 2,247 เทศบาลตำบล). A rank is not a quality score.
- Province indicators (15, 16, 18, 20 of the sheet) are read per province only; each line keeps its source's unit, period and status (preliminary, outside scope).
- Locale Insight is not aggregated (JOIN-12): a แขวง lists the production locales whose box lies inside it, as links.

## Design (LDS 0.9.7 and the owner's standing rules)

- LDS 0.9.7 `standalone-0.9.7-r1` (SHA-256 d3085cbc…96); families `count`, `price`, `density.capita`, `delta` copied exactly into `js/scales.js`; `npm run check:lds -- --lds … --li …` binds the values. The full LDS library and the profile are never distributed here.
- Colour scales always use the full 41 LDS samples (owner: “Color scale ขอให้ใช้ 41 scales ตาม LDS เสมอ”); the same HEX on both themes; no decorative bracket or coloured left rail.
- Secondary items (credits, counters, badges) never cover content. Every demo is bilingual TH/EN. Thai area units are ไร่ / ตร.กม., never hectares.
- One provenance line per panel view: dataset · source · date · boundary + “วิธีนับ”.

## Discovery and group

- `<meta name="robots" content="noindex, nofollow">` (owner 2026-11-08). The panel eyebrow `CITYMETER · LOCATION` follows the owner's answer of 2026-12-02; change it only when the registry gives the row a group.
- The registry has no `product_dataset_id` for this row: the page writes no `d` (citymeter-shell 0.4.3).

## Shared shell

- `js/shell/` is citymeter-shell 0.6.7 (`js/shell/manifest.json`), the same bytes in every CityMETER demo. 0.6.7 adds Administrative Area to the dataset picker (Location, with English); everything else is 0.6.6's bytes. Never edit it in one repository: the family sync (skill `citymeter-demo-family-sync`) changes it everywhere at once.

## Release and publication

- One cache tag `?v=YYYYMMDD-rN` on every entry and module (`tests/release.test.js`), with `package.json` and `design-intent.json` versions.
- Never commit the research sheet or its export, private Drive/Sheet links, credentials, the full LDS library or the profile; never put prices, contracts, proposals or pipeline here.
- Local renders are not proof of a live release: `npm run verify:live` and a live walk (Thai and English, desktop and 393 px) before calling a release done.
- Sheet work is ChatGPT's on Claude's instruction (owner 2026-11-29): the registry row, 12_LAYER_RELEASES and the dataviz tab 30_DEMO_DATAVIZ_METHODS are updated by ChatGPT after each web change.

## Waiting for the owner (2026-12-02)

- Confirm the question above.
- Rights: the sheet records its release gates as open (05_REVIEW_QUEUE QA-G01 DLA code comparison, QA-G02 rights and legal outlines) and most layers as `internal staging; public redistribution pending layer review`. The page publishes outlines that CityMETER production already serves and counts per area, not points; keep or withdraw is the owner's call.
- The sheet's display outlines are geoBoundaries ADM1 for provinces and BMA layer 23 for แขวง; this page draws the family's province outlines and CityMETER's แขวง outlines (`DATA_METHOD.md` §3).
