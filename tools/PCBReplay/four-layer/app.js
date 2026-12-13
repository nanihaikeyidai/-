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

function draw() {
  if (!ready) return;
  renderScene();
  $('#zoom').textContent = Math.round(cam.z / bounds(1).z * 100) + '%';
  sync();
  announce();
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
  if(focus)clearNet();
  layer = 0;
  t = clip(v, 0, duration);
  draw();
}

function choose(i) {
  if(layer===5)layer=0;
  manual = null;
  mode = i;
  draw();
}

function setPlay(p) {
  play = p;
  $('#play').innerHTML = icon(play ? 'pause' : t == duration ? 'restart' : 'play');
  $('#play').ariaLabel = play ? '暂停' : '播放';
  last = performance.now();
  if (ready) announce();
}

function toggle() {
  if(focus)clearNet();
  layer = 0;
  if (ref) reference();
  if (!play && t >= duration) step(0);
  setPlay(!play);
}

function reference() {
  clearNet();layer=0;manual=null;mode=0;
  setPlay(false);
  ref = !ref;
  $('#ref').classList.toggle('on', ref);
  $('#ref').lastChild.textContent = ref ? '返回模拟' : '初始布局';
  draw();
}

function step(i) {
  layer = 0;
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
    $('#count').textContent = String(idx+1).padStart(2,'0')+' / '+steps.length;
    buttons.forEach((b, i) => {
      b.className = i < idx ? 'done' : i == idx ? 'active' : '';
      b.firstChild.innerHTML = i < idx ? icon('check') : i + 1;
    });
    if ($('#steps').scrollWidth > $('#steps').clientWidth + 1) $('#steps').scrollLeft = buttons[idx].offsetLeft - 18;
    $('#desc').textContent = steps[idx][3];
  }
  $('#net').textContent = ref ? '初始布局' : subtitle();
  if (ref) $('#desc').textContent = '当前为演示板初始布局，回放已暂停。点击「返回模拟」查看同一位置的模拟布局。';else $('#desc').textContent = layer ? ['', '顶层 GND 铺铜，保留通信走线、焊盘间距与光耦隔离区。', '查看主控至网口和两路串口的内层信号示意。', '12 V、5 V、3.3 V 分别用橙、黄、紫三色标出。高亮圆环为换层接入点。', '底层布置扩展接口和光耦走线。地铜绕开信号及隔离区。', '从上到下依次为顶层、信号层、电源层和底层。'][layer] : steps[idx][3];
  layers.forEach((e, i) => {
    e.classList.toggle('on', i === layer);
    e.ariaPressed = String(i === layer);
  });
  if(focus) {
    const layersUsed=usedLayers(focus);
    $('#net').textContent=subtitle();
    $('#desc').textContent='关联层 '+layersUsed.map(n=>'L'+n).join(' / ')+'。实线为本层，虚线为其它层。点击回放查看布线过程。';
  }
  $('#badge').textContent = ref ? '初始布局' : layerNames[activeLayer()];
  $('#rail').style.setProperty('--p', t / duration * 100 + '%');
  $('input').value = t;
  $('#now').textContent = clock(t);
  $('#total').textContent = '/ ' + clock(duration);
  modes.forEach((b, i) => {
    b.classList.toggle('on', mode == i && !manual);
    b.setAttribute('aria-pressed', mode == i && !manual);
  });
}
modes.forEach((b, i) => b.onclick = () => choose(i));
layers.forEach((b, i) => {
  b.onclick = () => {
    if (ref) reference();
    setPlay(false);
    if(i===0||i===5)clearNet();
    layer = i;
    mode = 0;
    manual = null;
    draw();
  };
});
$('#restart').onclick = () => {
  step(0);
  setPlay(true);
};
$('#play').onclick = toggle;
$('#prev').onclick = () => step(current - 1);
$('#next').onclick = () => current === steps.length - 1 ? (seek(duration), setPlay(false)) : step(current + 1);
$('input').oninput = e => {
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
  if (play && ready && !follower) {
    let dt = clip((n - last) * .001, 0, .18);
    last = n;
    seek(t + dt * parseFloat($('#speed').value));
    if (t >= duration) {
      if (air || output) {
        mode = 0;
        manual = null;
        seek(0);
      } else setPlay(false);
    }
  }
  requestAnimationFrame(tick);
}
const voiceBtn = $('#voiceBtn'),
  musicBtn = $('#musicBtn'),
  speaker = new Audio('narration.mp3'),
  bed = new Audio('music.mp3');
let narrating = false,
  musical = false,
  startedOnce = false;

function stopSpeech() {
  speaker.pause();
  bed.pause();
}

function pump(a, on, b) {
  if (!on || !play || ref || t >= duration) {
    if (!a.paused) a.pause();
    return;
  }
  const speed = parseFloat($('#speed').value) || 1;
  if (a.playbackRate !== speed) a.playbackRate = speed;
  if (Math.abs(a.currentTime - t) > .35 && !a.seeking) a.currentTime = t;
  if (a.paused && !a.waitingForStart) {
    a.waitingForStart = true;
    a.play().catch(e => {
      if (e.name !== 'AbortError') {
        if (a === speaker) narrating = false;else musical = false;
        b.textContent = '重试播放';
      }
    }).finally(() => a.waitingForStart = false);
  }
}

