'use strict';
// No network or dependencies. Build a self-contained player from a local R1 rig.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const vert = require('../src/head.vert.js');
const example = require('../example/rig.js');

if (!process.argv[2])
  throw Error('Usage: node tools/pack.cjs <R1-input-directory> [rig-directory]');
const input = path.resolve(process.argv[2]);
const folder = path.resolve(process.argv[3] || path.join(input, 'rig'));
const rig = JSON.parse(fs.readFileSync(path.join(folder, 'manifest.json'), 'utf8'));
const master = fs.readFileSync(path.join(input, 'master.png'));
assert.equal(
  createHash('sha256').update(master).digest('hex'),
  rig.sha256,
  'Rig and master disagree',
);
assert.deepEqual(rig.canvas, example.canvas);
assert.deepEqual(
  rig.parts.map((p) => p.name),
  example.parts.map((p) => p.name),
);
const parts = rig.parts.map(({ id, rect, name }, i) => {
  assert.equal(id, i);
  assert.ok(rect.length === 4 && rect.every(Number.isInteger));
  return { id, rect, name };
});
const source = (name) => fs.readFileSync(path.join(__dirname, '../src', name), 'utf8');
const png = (bytes) => 'data:image/png;base64,' + bytes.toString('base64');
const layer = (name) => png(fs.readFileSync(path.join(folder, name + '.png')));
const pack = {
  parts,
  vert,
  frag: source('head.frag'),
  master: png(master),
  layers: parts.map((p) => layer(p.name)),
  original: layer('original-detail'),
  alt: layer('closed-mouth'),
};
const page = source('stage.html')
  .replace('/*DATA*/', () => JSON.stringify(pack))
  .replace('/*ENGINE*/', () => source('grid.js') + '\n' + source('player.js'));
const target = path.resolve(__dirname, '../dist/stage.html');
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, page);
console.log('Local artwork is embedded in', target);
