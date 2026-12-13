'use strict';

let oldTime = 0,
  play = false,
  last = 0,
  mode = 0,
  ref = false,
  vis = [true, true, true],
  current = -1,
  manual = null;
let canvas,
  c,
  bg,
  air = false,
  makeCanvas,
  videoMode = false;
let W,
  H,
  dpr,
  cam,
  ready = false;
const mint = '#67f3c7',
  gold = '#ffce78',
  red = '#ff705e',
  blue = '#559cff',
  silk = '#c3d7d9',
  board = '#102c32',
  ink = '#071016';
const clip = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)),
  ease = x => (x = clip(x), x * x * (3 - 2 * x)),
  mix = (a, b, f) => a + (b - a) * f;

function box(x, y, w, h, r, fill, line, l = 1) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (line) {
    c.strokeStyle = line;
    c.lineWidth = l;
    c.stroke();
  }
}

function circle(x, y, r, fill, line, l = 1) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (line) {
    c.strokeStyle = line;
    c.lineWidth = l;
    c.stroke();
  }
}

function path(p, color, l = 1) {
  c.beginPath();
  c.moveTo(...p[0]);
  for (let i = 1; i < p.length; i++) c.lineTo(...p[i]);
  c.strokeStyle = color;
  c.lineWidth = l;
  c.stroke();
}

function txt(s, x, y, z, col = silk, al = 'center', wt = 500, font = 'Consolas, DejaVu Sans Mono, Noto Sans CJK SC, monospace') {
  c.fillStyle = col;
  c.font = (wt >= 600 ? 700 : 400) + ' ' + z + 'px ' + font;
  c.textAlign = al;
  c.textBaseline = 'middle';
  c.fillText(s, x, y);
}

function hole(x, y, r, sq = false) {
  if (collect) {
    recordHole(x, y, r);
    return;
  }
  if (!vis[2]) return;
  if (sq) box(x - r, y - r, 2 * r, 2 * r, 1.2, gold, '#ffe9b5', .7);else circle(x, y, r, gold, '#ffe9b5', .7);
  circle(x, y, r * .55, ink, '#99591f', .7);
}

function via(x, y) {
  if (vis[2]) circle(x, y, 3.1, '#09191c', '#eaba6e', 1.6);
}

function pad(x, y, w, h) {
  if (collect) {
    recordPad(x, y, w, h);
    return;
  }
  if (vis[2]) box(x - w / 2, y - h / 2, w, h, Math.min(1.15, w / 4), gold, '#ffe5ae', .36);
}

function corners(x, y, w, h, len, col = mint, l = 1.3) {
  for (let i of [0, 1]) for (let j of [0, 1]) {
    let a = x + i * w,
      b = y + j * h;
    path([[a + (1 - 2 * i) * len, b], [a, b], [a, b + (1 - 2 * j) * len]], col, l);
  }
}

function part(x, y, w, h) {
  box(x - w / 2 + 1, y - h / 2 + 2, w, h, 2, '#02080c70');
  box(x - w / 2, y - h / 2, w, h, 2, '#202932', '#546370', .8);
  box(x - w / 2 + 2, y - h / 2 + 2, w - 4, h - 4, 1, '#161d24', '#090f16', .8);
}

function jack() {
  box(1199, 78, 173, 232, 1, '#16373b20', silk, 1.3);
  box(1204, 82, 163, 14, 1, '#27464c', silk, .9);
  for (let i = 0; i < 8; i++) box(1234 + i * 14, 82, 6, 14, 0, '#8eaaac');
  box(1224, 107, 123, 58, 3, '#102c32', '#527378', 1);
  txt('RJ45', 1285, 122, 17, '#d8ebed', 'center', 700);
  txt('MAGJACK', 1285, 148, 10, '#94b5b9');
  for (let x of [1225, 1347]) circle(x, 196, 18, ink, '#789392', 1.5);
  for (let x of [1203, 1368]) hole(x, 228, 10);
  for (let x of [1215, 1242, 1329, 1356]) hole(x, 144, 5.8);
  for (let i = 0; i < 8; i++) {
    let x = 1334 - 13.5 * i,
      y = i % 2 ? 291 : 264;
    hole(x, y, 6.8, i == 0);
    txt(i + 1, x, y - 12, 7.5);
  }
  txt('J · LAN', 1188, 100, 10, silk, 'right');
  txt('SH', 1203, 211, 7);
  txt('SH', 1368, 211, 7);
}

function terminal(x, k) {
  box(x - 56, 1086, 112, 110, 2, null, silk, 1.4);
  box(x - 52, 1090, 104, 30, 1, '#21454b22', '#91b6ba', 1.1);
  for (let a of [-27, 27]) {
    hole(x + a, 1144, 13, a < 0);
    txt(a < 0 ? 'A' : 'B', x + a * 1.54, 1105, 14, '#fff', 'center', 700);
  }
  path([[x - 55, 1170], [x + 55, 1170]], silk, 1);
  txt('RS-485 / ' + k, x, 1181, 10);
  txt('J' + (4 - k), x - 53, 1076, 9, silk, 'left');
}

function qfp() {
  for (let i = 0; i < 12; i++) {
    let a = i * 6 - 33;
    for (let s of [-1, 1]) {
      pad(a, 44 * s, 3.6, 14);
      pad(44 * s, a, 14, 3.6);
    }
  }
  corners(-39, -39, 78, 78, 5, silk, 1.1);
  part(0, 0, 74, 74);
  circle(28, -28, 2.6, '#98aab8');
  txt('WIZnet', 0, -14, 8, '#99afbc');
  txt('W5500', 0, 0, 14, '#edf2f4', 'center', 650);
  txt('U27', 0, 17, 8, '#9babb4');
  txt('1', 39, -48, 7, gold);
}

function so(k) {
  for (let a of [-21, -7, 7, 21]) for (let s of [-1, 1]) pad(a, s * 30, 7, 16);
  part(0, 0, 60, 45);
  circle(24, -16, 2, '#9da9b5');
  txt('485', 0, -6, 13, 'white', 'center', 650);
  txt('CH ' + k, 0, 9, 8.3);
  for (let [i, n] of ['DI', 'DE', 'RE', 'RO'].entries()) txt(n, -21 + i * 14, -16, 5.4, '#9caeba');
  for (let [i, n] of ['G', 'A', 'B', 'V'].entries()) txt(n, -21 + i * 14, 16, 5.8, '#9caeba');
}

function passive(n, v = false, d = 16, label = -10) {
  c.save();
  if (v) c.rotate(Math.PI / 2);
  for (let a of [-1, 1]) pad(a * d / 2, 0, 7, 10);
  box(-d / 2 + 1, -4, d - 2, 8, 1, n[0] == 'C' ? '#b88859' : '#161d26', '#94a2a8', .65);
  if (n && label) txt(n, 0, label, 7.4);
  c.restore();
}

