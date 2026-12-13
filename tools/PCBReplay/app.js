'use strict';

const $ = s => document.querySelector(s),
  all = s => Array.from(document.querySelectorAll(s));
const icons = {
  compare: 'M3 4h18v16H3zM12 2v20M6 8h3m-3 4h3m-3 4h3',
  info: 'M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0M12 11v6m0-10v.5',
  target: 'M20 12a8 8 0 1 0-16 0 8 8 0 0 0 16 0M12 1v5m0 12v5M1 12h5m12 0h5M12 11v2',
  minus: 'M5 12h14',
  plus: 'M5 12h14M12 5v14',
  fit: 'M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6M8 8h8v8H8z',
  list: 'M8 5h13M8 12h13M8 19h13M3 5h.3M3 12h.3M3 19h.3',
  trace: 'M5 17V9l4-4h6M9 19h6l4-4V8M4 17h2v2H4zM15 4h3v2h-3zM12 11v2',
  restart: 'M3 10a9 9 0 1 1 2 8M3 4v6h6',
  prev: 'M5 5v14M19 5L8 12l11 7z',
  next: 'M19 5v14M5 5l11 7-11 7z',
  play: 'M6 3.5L21 12 6 20.5Z',
  pause: 'M5 4h4v16H5zM15 4h4v16h-4z',
  chev: 'M6 9l6 6 6-6',
  full: 'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5',
  close: 'M5 5l14 14M5 19L19 5',
  check: 'M4 12l5 5L20 6'
};
const icon = n => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + icons[n] + '"/></svg>';
all('[data-icon]').forEach(e => e.insertAdjacentHTML('afterbegin', icon(e.dataset.icon)));
canvas = $('#pcb');
c = canvas.getContext('2d');
bg = document.createElement('canvas');

function draw() {
  if (!ready) return;
  renderScene();
  $('#zoom').textContent = Math.round(cam.z / bounds(1).z * 100) + '%';
  sync();
}

function resize() {
  W = canvas.clientWidth;
  H = canvas.clientHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  manual = null;
  draw();
}

function seek(v) {
  t = clip(v, 0, duration);
  draw();
}

function choose(i) {
  manual = null;
  mode = i;
  draw();
}

function setPlay(p) {
  play = p;
  $('#play').innerHTML = icon(play ? 'pause' : t == duration ? 'restart' : 'play');
  $('#play').ariaLabel = play ? '暂停' : '播放';
  last = performance.now();
}

function toggle() {
  if (ref) reference();
  if (!play && t >= duration) step(0);
  setPlay(!play);
}

function reference() {
  setPlay(false);
  ref = !ref;
  $('#ref').classList.toggle('on', ref);
  $('#ref').lastChild.textContent = ref ? '返回模拟' : '布局对照';
  draw();
}

function step(i) {
  if (ref) reference();
  manual = null;
  mode = 0;
  seek(steps[clip(i, 0, steps.length - 1)][0]);
  if (!play) setPlay(false);
}
steps.forEach(([s, n], i) => {
  let e = document.createElement('button');
  e.innerHTML = '<span class="num">' + (i + 1) + '</span>' + n + '<time>' + clock(s) + '</time>';
  e.onclick = () => step(i);
  $('#steps').append(e);
  if (i) {
    let div = document.createElement('i');
    div.style.left = s / duration * 100 + '%';
    $('#rail>div').prepend(div);
  }
});
const buttons = all('#steps button'),
  modes = all('#mode button'),
  layers = all('#legend button');

