// 主场景：房间 + 第一人称漫游 + 射线交互 + 面板 + 进度
import * as THREE from './vendor/three.module.js';
import { buildLab, labState } from './lab.js';
import { initAssistant } from './assistant.js';

let EXPERIMENTS = null;
try {
  const res = await fetch('/data/experiments.json');
  EXPERIMENTS = (await res.json()).experiments;
} catch (e) { EXPERIMENTS = []; }

// ---------- 渲染器/场景 ----------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x161d2c);
scene.fog = new THREE.Fog(0x161d2c, 14, 34);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 60);
camera.rotation.order = 'YXZ';

// ---------- 光照 ----------
scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x2c323d, 1.15));
const dir = new THREE.DirectionalLight(0xfff2dd, 1.5);
dir.position.set(5, 9, 4);
scene.add(dir);
const dir2 = new THREE.DirectionalLight(0x8899ff, 0.4);
dir2.position.set(-5, 5, -3);
scene.add(dir2);

// ---------- 房间 ----------
function buildRoom() {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x2a3350, roughness: 0.95 });
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0x37406a, roughness: 0.95 });
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x3d4456, roughness: 0.9 });
  const W = 12, D = 8, H = 4;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat);
  floor.rotation.x = -Math.PI / 2;
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), ceilMat);
  ceil.rotation.x = Math.PI / 2; ceil.position.y = H;
  g.add(floor, ceil);
  const walls = [
    [0, H / 2, -D / 2, W, H, 1], [0, H / 2, D / 2, W, H, 1],
    [-W / 2, H / 2, 0, 1, H, D], [W / 2, H / 2, 0, 1, H, D]
  ];
  for (const [x, y, z, w, h, d] of walls) {
    const wl = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    wl.position.set(x, y, z);
    g.add(wl);
  }
  // 墙裙线/腰线
  const trim = new THREE.Mesh(new THREE.BoxGeometry(W, 0.06, 0.02), new THREE.MeshStandardMaterial({ color: 0x4a5a8a }));
  trim.position.set(0, 1.1, -D / 2 + 0.011); g.add(trim);
  const trim2 = trim.clone(); trim2.position.z = D / 2 - 0.011; g.add(trim2);
  const trim3 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, D), trim.material);
  trim3.position.set(-W / 2 + 0.011, 1.1, 0); g.add(trim3);
  const trim4 = trim3.clone(); trim4.position.x = W / 2 - 0.011; g.add(trim4);
  // 顶部灯管
  for (const lx of [-3, 0, 3]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 0.14), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.4 }));
    bar.position.set(lx, H - 0.05, 0);
    g.add(bar);
    const pl = new THREE.PointLight(0xdde6ff, 0.5, 10, 2);
    pl.position.set(lx, H - 0.2, 0);
    g.add(pl);
  }
  // 黑板
  const board = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.5, 0.06), new THREE.MeshStandardMaterial({ color: 0x1d3a2f, roughness: 0.8 }));
  board.position.set(0, 2.4, -D / 2 + 0.04);
  g.add(board);
  const btex = new THREE.CanvasTexture(makeBoardTex());
  const boardFace = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.3), new THREE.MeshBasicMaterial({ map: btex }));
  boardFace.position.set(0, 2.4, -D / 2 + 0.072);
  g.add(boardFace);
  return g;
}
function makeBoardTex() {
  const c = document.createElement('canvas'); c.width = 640; c.height = 260;
  const g = c.getContext('2d');
  g.fillStyle = '#17322a'; g.fillRect(0, 0, 640, 260);
  g.fillStyle = '#cfe8d8'; g.font = '44px KaiTi,serif'; g.textAlign = 'center';
  g.fillText('第一人称虚拟实验室', 320, 100);
  g.font = '30px KaiTi,serif';
  g.fillText('动手做实验 · AI 助教答疑', 320, 170);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
scene.add(buildRoom());

// ---------- 实验台 ----------
const lab = buildLab(scene);

// ---------- 第一人称控制 ----------
const player = { pos: new THREE.Vector3(0, 1.62, 3.2), yaw: 0, pitch: 0, vx: 0, vz: 0 };
const keys = {};
const SPEED = 3.2;

// 碰撞矩形（房间 + 实验台）
const colliders = [
  { minX: -5.9, maxX: 5.9, minZ: -3.9, maxZ: -3.35 }, { minX: -5.9, maxX: 5.9, minZ: 3.35, maxZ: 3.9 },
  { minX: -5.9, maxX: -5.35, minZ: -3.9, maxZ: 3.9 }, { minX: 5.35, maxX: 5.9, minZ: -3.9, maxZ: 3.9 },
  { minX: -4.45, maxX: -1.95, minZ: -3.35, maxZ: -2.0 }, { minX: -1.25, maxX: 1.25, minZ: -3.35, maxZ: -2.0 },
  { minX: 1.95, maxX: 4.45, minZ: -3.35, maxZ: -2.0 }
];
const R = 0.35;
function collide(p) {
  for (const c of colliders) {
    if (p.x + R > c.minX && p.x - R < c.maxX && p.z + R > c.minZ && p.z - R < c.maxZ) {
      // 推出到最近的边界
      const dxL = Math.abs(p.x - c.minX), dxR = Math.abs(p.x - c.maxX);
      const dzN = Math.abs(p.z - c.minZ), dzF = Math.abs(p.z - c.maxZ);
      const m = Math.min(dxL, dxR, dzN, dzF);
      if (m === dxL) p.x = c.minX - R;
      else if (m === dxR) p.x = c.maxX + R;
      else if (m === dzN) p.z = c.minZ - R;
      else p.z = c.maxZ + R;
    }
  }
}

const overlay = document.getElementById('overlay');
const enterBtn = document.getElementById('enter-btn');
const loading = document.getElementById('loading');
let locked = false, started = false;

enterBtn.addEventListener('click', () => {
  loading.classList.remove('hidden');
  // 等一帧让 shader 编译，再进入
  requestAnimationFrame(() => requestAnimationFrame(() => {
    loading.classList.add('hidden');
    overlay.classList.add('hidden');
    started = true;
    canvas.requestPointerLock && canvas.requestPointerLock();
  }));
});

canvas.addEventListener('click', () => {
  if (!started) return;
  if (document.pointerLockElement !== canvas) {
    canvas.requestPointerLock && canvas.requestPointerLock();
    return;
  }
  handleClick();
});

document.addEventListener('pointerlockchange', () => {
  locked = (document.pointerLockElement === canvas);
});
document.addEventListener('mousemove', (e) => {
  if (!locked || !started) return;
  player.yaw -= e.movementX * 0.0022;
  player.pitch -= e.movementY * 0.0022;
  player.pitch = Math.max(-1.35, Math.min(1.35, player.pitch));
});
addEventListener('keydown', e => { keys[e.code] = true; if (e.code === 'KeyE') handleClick(); });
addEventListener('keyup', e => { keys[e.code] = false; });

// 触摸（手机兜底）：拖动环顾
let touchId = null, lastTX = 0, lastTY = 0;
canvas.addEventListener('touchstart', e => {
  if (!started) return;
  if (e.touches.length === 1) { touchId = e.touches[0].identifier; lastTX = e.touches[0].clientX; lastTY = e.touches[0].clientY; }
  else handleClick();
});
canvas.addEventListener('touchmove', e => {
  for (const t of e.changedTouches) {
    if (t.identifier !== touchId) continue;
    player.yaw -= (t.clientX - lastTX) * 0.004;
    player.pitch -= (t.clientY - lastTY) * 0.004;
    player.pitch = Math.max(-1.35, Math.min(1.35, player.pitch));
    lastTX = t.clientX; lastTY = t.clientY;
  }
});
canvas.addEventListener('touchend', e => { for (const t of e.changedTouches) if (t.identifier === touchId) touchId = null; });

// ---------- 射线交互 ----------
const raycaster = new THREE.Raycaster();
const center = new THREE.Vector2(0, 0);
const promptEl = document.getElementById('prompt');
const promptText = document.getElementById('prompt-text');
let hoverInteractive = null;

function raycast() {
  raycaster.setFromCamera(center, camera);
  const hits = raycaster.intersectObjects(lab.interactives.map(i => i.mesh), true);
  hoverInteractive = null;
  for (const h of hits) {
    let o = h.object;
    while (o) {
      if (o.userData && o.userData.__interactive) { hoverInteractive = o.userData.__interactive; break; }
      o = o.parent;
    }
    if (hoverInteractive) break;
  }
  if (hoverInteractive) {
    promptEl.classList.remove('hidden');
    promptText.textContent = hoverInteractive.hint + '（点击 或 按 E）';
  } else promptEl.classList.add('hidden');
}
// 反向绑定
for (const it of lab.interactives) it.mesh.userData.__interactive = it;

function handleClick() {
  if (hoverInteractive && hoverInteractive.onClick) {
    const r = hoverInteractive.onClick();
    if (r && r.panel) openPanel(r.panel);
    refreshPanel();
  }
}

// ---------- 面板 ----------
const panelEl = document.getElementById('panel');
const panelBody = document.getElementById('panel-body');
const panelTitle = document.getElementById('panel-title');
let currentPanel = null;

const expMap = {};
for (const e of EXPERIMENTS) expMap[e.id] = e;

function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

function openPanel(id) {
  const exp = expMap[id];
  if (!exp) return;
  currentPanel = id;
  panelTitle.textContent = '🧪 ' + exp.name;
  panelEl.classList.remove('hidden');
  document.exitPointerLock && document.exitPointerLock();
  buildPanelBody(id);
}
document.getElementById('panel-close').addEventListener('click', () => { panelEl.classList.add('hidden'); currentPanel = null; });

function buildPanelBody(id) {
  const exp = expMap[id];
  let html = `<h3>实验目的</h3><p>${esc(exp.purpose)}</p>`;
  html += `<h3>实验器材</h3><ul>${exp.equipment.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
  html += `<h3>实验原理</h3><p>${esc(exp.principle)}</p>`;
  html += `<h3>实验步骤</h3><ul>${exp.steps.map((x, i) => `<li>${i + 1}. ${esc(x)}</li>`).join('')}</ul>`;

  // 互动控件
  html += `<h3>动手试试</h3><div class="controls" id="panel-controls">`;
  if (id === 'electrolysis') {
    html += `
      <label>催化剂</label>
      <select id="ctl-catalyst">
        <option value="graphite" ${labState.electrolysis.catalyst === 'graphite' ? 'selected' : ''}>石墨（普通）</option>
        <option value="nickel" ${labState.electrolysis.catalyst === 'nickel' ? 'selected' : ''}>镍（中等活性）</option>
        <option value="platinum" ${labState.electrolysis.catalyst === 'platinum' ? 'selected' : ''}>铂（高活性）</option>
      </select>
      <label>电压：<b id="ctl-vread">${labState.electrolysis.voltage.toFixed(1)} V</b></label>
      <input type="range" id="ctl-voltage" min="1.5" max="6" step="0.1" value="${labState.electrolysis.voltage}">
      <div class="btn-row">
        <button class="pbtn" id="ctl-run">${labState.electrolysis.running ? '⏹ 停止电解' : '▶ 开始电解'}</button>
      </div>
      <div class="reading">电流表 <b id="ctl-amp">0.00 A</b></div>
      <div class="reading">状态 <b id="ctl-status">${labState.electrolysis.running ? '电解中' : '待机'}</b></div>`;
  } else if (id === 'circuit') {
    html += `
      <label>开关</label>
      <div class="btn-row"><button class="pbtn alt" id="ctl-switch">${labState.circuit.on ? '断开开关' : '闭合开关'}</button></div>
      <label>滑动变阻器滑片</label>
      <input type="range" id="ctl-slider" min="0" max="1" step="0.01" value="${labState.circuit.slider}">
      <div class="reading">电流表 <b id="ctl-amp">0.00 A</b></div>
      <div class="reading">电压表 <b id="ctl-volt">0.00 V</b></div>`;
  } else if (id === 'titration') {
    html += `
      <div class="btn-row">
        <button class="pbtn" id="ctl-stream">${labState.titration.streaming ? '⏸ 停止滴加' : '💧 连续滴加'}</button>
        <button class="pbtn alt" id="ctl-drop">滴一滴 (0.5mL)</button>
        <button class="pbtn alt" id="ctl-shake">🌀 摇动</button>
      </div>
      <div class="reading">滴定管读数 <b id="ctl-burette">25.0 mL</b></div>
      <div class="reading">滴加体积 <b id="ctl-used">0.0 mL</b></div>
      <div class="reading">锥形瓶 pH <b id="ctl-ph">13.0</b></div>
      <div class="phbar"><div class="phbar-fill"></div><div class="phbar-marker" id="ctl-phmarker"></div></div>
      <div class="reading">状态 <b id="ctl-status">${labState.titration.done ? '🎉 已到达终点！' : '滴定中…'}</b></div>
      <div id="ctl-hint" class="hint"></div>
      <div class="btn-row"><button class="pbtn alt" id="ctl-reset">🔄 重置重做</button></div>`;
  }
  html += `</div>`;

  html += `<h3>安全提示</h3><ul>${exp.safety.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;

  // 自测题
  html += `<h3>自测题</h3>`;
  exp.quiz.forEach((q, qi) => {
    html += `<div class="quiz-item" data-q="${qi}"><b>${qi + 1}. ${esc(q.question)}</b>`;
    q.options.forEach((o, oi) => {
      html += `<span class="opt" data-q="${qi}" data-o="${oi}">${String.fromCharCode(65 + oi)}. ${esc(o)}</span>`;
    });
    html += `</div>`;
  });
  html += `<div class="note">⚠️ 本实验为教学演示模型，数据非真实测量值，请以实验指导书为准。</div>`;
  panelBody.innerHTML = html;
  bindPanelControls(id);
}

function bindPanelControls(id) {
  if (id === 'electrolysis') {
    const sel = panelBody.querySelector('#ctl-catalyst');
    const range = panelBody.querySelector('#ctl-voltage');
    const vread = panelBody.querySelector('#ctl-vread');
    const run = panelBody.querySelector('#ctl-run');
    sel.addEventListener('change', () => { labState.electrolysis.catalyst = sel.value; });
    range.addEventListener('input', () => { labState.electrolysis.voltage = parseFloat(range.value); vread.textContent = labState.electrolysis.voltage.toFixed(1) + ' V'; });
    run.addEventListener('click', () => {
      labState.electrolysis.running = !labState.electrolysis.running;
      if (labState.electrolysis.running) labState.progress.electrolysis = true;
      run.textContent = labState.electrolysis.running ? '⏹ 停止电解' : '▶ 开始电解';
    });
  } else if (id === 'circuit') {
    const sw = panelBody.querySelector('#ctl-switch');
    const range = panelBody.querySelector('#ctl-slider');
    sw.addEventListener('click', () => {
      labState.circuit.on = !labState.circuit.on;
      if (labState.circuit.on) labState.progress.circuit = true;
      sw.textContent = labState.circuit.on ? '断开开关' : '闭合开关';
    });
    range.addEventListener('input', () => { labState.circuit.slider = parseFloat(range.value); });
  } else if (id === 'titration') {
    const stream = panelBody.querySelector('#ctl-stream');
    const drop = panelBody.querySelector('#ctl-drop');
    const shake = panelBody.querySelector('#ctl-shake');
    const reset = panelBody.querySelector('#ctl-reset');
    stream.addEventListener('click', () => {
      if (labState.titration.done) labState.titration.done = false;
      labState.titration.streaming = !labState.titration.streaming;
      stream.textContent = labState.titration.streaming ? '⏸ 停止滴加' : '💧 连续滴加';
    });
    drop.addEventListener('click', () => {
      lab.titrate();
      refreshPanelReadings();
    });
    shake.addEventListener('click', () => { labState.titration.shaking = 1.2; });
    reset.addEventListener('click', () => {
      labState.titration.volume = 0;
      labState.titration.done = false;
      labState.titration.streaming = false;
      labState.progress.titration = false;
      stream.textContent = '💧 连续滴加';
    });
  }
  // quiz
  panelBody.querySelectorAll('.opt').forEach(opt => {
    opt.addEventListener('click', () => {
      const qi = +opt.dataset.q, oi = +opt.dataset.o;
      const q = expMap[id].quiz[qi];
      const item = panelBody.querySelector(`.quiz-item[data-q="${qi}"]`);
      item.querySelectorAll('.opt').forEach(o => { o.classList.remove('ok', 'bad'); if (+o.dataset.o === q.answerIndex) o.classList.add('ok'); });
      if (oi !== q.answerIndex) opt.classList.add('bad');
    });
  });
}

function refreshPanel() {
  if (currentPanel) buildPanelBody(currentPanel);
}

// ---------- 进度 ----------
function refreshProgress() {
  for (const el of document.querySelectorAll('#progress-dots i')) {
    el.classList.toggle('done', !!labState.progress[el.dataset.exp]);
  }
}

// ---------- AI 助教 ----------
initAssistant({
  getContext: () => ({
    currentExperiment: currentPanel,
    progress: { ...labState.progress },
    experiments: EXPERIMENTS
  })
});

// ---------- 主循环 ----------
const clock = new THREE.Clock();
function move(dt) {
  const f = (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) - (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0);
  const s = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);
  const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
  let dx = (-sin * f + cos * s) * SPEED * dt;
  let dz = (-cos * f - sin * s) * SPEED * dt;
  player.pos.x += dx; collide(player.pos);
  player.pos.z += dz; collide(player.pos);
  camera.position.copy(player.pos);
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;
}

let frameCount = 0;
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (started) move(dt);
  lab.update(dt);
  raycast();
  frameCount++;
  if (frameCount % 30 === 0 && currentPanel) refreshPanelReadings();
  renderer.render(scene, camera);
}
loop();