function crystal() {
  box(-16, -10, 32, 20, 4, '#354751', '#d2e4de', 1);
  for (let x of [-10, 10]) pad(x, 0, 7, 13);
  box(-6, -8, 12, 16, 3, '#c7d4dc');
  txt('X2', 0, -1, 6.2, ink);
}
// Interpolate each footprint from its initial pose to the placement used by the routes.


function movable(x, y, X, Y, start, w, h, fn, rot = 0) {
  let p = ease((oldTime - start) / 2.25),
    a = mix(x, X, p),
    b = mix(y, Y, p);
  if (p > 0 && p < 1) {
    c.save();
    c.setLineDash([4, 3]);
    path([[x, y], [X, Y]], mint, 1);
    box(X - w / 2, Y - h / 2, w, h, 1, '#62edc512', mint, .9);
    c.restore();
  }
  c.save();
  c.translate(a, b);
  if (p > 0 && p < 1) corners(-w / 2 - 2, -h / 2 - 2, w + 4, h + 4, 6, mint, 1.5);
  c.rotate(rot * (1 - p));
  fn();
  c.restore();
}

function ethernet() {
  jack();
  movable(1280, 418, 1287, 412, 5.9, 105, 105, qfp, -Math.PI / 2);
  movable(1220, 505, 1287, 488, 7.3, 35, 24, crystal, Math.PI / 2);
  const pieces = [[1178, 328, 1345, 335, 'R1', 1], [1219, 327, 1312, 322, 'R2', 1], [1260, 330, 1303, 341, 'R3', 1], [1300, 330, 1260, 340, 'R4', 0], [1180, 369, 1220, 385, 'C1'], [1180, 397, 1220, 409, 'C2'], [1180, 429, 1220, 433, 'C3'], [1368, 399, 1360, 390, 'R5'], [1368, 421, 1360, 410, 'R6'], [1368, 444, 1360, 430, 'R7'], [1408, 436, 1256, 478, 'C4'], [1341, 364, 1379, 313, 'R8', 1], [1383, 330, 1401, 313, 'R9', 1], [1194, 447, 1248, 500, 'C5'], [1414, 352, 1289, 507, 'C6']];
  pieces.forEach(([x, y, X, Y, n, v], i) => movable(x, y, X, Y, 7.35 + i * .132, v ? 12 : 26, v ? 26 : 12, () => passive(n, v, 16, n === "C6" ? 10 : n === "R3" || n === "R2" ? 0 : n === "R1" ? -10 : n === "C4" ? 0 : n === "C5" ? 10 : -10)));
  txt('ETHERNET', 1431, 510, 11, '#8caeb0', 'right');
  txt('10 / 100', 1431, 525, 9, '#73999e', 'right');
}

function serial() {
  for (let i = 0; i < 2; i++) {
    let x = 1199 + 123 * i,
      b = i ? 1335 : 1174,
      d = 43.95 + i * .36;
    terminal(x, i + 1);
    movable(b, i ? 1014 : 1041, x, 1004, d, 66, 80, () => so(i + 1));
    movable(i ? 1408 : 1230, i ? 987 : 974, x + 43, 1020, d + .65, 13, 26, () => passive('C' + (67 - i), true));
    movable(i ? 1336 : 1176, i ? 964 : 988, x, 1064, d + 1.2, 29, 13, () => passive('RT' + (i + 1), false, 20, 11));
    movable(i ? 1302 : 1141, i ? 952 : 974, x - 34, 950, d + 1.55, 13, 26, () => passive('RD' + (i + 1), true));
    movable(i ? 1375 : 1217, i ? 977 : 1008, x + 39, 950, d + 1.8, 13, 26, () => passive('RB' + (i + 1), true));
  }
}
let routes = [],
  vias = [],
  ports = [];
// Local routing uses the original animation clock. Layer 0 maps to L1, 1 to L2.


function trace(s, d, n, p, l = 0, w = 2.65) {
  let len = 0,
    ls = [];
  for (let i = 1; i < p.length; i++) {
    let m = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    len += m;
    ls.push(m);
  }
  routes.push({
    s,
    d,
    n,
    p,
    l,
    w,
    len,
    ls
  });
}

function V(s, x, y) {
  vias.push([s, x, y]);
  return [x, y];
}

