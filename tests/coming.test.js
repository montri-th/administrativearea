/**
 * (0.19.0 · WR-52) data/market/coming.json: what opens, grows or closes, as its owners, the agencies and the press say it. Every demo reads
 * it through js/shell/coming.js (its rules are tested in tests/shell.test.js); here the file itself: no row without a year and a source, every
 * point in the district its source names, and nothing in it that the page may not say.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {ROOT, readJSON, readText} from './helpers.js';
import {decodeComing, comingAt, comingHtml, lineOf, endOf} from '../js/shell/coming.js';

const doc = decodeComing(readJSON('data/market/coming.json')), input = readJSON('scripts/market/coming.json');

test('every row has a name in both languages, a year, who gave it, and a page where that was read', () => {
  const ids = new Set();
  for (const r of doc.rows) {
    assert.ok(!ids.has(r.id), r.id); ids.add(r.id);
    assert.ok(r.th && r.en && !/[\u0E00-\u0E7F]/.test(r.en), `${r.id}: ${r.en}`);
    assert.match(r.open, /^20\d\d(-(0[1-9]|1[0-2])(-\d\d)?|-Q[1-4])?$/, r.id); assert.ok(endOf(r.open) >= '2025-01-01', `${r.id}: an old change`);
    assert.ok(['developer', 'government', 'news'].includes(r.by) && /^20\d\d/.test(r.on), r.id);
    assert.ok(r.src.length >= 1 && r.src.length <= 2, r.id);
    for (const k of r.src) { const [th, en, url] = doc.sources[k]; assert.ok(th && en && !/[\u0E00-\u0E7F]/.test(en), en); assert.match(url, /^https:\/\/[^\s"<>]+$/, r.id); }
    if (r.what === 'closed') assert.equal(r.state, 'closed', r.id);
    if (r.state === 'closed') assert.ok(r.src.some(k => doc.sources[k][3] >= r.open), `${r.id} ${r.en}: every page was written before the day, so it is a notice (closing)`);
  }
  assert.ok(doc.rows.length >= 250, `${doc.rows.length}`);
  // no telephone number, no e-mail, nothing of a private file store
  const words = JSON.stringify([doc.rows.map(r => [r.th, r.en]), doc.sources]);
  assert.doesNotMatch(words, /(?:docs|drive)\.google|@[a-z]+\.|(?<![\d/_=.-])0[2-9]\d{7,8}(?!\d)/);
  assert.match(doc.says.th, /ไม่ใช่การคาดการณ์ของ CityMETER/); assert.match(doc.credit, /OpenStreetMap/);
});

test('a place stands in the area the packs know, a road has its line or its districts, a railway its progress', () => {
  const packs = new Map(), area = at => { const [p] = at.split('/'); if (!packs.has(p)) packs.set(p, readJSON(`data/market/areas/${p}.json`).areas); return packs.get(p)[at]; };
  for (const r of doc.rows) {
    if (r.d) assert.ok(area(`${r.p}/D/${r.d}`), `${r.id}: ${r.p}/D/${r.d}`);
    if (r.s) assert.equal(r.s.slice(0, 4), r.d, r.id);
    for (const [p, d] of r.also || []) assert.ok(d ? area(`${p}/D/${d}`) : area(p), `${r.id} ${p} ${d}`);
    for (const l of r.line || []) { const at = lineOf(l); assert.ok(at.length > 1 && at.every(([x, y]) => x > 97 && x < 106 && y > 5 && y < 21), r.id); }
    if (r.kind === 'station') assert.ok(doc.lines[r.sub].done[0] > 0 && doc.lines[r.sub].done[0] <= 100, r.sub);
  }
  assert.equal(doc.rows.filter(r => r.kind !== 'station').length, input.rows.length);
});

test('every province and the country read it in both languages without a hole', () => {
  let held = 0;
  for (const code of ['TH', ...new Set(doc.rows.map(r => r.p))]) for (const lang of ['th', 'en']) {
    const c = comingAt(doc, {code}, {today: doc.readOn}), words = comingHtml(c, {lang, ico: () => '', where: 'X'}).replace(/<[^>]+>/g, ' ');
    assert.doesNotMatch(words, /undefined|NaN|null|\{\d\}/, `${code} ${lang}`); if (lang === 'en') assert.doesNotMatch(words, /[\u0E00-\u0E7F]/, `${code}: ${(words.match(/\S*[\u0E00-\u0E7F]\S*/) || [''])[0]}`);
    held += c.n;
  }
  assert.ok(held > 200, `${held}`);
});

test('the method says what the list is and is not', () => {
  const method = readText('DATA_METHOD.md'), at = method.indexOf('data/market/coming.json');
  assert.ok(at > 0); assert.match(method.slice(at - 1500, at + 4000), /ไม่ใช่การคาดการณ์|not a forecast/);
  assert.ok(fs.existsSync(path.join(ROOT, 'scripts/build-coming.py')));
});
