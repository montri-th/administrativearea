/** Layout guards (0.2.1): the rules that keep long words inside their cards and the panel one column wide. The full
 *  check is a browser run of scripts/audit-panel-overflow.mjs at 320, 360 and 393 px and on a desktop (0 issues);
 *  these static checks only stop the same mistakes from coming back unnoticed. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readText} from './helpers.js';
import {tg, countWord, singular} from '../js/format.js';

const css = readText('styles.css');
const rule = selector => {
  const at = css.indexOf(`${selector} {`);
  assert.ok(at >= 0, `rule ${selector}`);
  return css.slice(at, css.indexOf('}', at));
};

test('cards wrap their words: buttons default to nowrap, so the cards that are buttons say otherwise', () => {
  assert.match(css, /^button \{[^}]*white-space: nowrap/m, 'the family default this guards against');
  for (const selector of ['.li-hl', '.li-row', '.bar-row']) assert.match(rule(selector), /white-space: normal/, selector);
  assert.match(rule('.li-hl-name'), /overflow-wrap: anywhere/);
  assert.doesNotMatch(rule('.li-hl-rank'), /white-space: nowrap/, 'the rank line may wrap under its meter');
  assert.doesNotMatch(rule('.bar-list .bar-name'), /text-overflow: ellipsis/, 'names wrap, they are not cut');
});

test('the panel is one shrinkable column, and cards inside it are too', () => {
  assert.match(rule('.panel-view'), /grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(rule('.li-kpi'), /grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(rule('.li-tile-top'), /flex-wrap: wrap/);
  assert.match(rule('.li-meter'), /flex-wrap: wrap/);
  assert.match(css, /@media \(max-width: 360px\) \{\s*\.metrics\.compact, \.metrics\.compact:has\(> \.metric:nth-child\(4\)\) \{[^}]*repeat\(2, minmax\(0, 1fr\)\)/, 'four figures take two rows on small phones');
});

test('tables fit a phone: no 820 px floor, row names wrap and scroll with their row', () => {
  assert.match(css, /^table \{[^}]*min-width: 820px/m, 'the family default this overrides');
  assert.match(css, /#results table, \.layer-table \{ min-width: 0; \}/);
  assert.match(rule('#results tbody th[scope="row"]'), /position: static[^}]*white-space: normal/);
  assert.match(rule('.layer-table th'), /white-space: normal/);
});

test('words: a bracketed or Latin name takes a space before Thai, one item takes the singular', () => {
  assert.equal(`${tg('รถไฟทางไกล (รฟท.)')}ที่นับได้`, 'รถไฟทางไกล (รฟท.) ที่นับได้');
  assert.equal(`${tg('สถานี BRT')}ที่นับได้`, 'สถานี BRT ที่นับได้');
  assert.equal(`${tg('อบต.')}ทั้งประเทศ`, 'อบต. ทั้งประเทศ');
  assert.equal(`${tg('ร้านอาหาร')}ที่นับได้`, 'ร้านอาหารที่นับได้');
  assert.equal(countWord('แห่ง', 'places', 1), 'แห่ง', 'Thai counting words do not change');
  assert.equal(singular('permits'), 'permit');
});