function port(n, x, y, align = 'left') {
  ports.push([n, x, y, align]);
  return [x, y];
}
const P = (s, n, p, d = .42) => trace(s, d, n, p, 0, 2.3);
trace(12, 1.65, 'TX−', [[1320, 368], [1320, 354], [1328, 346], [1328, 309], [1334, 303], [1334, 264]]);
trace(13.65, 1.6, 'TX+', [[1314, 368], [1314, 351], [1322, 343], [1322, 311], [1320, 309], [1320, 291]]);
trace(15.5, 1.65, 'RX−', [[1296, 368], [1296, 353], [1289, 346], [1289, 330], [1306.5, 312.5], [1306.5, 264]]);
trace(17.15, 1.65, 'RX+', [[1290, 368], [1290, 356], [1283, 349], [1283, 328], [1266.5, 311.5], [1266.5, 291]]);
P(19, 'TX− · R1', [[1328, 343], [1345, 343]]);
P(19.46, 'TX+ · R2', [[1322, 330], [1312, 330]]);
P(19.92, 'RX− · R3', [[1292, 349], [1303, 349]]);
P(20.38, 'RX+ · R4', [[1283, 340], [1268, 340]]);
for (let [i, x, y, a, b] of [[0, 1345, 327, 1355, 317], [1, 1312, 314, 1312, 303], [2, 1303, 333, 1303, 324], [3, 1252, 340, 1242, 330]]) P(20.85 + i * .42, 'MDI · 匹配网络', [[x, y], V(21.2 + i * .42, a, b)], .35);
P(23, 'XI  ·  25 MHz', [[1284, 456], [1284, 470], [1277, 477], [1277, 488]], .74);
P(23.8, 'XO  ·  25 MHz', [[1290, 456], [1290, 470], [1297, 477], [1297, 488]], .74);
P(24.6, 'XI  ·  C5', [[1277, 488], [1265, 500], [1256, 500]]);
P(25.05, 'XO  ·  C6', [[1297, 488], [1297, 507]]);
P(25.52, 'GND  ·  X2', [[1240, 500], V(25.79, 1230, 500)], .27);
P(25.82, 'GND  ·  X2', [[1281, 507], V(26.09, 1271, 507)], .27);
for (let i = 0; i < 3; i++) {
  let y = 385 + 24 * i,
    s = 26.12 + i * .56,
    yp = [391, 403, 427][i];
  P(s, ['AVDD', 'AVDD', 'AVDD'][i] + '  ·  C' + (i + 1), [[1243, yp], [1236, yp], [1230, y], [1228, y], V(s + .25, 1220, y - 8)], .25);
  P(s + .28, 'GND  ·  C' + (i + 1), [[1212, y], V(s + .52, 1202, y)], .24);
  let h = 390 + i * 20,
    j = 397 + i * 6;
  P(27.82 + i * .4, 'PMODE' + i, [[1331, j], [1339, j], [1346, h > j ? j + 7 : h], ...(i === 2 ? [[1346, h]] : []), [1352, h]], .21);
  P(28.04 + i * .4, 'PMODE' + i + ' · 配置', [[1368, h], V(28.2 + i * .4, 1388, h)], .16);
}
P(29.1, 'VDD  ·  C4', [[1272, 456], [1272, 470], [1264, 478], V(29.38, 1264, 488)], .28);
P(29.41, 'GND  ·  C4', [[1248, 478], V(29.62, 1238, 478)], .21);
for (let i = 0; i < 2; i++) {
  let x = 1266 - i * 12,
    s = 29.7 + i * 1.5,
    a = 1401 - i * 22,
    b = 1356 - i * 27;
  P(s, i ? 'LINKLED' : 'ACTLED', [[x, 456], [x, 465], V(s + .25, x - 3, 468)], .25);
  trace(s + .25, .72, i ? 'LINKLED' : 'ACTLED', [[x - 3, 468], [x - 3, 425 - i * 10], [x + 32, 390 - i * 10], [a - 25, 390 - i * 10], [a, 365 - i * 10], V(s + .97, a, 332)], 1, 2.35);
  P(s + .97, 'LED · 限流', [[a, 332], [a, 321]], .14);
  P(s + 1.11, 'RJ45 · LED', [[a, 305], [a, 273], [a + 6, 267], [a + 6, 180], [a - 15, 159], [b + 15, 159], [b, 144]], .38);
}
for (let i = 0; i < 6; i++) {
  let x = 1296 + i * 6,
    y = 526 + i * 12,
    n = ['SCSn', 'SCLK', 'MISO', 'MOSI', 'INTn', 'RSTn'][i],
    s = 33.3 + i * 1.53,
    a = x + 19 + 3 * i;
  let p = i === 5 ? [[1331, 445], [1346, 445], V(s + .28, 1364, 463)] : [[x, 456], [x, 470 - i * 1.5], [a, 489 + 1.5 * i]];
  if (i === 4) p[2] = V(s + .28, ...p[2]);
  if (i >= 4) {
    P(s, n, p, .28);
    p = [p[2]];
    s += .28;
  }
  a = p.at(-1)[0];
  p.push([a, y - 16], [a - 16, y], port(n, 1179, y));
  trace(s, i >= 4 ? 1.15 : 1.43, n, p, i >= 4 ? 1 : 0, 2.65);
}
for (let i = 0; i < 2; i++) {
  let x = 1199 + i * 123,
    s = 49 + 7.9 * i,
    k = 'CH' + (i + 1) + '  ·  ';
  for (let h = 0; h < 2; h++) {
    let m = h ? 1 : -1;
    trace(s + h * 1.27, 1.2, k + (h ? 'B' : 'A'), [[x + m * 7, 1034], [x + m * 7, 1053], [x + m * 10, 1056], [x + m * 10, 1089], [x + m * 27, 1106], [x + m * 27, 1144]], 0, 3.6);
  }
  P(s + 2.58, k + 'VCC', [[x + 21, 1034], [x + 37, 1034], [x + 43, 1028], V(s + 2.96, x + 53, 1028)], .38);
  P(s + 3, k + 'GND', [[x + 43, 1012], V(s + 3.25, x + 53, 1012)], .25);
  P(s + 3.28, k + 'GND', [[x - 21, 1034], V(s + 3.6, x - 38, 1034)], .32);
  P(s + 3.65, k + 'DE / RE', [[x - 7, 974], [x - 7, 961], [x + 7, 961], [x + 7, 974]], .39);
  for (let j = 0; j < 3; j++) {
    let n = ['TXD', 'DIR', 'RXD'][j],
      a = x + (j - 1) * 21,
      b = x + (j - 1) * 30,
      y = 924 - Math.abs(j - 1) * 7;
    let p = j === 1 ? [[x, 961], [x, 924]] : [[a, 974], [a, 933], [b, y + 7]];
    p[p.length - 1] = V(s + 4.35 + j * .99, ...p.at(-1));
    P(s + 4.1 + j * .99, k + n, p, .25);
    trace(s + 4.35 + j * .99, .68, k + n, [p.at(-1), [b, 890], [b - 16, 874], port(n + (i + 1), b - 16, 841, 'top')], 1, 2.65);
  }
  P(s + 7.1, k + 'DI · 偏置', [[x - 21, 958], [x - 34, 958]], .17);
  P(s + 7.29, k + '偏置', [[x - 34, 942], V(s + 7.46, x - 44, 942)], .17);
  P(s + 7.48, k + 'RO · 偏置', [[x + 21, 958], [x + 39, 958]], .17);
  P(s + 7.67, k + '偏置', [[x + 39, 942], V(s + 7.84, x + 49, 942)], .17);
}
// Return a polyline prefix by distance, keeping the tip speed constant through corners.


function section(p, ls, len) {
  let q = [p[0]];
  for (let i = 0; i < ls.length; i++) {
    if (len >= ls[i]) {
      q.push(p[i + 1]);
      len -= ls[i];
    } else {
      q.push(p[i].map((a, j) => mix(a, p[i + 1][j], len / ls[i])));
      break;
    }
  }
  return q;
}

function copper(l) {
  if (!vis[l]) return;
  for (let r of routes) {
    if (r.l !== l || r.s >= oldTime) continue;
    let f = clip((oldTime - r.s) / r.d),
      p = section(r.p, r.ls, r.len * f);
    path(p, '#07131ac0', r.w + 1.5);
    path(p, l ? signal : red, r.w);
    if (f < 1) {
      c.save();
      c.shadowBlur = 11;
      c.shadowColor = mint;
      path(p, mint, r.w + .5);
      c.restore();
    }
  }
}

