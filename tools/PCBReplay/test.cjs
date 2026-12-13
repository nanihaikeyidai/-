'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { steps, routes, duration, section, createVideoRenderer } = require('./scene.js');

test('The timeline covers every route', () => {
  assert.equal(steps.length, 8);
  assert.equal(steps[0][0], 0);
  for (let i = 1; i < steps.length; i++) assert.ok(steps[i][0] > steps[i - 1][0]);
  assert.equal(routes.length, 80);
  for (const route of routes) {
    assert.ok(route.s >= 0 && route.d > 0 && route.s + route.d <= duration);
    assert.ok(route.l === 0 || route.l === 1);
    assert.ok(route.len > 0 && route.ls.every(d => d > 0), route.n);
  }
});

test('Partial playback follows the polyline through corners', () => {
  const points = [[0,0], [3,0], [3,4]];
  assert.deepEqual(section(points, [3,4], 5), [[0,0], [3,0], [3,2]]);
  assert.deepEqual(section(points, [3,4], 7), points);
});

test('The four Ethernet traces and both A/B pairs are on top copper', () => {
  const pairs = routes.filter(route => /^(TX[−+]|RX[−+]|CH[12]  ·  [AB])$/.test(route.n));
  assert.equal(pairs.length, 8);
  for (const { l, p } of pairs) {
    assert.equal(l, 0);
    for (let i = 1; i < p.length; i++) {
      const dx = Math.abs(p[i][0] - p[i - 1][0]);
      const dy = Math.abs(p[i][1] - p[i - 1][1]);
      assert.ok(!dx || !dy || dx === dy);
    }
  }
});

test('No proper same-layer segment crossings in the animation', () => {
  // A visual regression check only. Taps and overlaps require a real PCB netlist.
  const cross = (a,b,c) => (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0]);
  const segments = routes.flatMap(({ p, l, n }) => p.slice(1).map((b,i) => ({ a:p[i], b, l, n })));
  for (const { a, b, l, n } of segments) {
    for (const other of segments) {
      if (other.l !== l) continue;
      const { a:c, b:d } = other;
      assert.ok(cross(a,b,c)*cross(a,b,d) >= 0 || cross(c,d,a)*cross(c,d,b) >= 0, n + ' / ' + other.n);
    }
  }
});

test('Seeking backwards produces a repeatable frame', () => {
  const draw = createVideoRenderer(require('@napi-rs/canvas').createCanvas, 960);
  const frame = t => Buffer.from(draw(t).data());
  const first = frame(18);
  assert.ok(!first.equals(frame(58)));
  assert.ok(first.equals(frame(18)));
});
