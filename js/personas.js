/**
 * CityMETER · Administrative Area — «ใครน่าจะอยู่ตรงนี้», the profiles a unit's counts suggest (0.2.0; pure: no DOM).
 *
 * Owner 2026-12-02 18:43 (VERBATIM): “ควรให้มี section "Locale Insight" ในลักษณะเดียวกับ demo web = Commercial district
 * แต่ปรับให้เข้า อปท/แขวง และจังหวัด / เน้น visualization, charts, icon, symbol, images, colors เพื่อลด text ให้กระชับเข้าใจง่าย
 * ได้ aha moment และ user ได้ insight ที่สำคัญอย่างรวดเร็ว”.
 *
 * The profiles, their groups (คนอยู่ · ผู้มาเยือน · คนมาทำงานและเรียน), words, pictograms and weeks are Commercial
 * District's (montri-th/commercialdistrict js/personas.js PERSONAS, 0.9.0), read here on the 46 layers of a unit instead of a
 * neighbourhood's facts. Rules (DATA_METHOD.md §11):
 *   - a profile holds when every layer it needs has a counted record in the unit; its clarity is the level of its first
 *     layer among the units of the same type nationwide (js/levels.js): ชัดมาก at 80 or more, ชัด at 50 or more, not shown
 *     below 50; a layer with fewer than MIN_PEERS units of the type holding a record cannot be ranked, so having it reads ชัด;
 *   - one profile per group, the clearest; at most three on the page;
 *   - a profile is an Inference, never people counts, customers, footfall or sales; its week is a Hypothesis written for
 *     the profile (no hour is measured), levels relative to its own busiest hour (heatmap 7×24 = daypart, not footfall).
 */
export const MIN_PEERS = 10;

// a day of 24 hours from runs: [[from, to, value], …] over a floor (Commercial District's `day`)
const day = (floor, runs) => { const d = Array(24).fill(floor); for (const [f, t, v] of runs) for (let h = f; h < t; h++) d[h % 24] = Math.max(d[h % 24], v); return d; };

/** The three groups in the owner's order (Commercial District D-V9). */
export const GROUPS = Object.freeze([
  Object.freeze({id: 'res', icon: 'home', th: 'คนอยู่', en: 'Residents'}),
  Object.freeze({id: 'gst', icon: 'luggage', th: 'ผู้มาเยือน', en: 'Visitors'}),
  Object.freeze({id: 'com', icon: 'work', th: 'คนมาทำงานและเรียน', en: 'People who come to work and study'}),
]);

/**
 * The profiles: group, pictogram, words, the layers they need (first = the one that sets the clarity), the layers their
 * evidence line names, their likely week (weekday, weekend; a Hypothesis) and what they likely come for.
 */
