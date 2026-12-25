/** (0.9.0 · VP-06) The neighbourhoods and shopping centres in each unit and province: the file and the two blocks. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {load, readJSON} from './helpers.js';
import {MEMBERS_SCHEMA, validMembers, unitMembersBlock, provinceMembersBlock, venueHref, hoodHref} from '../js/members.js';

const doc = readJSON('data/context/members.json');

test('the members file keeps its contract and names its inputs', () => {
  assert.equal(doc.schema, MEMBERS_SCHEMA);
  assert.ok(validMembers(doc));
  for (const key of ['shopping', 'district']) {
    const s = doc.sources[key];
    assert.match(s.commit, /^[0-9a-f]{40}$/, `${key} commit`);
    assert.match(s.sha256, /^[0-9a-f]{64}$/, `${key} sha256`);
    assert.ok(s.release, `${key} release`);
  }
  assert.ok(doc.rule.th && doc.rule.en);
  assert.deepEqual(doc.named, ['mall', 'community', 'outlet']);
});

test('every unit exists here, every record counts once, and the provinces add up', () => {
  const {index} = load();
  const ids = new Map(index.units.id.map((id, i) => [id, i]));
  const seenC = new Set(), seenN = new Set();
  const byProvince = {};
  for (const [uid, x] of Object.entries(doc.units)) {
    assert.ok(ids.has(uid), `unknown unit ${uid}`);
    const code = index.units.province[ids.get(uid)];
    const p = byProvince[code] || (byProvince[code] = {c: {}, n: 0});
    for (const [id, th, , g, status] of x.c) {
      assert.ok(!seenC.has(id), `centre twice ${id}`); seenC.add(id);
      assert.ok(th, `centre without a name ${id}`);
      assert.ok(doc.named.includes(g), `named group ${g}`);
      assert.ok(['supply', 'planned'].includes(status));
      p.c[g] = (p.c[g] || 0) + 1;
    }
    for (const [g, n] of Object.entries(x.k || {})) { assert.ok(n > 0); p.c[g] = (p.c[g] || 0) + n; }
    for (const [id, name] of x.n) { assert.ok(!seenN.has(id), `neighbourhood twice ${id}`); seenN.add(id); assert.ok(name); p.n += 1; }
  }
  for (const [code, p] of Object.entries(doc.provinces)) {
    assert.deepEqual(p.c, Object.fromEntries(Object.entries(byProvince[code]?.c || {}).sort()), `province ${code} groups`);
    assert.equal(p.n, byProvince[code]?.n || 0, `province ${code} neighbourhoods`);
  }
});

test('Future Park & Zpell and its neighbourhood stand in Rangsit City Municipality (acceptance)', () => {
  const x = doc.units['TH-LAO-03130301'];
  assert.ok(x.c.some(c => c[0] === 'SC-007290'));
  assert.ok(x.n.some(n => n[0] === 'CMN-TH-XE4EE678023'));
  const s = doc.stats;
  assert.ok(s.shopping.inside > 6000 && s.shopping.unplaced <= 5, JSON.stringify(s.shopping));
  assert.ok(s.district.inside > 850 && s.district.unplaced <= 5, JSON.stringify(s.district));
});

test('the unit block names the members as links and says missing in words, never 0', () => {
  const html = unitMembersBlock(doc, 'TH-LAO-03130301', 'PTE', {sheetCount: 3});
  assert.ok(html.includes(venueHref('SC-007290').replace(/&/g, '&amp;')));
  assert.ok(html.includes(hoodHref('CMN-TH-XE4EE678023', 'PTE').replace(/&/g, '&amp;')));
  assert.match(html, /ศูนย์การค้า คอมมูนิตี้มอลล์ เอาท์เล็ต 4 แห่ง/);
  assert.match(html, /ชีตวิจัย/);
  const empty = unitMembersBlock(doc, 'no-such-unit', 'PTE');
  assert.match(empty, /ไม่มีย่านการค้าที่จุดอ้างอิงอยู่ในพื้นที่นี้/);
  assert.ok(!/>0 แห่ง|\b0 ย่าน/.test(empty.replace(/ย่านการค้า 0 ย่าน|เอาท์เล็ต 0 แห่ง/g, '')));
  assert.match(unitMembersBlock(null, 'x', 'PTE', {pending: true}), /กำลังโหลด/);
  assert.match(unitMembersBlock(null, 'x', 'PTE', {failed: true}), /ไม่สำเร็จ/);
});

test('the province block counts both and links to the two demos', () => {
  const html = provinceMembersBlock(doc, 'PTE');
  assert.ok(html.includes('../commercialdistrict/?at=PTE'));
  assert.ok(html.includes('../shoppingcenter/?d=shoppingCenter&amp;at=PTE'));
  const p = doc.provinces.PTE;
  const named = doc.named.reduce((s, g) => s + (p.c[g] || 0), 0);
  assert.ok(html.includes(`<b class="data-number">${named}</b>`));
});