function markers() {
  for (let [s, x, y] of vias) if (s <= oldTime) via(x, y);
  for (let [n, x, y, a] of ports) {
    if (a === 'top' && oldTime < 48.8 || a !== 'top' && oldTime < 32.5) continue;
    circle(x, y, 3.2, ink, '#99c9ce', 1.5);
    if (a === 'top') txt(n, x + 5, y - 12, 8, '#cedfe2', 'left');else txt(n, x - 7, y - 6, 7.5, '#cedfe2', 'right');
  }
  if (oldTime >= 32.5) txt('SPI', 1179, 507, 9, '#8db6b8', 'center', 650);
  if (oldTime >= 48.8 && seconds < 46) {
    txt('UART  1', 1183, 808, 12, '#8db6b8', 'center', 600);
    txt('UART  2', 1306, 808, 12, '#8db6b8', 'center', 600);
  }
  for (let r of routes) if (oldTime >= r.s && oldTime < r.s + r.d && vis[r.l]) {
    let f = (oldTime - r.s) / r.d,
      p = section(r.p, r.ls, r.len * f).at(-1);
    let z = clip(cam.z, .8, 3.5);
    circle(...p, 12 / z, '#66efcb33', mint, 1.1 / z);
    circle(...p, 3.6 / z, 'white');
    let [x, y] = p;
    path([[x - 16 / z, y], [x - 8 / z, y]], mint, 1 / z);
    path([[x + 16 / z, y], [x + 8 / z, y]], mint, 1 / z);
    path([[x, y - 16 / z], [x, y - 8 / z]], mint, 1 / z);
    path([[x, y + 16 / z], [x, y + 8 / z]], mint, 1 / z);
  }
}
const steps = [[0, '展开四层结构', 'L1   L2   L3   L4', '顶层与底层铺地，中间依次为信号层和分区电源层。'], [8, '收紧板框', '−5.6%  /  高度', '保持板宽与接口横向间距。底部端子、右下安装孔沿底边上移。'], [16, '三极管改贴片', 'Q1 · Q2  /  SOT-23', '将可辨认的两处直插封装换为贴片示例。管脚顺序、额定值与散热待复核。'], [26, '划出光耦隔离区', 'U21 – U24  /  禁铺铜', '黄线区避开系统地和电源覆铜。隔离带内不放过孔，不跨接普通信号。'], [35, '网口与双路 485', 'W5500  /  RS-485', '以太网差分对在顶层引出。两路 485 与对应端子对齐。'], [55, '内层信号布线', 'L2  /  SPI + UART', '用内层承接主控侧信号。扇出及交接点按示例布置，实际网络待核对。'], [65, '三路电源分区', 'L3  /  分区铺铜', '橙红为 12 V，金黄为 5 V，紫色为 3.3 V。电源主干集中在 L3，器件就近换层。'], [84, '双面铺地与复核', 'L1 + L4  /  GND', '两面铺地并用过孔连接，保留光耦隔离区。最后展开四层查看布局。']];
const duration = 104,
  clock = v => '0' + Math.floor(v / 60) + ':' + ('0' + Math.floor(v % 60)).slice(-2);
let t = 0,
  seconds = 0,
  layer = 0,
  collect = false,
  cut = 64,
  boardBottom = 1143,
  focus = 0;
const signal = '#58d6ff',
  violet = '#bb9aff',
  amber = '#ffbd65',
  volts = ['#ff885a', '#ffda61', violet],
  copperColors = ['#a6462f', '#b28528', '#624898'],
  layerNames = ['总览', 'L1  顶层 · GND', 'L2  信号', 'L3  电源', 'L4  底层 · GND', '四层分解'],
  tints = [mint, mint, signal, amber, '#7eaeff', mint];
const wiring = [],
  through = [],
  lands = [];
const throughGnd = [[42, 92], [42, 214], [68, 612], [360, 606], [552, 608], [815, 200], [811, 341], [845, 448], [1079, 418], [1105, 228], [1106, 648], [1106, 832], [1106, 985], [1430, 356], [1430, 474], [1430, 676], [1430, 940], [665, 867], [686, 1096], [124, 287], [336, 274], [1141, 465], [1380, 610], [1240, 625], [350, 220], [350, 560]];
const powerTaps = [[[816, 1084], [784, 920], [694, 720]], [[885, 1084], [881, 931], [921, 789], [985, 875]], [[1061, 1084], [1078, 885], [1220, 377], [1220, 401], [1220, 425], [1264, 488], [1252, 964], [1375, 964], [181, 265], [348, 535], [307, 305], [69, 415]]];
const rails = [[[657, 1131], [657, 680], [690, 647], [809, 647], [839, 677], [839, 1131]], [[854, 1131], [854, 677], [884, 647], [985, 647], [1015, 677], [1015, 1131]], [[14, 76], [1452, 76], [1452, 1131], [1030, 1131], [1030, 671], [991, 632], [14, 632]]];
const split = [[1, 641, 642, 502], [960, 421, 91, 92], [831, 92, 84, 112], [1185, 76, 201, 171]];
const remap = y => y > 800 ? y - cut : y;

function wire(n, p, l = 1, w = 2.8, s = 0, d = 0) {
  const ls = p.slice(1).map(([x, y], i) => Math.hypot(x - p[i][0], y - p[i][1]));
  wiring.push({
    n,
    p,
    l,
    w,
    s,
    d,
    ls,
    len: ls.reduce((a, b) => a + b, 0)
  });
}
for (let i = 0; i < 6; i++) {
  const x = 620 - i * 7,
    y = 361 + i * 11,
    ty = 526 + i * 12;
  wire(['SCSn', 'SCLK', 'MISO', 'MOSI', 'INTn', 'RSTn'][i], [[367, y], [x, y], [x + ty - y, ty], [1179, ty]], 2, 3.5, 55 + i * .71, .77);
}
for (let i = 0; i < 6; i++) {
  let n = 5 - i,
    x = 1183 + Math.floor(n / 3) * 123 + (n % 3 - 1) * 30,
    y = 450 + 10 * i,
    k = 596 + 7 * i,
    b = 611 - i * 8;
  wire(['TXD', 'DIR', 'RXD'][n % 3] + (1 + Math.floor(n / 3)), [[367, y], [b, y], [b + k - y, k], [x - 80, k], [x, k + 80], [x, 777]], 2, 3.4, 59.8 + i * .72, .82);
}
for (let i = 0; i < 12; i++) {
  let x = 123 + i * 14;
  wire('GPIO', [[x, 298], [x, 246 - i * 4], [x + 22, 224 - i * 4], [465 + i * 21, 224 - i * 4]], 1, 2.2);
}
for (let i = 0; i < 8; i++) {
  let x = 154 + i * 17;
  wire('IO', [[x, 533], [x, 570 - i * 5], [x + 28, 598 - i * 5], [386 + i * 22, 598 - i * 5]], 1, 2.3);
}
const pass = (x, y, n = '', v = false, s = 1) => {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  passive(n, v);
  c.restore();
};

function at(x, y, fn) {
  c.save();
  c.translate(x, y);
  fn();
  c.restore();
}

function recordHole(x, y, r) {
  let m = c.getTransform();
  through.push([m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f, r]);
}

function recordPad(x, y, w, h) {
  let m = c.getTransform();
  lands.push([m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f, Math.abs(m.a * w) + Math.abs(m.c * h), Math.abs(m.b * w) + Math.abs(m.d * h)]);
}