function refreshPanelReadings() {
  if (!currentPanel) return;
  if (currentPanel === 'electrolysis') {
    const el = panelBody.querySelector('#ctl-amp');
    if (el) {
      const c = { graphite: 6, nickel: 3, platinum: 1.5 }[labState.electrolysis.catalyst];
      const I = labState.electrolysis.running ? labState.electrolysis.voltage / c : 0;
      el.textContent = I.toFixed(2) + ' A';
      const st = panelBody.querySelector('#ctl-status');
      if (st) st.textContent = labState.electrolysis.running ? '电解中' : '待机';
    }
  } else if (currentPanel === 'circuit') {
    const el = panelBody.querySelector('#ctl-amp');
    if (el) {
      const I = labState.circuit.on ? 3 / (2 + 20 * labState.circuit.slider) : 0;
      el.textContent = I.toFixed(2) + ' A';
      panelBody.querySelector('#ctl-volt').textContent = (I * 2).toFixed(2) + ' V';
    }
  } else if (currentPanel === 'titration') {
    const v = labState.titration.volume;
    const els = [panelBody.querySelector('#ctl-burette'), panelBody.querySelector('#ctl-used'), panelBody.querySelector('#ctl-ph'), panelBody.querySelector('#ctl-status')];
    if (els[0]) {
      els[0].textContent = (25 - v).toFixed(1) + ' mL';
      els[1].textContent = v.toFixed(1) + ' mL';
      const pH = v < 18 ? 13 - (v / 18) * 3 : (v < 20 ? 10 - (v - 18) / 2 * 3 : 7 - (v - 20) * 0.5);
      els[2].textContent = pH.toFixed(1);
      els[3].textContent = labState.titration.done ? '🎉 已到达终点！' : '滴定中…';
      const marker = panelBody.querySelector('#ctl-phmarker');
      if (marker) marker.style.left = Math.max(0, Math.min(100, ((13 - pH) / 6) * 100)) + '%';
      const hint = panelBody.querySelector('#ctl-hint');
      if (hint) {
        if (v >= 18 && v < 20 && !labState.titration.done) hint.textContent = '⚠️ 出现局部变色、摇动后消失 → 建议逐滴滴加';
        else if (labState.titration.done) hint.textContent = '🎉 溶液恰好变为无色，到达滴定终点！';
        else hint.textContent = '';
      }
    }
  }
  refreshProgress();
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// 初次渲染（遮罩后可见）
renderer.render(scene, camera);
console.log('🧪 虚拟实验室已启动');

// 健康报告：验证 WebGL 渲染是否真的出图
try {
  const gl = renderer.getContext();
  const pr = renderer.getPixelRatio();
  const px = new Uint8Array(4);
  gl.readPixels(Math.floor(innerWidth * pr / 2), Math.floor(innerHeight * pr / 2), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const summary = `three ready; exps=${EXPERIMENTS.length}; interactives=${lab.interactives.length}; centerRGBA=${px.join(',')}`;
  console.log(summary);
  fetch('/api/log', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'ready', msg: summary }) }).catch(() => {});
} catch (e) {
  fetch('/api/log', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'ready-fail', msg: String(e && e.message || e) }) }).catch(() => {});
}