export const PERSONAS = Object.freeze([
  {id: 'estate', g: 'res', icon: 'housing', th: 'ครอบครัวในหมู่บ้านจัดสรร', en: 'Families in housing estates', needs: ['housingestate'], uses: ['housingestate', 'grocery', 'school'],
    week: [day(0.1, [[6, 8, 0.5], [16, 20, 0.9]]), day(0.15, [[9, 19, 1]])],
    doTh: 'จ่ายของเข้าบ้านครั้งใหญ่ พาลูกไปโรงเรียน เที่ยวห้างวันหยุด', doEn: 'Big household shops, school runs, malls at weekends'},
  {id: 'condo', g: 'res', icon: 'building', th: 'คนทำงานที่อยู่คอนโด', en: 'Workers living in condominiums', needs: ['condo'], uses: ['condo', 'grocery', 'fitness'],
    week: [day(0.1, [[6, 8, 0.5], [17, 22, 1]]), day(0.2, [[8, 12, 0.6], [12, 18, 0.7], [18, 22, 0.9]])],
    doTh: 'ซื้อของใช้ใกล้ที่พัก กินข้าวเย็น ออกกำลังกาย', doEn: 'Everyday shopping near home, dinner and exercise'},
  {id: 'family', g: 'res', icon: 'child', th: 'ครอบครัวที่มีลูกวัยเรียน', en: 'Families with school-age children', needs: ['school'], uses: ['school', 'grocery', 'playground'],
    week: [day(0.1, [[6, 8, 0.9], [15, 17, 1], [17, 20, 0.6]]), day(0.15, [[9, 18, 0.8]])],
    doTh: 'รับส่งลูก ซื้อของกิน พาลูกไปสวนและสนามเด็กเล่น', doEn: 'School runs, food shopping, parks and playgrounds with the children'},
  {id: 'local', g: 'res', icon: 'home', th: 'คนในชุมชนเดิม จ่ายตลาดใกล้บ้าน', en: 'Long-settled community shopping at local markets', needs: ['market', 'temple'], uses: ['market', 'temple', 'gold'],
    week: [day(0.15, [[5, 8, 1], [16, 19, 0.8]]), day(0.2, [[5, 9, 1], [9, 12, 0.6], [16, 19, 0.7]])],
    doTh: 'จ่ายตลาดเช้าตรู่และเย็น ทำบุญ ซื้อทอง', doEn: 'Early and evening market runs, merit-making at temples, gold shops'},
  {id: 'tourist', g: 'gst', icon: 'luggage', th: 'นักท่องเที่ยวที่มาพักค้างคืน', en: 'Visitors who stay overnight', needs: ['hotel', 'tourism'], uses: ['hotel', 'tourism', 'restaurant'],
    week: [day(0.15, [[9, 12, 0.7], [17, 22, 1]]), day(0.2, [[9, 18, 0.9], [18, 22, 1]])],
    doTh: 'เที่ยวกลางวัน กินร้านอาหาร ซื้อของฝาก พักค้างคืน', doEn: 'Sightseeing by day, restaurants, souvenirs, an overnight stay'},
  {id: 'culture', g: 'gst', icon: 'temple', th: 'นักท่องเที่ยวสายวัดและวัฒนธรรม', en: 'Temple and culture visitors', needs: ['tourism', 'temple'], uses: ['tourism', 'temple', 'arts'],
    week: [day(0.1, [[8, 12, 1], [12, 17, 0.8]]), day(0.15, [[8, 12, 1], [12, 17, 0.9]])],
    doTh: 'ไหว้พระ ชมพิพิธภัณฑ์ช่วงเช้าถึงบ่าย กินอาหารไทย ซื้อของฝาก', doEn: 'Temples and museums from morning to afternoon, Thai food, souvenirs'},
  {id: 'shopper', g: 'gst', icon: 'shopping', th: 'คนมาช้อปและเดินตลาด (ไปกลับ)', en: 'Day visitors who come to shop and stroll', needs: ['shoppingcenter'], uses: ['shoppingcenter', 'market', 'apparel', 'cinema'],
    week: [day(0.1, [[11, 17, 0.6], [17, 21, 0.85]]), day(0.15, [[11, 21, 1]])],
    doTh: 'ช้อปเสื้อผ้าและความงาม ดูหนัง กินคาเฟ่ เดินตลาดเย็น', doEn: 'Fashion and beauty shopping, cinema, cafés, evening markets'},
  {id: 'patient', g: 'gst', icon: 'hospital', th: 'ผู้ป่วยและญาติ', en: 'Patients and their families', needs: ['hospital'], uses: ['hospital', 'pharmacy'],
    week: [day(0.1, [[7, 12, 1], [12, 16, 0.7], [16, 20, 0.5]]), day(0.1, [[8, 12, 0.6], [12, 18, 0.5]])],
    doTh: 'มาโรงพยาบาลช่วงเช้า ซื้อยา กินข้าวใกล้โรงพยาบาล', doEn: 'Morning appointments, pharmacies, meals nearby'},
  {id: 'traveller', g: 'gst', icon: 'busstation', th: 'ผู้เดินทางผ่านสถานีและท่า', en: 'Travellers passing through stations and piers', any: ['air', 'srt', 'intercity', 'boat', 'rail'], uses: ['air', 'srt', 'intercity', 'boat', 'rail'],
    week: [day(0.2, [[5, 9, 1], [16, 20, 0.9]]), day(0.25, [[7, 20, 0.8]])],
    doTh: 'ขึ้นลงรถ เรือ หรือเครื่องบิน กินและซื้อของระหว่างรอ', doEn: 'Boarding and leaving, eating and shopping while they wait'},
  {id: 'office', g: 'com', icon: 'office', th: 'พนักงานออฟฟิศ', en: 'Office workers', needs: ['office'], uses: ['office', 'bank', 'restaurant'],
    week: [day(0.05, [[7, 9, 0.6], [11, 14, 1], [17, 20, 0.75]]), day(0.05, [[10, 16, 0.15]])],
    doTh: 'กินกลางวัน คาเฟ่ ร้านสะดวกซื้อ ธนาคาร ฟิตเนสหลังเลิกงาน', doEn: 'Lunch, cafés, convenience stores, banks, the gym after work'},
  {id: 'factory', g: 'com', icon: 'factory', th: 'พนักงานโรงงาน ทำงานเป็นกะ', en: 'Factory workers on shifts', needs: ['factory'], uses: ['factory', 'industrialestate', 'grocery'],
    week: [day(0.1, [[6, 8, 0.9], [16, 18, 1], [20, 22, 0.6]]), day(0.1, [[10, 16, 0.5]])],
    doTh: 'เข้า–ออกกะ กินข้าวราคาย่อมเยา ร้านสะดวกซื้อ ธนาคารและร้านทองวันเงินออก', doEn: 'Shift changes, cheap meals, convenience stores, banks and gold shops on payday'},
  {id: 'uni', g: 'com', icon: 'university', th: 'นักศึกษามหาวิทยาลัย', en: 'University students', needs: ['university'], uses: ['university', 'restaurant', 'grocery'],
    week: [day(0.05, [[8, 12, 0.6], [12, 18, 1], [18, 21, 0.7]]), day(0.05, [[11, 18, 0.3]])],
    doTh: 'คาเฟ่ ร้านอาหาร ร้านไอทีและมือถือ ร้านหนังสือและเครื่องเขียน', doEn: 'Cafés, restaurants, phone and IT shops, books and stationery'},
  {id: 'school', g: 'com', icon: 'school', th: 'นักเรียนและผู้ปกครองที่รับส่ง', en: 'School pupils and parents on the school run', needs: ['school'], uses: ['school', 'grocery'],
    week: [day(0.03, [[6, 8, 0.9], [15, 17, 1]]), day(0.03, [[9, 16, 0.3]])],
    doTh: 'รับส่งลูกเช้า–เย็น ขนมและเครื่องเขียน เรียนพิเศษวันหยุด', doEn: 'Drop-off and pick-up, snacks and stationery, weekend tutoring'},
  {id: 'medical', g: 'com', icon: 'hospital', th: 'บุคลากรการแพทย์', en: 'Medical staff', needs: ['hospital'], uses: ['hospital', 'pharmacy'],
    week: [day(0.2, [[7, 9, 0.9], [12, 13, 0.7], [15, 17, 1], [23, 24, 0.6]]), day(0.2, [[7, 9, 0.8], [15, 17, 0.8], [23, 24, 0.6]])],
    doTh: 'เข้าเวรเช้า บ่าย ดึก กินคาเฟ่และร้านใกล้โรงพยาบาล', doEn: 'Morning, afternoon and night shifts; cafés and meals near the hospital'},
  {id: 'retail', g: 'com', icon: 'trade', th: 'พนักงานร้านค้า ห้าง และตลาด', en: 'Shop, mall and market staff', needs: ['shoppingcenter', 'market'], uses: ['shoppingcenter', 'market', 'restaurant'],
    week: [day(0.1, [[9, 11, 0.7], [11, 22, 0.9]]), day(0.1, [[9, 11, 0.8], [11, 22, 1]])],
    doTh: 'เข้างานสายถึงค่ำ กินข้าวใกล้ที่ทำงาน ร้านสะดวกซื้อ', doEn: 'Late-morning to evening shifts, meals near work, convenience stores'},
]);