function chips() {
  for (let [x, count, n] of [[145, 5, 'J19'], [320, 5, 'J18'], [495, 5, 'J17'], [668, 2, 'RESET'], [755, 2, 'TX']]) {
    let width = 26 * count + 26;
    box(x, 98, width, 94, 2, '#172d32', silk, 1.6);
    for (let i = 0; i < count; i++) {
      let a = x + 26 + i * 26;
      box(a - 7, 110, 14, 46, 1, '#506163', '#bfd5ce', 1);
      hole(a, 175, 8, i === 0);
    }
    txt(n, x + width / 2, 86, 12);
  }
  for (let [x, y, n, m] of [[430, 317, 5, 1], [422, 413, 5, 2], [625, 298, 5, 2], [616, 396, 1, 3]]) {
    box(x - 16, y - 16, (n - 1) * 27 + 32, (m - 1) * 27 + 32, 2, '#15292a', silk, 1.4);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) hole(x + i * 27, y + j * 27, 8, i + j === 0);
  }
  at(210, 414, () => {
    for (let i = -16; i <= 16; i++) for (let a of [-1, 1]) {
      pad(a * 111, i * 5.6, 18, 3.3);
      pad(i * 5.6, a * 111, 3.3, 18);
    }
    part(0, 0, 201, 201);
    circle(-82, -82, 6, '#768c93');
    txt('MCU', 0, -8, 32, 'white', 'center', 600);
    txt('U1', 0, 25, 16);
  });
  for (let j = 0; j < 6; j++) for (let x of [55, 354]) pass(x, 300 + j * 43, 'C' + (j + 2 + (x > 100 ? 6 : 0)), false, 1.3);
  for (let x of [114, 185, 246, 295]) pass(x, 261, '', true, 1.3);
  for (let x of [192, 241]) pass(x, 569, '', true, 1.2);
  box(971, 99, 123, 106, 3, '#18363b', silk, 1.5);
  hole(1006, 152, 14);
  hole(1060, 152, 14, true);
  txt('IN', 1033, 119, 12);
  for (let j = 0; j < 3; j++) {
    pass(946 + j * 53, 280 + j * 24, 'D' + (j + 3), false, 1.9);
    pass(896, 250 + 32 * j, '', true, 1.3);
  }
  for (let j = 0; j < 5; j++) {
    pass(898, 440 + 24 * j, '', false, 1.3);
    pass(1082, 408 + 29 * j, '', true, 1.3);
  }
  opto(872, 147, 'U8', false);
  opto(1004, 467, 'U7', false);
  transistor(876, 391, 'Q2', 16.6);
  transistor(998, 576, 'Q1', 19.2);
  txt('TestBoard  V5', 510, 505, 22, '#c7dfd6', 'center', 600);
  txt('4 LAYER   /   LAYOUT STUDY', 509, 526, 10, '#93b8b4');
}

function transistor(x, y, n, start) {
  let p = ease((seconds - start) / 2.3);
  at(x, y, () => {
    if (p < 1) {
      c.save();
      c.globalAlpha *= 1 - p;
      circle(0, 0, 29, '#13282a', silk, 2);
      for (let a of [-16, 0, 16]) hole(0, a, 6.3);
      c.restore();
    }
    if (p > 0) {
      c.save();
      c.globalAlpha *= p;
      pad(-15, -11, 11, 10);
      pad(-15, 11, 11, 10);
      pad(15, 0, 11, 10);
      part(0, 0, 22, 34);
      txt(n, 0, 0, 9, 'white');
      c.restore();
    }
    if (seconds >= 16 && seconds < 26) {
      corners(-35, -35, 70, 70, 12, p == 1 ? mint : amber, 2);
      txt(p < .5 ? n + '  THT' : n + '  SOT-23', 0, 47, 12, p < .5 ? amber : mint, 'center', 600);
    } else txt(n, 35, 0, 12, silk, 'left');
  });
}

function opto(x, y, n, iso = true) {
  for (let a of [-1, 1]) for (let b of [-1, 1]) hole(x + a * 14, y + b * 38, 7.7, a < 0 && b < 0);
  part(x, y, 55, 57);
  circle(x - 18, y - 19, 3.5, '#b2c2c6');
  txt(n, x, y, 12, '#e4efed', 'center', 600);
  if (iso) {
    txt('ISO', x, y + 15, 8, '#adbaba');
    path([[x - 14, y + 46], [x - 14, y + 54], [x - 25, y + 65]], red, 2.8);
  }
}

function isolated() {
  for (let i = 0; i < 4; i++) {
    let x = 77 + i * 159,
      y = 746 - cut * .48;
    opto(x, y, 'U' + (21 + i));
    pass(x + 51, y - 23, '', false, 1.22);
    pass(x + 51, y, '', false, 1.22);
    pass(x + 51, y + 23, '', false, 1.22);
    at(x - 51, y, () => {
      pad(0, -18, 16, 12);
      pad(0, 18, 16, 12);
      part(0, 0, 23, 26);
      txt('D' + (i + 21), 0, 0, 9);
    });
  }
  for (let i = 0; i < 8; i++) {
    let x = 38 + 74 * i,
      a = 822 - cut * .55,
      b = 1043 - cut;
    box(x - 26, a - 12, 52, b - a + 24, 2, null, '#bcbd99', 1.7);
    hole(x, a, 10);
    hole(x, b, 10);
    box(x - 22, a + 25, 44, b - a - 50, 2, '#282831', '#867b6b');
    at(x, (a + b) / 2, () => {
      c.rotate(-Math.PI / 2);
      txt('R' + (76 + i), 0, 0, 13);
    });
  }
  let y = 1147 - cut;
  box(9, y - 45, 277, 92, 2, null, silk, 1.8);
  for (let x = 35; x <= 255; x += 55) hole(x, y, 13);
  txt('ISOLATED I/O', 454, y, 19, '#f7c780', 'center', 600);
}

function supplies() {
  at(0, -cut, () => {
    for (let [x, n, p] of [[789, '12 V', 1], [912, '5 V', -1], [1034, '3.3 V', 1]]) {
      box(x - 56, 1086, 112, 110, 2, null, silk, 1.5);
      box(x - 51, 1091, 102, 28, 1, '#223a40', silk, 1);
      for (let m of [-1, 1]) {
        hole(x + 27 * m, 1148, 14, m < 0);
        txt(m === p ? '+' : '−', x + 27 * m, 1105, 16);
      }
      txt(n, x, 1180, 13, '#e0ece9', 'center', 600);
    }
    for (let i = 0; i < 2; i++) {
      let x = 752 + 164 * i;
      circle(x, 988, 48, '#183137', silk, 1.4);
      pad(x - 35, 988, 22, 20);
      pad(x + 35, 988, 22, 20);
      circle(x, 988, 27, '#344453', '#abbaad', 2);
      path([[x - 17, 988], [x + 17, 988]], '#b5bec1', 2);
      txt('C' + (22 + i * 5), x, 1048, 12);
    }
    for (let i = 0; i < 3; i++) {
      pad(1006, 947 + i * 25, 22, 15);
      pass(1026, 772 + i * 37, '', false, 1.35);
      pass(1070, 772 + i * 37, '', false, 1.35);
    }
    pad(1078, 971, 26, 54);
    part(1043, 972, 54, 75);
    txt('U3', 1043, 961, 13);
    txt('LDO', 1043, 980, 10);
  });
  let y = 821 - cut * .75;
  pad(747, y + 22, 107, 84);
  for (let j = 0; j < 5; j++) pad(705 + j * 21, y - 61, 13, 40);
  part(747, y, 115, 82);
  txt('U4', 747, y - 11, 17);
  txt('DC / DC', 747, y + 13, 14);
  box(846, y - 74, 134, 139, 3, '#172729', silk, 1.6);
  pad(913, y - 60, 57, 24);
  pad(913, y + 52, 57, 24);
  for (let j = 0; j < 4; j++) circle(913, y, 43 - j * 7, null, '#b88956', 4);
  txt('L2', 913, y, 12);
  for (let i = 0; i < 3; i++) pass(737 + i * 37, 881 - cut * .5, '', true, 1.3);
  txt('POWER', 1085, 662, 15, silk, 'right');
}

