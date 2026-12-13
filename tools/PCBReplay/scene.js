'use strict';

const steps = [
  [0, '定位待布线区域', 'TestBoard–V5', '保留板边接口与安装孔。右上为 W5500 网口，右下为两路独立的 RS-485。'],
  [5, '调整网口布局', 'U27  /  X2', '旋转 U27，使收发引脚朝向网口，晶振靠近 XI、XO，沿芯片边缘排布阻容。'],
  [12, '以太网差分对', 'TX±  /  RX±', '从芯片向网口逐对引出，顶层走线不换层。网口孔序及匹配网络按示例处理。'],
  [23, '时钟与外围电路', 'XI  /  XO', '晶振靠近相邻引脚，缩短连线，旁路电容就近接入，指示灯线避开差分对。'],
  [33, 'SPI 与控制信号', 'SPI  /  CTRL', '顶层扇出 SPI，底层引出中断和复位。左端交接点待按主控网表续接。'],
  [43, '对齐双路收发器', 'RS-485  /  CH1 + CH2', '两颗收发器分别对齐下方端子。逻辑侧朝上，A、B 朝下，预留终端电阻位置。'],
  [49, '布设两路 RS-485', 'CH1  /  CH2', '两路按相同顺序走线，A、B 并行引向端子。仅在总线端点按需装配 RT。'],
  [65, '检查布线结果', '布线回顾', '检查两组局部走线和器件间距。可切换视图、图层或原图对照。示意方案未做 DRC。']
];
const duration = 72,
  clock = v => '0' + Math.floor(v / 60) + ':' + ('0' + Math.floor(v % 60)).slice(-2);
let t = 0,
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
  photo = null,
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

function prep() {
  if (!photo) {
    makeExample();
    ready = true;
    return;
  }
  bg.width = 1467;
  bg.height = 1146;
  let b = bg.getContext('2d');
  b.drawImage(photo, 0, -62);
  let a = b.getImageData(0, 0, bg.width, bg.height),
    u = a.data;
  for (let i = 0; i < u.length; i += 4) {
    let [r, g, b] = [u[i], u[i + 1], u[i + 2]],
      R = r / 255,
      G = g / 255,
      B = b / 255,
      y = Math.min(R, G * 1.2),
      gr = Math.max(0, G - R),
      v = Math.max(0, R - y),
      p = Math.max(0, B - G - R * .4);
    u[i] = 8 + 11 * p + 215 * y + 182 * v + 119 * gr;
    u[i + 1] = 18 + 37 * p + 200 * y + 63 * v + 202 * gr;
    u[i + 2] = 24 + 49 * p + 142 * y + 48 * v + 195 * gr;
  }
  b.putImageData(a, 0, 0);
  ready = true;
}

function hole(x, y, r, sq = false) {
  if (!vis[2]) return;
  if (sq) box(x - r, y - r, 2 * r, 2 * r, 1.2, gold, '#ffe9b5', .7);else circle(x, y, r, gold, '#ffe9b5', .7);
  circle(x, y, r * .55, ink, '#99591f', .7);
}

function via(x, y) {
  if (vis[2]) circle(x, y, 3.1, '#09191c', '#eaba6e', 1.6);
}

