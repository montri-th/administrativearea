/**
 * CityMETER · Administrative Area · page language (citymeter-shell, js/shell/i18n.js). js/app.js imports this module
 * first, so an English page is translated before anything renders. The fixed words of the page are in js/lang-en.js;
 * the sentences built from data are written in English where they are built (js/measures.js L(), js/panel.js).
 * Names come from the data's own English and are never translated here (demo-platform-review §5.8): provinces from the
 * research sheet's 13_PROVINCES (province_name_en, checked against CityMETER production), แขวง and เขต from its
 * 03_KHWAENG (khwaeng_name_en, khet_name_en). The research sheet carries no English name for an อปท., so อปท. names
 * stay Thai (keepThai) and are marked lang="th" where they stand alone.
 */
import {LANG, registerDictionary, registerNames, keepThai, startTranslation} from './shell/i18n.js';
import {shortName} from './model.js';
import ADMIN_EN from './lang-en.js';

if (LANG === 'en') {
  registerDictionary(ADMIN_EN);
  startTranslation();
  // The English is a draft until reviewed (demo-platform-review §5.8): the help dialog says so.
  const note = () => {
    const intro = document.querySelector('.usage-dialog .help-intro');
    if (!intro || document.getElementById('draft-english-note')) return;
    const p = document.createElement('p');
    p.id = 'draft-english-note';
    p.className = 'help-intro';
    p.textContent = 'English is a draft translation from the Thai. The research sheet has no English names for local governments, so they stay in Thai; the product statement is in Thai.';
    intro.after(p);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', note, {once: true}); else note();
}

/** Register the English the data carries (index = js/model.js decodeIndex). */
export function registerDataNames({index, metrics}) {
  if (LANG !== 'en' || !index) return;
  const pairs = [];
  for (const p of index.provinces) if (p.nameEn) pairs.push([p.name, p.nameEn], [`จังหวัด${p.name}`, p.nameEn]);
  const u = index.units;
  const thai = [];
  for (let i = 0; i < index.n; i++) {
    if (u.nameEn[i]) pairs.push([u.name[i], u.nameEn[i]], [`แขวง${u.name[i]}`, u.nameEn[i]]);
    else thai.push(u.name[i], shortName(u.name[i]));
    if (u.districtEn[i]) pairs.push([u.district[i], u.districtEn[i]], [`เขต${u.district[i]}`, `${u.districtEn[i]} District`]);
    else if (u.district[i]) thai.push(u.district[i]);
  }
  for (const list of Object.values(index.locales || {})) for (const [, th, en] of list) { if (en) pairs.push([th, en]); else thai.push(th); }
  // A layer's period and source name as the research sheet writes them (often Thai): the source's own words.
  const THAI = /[ก-๙]/;
  for (const l of metrics?.layers || []) for (const v of [l.period, l.name]) if (v && THAI.test(v)) thai.push(v);
  registerNames(pairs);
  keepThai(thai);
}