function components() {
  chips();
  isolated();
  supplies();
  ethernet();
  at(0, -cut, serial);
}

function drill(x, y) {
  circle(x, y, 25, '#0a1a21', '#66797d', 1);
  circle(x, y, 18, '#060c11', '#dbbf80', 3.2);
}

function initialize() {
  through.length = lands.length = cache.length = 0;
  c.save();
  c.resetTransform();
  c.globalAlpha = 0;
  cut = 64;
  seconds = 104;
  oldTime = 72;
  collect = true;
  components();
  collect = false;
  c.restore();
  for (const [s, x, y] of vias) through.push([x, remap(y), 4]);
  for (const [n, x, y] of ports) through.push([x, remap(y), 4.2]);
  for (let a of wiring) if (a.l === 2) through.push([...a.p[0], 4]);
  for (let r of routes) if (r.n.includes("GND")) {
    let [x, y] = r.p.at(-1);
    if (!throughGnd.some(([a, b]) => x === a && remap(y) === b)) throughGnd.push([x, remap(y)]);
  }
  for (let a of throughGnd) through.push([...a, 4.4]);
  for (let group of powerTaps) for (let [x, y] of group) if (!through.some(p => p[0] === x && p[1] === y)) through.push([x, y, 4.5]);
  ready = true;
}
const cn = 'Noto Sans CJK SC,Microsoft YaHei,sans-serif',
  base = '#0e222b';
const atNow = () => steps.findLastIndex(q => q[0] <= t);

function oldPhase(q) {
  let points = [[0, 0], [34.9, 5], [38.8, 12], [42.6, 23], [46.3, 43], [47, 43.8], [50.8, 49], [54.85, 65], [55, 72]];
  for (let i = 1; i < points.length; i++) if (q <= points[i][0]) return mix(points[i - 1][1], points[i][1], clip((q - points[i - 1][0]) / (points[i][0] - points[i - 1][0])));
  return 72;
}

function activeLayer() {
  return layer || (t < 7.4 || t >= 94 && t < 100 ? 5 : t >= 55 && t < 65 ? 2 : t >= 65 && t < 84 ? 3 : t >= 89 && t < 94 ? 4 : t >= 84 && t < 89 ? 1 : 0);
}

function subtitle() {
  const l = activeLayer();
  if (layer || l === 5) return layerNames[l];
  if (t >= 46.8 && oldTime < 49) return 'RS-485   /   收发器对齐';
  if (t >= 35 && t < 55) {
    let r = routes.findLast(q => q.s <= oldTime);
    return r ? r.n : 'U27 · W5500';
  }
  if (l === 2) return 'L2  /  ' + (wiring.findLast(q => q.l === 2 && q.s <= t)?.n || 'SPI');
  if (l === 3) return t < 70 ? 'L3  /  12 V' : t < 75 ? 'L3  /  5 V' : t < 80 ? 'L3  /  3.3 V' : 'L3  /  三路电源';
  if (l) return layerNames[l];
  return t >= 100 ? '四层板 · 布局总览' : steps[atNow()][2];
}

function poly(p, f, line, w = 2) {
  c.beginPath();
  for (let i = 0; i < p.length; i++) i ? c.lineTo(...p[i]) : c.moveTo(...p[i]);
  c.closePath();
  c.fillStyle = f;
  c.fill();
  if (line) {
    c.strokeStyle = line;
    c.lineWidth = w;
    c.stroke();
  }
}

function hatch(x, y, w, h, alpha = 1) {
  c.save();
  c.globalAlpha *= alpha;
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  box(x, y, w, h, 0, '#251f1c');
  for (let j = -h; j < w; j += 17) path([[x + j, y + h], [x + j + h, y]], '#775633', 1.55);
  c.restore();
  c.save();
  c.globalAlpha *= alpha;
  c.setLineDash([9, 5]);
  box(x + 2, y + 2, w - 4, h - 4, 1, null, amber, 1.6);
  c.restore();
}

function flag(x, y, label, col = mint, sz = 18) {
  c.save();
  c.font = '700 ' + sz + 'px ' + cn;
  let w = c.measureText(label).width + sz * 1.7;
  box(x - w / 2, y - sz, w, sz * 2, sz * .34, '#081720f7', col, 1.4);
  txt(label, x, y, sz, col, 'center', 700, cn);
  c.restore();
}

function windows(l) {
  for (let [x, y, w, h] of split) {
    if (y === 641) h = boardBottom - y;
    box(x, y, w, h, 0, base);
    if (x === 1) {
      hatch(x, y, w, h, .48);
      hatch(7, 700, w - 15, 55);
      if (l !== 0 && l !== 1) flag(320, 857, '光耦隔离区  ·  禁铺铜', amber, 26);
    } else if (x !== 1185) hatch(x, y, w, h, .7);
  }
  for (let [x, y] of [[742, 410], [1425, 108], [1425, 1164 - cut]]) circle(x, y, 33, base);
}

function grounds(l) {
  let p = clip((seconds - (l === 1 ? 84 : 89)) / 3.5);
  if (!p) return;
  c.save();
  c.beginPath();
  c.rect(12, 74, 1442, (boardBottom - 86) * p);
  c.clip();
  let tone = l === 1 ? '#125448' : '#153b68';
  box(13, 75, 1440, boardBottom - 88, 6, tone, l === 1 ? '#48b69b' : '#639ae6', 2);
  if (l === 1) {
    for (let [x, y, w, h] of lands) box(x - w / 2 - 2, y - h / 2 - 2, w + 4, h + 4, 2, base);
    for (let r of wiring) if (r.l === 1) path(r.p, base, r.w + 4);
    for (let r of routes) if (r.l === 0) path(r.p.map(([x, y]) => [x, remap(y)]), base, r.w + 3.8);
  }
  for (let [x, y, r] of through) if (!throughGnd.some(([a, b]) => x === a && y === b)) circle(x, y, r + 3.5, base);
  c.restore();
  if (p < 1) path([[14, 74 + (boardBottom - 86) * p], [1452, 74 + (boardBottom - 86) * p]], tints[l], 2);
}