function pad(x, y, w, h) {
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
  let p = ease((t - start) / 2.25),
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
// Coordinates in source image pixels. Time in seconds. Layer 0 = top, 1 = bottom.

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
    if (r.l !== l || r.s >= t) continue;
    let f = clip((t - r.s) / r.d),
      p = section(r.p, r.ls, r.len * f);
    path(p, '#07131ac0', r.w + 1.5);
    path(p, l ? blue : red, r.w);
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
  for (let [s, x, y] of vias) if (s <= t) via(x, y);
  for (let [n, x, y, a] of ports) {
    if (a === 'top' && t < 48.8 || a !== 'top' && t < 32.5) continue;
    circle(x, y, 3.2, ink, '#99c9ce', 1.5);
    if (a === 'top') txt(n, x, y - 12, 8.5, '#c1dbe1');else txt(n, x - 9, y, 8.5, '#c1dbe1', 'right');
  }
  if (t >= 32.5) txt('MCU  /  SPI', 1179, 507, 9, '#8db6b8', 'center', 650);
  if (t >= 48.8) {
    txt('UART  1', 1183, 808, 12, '#8db6b8', 'center', 600);
    txt('UART  2', 1306, 808, 12, '#8db6b8', 'center', 600);
  }
  for (let r of routes) if (t >= r.s && t < r.s + r.d && vis[r.l]) {
    let f = (t - r.s) / r.d,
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

function drawBoard() {
  if (ref && photo) {
    c.drawImage(photo, 0, 62, 1467, 1146, 0, 62, 1467, 1146);
    return;
  }
  box(0, 62, 1466, 1145, 3, board, '#648284', 2);
  c.save();
  c.globalAlpha = mix(.95, .37, ease((cam.z / bounds(1).z - 1) / .8));
  c.drawImage(bg, 0, 0, 1126, 1146, 0, 62, 1126, 1146);
  c.restore();
  for (let x = 1136; x < 1460; x += 12) for (let y = 72; y < 1204; y += 12) {
    c.fillStyle = '#98d5d916';
    c.fillRect(x, y, .85, .85);
  }
  path([[1126, 63], [1126, 1206]], '#336065', .9);
  for (let y of [108, 1164]) {
    circle(1425, y, 24, '#102126', '#557374', 1.6);
    circle(1425, y, 18, ink, '#dac58b', 3);
    circle(1425, y, 14, ink, '#384746', 1);
  }
  copper(1);
  copper(0);
  ethernet();
  serial();
  markers();
  path([[0, 62], [1466, 62], [1466, 1207], [0, 1207]], '#839ea2', 1.7);
}

function bounds(n) {
  let m = W < 600 ? 14 : 32,
    h = H < 430 ? 40 : 68,
    k = H < 430 ? 40 : 58;
  if (videoMode) {
    h = 76;
    k = 96;
  }
  let a = [[0, 0, 0, 0], [-8, 50, 1478, 1220], [1106, 51, 1483, 617], [1106, 780, 1483, 1216], [1130, 232, 1432, 514], [1120, 284, 1444, 609], [1118, 788, 1420, 1212], [1121, 62, 1468, 1207]][n];
  let [x, y, r, b] = a,
    z = Math.min((W - 2 * m) / (r - x), Math.max(50, H - h - k) / (b - y));
  return {
    x: (x + r) / 2,
    y: (y + b) / 2 - (h - k) / 2 / z,
    z
  };
}

function camera() {
  if (manual) return manual;
  if (mode) return bounds(mode);
  let a = bounds(1);
  for (let [s, d, i] of [[3.7, 1.9, 2], [10.6, 1.5, 4], [22.3, 1.3, 5], [28.85, 1.05, 2], [32.65, .95, 5], [42.25, 1.65, 3], [48, 1, 6], [65, 1.9, 2], [67.7, 1.7, 1]]) {
    if (t <= s) break;
    let f = ease((t - s) / d),
      b = bounds(i);
    a = {
      x: mix(a.x, b.x, f),
      y: mix(a.y, b.y, f),
      z: Math.exp(mix(Math.log(a.z), Math.log(b.z), f))
    };
  }
  return a;
}

function toScreen(x, y) {
  return [W / 2 + (x - cam.x) * cam.z, H / 2 + (y - cam.y) * cam.z];
}

function tag(x, y, w, h, s, idx) {
  let [a, b] = toScreen(x, y);
  w *= cam.z;
  h *= cam.z;
  c.save();
  corners(a, b, w, h, Math.min(17, w / 4), mint, 2);
  c.setLineDash([4, 4]);
  box(a, b, w, h, 1, '#68ffda08', '#67efbd88', 1);
  c.restore();
  let f = W < 610 ? 12 : 15,
    sw = f * 8.9,
    sh = f * 2.35,
    Y = b + h * (idx == 1 ? .51 : .42),
    X = a + w + 35,
    inside = X + sw > W - 10;
  if (inside) {
    X = a - 20 - sw;
  }
  if (X < 4) {
    X = 8;
    Y = idx == 1 ? b + h + 18 : b - 19;
  } else path(inside ? [[a, Y], [X + sw, Y]] : [[a + w, Y], [X, Y]], mint, 1.45);
  circle(inside ? a : a + w, Y, 3, mint);
  box(X, Y - sh / 2, sw, sh, 5, '#102b2b', mint, 1);
  txt(s, X + sw / 2, Y, f, mint, 'center', 650, 'Arial, Noto Sans CJK SC, sans-serif');
}

function renderScene() {
  if (!ready) return;
  cam = camera();
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, W, H);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.save();
  c.translate(W / 2, H / 2);
  c.scale(cam.z, cam.z);
  c.translate(-cam.x, -cam.y);
  const time = t;
  if (ref) t = 0;
  drawBoard();
  t = time;
  c.restore();
  if (!ref && cam.z <= bounds(1).z * 1.15 && !manual) {
    tag(1135, 72, 278, 535, 'W5500 网口', 1);
    tag(1135, 795, 263, 405, '双路 RS-485', 2);
  }
  if (ref) {
    box(W / 2 - 60, H - 110, 120, 30, 6, '#0d161ffc', '#ffcf76');
    txt(photo ? '本地底图' : '初始布局', W / 2, H - 95, 14, gold);
  }
}

// Public demo uses a generated background. Reference photos stay on the local machine.

function makeExample() {
  const saved = c;
  bg.width = 1467;
  bg.height = 1146;
  c = bg.getContext('2d');
  c.fillStyle = board;
  c.fillRect(0, 0, 1467, 1146);
  c.lineJoin = 'round';
  for (let i = 0; i < 7; i++) {
    const x = 45 + 150 * i;
    box(x, 28, 135, 95, 2, '#1a393b', silk, 2);
    for (let j = 0; j < 5; j++) {
      hole(x + 17 + j * 25, 100, 8, j === 0);
      pad(x + 17 + j * 25, 55, 10, 24);
    }
    txt('J' + (i + 4), x + 68, 141, 15);
  }
  for (let i = 0; i < 19; i++) {
    const y = 320 + i * 9;
    path([[385, y], [585 - i * 5, y], [665 - i * 5, y + 80], [799, y + 80], [840, y + 121], [1009, y + 121]], i % 4 === 0 ? blue : red, 3.2);
    via(1009, y + 121);
    path([[310 - i * 9, 300], [310 - i * 9, 261 - i * 5], [350 - i * 9, 221 - i * 5], [500, 221 - i * 5]], i % 3 ? red : blue, 2.6);
    via(500, 221 - i * 5);
  }
  c.save();
  c.translate(260, 417);
  c.scale(3, 3);
  part(0, 0, 74, 74);
  for (let a = -33; a <= 33; a += 3) for (let sign of [-1, 1]) {
    pad(a, 44 * sign, 1.6, 14);
    pad(44 * sign, a, 14, 1.6);
  }
  txt('MCU', 0, -5, 12);
  txt('U1', 0, 12, 6);
  c.restore();
  for (let y = 0; y < 2; y++) for (let x = 0; x < 9; x++) hole(640 + x * 26, 231 + y * 26, 8);
  for (let i = 0; i < 9; i++) {
    const x = 69 + 119 * i;
    path([[x, 806], [x, 769], [x + 41, 728], [x + 41, 676]], i % 2 ? blue : red, 5);
    via(x + 41, 676);
    box(x - 40, 827, 90, 260, 3, '#142829', silk, 2);
    hole(x + 5, 1048, 13);
    hole(x + 5, 861, 13);
    c.save();
    c.translate(x + 5, 802);
    c.scale(1.4, 1.4);
    so(i + 1);
    c.restore();
    txt('IO-' + (i + 1), x + 5, 959, 18);
  }
  txt('PCB Replay', 640, 621, 42, silk, 'center', 700);
  txt('SYNTHETIC DEMO', 641, 653, 20);
  c = saved;
}

function createVideoRenderer(createCanvas, width = 1920, image = null) {
  videoMode = true;
  photo = image;
  W = 1280;
  H = 720;
  dpr = width / W;
  canvas = createCanvas(width, H * dpr);
  bg = createCanvas(1467, 1146);
  c = canvas.getContext('2d');
  prep();
  return (seconds, speed = 2) => {
    t = clip(seconds, 0, duration);
    renderScene();
    c.save();
    c.globalCompositeOperation = 'destination-over';
    c.fillStyle = '#0b1016';
    c.fillRect(0, 0, W, H);
    c.restore();
    hud(speed);
    return canvas;
  };
}
const font = 'Noto Sans CJK SC';

function hud(speed) {
  let idx = steps.findLastIndex(a => t >= a[0]),
    active = routes.findLast(r => r.s <= t && t <= r.s + r.d + .1);
  box(0, 0, 1280, 60, 0, '#151d26', '#303c47', 1);
  path([[26, 36], [38, 24], [51, 24]], mint, 2.2);
  path([[36, 40], [43, 33], [54, 33]], mint, 2.2);
  for (let [x, y] of [[26, 36], [51, 24], [36, 40], [54, 33]]) circle(x, y, 2.8, '#151d26', mint, 1.8);
  txt('TestBoard V5', 73, 30, 20, '#f0f6fa', 'left', 700, font);
  txt('PCB 布线回放', 233, 30, 17, '#acbccb', 'left', 500, font);
  txt('0' + (idx + 1) + ' / 08', 500, 30, 17, mint, 'left', 650);
  txt(steps[idx][1], 594, 29, 20, '#f4fafc', 'left', 600, font);
  for (let [i, name] of ['顶层', '底层', '焊盘'].entries()) {
    let x = 930 + i * 78;
    box(x, 25, 11, 11, 2, [red, blue, gold][i]);
    txt(name, x + 18, 30, 15, '#d3dfe9', 'left', 500, font);
  }
  box(1173, 13, 84, 34, 6, '#213e39');
  txt(speed + '× 快放', 1215, 29, 16, mint, 'center', 600, font);
  box(0, 638, 1280, 82, 0, '#151d26', '#303c47', 1);
  box(0, 636, 1280, 4, 0, '#425261');
  box(0, 636, t / 72 * 1280, 4, 0, mint);
  for (let v of steps) box(v[0] / 72 * 1280, 636, 3, 4, 0, '#0d1117');
  txt(active ? active.n : steps[idx][2], 27, 664, 19, mint, 'left', 700, font);
  txt(steps[idx][3], 27, 696, 16, '#d2dce4', 'left', 400, font);
  txt(clock(t) + ' / 01:12', 1250, 666, 16, '#d3dfe9', 'right', 500);
  txt('模拟回放 · 未做电气与 DRC 验证', 1250, 696, 14, '#9aaebe', 'right', 500, font);
}
if (typeof module !== 'undefined') module.exports = {
  createVideoRenderer,
  steps,
  routes,
  vias,
  ports,
  section,
  duration
};
