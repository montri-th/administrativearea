/**
 * Doctors and nurses (0.7.2, time-series plan TS-99): shared context files the area-change module of other demos reads.
 *   yearly   health-doctors.json · health-nurses.json: citymeter-trend/1, 77 provinces, missing is null never 0, the
 *            country only in a year every province has a figure, nurses split in 2022 (two segments, never joined)
 *   latest   health-latest.json: our sum of each unit's latest round by district, province and the country; a figure
 *            with no unit behind it is null; districts add up to their province and provinces to the country
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readJSON} from './helpers.js';

const doctors = readJSON('data/trend/health-doctors.json');
const nurses = readJSON('data/trend/health-nurses.json');
const latest = readJSON('data/trend/health-latest.json');
const provinces = Object.keys(doctors.areas).filter(k => k !== 'TH');

test('yearly files: 77 provinces, the country only when every province has a figure, missing never 0', () => {
  for (const doc of [doctors, nurses]) {
    assert.equal(doc.schema, 'citymeter-trend/1');
    assert.equal(provinces.length, 77);
    for (const [i, [period, value, status]] of doc.areas.TH.entries()) {
      const all = provinces.every(p => doc.areas[p][i][1] !== null);
      assert.equal(value !== null, all, `${doc.measure.id} ${period}`);
      if (all) assert.equal(value, provinces.reduce((s, p) => s + doc.areas[p][i][1], 0));
      if (value === null) assert.equal(status, 'no_data');
    }
  }
  assert.deepEqual(doctors.areas.TH.map(p => p[1]), [31819, 31275, 35314, 36807, null, 36270, 38698, 39005, 42251, 43587]);
});

test('nurses: a new segment in 2022, and the notes name the short years from the data', () => {
  assert.deepEqual(nurses.segments.map(s => [s.from, s.to]), [['2015', '2021'], ['2022', '2024']]);
  assert.ok(nurses.notes.some(n => n.includes('2558 มี 75 จาก 77') && n.includes('2562 มี 4 จาก 77')));
  assert.ok(doctors.notes.some(n => n.includes('2562 มี 4 จาก 77')));
});

test('latest sums: the country and Khon Kaen equal production, districts add up, no figure is 0 for want of a unit', () => {
  assert.equal(latest.schema, 'citymeter-health-latest/1');
  const th = latest.areas.TH;
  assert.deepEqual([th.facilities, th.doctorsFullTime, th.withDoctors, th.doctorsPartTime, th.registeredNurses, th.withNurses],
    [12516, 45099, 2049, 40856, 197130, 11169]);
  const kkn = latest.areas.KKN;
  assert.deepEqual([kkn.facilities, kkn.doctorsFullTime, kkn.withDoctors, kkn.doctorsPartTime, kkn.registeredNurses, kkn.withNurses],
    [321, 1717, 57, 663, 5766, 289]);
  for (const p of provinces) assert.ok(latest.areas[p], p);
  const keys = Object.keys(latest.areas);
  for (const p of provinces) {
    const ds = keys.filter(k => k.startsWith(`${p}/D/`));
    assert.equal(ds.reduce((s, k) => s + latest.areas[k].facilities, 0), latest.areas[p].facilities, p);
    assert.equal(ds.reduce((s, k) => s + latest.areas[k].withNurses, 0), latest.areas[p].withNurses, p);
  }
  for (const [k, a] of Object.entries(latest.areas)) {
    if (!a.withDoctors) assert.equal(a.doctorsFullTime, null, k);
    if (!a.withNurses) assert.equal(a.registeredNurses, null, k);
    if (!a.withTechnicalNurses) assert.equal(a.technicalNurses, null, k);
    if (a.snapFrom) assert.match(a.snapFrom, /^\d{4}-(0[1-9]|1[0-2])$/);
  }
});