function pours() {
  for (let i = 0; i < 3; i++) {
    let p = ease((seconds - 65 - i * 5) / 4.2);
    if (!p) continue;
    c.save();
    let y0 = i === 2 ? 74 : 644;
    c.beginPath();
    c.rect(12, 1133 - p * (1133 - y0), 1443, 1140);
    c.clip();
    poly(rails[i], copperColors[i], volts[i], 2.6);
    c.restore();
  }
  for (let [x, y, r] of through) if (!powerTaps.flat().some(a => a[0] === x && a[1] === y)) circle(x, y, r + 4, base);
}

function planeLabels() {
  for (let [i, group] of powerTaps.entries()) {
    let p = ease((seconds - 65 - i * 5) / 4.2);
    if (!p) continue;
    for (let [x, y] of group) {
      if (y < 1133 - p * (i === 2 ? 1059 : 489)) continue;
      circle(x, y, 10, volts[i]);
      circle(x, y, 4, ink);
      circle(x, y, 16, null, volts[i], 1.6);
    }
    if (p > .26) flag([749, 934, 1244][i], [1001, 1001, 733][i], ['12 V', '5 V', '3.3 V'][i], volts[i], i === 2 ? 39 : 28);
  }
  if (seconds >= 79) flag(440, 375, '3.3 V  /  MCU', volts[2], 32);
}

function signals(l) {
  for (let a of wiring) {
    if (a.l !== l || a.s > seconds) continue;
    let f = a.d ? clip((seconds - a.s) / a.d) : 1;
    let p = f === 1 ? a.p : section(a.p, a.ls, a.len * f);
    path(p, '#07161f', a.w + 2);
    path(p, f < 1 ? '#b7ffef' : l === 1 ? red : signal, a.w);
    via(...p[0]);
    if (f === 1) via(...p.at(-1));else {
      circle(...p.at(-1), 13, mint + '38', mint, 2.2);
      circle(...p.at(-1), 5, 'white');
    }
  }
}

function right(l) {
  for (let low of [false, true]) {
    c.save();
    if (low) c.translate(0, -cut);
    c.beginPath();
    c.rect(1120, low ? 725 : 63, 342, low ? 480 : 580);
    c.clip();
    if (l === 0 || l === 2) copper(1);
    if (l === 0 || l === 1) copper(0);
    markers();
    c.restore();
  }
}

function renderPCB(l, stack = false) {
  box(0, 62, 1466, boardBottom - 62, 11, base, '#84b5bb', 2.4);
  if (l === 1 || !l) grounds(1);
  if (l === 4) grounds(4);
  if (l === 3) pours();
  if (seconds >= 26) windows(l);
  if (l === 2 || l === 0) signals(2);
  if (l === 1 || l === 0) signals(1);
  if (l < 3) right(l);
  if (l === 1 || l === 0) components();else {
    for (let [x, y, r] of through) if (r >= 5 || l !== 2 || seconds >= 64.8) {
      circle(x, y, r, '#b5a270');
      circle(x, y, r * .59, ink);
    }
    if (l === 3) planeLabels();
    if (l === 2) {
      flag(488, 315, 'SPI  /  W5500', signal, 22);
      if (seconds > 59.6) flag(918, 720, 'UART 1  +  UART 2', signal, 21);
    }
    if (l === 4) flag(738, 344, 'L4    GND', tints[4], 36);
  }
  if (seconds >= 84 && l !== 2 && l !== 3) for (let [x, y] of throughGnd) {
    if (y - 74 < 1060 * clip((seconds - (l === 4 ? 89 : 84)) / 3.5)) {
      circle(x, y, 5.6, '#091720', mint, 2);
      circle(x, y, 2, gold);
    }
  }
  for (let [x, y] of [[742, 410], [1425, 108], [1425, 1164 - cut]]) drill(x, y);
  if (seconds >= 26 && l <= 1) {
    flag(441, 1080, 'ISO   /   禁铺铜', amber, 17);
    if (seconds < 35) flag(326, 625, 'U21 – U24   ·   光耦隔离', amber, 19);
  }
  if (seconds >= 8 && seconds < 16) {
    c.save();
    c.setLineDash([10, 7]);
    path([[0, 1207], [1466, 1207]], amber, 3);
    c.restore();
    flag(733, 601, '板框高度  −' + (cut / 1145 * 100).toFixed(1) + '%', mint, 28);
  }
  if (!stack && seconds >= 84 && l === 1) flag(590, 598, 'L1   /   GND', mint, 20);
}

function bounds(i) {
  const items = [[733, 604, 1540, 1150], [733, 637, 1540, 1215], [1286, 338, 382, 590], [1274, 931, 344, 458], [315, 860, 740, 641], [936, 469, 366, 435], [1047, 886, 884, 600]];
  return fitBox(...(items[i] || items[1]));
}

function fitBox(x, y, w, h) {
  let wide = W > H,
    pad = air || videoMode ? 0 : wide ? 122 : 103;
  let z = Math.max(.01, Math.min(W * (wide ? .92 : .89) / w, Math.max(50, H - pad) * .94 / h));
  return {
    x,
    y,
    z
  };
}

function camera() {
  if (manual) return manual;
  if (mode) return bounds(mode);
  if (layer || ref) return bounds(ref ? 1 : 0);
  const f = [733, 604, 1540, 1150],
    k = [[0, 733, 635, 1570, 1230], [14.5, 733, 635, 1570, 1230], [16.5, 942, 478, 372, 410], [24.6, 942, 478, 372, 410], [26.5, 322, 818, 745, 600], [33.6, 322, 818, 745, 600], [35.2, 1283, 340, 395, 588], [38.2, 1283, 340, 395, 588], [39.1, 1292, 363, 245, 316], [42.4, 1292, 363, 245, 316], [43.25, 1288, 405, 341, 508], [43.68, 1288, 405, 341, 508], [44, 1288, 365, 370, 575], [46.15, 1288, 365, 370, 575], [47, 1278, 946, 348, 488], [50.6, 1278, 946, 348, 488], [51.2, 1202, 929, 207, 420], [52.5, 1202, 929, 207, 420], [53.2, 1322, 929, 207, 420], [54.35, 1322, 929, 207, 420], [55.4, 765, 485, 1020, 762], [59.4, 765, 485, 1020, 762], [60.5, 843, 590, 1130, 688], [64.3, 843, 590, 1130, 688], [65.5, 823, 880, 592, 634], [69.9, 823, 880, 592, 634], [71.6, 895, 888, 639, 640], [74.4, 895, 888, 639, 640], [76.8, 1051, 778, 940, 927], [79.3, ...f], [83.9, ...f], [88, ...f], [90, ...f], [93.9, ...f], [104, ...f]];
  let i = Math.max(0, k.findLastIndex(v => v[0] <= t)),
    a = k[i],
    b = k[i + 1] || a,
    u = ease((t - a[0]) / (b[0] - a[0] || 1));
  let shot = fitBox(...a.slice(1).map((x, j) => mix(x, b[j + 1], u)));
  if (t >= 35 && t < 55) {
    for (let r of routes) if (oldTime >= r.s && oldTime < r.s + r.d) {
      for (let [x, y] of r.p) shot.z = Math.min(shot.z, .42 * W / (Math.abs(x - shot.x) || 1), .41 * (H - (videoMode || air ? 0 : 104)) / (Math.abs(remap(y) - shot.y) || 1));
    }
  }
  return shot;
}
const cache = [];

