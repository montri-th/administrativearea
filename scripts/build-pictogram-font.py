#!/usr/bin/env python3
"""Build the pictogram subset of Material Symbols Rounded (Apache 2.0) for CityMETER · Administrative Area.

Commercial District's scripts/build-pictogram-font.py (montri-th/commercialdistrict @f6efe8b) with its glyph table kept
as it is, plus the roles this page adds (below). Static instance at the LDS axes for this family (FILL 0, wght 300,
GRAD 0, opsz 24), subset to the glyphs, written as WOFF2 with its manifest, and the CSS that names every role
(assets/icons/material-pictogram-300.css: the @font-face with its unicode-range and one `.pic-<role>::before` per role).
The source variable font is not committed; pass its path (the same file as Commercial District's, SHA-256 7e74e365…7c).
Requires fonttools + brotli.

  python3 scripts/build-pictogram-font.py "MaterialSymbolsRounded[FILL,GRAD,opsz,wght].ttf"

Pictograms are a test exception to LDS nav-7 (owner 2026-10-22, the family's demos); a glyph is decorative and always
sits beside its words (ICON-01). No star glyph: a star would read as a rating.
"""
import hashlib, json, sys
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

GLYPHS = {
    'area': ('map', 0xE55B),
    'province': ('location_city', 0xE7F1),
    'segment': ('category', 0xE72C),
    # Fitness 0.3.0 (owner 2026-10-29: icons and symbols instead of long text): contextual actions and the building view.
    'ai': ('auto_awesome', 0xE65F),
    'streetview': ('streetview', 0xE56E),
    'maps': ('location_on', 0xE0C8),
    'building': ('apartment', 0xEA40),
    # School 0.1.0: the two measures and the facts of a school.
    'school': ('school', 0xE80C),
    'students': ('groups', 0xF233),
    'teacher': ('co_present', 0xEAF0),
    'classroom': ('meeting_room', 0xEB4F),
    'level': ('stairs', 0xF1A9),
    'fee': ('payments', 0xEF63),
    'quality': ('verified', 0xEF76),
    'programme': ('menu_book', 0xEA19),
    'history': ('trending_up', 0xE8E5),
    'aff': ('account_tree', 0xE97A),
    'closed': ('event_busy', 0xE615),
    'rail': ('train', 0xE570),
    'compare': ('compare_arrows', 0xE915),
    # Hotel 0.2.0 (owner 2026-11-01: symbols and icons instead of long text, above all on the map): the terrain
    # facts of a place — sea distance, ground elevation, relief within 500 m and tree cover.
    'sea': ('waves', 0xE176),
    'elevation': ('landscape', 0xE564),
    'relief': ('height', 0xEA16),
    'forest': ('forest', 0xEA99),
    # Hotel 0.3.1 (owner 2026-11-01, “เรื่องภาษา … ใช้ symbol, logo, icon, charts มาช่วยทำให้ text กระชับ”): ranks,
    # the date and the dataset of the provenance line, straight-line distances and stations under construction.
    'rank': ('leaderboard', 0xF20C),
    'date': ('event', 0xE878),
    'distance': ('straighten', 0xE41C),
    'construction': ('construction', 0xEA3C),
    'dataset': ('database', 0xF20E),
    # School 0.2.0 (owner 2026-11-06: เรียนเสริมและพัฒนาทักษะ from the same research master): the learning-service
    # records and their four services.
    'learning': ('auto_stories', 0xE666),
    'tutor': ('edit_note', 0xE745),
    'language': ('translate', 0xE8E2),
    'arts': ('palette', 0xE40A),
    'child': ('child_care', 0xEB41),
    # Commercial District 0.6.0 (owner 2026-11-26 11:43, “ทำตามที่เสนอให้ครบทุกข้อพร้อม publish”, D-V4 B of the visual-first
    # panel proposal): one glyph per dataset beside its name — the glyphs Shopping Center's «รอบศูนย์นี้» gives the same
    # datasets, plus one of its own for each of the five shops (camera, fitness, grocery, pharmacy, restaurant) and for
    # industrial estates (a factory glyph already marks the factory registrations) — and the three axes อยู่ · เที่ยว · ค้าขาย.
    'hotel': ('bed', 0xEFDF),
    'estate': ('warehouse', 0xEBB8),
    'office': ('corporate_fare', 0xF1D0),
    'venue': ('local_mall', 0xE54C),
    'camera': ('photo_camera', 0xE412),
    'factory': ('factory', 0xEBBC),
    'fitness': ('fitness_center', 0xEB43),
    'grocery': ('local_grocery_store', 0xE8CC),
    'brand': ('diamond', 0xEAD5),
    'pharmacy': ('local_pharmacy', 0xE550),
    'restaurant': ('restaurant', 0xE56C),
    'gov': ('account_balance', 0xE84F),
    'hospital': ('local_hospital', 0xE548),
    'university': ('history_edu', 0xEA3E),
    'home': ('home', 0xE9B2),
    'luggage': ('luggage', 0xF235),
    'trade': ('payments', 0xEF63),
    # Commercial District 0.8.0 (owner 2026-11-28 20:12, “… ให้ข้อมูลทั้ง 44 ชุดที่เชื่อมต่อกับ registry นำมาใช้อธิบาย locale insight
    # ของแต่ละย่านได้มากที่สุด …”): one glyph for each dataset the page reads from then on — public parks, the registry's
    # research datasets without a demo web, Housing Estate and Tourism.
    'park': ('park', 0xEA63),
    'bank': ('savings', 0xE2EB),
    'optical': ('eyeglasses', 0xF6EE),
    'salon': ('content_cut', 0xE14E),
    'nail': ('back_hand', 0xE764),
    'pet': ('pets', 0xE91D),
    'car': ('car_repair', 0xEA56),
    'services': ('devices', 0xE326),
    'furniture': ('chair', 0xEFED),
    'gold': ('toll', 0xE8E0),
    'apparel': ('apparel', 0xEF7B),
    'beauty': ('health_and_beauty', 0xEF9D),
    'sport': ('sports_basketball', 0xEA26),
    'hobby': ('interests', 0xE7C8),
    'clinic': ('dermatology', 0xE0A7),
    'massage': ('spa', 0xEB4C),
    'playground': ('attractions', 0xEA52),
    'museum': ('museum', 0xEA36),
    'cinema': ('movie', 0xE404),
    'temple': ('temple_buddhist', 0xEAB3),
    'housing': ('holiday_village', 0xE58A),
    'tour': ('tour', 0xEF75),
    # Administrative Area 0.2.0 (owner 2026-12-02 18:43, VERBATIM: “ควรให้มี section "Locale Insight" ในลักษณะเดียวกับ demo web =
    # Commercial district … เน้น visualization, charts, icon, symbol, images, colors เพื่อลด text”): a glyph for each of the 46
    # layers that Commercial District's set lacks, and the glyphs of the province figures (trend, people, vehicles, money, roads)
    # and of the profiles (families, work, shopping).
    'market': ('storefront', 0xEA12),
    'fuel': ('local_gas_station', 0xE546),
    'railway': ('directions_railway', 0xEFF8),
    'busstation': ('departure_board', 0xE576),
    'flight': ('flight', 0xE539),
    'boat': ('directions_boat', 0xEFF5),
    'bus': ('directions_bus', 0xEFF6),
    'moto': ('two_wheeler', 0xE9F9),
    'up': ('trending_up', 0xE8E5),
    'down': ('trending_down', 0xE8E3),
    'flat': ('trending_flat', 0xE8E4),
    'vehicle': ('directions_car', 0xEFF7),
    'people': ('diversity_3', 0xF8D9),
    'wallet': ('account_balance_wallet', 0xE850),
    'road': ('add_road', 0xEF3B),
    'economy': ('monitoring', 0xF190),
    'family': ('family_restroom', 0xF1A2),
    'work': ('work', 0xE943),
    'shopping': ('shopping_bag', 0xF1CC),
}
AXES = {'FILL': 0, 'wght': 300, 'GRAD': 0, 'opsz': 24}
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets' / 'icons' / 'material-pictogram-300.woff2'
MANIFEST = ROOT / 'assets' / 'icons' / 'material-pictogram-300.json'
CSS = ROOT / 'assets' / 'icons' / 'material-pictogram-300.css'
SOURCE_SHA256 = '7e74e36533ccee12c2b81e75bfcf3ccf123d3bb7e7e46d65d94445f23db0c97c'