/** Clarity in words (never “เด่น”, the highlights' word). */
export const clearWords = score => (score >= 80 ? ['ชัดมาก', 'very clear'] : ['ชัด', 'clear']);

/**
 * The profiles of a unit: [{p, score, ranked, uses: [{layer, value}]}], one per group, clearest first, at most three.
 * layerOf(key) → layer; levels from js/levels.js#unitLevels.
 */
export function personasOf(i, {layerOf, levels, noResult = new Set()}) {
  if (noResult.has(i)) return [];
  const has = key => { const l = layerOf(key); return l && Number.isFinite(l.values[i]); };
  const out = [];
  for (const p of PERSONAS) {
    let first = null;
    if (p.any) {
      const present = p.any.filter(has);
      if (!present.length) continue;
      first = present[0];
    } else {
      if (!p.needs.every(has)) continue;
      first = p.needs[0];
    }
    const layer = layerOf(first);
    const peers = levels.peers(layer, i).length;
    const ranked = peers >= MIN_PEERS;
    const score = ranked ? levels.level(layer, i) : 60;
    if (score == null || score < 50) continue;
    const uses = p.uses.map(key => ({layer: layerOf(key), value: layerOf(key)?.values[i]})).filter(x => x.layer && Number.isFinite(x.value));
    out.push({p, score, ranked, uses});
  }
  const best = new Map();
  for (const x of out.sort((a, b) => b.score - a.score)) if (!best.has(x.p.g)) best.set(x.p.g, x);
  return [...best.values()].sort((a, b) => b.score - a.score).slice(0, 3);
}

/** Five steps of a week strip against its own busiest hour (Commercial District's weekLevels with its cuts). */
const CUTS = [0.35, 0.55, 0.75, 0.9];
export function weekLevels(week) {
  const top = Math.max(...week.flat().map(v => Math.max(0.02, v)));
  return week.map(d => d.map(v => 1 + CUTS.filter(c => Math.max(0.02, v) / top >= c).length));
}
const hh = h => String(h).padStart(2, '0');
/** The busiest hours of a strip: “11:00–14:00, 17:00–20:00”. */
export function peakHours(levels) {
  const runs = [];
  for (let h = 0; h < 24; h++) {
    if (levels[h] < 5) continue;
    let e = h + 1;
    while (e < 24 && levels[e] === 5) e++;
    runs.push(`${hh(h)}:00–${hh(e)}:00`);
    h = e;
  }
  return runs.join(', ');
}