function narration() {
  let id = Math.max(0, cues.findLastIndex(x => x[0] <= t));
  if (air&&!focus&&!layer) $('#sub').textContent = ref ? '初始布局对照，回放暂时停止。' : cues[id][1];
  pump(speaker, narrating, voiceBtn);
  pump(bed, musical, musicBtn);
}

function sound(track) {
  if (track === 0) {
    narrating = !narrating;
    if (!startedOnce) musical = true;
  } else musical = !musical;
  startedOnce = true;
  voiceBtn.textContent = narrating ? '关闭解说' : '开启解说';
  voiceBtn.setAttribute('aria-pressed', String(narrating));
  musicBtn.textContent = musical ? '关闭音乐' : '开启音乐';
  musicBtn.setAttribute('aria-pressed', String(musical));
  if (!follower && (!play || t >= duration) && (narrating || musical)) {
    if (t >= duration) seek(0);
    setPlay(true);
  }
  narration();
  document.activeElement?.blur();
}
voiceBtn.onclick = () => sound(0);
musicBtn.onclick = () => sound(1);
window.addEventListener('pagehide', stopSpeech);
let params = new URLSearchParams(location.search),
  follower = false,
  output = null,
  streamId = '',
  prevSent = 0,
  hideDelay = 0,
  feedback = 0;
let portrait = params.get('wide') !== '1';

function aspect() {
  document.body.classList.toggle('portrait', portrait);
  $('#aspectCast').textContent = portrait ? '横屏' : '竖屏';
  if (ready) resize();
}
$('#aspectCast').onclick = () => {
  portrait = !portrait;
  aspect();
  $('#aspectCast').blur();
};
document.addEventListener('fullscreenchange', () => {
  $('#expandCast').textContent = document.fullscreenElement ? '退出全屏' : '全屏';
  if (ready) resize();
});
const streamMenu = $('#liveDialog');
$('#studio').onclick = () => {
  streamMenu.showModal();
};

function announce() {
  if (air) {
    $('#castTitle').textContent = current + 1 + ' / ' + steps.length + '　' + steps[current][1];
    $('#stateText').textContent = (follower ? '联动' : '循环') + ' · ' + (play ? $('#speed').value : '暂停') + ' · ' + clock(t);
    $('#castNet').textContent = $('#net').textContent;
    if(focus||layer)$('#sub').textContent = $('#desc').textContent;
    $('#broadcast').style.setProperty('--offset', 100 * t / duration + '%');
    $('#toggleCast').textContent = play ? '暂停' : '继续';
  }
  narration();
  if (output && !output.closed && !follower) transmit();
}

function transmit() {
  if (!output || output.closed || follower || !ready) return;
  const state = {
    id: streamId,
    t,
    mode,
    ref,
    play,
    vis: [...vis],
    speed: $('#speed').value,
    manual: manual ? {
      x: manual.x,
      y: manual.y,
      ratio: manual.z / bounds(1).z
    } : null,
    net:focus, ghost, extra: typeof layer !== 'undefined' ? layer : 0
  };
  output.postMessage(state, location.origin === 'null' ? '*' : location.origin);
}

function reveal() {
  if (!air) return;
  document.body.classList.remove('quiet');
  $('#outTools').classList.add('show');
  clearTimeout(hideDelay);
  hideDelay = setTimeout(() => {
    $('#outTools').classList.remove('show');
    document.body.classList.add('quiet');
  }, 2200);
}

