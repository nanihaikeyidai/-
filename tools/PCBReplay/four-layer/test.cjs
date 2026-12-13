'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createCanvas } = require('@napi-rs/canvas');
const { createVideoRenderer, duration, steps, cues, rails, powerTaps, throughGnd,
  wiring, ports, remap } = require('./scene.js');

function inside([x, y], polygon) {
  let hit = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [a, b] = polygon[i];
    const [d, e] = polygon[j];
    if ((b > y) !== (e > y) && x < (d - a) * (y - b) / (e - b) + a) hit = !hit;
  }
  return hit;
}

test('Portrait timeline, captions and rendering after seeking', () => {
  assert.equal(duration, 104);
  assert.equal(steps.length, 8);
  for (const list of [steps, cues]) {
    assert.equal(list[0][0], 0);
    list.forEach(([start, text], i) => {
      assert.ok(text && start < duration && (i === 0 || start > list[i - 1][0]));
    });
  }
  const render = createVideoRenderer(createCanvas);
  const start = Buffer.from(render(0).data());
  assert.equal(start.length, 1080 * 1920 * 4);
  for (const time of [12, 23, 30, 41, 53, 63, 83, 88, 93, 102]) {
    assert.ok(!start.equals(render(time).data()));
  }
  assert.ok(start.equals(render(0).data()));
});

test('All 12 inner layer signal endpoints meet their named ports', () => {
  const signals = wiring.filter(w => w.l === 2);
  assert.equal(signals.length, 12);
  for (const wire of signals) {
    const [x, y] = wire.p.at(-1);
    assert.ok(ports.some(([name, a, b]) => name === wire.n && x === a && y === remap(b)), wire.n);
  }
});

test('Sample power regions on the drawing grid and check the isolation window', () => {
  assert.equal(rails.length, 3);
  powerTaps.forEach((group, i) => {
    for (const pt of group) assert.ok(inside(pt, rails[i]));
  });
  for (let x = 0; x < 1466; x += 2) {
    for (let y = 0; y < 1144; y += 2) {
      const hits = rails.filter(r => inside([x, y], r)).length;
      assert.ok(hits <= 1);
      if (x <= 643 && y >= 641) assert.equal(hits, 0);
    }
  }
  assert.ok(!throughGnd.some(([x, y]) => x <= 643 && y >= 641));
});
