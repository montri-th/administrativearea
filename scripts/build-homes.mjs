#!/usr/bin/env node
/**
 * CityMETER · Administrative Area — how many people live round a point, for every demo's market section (js/shell/residents.js).
 *
 * CityMETER · Resident shares the registered people of every subdistrict over the buildings that should be homes and
 * publishes them in squares of 3 arc-seconds (data/cells/<PROVINCE>.bin, `RSC1`). This packs them, two by two a side, into
 * one file a province with a margin past its line, so that a circle of up to 3 km round a point of the province is whole.
 *
 *   node scripts/build-homes.mjs --resident <clone of CityMETER · Resident> [--check]
 *
 * data/market/homes/<PROVINCE>.json — `citymeter-homes/1`:
 *   origin [lon, lat] of the south-west corner · step [dx, dy] in degrees · size [columns, rows]
 *   cells   base64 of whole numbers, seven bits a byte: for each square with people, in reading order from the south-west,
 *           how many squares after the one before, then its people × scale
 * People are whole numbers; what rounding leaves over goes to the next square, so an area keeps its total.
 */
import {readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync} from 'node:fs';
import {join, dirname} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), arg = name => { const i = process.argv.indexOf(name); return i < 0 ? '' : process.argv[i + 1]; };
const resident = arg('--resident'), check = process.argv.includes('--check');
if (!resident) { console.error('--resident <clone of CityMETER · Resident> is needed'); process.exit(2); }
const {readCells, CELLS} = await import(pathToFileURL(join(resident, 'js/model.js')).href);
const method = JSON.parse(readFileSync(join(resident, 'data/method.json'), 'utf8'));
const SIDE = 2, NX = CELLS.cols / SIDE, NY = CELLS.rows / SIDE, STEP = CELLS.step * SIDE, MARGIN = 17;   // 17 squares of 6″ are 3.1 km

const people = new Float32Array(NX * NY), own = new Map();
for (const file of readdirSync(join(resident, 'data/cells')).filter(f => /^[A-Z]{3}\.bin$/.test(f)).sort()) {
  const bytes = readFileSync(join(resident, 'data/cells', file)), mine = new Set();
  for (const s of readCells(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))) for (let i = 0; i < s.cell.length; i++) {
    const c = s.cell[i], x = Math.floor((c % CELLS.cols) / SIDE), y = Math.floor(Math.floor(c / CELLS.cols) / SIDE), k = y * NX + x;
    people[k] += s.people[i]; mine.add(k);
  }
  own.set(file.slice(0, 3), mine);
}
const varint = (out, v) => { while (v > 127) { out.push((v & 127) | 128); v = Math.floor(v / 128); } out.push(v); };

/** The squares of a province and the margin round them: a square is in when one of the province's stands within MARGIN of it. */
function pack(mine) {
  let x0 = Infinity, x1 = -1, y0 = Infinity, y1 = -1;
  for (const k of mine) { const x = k % NX, y = (k - x) / NX; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  x0 = Math.max(0, x0 - MARGIN); y0 = Math.max(0, y0 - MARGIN); x1 = Math.min(NX - 1, x1 + MARGIN); y1 = Math.min(NY - 1, y1 + MARGIN);
  const nx = x1 - x0 + 1, ny = y1 - y0 + 1, sum = new Int32Array((nx + 1) * (ny + 1));
  for (let y = 0; y < ny; y++) for (let x = 0, line = 0; x < nx; x++) { line += mine.has((y + y0) * NX + x + x0) ? 1 : 0; sum[(y + 1) * (nx + 1) + x + 1] = sum[y * (nx + 1) + x + 1] + line; }
  const near = (x, y) => { const a = Math.max(0, x - MARGIN), b = Math.min(nx, x + MARGIN + 1), c = Math.max(0, y - MARGIN), d = Math.min(ny, y + MARGIN + 1); return sum[d * (nx + 1) + b] - sum[c * (nx + 1) + b] - sum[d * (nx + 1) + a] + sum[c * (nx + 1) + a] > 0; };
  const out = []; let at = -1, left = 0, total = 0, n = 0;
  for (let j = 0; j < ny; j++) {                                 // rows from the south; the source counts them from the north
    const y = ny - 1 - j;
    for (let x = 0; x < nx; x++) {
      const v = people[(y + y0) * NX + x + x0];
      if (!v || !near(x, y)) continue;
      const whole = Math.max(0, Math.round(v + left)); left += v - whole;
      if (!whole) continue;
      const k = j * nx + x; varint(out, k - at); varint(out, whole); at = k; total += whole; n++;
    }
  }
  const round = v => Math.round(v * 1e6) / 1e6;
  return {json: {schema: 'citymeter-homes/1', asOf: method.people?.month || '2026-11', from: `CityMETER · Resident, rule set ${method.rules?.id || method.rules}`, people: total,
    origin: [round(CELLS.lon0 + x0 * STEP), round(CELLS.lat0 - (y1 + 1) * STEP)], step: [STEP, STEP], size: [nx, ny], scale: 1, cells: Buffer.from(out).toString('base64')}, n};
}
const dir = join(root, 'data/market/homes'); mkdirSync(dir, {recursive: true});
let bytes = 0, differ = 0;
for (const [code, mine] of own) {
  const {json} = pack(mine), text = `${JSON.stringify(json)}\n`, file = join(dir, `${code}.json`); bytes += text.length;
  if (check) { if (!existsSync(file) || readFileSync(file, 'utf8') !== text) { differ++; console.error(`${code}: differs`); } } else writeFileSync(file, text);
}
console.log(`${own.size} provinces · ${(bytes / 1e6).toFixed(1)} MB${check ? ` · ${differ} differ` : ''}`);
if (differ) process.exit(1);
