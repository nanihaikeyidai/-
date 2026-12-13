'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createCanvas } = require('@napi-rs/canvas');
const { createVideoRenderer, design, duration, steps, cues, routes, viaList, initialize } = require('./scene.js');
const { rails, pads, names, nets, split } = design;
initialize();

function inside([x, y], polygon) {
  let hit = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [a, b] = polygon[i];
    const [d, e] = polygon[j];
    if ((b > y) !== (e > y) && x < (d - a) * (y - b) / (e - b) + a) hit = !hit;
  }
  return hit;
}
function contact(n, [x, y]) {
  if (split.some(([a,b,w,h])=>x>=a && x<=a+w && y>=b && y<=b+h)) return false;
  return n===1 || inside([x,y],rails[n-2]);
}

test('Full timeline, layer changes and repeatable rewinds', () => {
  assert.equal(duration,180);
  assert.equal(steps.length,10);
  for (const list of [steps, cues]) {
    assert.equal(list[0][0],0);
    list.forEach(([start,text],i)=>assert.ok(text && start < duration && (!i || start > list[i-1][0])));
  }
  const frame = createVideoRenderer(createCanvas);
  const initial = Buffer.from(frame(0).data());
  assert.equal(initial.length,1080*1920*4);
  for (const time of [13,18,25,35,49,56,72,95,116,138,153,159,169,175,180]) {
    assert.ok(!initial.equals(frame(time).data()));
  }
  assert.ok(initial.equals(frame(0).data()));
});

test('All assigned pads reach the rest of their modeled network', () => {
  const used = Object.values(nets).flat();
  assert.equal(new Set(used).size,433);
  assert.equal(used.length,433);
  assert.equal(pads.length-used.length,69);
  assert.equal(names.length-1,110);
  const parent = new Map();
  function find(i) {
    if (!parent.has(i)) parent.set(i,i);
    if (parent.get(i)!==i) parent.set(i,find(parent.get(i)));
    return parent.get(i);
  }
  function join(a,b) { parent.set(find(a),find(b)); }
  for (let n=1;n<=4;n++) {
    for (const id of nets[names[n]]) {
      if (pads[id][4] && contact(n,pads[id])) join(id,-n);
    }
  }
  for (const {n,a,b,p,s,d} of routes) {
    assert.ok(s>=0 && s+d<=duration);
    if (a<0) { assert.equal(n,1); assert.ok(contact(n,p[0])); continue; }
    assert.ok(nets[names[n]].includes(a));
    assert.deepEqual(p[0].slice(0,2),pads[a].slice(0,2));
    if (b<0) {
      assert.ok(contact(n,p.at(-1))); join(a,-n);
    } else {
      assert.ok(nets[names[n]].includes(b));
      assert.deepEqual(p.at(-1).slice(0,2),pads[b].slice(0,2));
      join(a,b);
    }
  }
  for (const [name,ids] of Object.entries(nets)) assert.equal(new Set(ids.map(find)).size,1,name);
});

test('Paths use legal transitions and avoid other nets and the optocoupler gap', () => {
  const samples = new Map();
  const key = (x,y,z) => (z*1200+y)*6400+2*x;
  const counts = [0,0,0,0,0];
  for (const {p,n} of routes) {
    for (let j=1;j<p.length;j++) {
      const [x,y,z]=p[j-1], [u,v,l]=p[j];
      if (z!==l) {
        assert.ok(x===u && y===v && viaList.some(a=>a.n===n && a.x===x && a.y===y));
        continue;
      }
      counts[z]++;
      const dx=u-x,dy=v-y;
      assert.ok(!dx || !dy || Math.abs(dx)===Math.abs(dy));
      // Half-grid samples also catch diagonal line crossings between grid points.
      for (let i=0;i<=2*Math.max(Math.abs(dx),Math.abs(dy));i++) {
        const a=x+Math.sign(dx)*i/2,b=y+Math.sign(dy)*i/2;
        assert.ok(!(a<648 && b>=700 && b<=728));
        const id=key(a,b,z);
        if (samples.has(id)) assert.equal(samples.get(id),n);
        samples.set(id,n);
      }
    }
  }
  assert.deepEqual(counts,[0,545,127,0,188]);
  assert.equal(viaList.length,305);
  for (const {x,y,n} of viaList) {
    assert.ok(!(x<648 && y>=700 && y<=728));
    for (const z of [1,2,4]) assert.equal(samples.get(key(x,y,z))??n,n);
  }
});

test('The three supply polygons do not overlap on the example grid',()=>{
  for (let x=0;x<1466;x+=2) for (let y=0;y<1144;y+=2) {
    const hits=rails.filter(r=>inside([x,y],r)).length;
    assert.ok(hits<=1);
    if (x<=643 && y>=641) assert.equal(hits,0);
  }
});