function onAir(on, link = false) {
  if (streamMenu.open) streamMenu.close();
  air = on;
  follower = on && link;
  document.body.classList.toggle('air', air);
  aspect();
  $('#toggleCast').style.display = follower ? 'none' : '';
  if (!air) {
    stopSpeech();
    narrating = musical = startedOnce = false;
    voiceBtn.textContent = "开启解说";
    musicBtn.textContent = "开启音乐";
    document.body.classList.remove('quiet');
    clearTimeout(hideDelay);
  }
  if (air && !link) {
    clearNet();ghost=false;syncPeel();ref = false;
    manual = null;
    mode = 0;
    layer = 0;
    if (t >= duration) t = 0;
    setPlay(true);
  }
  if (ready) resize();
  if (air && !link) reveal();
}
$('#single').onclick = () => {
  onAir(true);
  if (document.fullscreenEnabled && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
};
$('#pair').onclick = () => {
  let u = new URL(location.href);
  u.search = '';
  u.hash = '';
  streamId = crypto.getRandomValues(new Uint32Array(2)).join('-');
  u.searchParams.set('screen', streamId);
  output = window.open(u.href, 'PCB_' + streamId, 'popup,width=540,height=960');
  if (!output) {
    $('#pairInfo').textContent = '新窗口被拦截。请允许弹窗或使用单窗口循环。';
    return;
  }
  streamMenu.close();
  if (t >= duration) step(0);
  if (!play && !ref) setPlay(true);
  $('#studio').textContent = '联动中';
};
window.addEventListener('message', e => {
  if (e.origin !== location.origin) return;
  if (e.source === output && e.data?.ask === streamId) {
    transmit();
    return;
  }
  if (!follower || !ready || e.source !== window.opener || e.data?.id !== params.get('screen')) return;
  const m = e.data;
  focus=m.net||0;ghost=!!m.ghost;mode = m.mode;
  ref = m.ref;
  vis = m.vis;
  $('#speed').value = m.speed;
  if (typeof layer !== 'undefined') layer = m.extra;
  manual = m.manual ? {
    x: m.manual.x,
    y: m.manual.y,
    z: m.manual.ratio * bounds(1).z
  } : null;
  if (play !== m.play) setPlay(m.play);
  last = performance.now();
  t = m.t;
  draw();
  feedback = performance.now();
});
setInterval(() => {
  if (output && output.closed) {
    output = null;
    $('#studio').textContent = '试播';
  }
  if (output) transmit();
  if (follower && window.opener && !window.opener.closed && performance.now() - feedback > 700) window.opener.postMessage({
    ask: params.get('screen')
  }, location.origin === 'null' ? '*' : location.origin);
  if (follower && (!window.opener || window.opener.closed)) {
    setPlay(false);
    $('#stateText').textContent = '操作台已关闭';
  }
}, 600);
$('#toggleCast').onclick = () => {
  toggle();
  announce();
  $('#toggleCast').blur();
};
$('#expandCast').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();else await document.documentElement.requestFullscreen();
  } catch {}
  $('#expandCast').blur();
  if (ready) resize();
};
if (!document.fullscreenEnabled) $('#expandCast').style.display = 'none';
$('#quitCast').onclick = () => {
  if (follower) {
    window.close();
    return;
  }
  onAir(false);
  if (document.fullscreenElement) document.exitFullscreen();
};
window.addEventListener('pointermove', reveal);
window.addEventListener('pointerdown', reveal);

const netBox=$('#pickNet');
function clearNet(){focus=0;netBox.value='0';manual=null}
function usedLayers(n){
 const zs=new Set(routes.filter(r=>r.n===n).flatMap(r=>r.segs.map(s=>s[0][2])));
 if(n===1){zs.add(1);zs.add(4)}
 if(n>=2&&n<=4)zs.add(3);
 return Array.from(zs).sort()
}
function inspectNet(value){
 if(ref)reference();
 setPlay(false);clearNet();mode=0;focus=Number(value);netBox.value=String(focus);
 if(!focus){layer=0;draw();return}
 const used=usedLayers(focus);
 layer=focus===1?4:focus<=4?3:used.includes(2)?2:used.includes(4)?4:1;
 let pts=routes.filter(r=>r.n===focus).flatMap(r=>r.p).concat(nets[names[focus]].map(id=>pads[id]));
 const x=pts.map(v=>v[0]),y=pts.map(v=>v[1]);
 let a=Math.min(...x),b=Math.max(...x),u=Math.min(...y),v=Math.max(...y);
 manual=fitBox((a+b)/2,(u+v)/2,Math.max(186,b-a+100),Math.max(172,v-u+100));
 if(focus<=4)manual=bounds(0);
 draw();
}
function syncPeel(){
 $('#peel').classList.toggle('on',ghost);$('#peel').ariaPressed=String(ghost);
 $('#peel').textContent=ghost?'显示器件':'淡化器件';
}
for(let i=1;i<names.length;i++){
 const pick=document.createElement('option');pick.value=i;pick.textContent=names[i];netBox.append(pick)
}
netBox.onchange=()=>inspectNet(netBox.value);
$('#peel').onclick=()=>{ghost=!ghost;syncPeel();if(layer===5)layer=1;draw()};
$('#jump').onclick=()=>{
 let r=routes.find(q=>q.n===focus);
 const s=r?r.s:steps[current][0];
 if(ref)reference();
 clearNet();mode=0;seek(Math.max(0,s-.35));setPlay(true)
};
$('#saveNet').onclick=()=>{
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([JSON.stringify(design)],{type:'application/json'}));
 a.download='PCBReplay-demo-netlist.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
};
if (params.has('screen') && window.opener) {
  onAir(true, true);
  document.title = 'PCBReplay · 联动画面';
} else if (params.get('live') === '1') onAir(true);
initialize();
resize();
new ResizeObserver(resize).observe(canvas);
setPlay(play);
if(!air&&params.has('layer')){
 const i=Number(params.get('layer'));
 if(Number.isInteger(i)&&i>0&&i<=5)layers[i].click()
}
if(!air&&params.has('net')&&names.indexOf(params.get('net'))>0)inspectNet(names.indexOf(params.get('net')));
requestAnimationFrame(tick);