def main(src):
    source = Path(src).read_bytes()
    if hashlib.sha256(source).hexdigest() != SOURCE_SHA256:
        raise SystemExit('the source font is not the pinned file (SHA-256 7e74e365…7c)')
    font = TTFont(src)
    static = instancer.instantiateVariableFont(font, AXES, inplace=False, updateFontNames=False)
    options = subset.Options()
    options.flavor = 'woff2'
    options.layout_features = []  # codepoint access only (CSS content), no ligatures needed
    options.name_IDs = ['*']
    options.notdef_outline = True
    options.drop_tables += ['GSUB', 'GPOS']
    sub = subset.Subsetter(options)
    codepoints = sorted({cp for _, cp in GLYPHS.values()})
    sub.populate(unicodes=codepoints)
    sub.subset(static)
    static.flavor = 'woff2'
    static.recalcTimestamp = False   # the same source and glyphs give the same bytes on every run
    OUT.parent.mkdir(parents=True, exist_ok=True)
    static.save(OUT)
    data = OUT.read_bytes()
    cmap = TTFont(OUT).getBestCmap()
    missing = [n for n, (_, cp) in GLYPHS.items() if cp not in cmap]
    if missing:
        raise SystemExit(f'missing glyphs: {missing}')
    digest = hashlib.sha256(data).hexdigest()
    manifest = {
        'family': 'LDS Material Symbols Rounded Pictogram',
        'file': OUT.name, 'bytes': len(data), 'sha256': digest,
        'source': 'google/material-design-icons variablefont/MaterialSymbolsRounded[FILL,GRAD,opsz,wght].ttf',
        'sourceSha256': SOURCE_SHA256,
        'license': 'Apache-2.0 (assets/icons/material-symbols-Apache-2.0.txt)',
        'axes': AXES,
        'glyphs': {role: {'name': name, 'codepoint': f'U+{cp:04X}'} for role, (name, cp) in GLYPHS.items()},
        'status': 'test exception to LDS nav-7 (owner 2026-10-22), the glyph table of Commercial District 0.8.0 plus the roles of Administrative Area 0.2.0; nav-7 subset unchanged',
    }
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')
    rules = '\n'.join(f'.pic-{role}::before {{ content: "\\{cp:04X}"; }}' for role, (_, cp) in GLYPHS.items())
    css = ('/* Generated by scripts/build-pictogram-font.py: Material Symbols Rounded (Apache-2.0), FILL 0 / wght 300 / GRAD 0 / opsz 24.\n'
           '   Test exception to LDS nav-7 (owner 2026-10-22); a glyph is decorative and sits beside its words. */\n'
           '@font-face {\n  font-family: "LDS Material Symbols Rounded Pictogram";\n'
           f'  src: url("material-pictogram-300.woff2?v={digest[:8]}") format("woff2");\n'
           '  font-style: normal; font-weight: 300; font-display: block;\n'
           f'  unicode-range: {", ".join(f"U+{cp:04X}" for cp in codepoints)};\n}}\n{rules}\n')
    CSS.write_text(css)
    print(f'wrote {OUT} ({len(data)} bytes, sha256 {digest}), {MANIFEST.name} and {CSS.name}: {len(GLYPHS)} roles, {len(codepoints)} glyphs')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    main(sys.argv[1])
