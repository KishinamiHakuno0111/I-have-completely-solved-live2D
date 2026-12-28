'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const rig = require('../example/rig.js');
const { makeGrid, gridSteps } = require('../src/grid.js');
const { makeSpeechTrack } = require('../src/speech.js');
const { createTransition } = require('../src/transition.js');

test('R1 part IDs, order, rectangles and sampling match the vertex shader', () => {
  const order =
    'tail rearL rearR neck body finL finR face fringe lockL lockR cap sprout bowl grain';
  assert.equal(rig.parts.map((p) => p.name).join(' '), order);
  assert.equal(gridSteps.length, rig.parts.length);
  let total = 0;
  for (const [index, part] of rig.parts.entries()) {
    const {
      id,
      rect: [x, y, w, h],
    } = part;
    assert.equal(id, index);
    assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0);
    assert.ok(x + w <= rig.canvas[0] && y + h <= rig.canvas[1]);
    const { pts, tri, nx, ny } = makeGrid(part);
    assert.ok(w / nx <= gridSteps[id] && h / ny <= gridSteps[id]);
    assert.equal(pts.length, (nx + 1) * (ny + 1) * 2);
    assert.equal(tri.length, nx * ny * 6);
    assert.deepEqual([...pts.slice(0, 2)], [0, 0]);
    assert.deepEqual([...pts.slice(-2)], [1, 1]);
    assert.ok(tri.every((i) => i < pts.length / 2));
    for (let t = 0; t < tri.length; t += 3) {
      const a = tri[t] * 2,
        b = tri[t + 1] * 2,
        c = tri[t + 2] * 2;
      const area =
        (pts[b] - pts[a]) * (pts[c + 1] - pts[a + 1]) -
        (pts[b + 1] - pts[a + 1]) * (pts[c] - pts[a]);
      assert.ok(area > 0, 'Degenerate or reversed triangle in ' + part.name);
    }
    total += tri.length / 3;
  }
  assert.equal(total, 139232);
});

test('public opacity maps are reduced grayscale PNGs, one per part', () => {
  const js = fs.readFileSync(path.join(__dirname, '../example/masks.js'), 'utf8');
  const maps = JSON.parse(js.slice(js.indexOf('['), js.lastIndexOf(']') + 1));
  assert.equal(maps.length, rig.parts.length);
  maps.forEach((src, id) => {
    const img = Buffer.from(src.split(',')[1], 'base64');
    assert.equal(img.subarray(1, 4).toString(), 'PNG');
    assert.equal(img[25], 0, 'Grayscale PNG expected');
    const [, , w, h] = rig.parts[id].rect;
    assert.equal(img.readUInt32BE(16), Math.ceil(w / 4));
    assert.equal(img.readUInt32BE(20), Math.ceil(h / 4));
  });
});

test('only the latest pending face survives a burst of input', () => {
  const f = createTransition('A');
  f.select('A');
  assert.deepEqual(f.step(0), { from: 'A', to: 'A', phase: 1 });
  f.select('B');
  const initial = f.step(0.05);
  f.select('C');
  f.select('D');
  assert.deepEqual(f.step(0), initial);
  assert.deepEqual(f.step(0.08), { from: 'B', to: 'D', phase: 0 });
  f.step(0.1);
  f.step(0.1);
  assert.deepEqual(f.step(0.04), { from: 'D', to: 'D', phase: 1 });
});

test('selecting the target again clears the queue and frame time is bounded', () => {
  const f = createTransition(0, () => 0.25);
  f.select(1);
  assert.equal(f.step(-1).phase, 0);
  assert.equal(f.step(3).phase, 0.4);
  f.select(2);
  f.select(1);
  assert.deepEqual(f.step(0.1), { from: 1, to: 1, phase: 1 });
});

function speech(...samples) {
  return makeSpeechTrack(['fish', Buffer.from(samples).toString('base64')]);
}
test('50 Hz speech interpolates three channels but snaps the binary flag', () => {
  const read = speech(0, 0, 255, 0x0f, 0, 0xf0);
  assert.deepEqual(read('fish', 0.01), { jaw: 0.5, round: 0.5, spread: 0, binary: 1 });
  assert.deepEqual(read('fish', 0.03), { jaw: 0.5, round: 0.5, spread: 0.5, binary: 0 });
  assert.equal(read('fish', 0.009).binary, 0);
  assert.equal(read('fish', 0.02).jaw, 1);
  assert.equal(read('fish', 0.0).jaw, 0);
});
test('speech stops on actor mismatch, missing time, invalid track or end', () => {
  const read = speech(255, 255);
  for (const t of [-0.2, undefined, NaN, Infinity, 0.02, 2]) assert.equal(read('fish', t), null);
  assert.equal(read('other', 0), null);
  assert.equal(makeSpeechTrack(['', 'AAAA'])('fish', 0), null);
  assert.equal(makeSpeechTrack([])('fish', 0), null);
  assert.equal(makeSpeechTrack()('fish', 0), null);
  assert.throws(() => speech(0), /two bytes/);
});