function sync() {
  let idx = steps.findLastIndex(a => t >= a[0]);
  if (current !== idx) {
    current = idx;
    $('#count').textContent = '0' + (idx + 1) + ' / 08';
    buttons.forEach((b, i) => {
      b.className = i < idx ? 'done' : i == idx ? 'active' : '';
      b.firstChild.innerHTML = i < idx ? icon('check') : i + 1;
    });
    if ($('#steps').scrollWidth > $('#steps').clientWidth + 1) $('#steps').scrollLeft = buttons[idx].offsetLeft - 18;
    $('#desc').textContent = steps[idx][3];
  }
  let active = routes.findLast(r => r.s <= t && t < r.s + r.d + .04);
  $('#net').textContent = ref ? '布局对照' : active ? active.n + '  ·  ' + (active.l ? '底层' : '顶层') : steps[idx][2];
  if (ref) $('#desc').textContent = '当前显示初始布局或本地底图，回放已暂停。点击「返回模拟」查看同一位置的模拟布局。';else $('#desc').textContent = steps[idx][3];
  $('#rail').style.setProperty('--p', t / duration * 100 + '%');
  $('#rail input').value = t;
  $('#now').textContent = clock(t);
  $('#total').textContent = '/ ' + clock(duration);
  modes.forEach((b, i) => {
    b.classList.toggle('on', mode == i && !manual);
    b.setAttribute('aria-pressed', mode == i && !manual);
  });
}
modes.forEach((b, i) => b.onclick = () => choose(i));
layers.forEach((b, i) => {
  b.ariaPressed = 'true';
  b.onclick = () => {
    if (ref) reference();
    vis[i] = !vis[i];
    b.classList.toggle('muted', !vis[i]);
    b.ariaPressed = String(vis[i]);
    draw();
  };
});
$('#restart').onclick = () => {
  step(0);
  setPlay(true);
};
$('#play').onclick = toggle;
$('#prev').onclick = () => step(current - 1);
$('#next').onclick = () => current == 7 ? (seek(duration), setPlay(false)) : step(current + 1);
$('#rail input').oninput = e => {
  if (ref) reference();
  seek(+e.target.value);
  if (!play) setPlay(false);
};
$('#ref').onclick = reference;
$('#info').onclick = () => {
  setPlay(false);
  $('#notes').showModal();
};
$('#full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
if (!document.fullscreenEnabled) $('#full').hidden = true;

function zoom(f, x = W / 2, y = H / 2) {
  let z = clip(cam.z * f, bounds(1).z * .65, bounds(1).z * 30);
  manual = {
    x: cam.x + (x - W / 2) * (1 / cam.z - 1 / z),
    y: cam.y + (y - H / 2) * (1 / cam.z - 1 / z),
    z
  };
  draw();
}
$('#plus').onclick = () => zoom(1.3);
$('#minus').onclick = () => zoom(1 / 1.3);
$('#fit').onclick = () => choose(mode);
canvas.onwheel = e => {
  e.preventDefault();
  zoom(Math.exp(-e.deltaY * .0013), e.offsetX, e.offsetY);
};
const fingers = new Map(),
  dist = () => Math.hypot(...Array.from(fingers.values())[0].map((v, i) => v - Array.from(fingers.values())[1][i]));
canvas.onpointerdown = e => {
  canvas.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, [e.offsetX, e.offsetY]);
};
canvas.onpointermove = e => {
  if (!fingers.has(e.pointerId)) return;
  let [x, y] = fingers.get(e.pointerId),
    p = fingers.size == 2 ? dist() : 0;
  fingers.set(e.pointerId, [e.offsetX, e.offsetY]);
  if (p) {
    let v = Array.from(fingers.values());
    zoom(dist() / p, (v[0][0] + v[1][0]) / 2, (v[0][1] + v[1][1]) / 2);
  } else {
    manual = {
      x: cam.x + (x - e.offsetX) / cam.z,
      y: cam.y + (y - e.offsetY) / cam.z,
      z: cam.z
    };
    draw();
  }
};
canvas.onlostpointercapture = e => fingers.delete(e.pointerId);
canvas.ondblclick = () => choose(mode);
window.onkeydown = e => {
  if ($('#notes').open || e.target.tagName === 'SELECT') return;
  if (e.code === 'Space') {
    e.preventDefault();
    toggle();
  } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault();
    seek(t + (e.key === 'ArrowRight' ? 1 : -1));
  }
};

function tick(n) {
  if (play && ready) {
    let dt = clip((n - last) * .001, 0, .18);
    last = n;
    seek(t + dt * parseFloat($('#speed').value));
    if (t >= duration) setPlay(false);
  }
  requestAnimationFrame(tick);
}

function setPhoto(img) {
  photo = img;
  prep();
  resize();
  $('#photoStatus').textContent = img ? '已载入本地底图。' : '使用合成示例板。';
}
$('#pick').onclick = () => $('#local').click();
$('#resetPhoto').onclick = () => setPhoto(null);
$('#local').onchange = async e => {
  const file = e.target.files[0];
  if (!file) return;
  e.target.value = '';
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    if (img.naturalWidth !== 1536 || img.naturalHeight !== 1239) throw Error();
    setPhoto(img);
  } catch {
    $('#photoStatus').textContent = '请使用 1536 × 1239 的有效 PNG、JPEG 或 WebP 图片。';
  } finally {
    URL.revokeObjectURL(url);
  }
};
setPhoto(null);
resize();
new ResizeObserver(resize).observe(canvas);
setPlay(false);
requestAnimationFrame(tick);