function exploded() {
  const ratio = W / H,
    pad = air || videoMode ? 0 : 110;
  let usable = H - pad,
    ww = Math.min(W * .79, usable * 1.27),
    gap = Math.min(usable * .214, ww * .46),
    height = Math.min(usable * .29, ww * .36);
  let off = layer === 5 ? 1 : t < 7.4 ? 1 - .16 * ease((t - 5) / 2) : .7 + .3 * ease((t - 94) / 1.2);
  gap *= off;
  let left = (W - ww) / 2,
    top = (H - gap * 3 - height) / 2;
  for (let i = 3; i >= 0; i--) {
    let j = i + 1,
      x = left,
      y = top + gap * i;
    c.save();
    c.translate(x + ww * .18, y);
    c.transform(.82 * ww / 1466, .08 * height / 1466, -.18 * ww / 1081, .92 * height / 1081, 0, 0);
    c.translate(0, -62);
    box(0, 80, 1466, 1081, 10, '#05070d', tints[j], 6);
    if (!cache[j]) {
      let dest = videoMode ? makeCanvas(1468, 1146) : document.createElement('canvas');
      dest.width = 1468;
      dest.height = 1146;
      let prev = c;
      c = dest.getContext('2d');
      c.lineJoin = 'round';
      c.lineCap = 'round';
      renderPCB(j, true);
      c = prev;
      cache[j] = dest;
    }
    c.drawImage(cache[j], 0, 0);
    c.restore();
    let size = Math.max(12, Math.min(19, ww * .038));
    flag(x + ww * .15, y + height * .49, layerNames[j], tints[j], size);
  }
}

function renderScene() {
  if (!ready) return;
  let l = ref ? 0 : activeLayer();
  seconds = ref ? 0 : layer || l === 5 ? 104 : t;
  oldTime = oldPhase(seconds);
  cut = 64 * ease((seconds - 8.5) / 4.6);
  boardBottom = 1207 - cut;
  cam = camera();
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, W, H);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  if (l === 5 && !mode && !ref && !manual) {
    exploded();
    return;
  }
  c.save();
  c.translate(W / 2, H / 2);
  c.scale(cam.z, cam.z);
  c.translate(-cam.x, -cam.y);
  renderPCB(l === 5 ? 0 : l);
  c.restore();
}
const cues = [[0, '这次把测试板改为四层，先看各层分工。'], [4, '两面铺地，中间走信号和电源。'], [8, '保持宽度不变，把底部端子整体上移。'], [12, '可见板框的高度，缩短约百分之五点六。'], [16, '这里能看清两颗三极管，先换上贴片封装。'], [21, '三只焊盘的位置，要根据实际型号复核。'], [26, '这四颗光耦跨在隔离带上。'], [30, '黄色斜线区，四层都要避开公共铺铜。'], [35, '网口朝向不变，旋转芯片，缩短差分线。'], [39, '发送和接收各走一对，留在顶层。'], [43, '把晶振和去耦电容移到芯片旁边。'], [47, '右下两路收发器，各自对准一组端子。'], [51, '总线向下引出，控制信号朝上走。'], [55, '现在切到第二层，先从主控引出网口信号。'], [60, '再把两路串口信号引到右下方。'], [65, '第三层专门供电。先从输入端铺十二伏。'], [70, '中间是五伏铜区，连接降压输出和稳压输入。'], [75, '三点三伏沿右侧向上，覆盖主控和通信区。'], [80, '三块铜皮之间留空，不能相互连通。'], [84, '切回顶层，地铜绕开焊盘和隔离区。'], [89, '底层同样铺地，隔离带内不打接地过孔。'], [94, '最后把四层展开，逐层检查避让范围。'], [99, '这是布局模拟，制板前还要核对网表和间距。']];

function createVideoRenderer(factory, speed = 1) {
  makeCanvas = factory;
  videoMode = true;
  const out = makeCanvas(1080, 1920),
    o = out.getContext('2d'),
    quick = speed === 2;
  W = 540;
  H = 714;
  dpr = 2;
  canvas = makeCanvas(W * 2, H * 2);
  c = canvas.getContext('2d');
  initialize();
  function video(time) {
    t = time;
    renderScene();
    let old = c;
    c = o;
    c.setTransform(2, 0, 0, 2, 0, 0);
    box(0, 0, 540, 960, 0, '#091117');
    c.drawImage(canvas, 0, 111, W, H);
    box(0, 0, 540, 108, 0, '#121e28');
    txt('TestBoard V5    /    4L', 25, 28, 15, mint, 'left', 600);
    let i = atNow();
    txt('0' + (i + 1) + '  /  08', 511, 28, 15, '#b3c7d6', 'right', 600);
    txt(steps[i][1], 26, 71, 28, 'white', 'left', 700, cn);
    txt(quick ? '2× 快放' : '布线模拟', 511, 71, 16, '#93b7cd', 'right', 500, cn);
    box(0, 824, 540, 136, 0, '#131f29');
    box(0, 824, 540 * t / duration, 3, 0, mint);
    txt(subtitle(), 270, 854, 19, tints[activeLayer()], 'center', 700, cn);
    let line = cues.findLast(k => k[0] <= t)[1],
      a = [line];
    if (line.length > 21) {
      let k = line.indexOf('，');
      k = k < 6 || k > 19 ? 14 : k + 1;
      a = [line.slice(0, k), line.slice(k)];
    }
    a.forEach((v, j) => txt(v, 270, 897 - (a.length - 1) * 14 + j * 29, 20, '#f0f4fb', 'center', 500, cn));
    txt('模拟回放    ·    未验证 DRC', 270, 941, 12, '#93a8b8', 'center', 500, cn);
    c = old;
    return out;
  }
  return video;
}
if (typeof module !== 'undefined') module.exports = {
  createVideoRenderer,
  duration,
  steps,
  cues,
  rails,
  powerTaps,
  throughGnd,
  wiring,
  ports,
  remap,
  routes
};
