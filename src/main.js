// 主场景：四间独立实验室 + 第一人称 + 房间切换 + 物理拾取 + 2D 桌宠 + 步骤引导
import * as THREE from './vendor/three.module.js';
import * as CANNON from './vendor/cannon-es.js';
import { buildLab, labState, completeStep } from './lab.js';
import { buildFreeLab, freeState, TASKS } from './freeLab.js';
import { initAssistant } from './assistant.js';
import { initPet2D } from './pet2d.js';
import { buildElectrolysisRoom, buildCircuitRoom, buildTitrationRoom, buildFreeRoom } from './rooms.js';
import { EffectComposer } from './vendor/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './vendor/jsm/postprocessing/UnrealBloomPass.js';

let EXPERIMENTS = [], KNOWLEDGE = null;
try { EXPERIMENTS = (await (await fetch('/data/experiments.json')).json()).experiments; } catch (e) {}
try { KNOWLEDGE = await (await fetch('/data/knowledge.json')).json(); } catch (e) {}

// ---------- 渲染器 ----------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0e18);
scene.fog = new THREE.Fog(0x0b0e18, 14, 40);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 90);
camera.rotation.order = 'YXZ';
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.3, 0.45, 0.82);
composer.addPass(bloomPass);

// ---------- 全局灯光 ----------
scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x181c26, 0.85));
const dir = new THREE.DirectionalLight(0xfff2dd, 1.7);
dir.position.set(-3, 16, -3);
dir.castShadow = true;
dir.shadow.mapSize.set(2048, 2048);
dir.shadow.camera.near = 2;
dir.shadow.camera.far = 60;
dir.shadow.camera.left = -14;
dir.shadow.camera.right = 14;
dir.shadow.camera.top = 14;
dir.shadow.camera.bottom = -14;
dir.shadow.bias = -0.0004;
scene.add(dir);
scene.add(dir.target);

// ---------- 物理世界 ----------
const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) });
world.broadphase = new CANNON.SAPBroadphase(world);
world.allowSleep = true;
const groundBody = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() });
groundBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
world.addBody(groundBody);

// ---------- 四间房间 ----------
const roomDefs = {
  electrolysis: buildElectrolysisRoom(),
  circuit: buildCircuitRoom(),
  titration: buildTitrationRoom(),
  free: buildFreeRoom()
};
for (const def of Object.values(roomDefs)) scene.add(def.group);

// ---------- 三个实验装置（挂入对应房间）----------
const lab = buildLab(scene);
roomDefs.electrolysis.group.add(lab.groups.electrolysis);
roomDefs.circuit.group.add(lab.groups.circuit);
roomDefs.titration.group.add(lab.groups.titration);
for (const it of lab.interactives) it.mesh.userData.__interactive = it;

// ---------- 自由实验室（物理体在世界坐标 +9,+9）----------
const freeLab = buildFreeLab(scene, world, new THREE.Vector3(9, 0, 9));
roomDefs.free.group.add(freeLab.group);
for (const p of freeLab.pickables) {
  p.mesh.traverse(o => { o.userData.__pickable = p; });
}
freeLab.setTaskCallback(t => {
  showToast('🎉 任务完成：' + t.icon + ' ' + t.name + '！');
  if (currentPanel === 'tasks') buildTasksBody();
});
// 全场景阴影
scene.traverse(o => {
  if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
});

// ---------- 房间切换 ----------
let currentRoomId = 'electrolysis';
let colliders = roomDefs.electrolysis.colliders;
let roomOffset = new THREE.Vector3(-9, 0, -9);
roomDefs.circuit.group.visible = false;
roomDefs.titration.group.visible = false;
roomDefs.free.group.visible = false;

function switchRoom(id) {
  if (held) dropHeld(false);
  if (id !== currentRoomId) {
    for (const [rid, def] of Object.entries(roomDefs)) def.group.visible = (rid === id);
    currentRoomId = id;
    colliders = roomDefs[id].colliders;
    const s = roomDefs[id].spawn;
    player.pos.set(s[0], s[1], s[2]);
    player.yaw = s[3] ?? 0; player.pitch = 0;
  }
  roomOffset.copy(roomDefs[id].group.position);
  dir.position.set(roomOffset.x + 5, 15, roomOffset.z + 3);
  dir.target.position.set(roomOffset.x, 0, roomOffset.z);
  panelEl.classList.add('hidden');
  currentPanel = null;
  if (id !== 'free') openPanel(id);
  else { openPanel('freehelp'); showToast('🔬 自由实验室：看左侧任务板，照着步骤做实验！'); }
}

// ---------- 玩家 ----------
const player = { pos: new THREE.Vector3(...roomDefs.electrolysis.spawn), yaw: 0, pitch: 0, vy: 0, grounded: true };
const keys = {};
const SPEED = 3.4;
const R = 0.35;
function collide(p) {
  for (const c of colliders) {
    if (p.x + R > c.minX && p.x - R < c.maxX && p.z + R > c.minZ && p.z - R < c.maxZ) {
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

// ---------- 开场选择 ----------
const overlay = document.getElementById('overlay');
const loading = document.getElementById('loading');
let locked = false, started = false;

function enterFromOverlay(roomId) {
  if (started) return;
  loading.classList.remove('hidden');
  requestAnimationFrame(() => requestAnimationFrame(() => {
    loading.classList.add('hidden');
    overlay.classList.add('hidden');
    started = true;
    switchRoom(roomId);
    if (roomId === 'free') canvas.requestPointerLock && canvas.requestPointerLock();
  }));
}
document.getElementById('enter-electrolysis').addEventListener('click', () => enterFromOverlay('electrolysis'));
document.getElementById('enter-circuit').addEventListener('click', () => enterFromOverlay('circuit'));
document.getElementById('enter-titration').addEventListener('click', () => enterFromOverlay('titration'));
document.getElementById('enter-free').addEventListener('click', () => enterFromOverlay('free'));

// HUD 切换
for (const [id, room] of [['zone-electrolysis', 'electrolysis'], ['zone-circuit', 'circuit'], ['zone-titration', 'titration'], ['zone-free', 'free']]) {
  const btn = document.getElementById(id);
  if (btn) btn.addEventListener('click', () => { if (started) switchRoom(room); });
}
document.getElementById('zone-knowledge').addEventListener('click', () => { if (started) openPanel('knowledge'); });
document.getElementById('zone-freehelp').addEventListener('click', () => { if (started) openPanel('freehelp'); });

canvas.addEventListener('click', () => {
  if (!started) return;
  if (document.pointerLockElement !== canvas) {
    canvas.requestPointerLock && canvas.requestPointerLock();
    return;
  }
  handleClick();
});
document.addEventListener('pointerlockchange', () => { locked = (document.pointerLockElement === canvas); });
document.addEventListener('mousemove', (e) => {
  if (!locked || !started) return;
  if (rotating && held) {
    held.mesh.rotation.y += e.movementX * 0.01;
    held.mesh.rotation.x = Math.max(-1.2, Math.min(1.2, held.mesh.rotation.x + e.movementY * 0.008));
    return;
  }
  player.yaw -= e.movementX * 0.0022;
  player.pitch -= e.movementY * 0.0022;
  player.pitch = Math.max(-1.35, Math.min(1.35, player.pitch));
});
function isTyping() {
  const el = document.activeElement;
  return el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA');
}
let rotating = false;
canvas.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('mousedown', e => { if (e.button === 2 && held && started) rotating = true; });
document.addEventListener('mouseup', e => { if (e.button === 2) rotating = false; });
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'KeyE' && !isTyping()) handleClick();
  if (e.code === 'KeyQ' && held && !isTyping()) dropHeld(true);
  if (e.code === 'KeyF' && !isTyping() && started) fireExtinguisher();
});
addEventListener('keyup', e => { keys[e.code] = false; });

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
let hoverInteractive = null, hoverPickable = null;
let hoverTaskBoard = false;

function raycast() {
  raycaster.setFromCamera(center, camera);
  hoverInteractive = null;
  const curInts = (lab.interactivesByRoom[currentRoomId] || []).map(i => i.mesh);
  const ihits = raycaster.intersectObjects(curInts, true);
  for (const h of ihits) {
    let o = h.object;
    while (o) {
      if (o.userData && o.userData.__interactive) { hoverInteractive = o.userData.__interactive; break; }
      o = o.parent;
    }
    if (hoverInteractive) break;
  }
  hoverPickable = null;
  hoverTaskBoard = false;
  if (!hoverInteractive && currentRoomId === 'free') {
    if (roomDefs.free.taskBoard) {
      const bhits = raycaster.intersectObject(roomDefs.free.taskBoard, true);
      hoverTaskBoard = bhits.length > 0;
    }
    const phits = raycaster.intersectObjects(freeLab.pickables.map(p => p.mesh).filter(m => m.visible && m !== (held ? held.mesh : null)), true);
    for (const h of phits) {
      let o = h.object;
      while (o) {
        if (o.userData && o.userData.__pickable) { hoverPickable = o.userData.__pickable; break; }
        o = o.parent;
      }
      if (hoverPickable) break;
    }
  }
  if (hoverTaskBoard) { promptEl.classList.remove('hidden'); promptText.textContent = '📋 实验任务板 · 点击查看任务步骤'; }
  else if (hoverInteractive) { promptEl.classList.remove('hidden'); promptText.textContent = hoverInteractive.hint + '（点击 或 按 E）'; }
  else if (hoverPickable) {
    promptEl.classList.remove('hidden');
    if (held) {
      if (hoverPickable.kind === 'faucet' && held.kind === 'container') promptText.textContent = `用${held.name}接水（点击/E）`;
      else if (held.isExt) promptText.textContent = '按 F 喷射灭火（对准火焰）';
      else if (held.isMatch && (hoverPickable.kind === 'solid' || hoverPickable.kind === 'container')) promptText.textContent = `用火柴点燃${hoverPickable.name}（点击/E）`;
      else if (held.isTweezers && hoverPickable.kind === 'solid') promptText.textContent = `用镊子夹取${hoverPickable.name}（点击/E）`;
      else if (held.isTweezers && hoverPickable.kind === 'container') promptText.textContent = held.heldSolid ? `将夹取的固体放入${hoverPickable.name}（点击/E）` : '镊子是空的 · 先对准固体瓶夹取';
      else if (hoverPickable.kind === 'container' && (held.kind === 'reagent' || held.kind === 'solid' || held.isLamp)) {
        promptText.textContent = held.isLamp ? `用酒精灯加热${hoverPickable.name}（点击/E）` : `将${held.name}加入${hoverPickable.name}（点击/E）`;
      } else promptText.textContent = `放置 ${held.name}（E）· 抛掷（Q）`;
    } else promptText.textContent = hoverPickable.kind === 'faucet' ? '水龙头 · 点击开水' : `拿起 ${hoverPickable.name}（点击 或 按 E）`;
  } else promptEl.classList.add('hidden');
}

// ---------- 手持系统 ----------
let held = null;
const heldToast = document.getElementById('toast');
const heldLabel = document.getElementById('held-label');
function showToast(text) {
  heldToast.textContent = text;
  heldToast.classList.remove('hidden');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => heldToast.classList.add('hidden'), 3500);
}
function pickUp(item) {
  if (item.kind === 'faucet') {
    const r = freeLab.turnOnWater();
    showToast(r.text);
    return;
  }
  if (item.body) item.body.type = CANNON.Body.KINEMATIC;
  item.held = true;
  held = item;
  heldLabel.textContent = '✋ ' + item.name;
  heldLabel.classList.remove('hidden');
  showToast('拿起了 ' + item.name + '（右键拖动旋转 · 对准容器按 E 倒入/放入 · 按 E 放置 · 按 Q 抛掷）');
}
function fireExtinguisher() {
  if (!held || !held.isExt) {
    showToast('🧯 先到门口拿起灭火器，再按 F 喷射');
    return;
  }
  const fwd = new THREE.Vector3();
  camera.getWorldDirection(fwd);
  const origin = player.pos.clone().addScaledVector(fwd, 0.8).add(roomOffset);
  origin.y += 0.25;
  freeLab.spray(origin, fwd);
  let extinguished = false;
  for (const p of freeLab.pickables) {
    if (p.flameTime && p.flameTime > 0) {
      if (p.mesh.position.distanceTo(origin) < 5) { p.flameTime = 0; extinguished = true; }
    }
  }
  showToast(extinguished ? '🧯 火被扑灭了！' : '🧯 干粉喷射中…（靠近火焰再喷）');
}
function dropHeld(withThrow) {
  const item = held;
  if (!item) return;
  item.held = false;
  held = null;
  heldLabel.classList.add('hidden');
  if (!item.body) {
    if (item.home) item.mesh.position.copy(item.home);
    item.mesh.rotation.set(0, 0, 0);
  } else {
    const fwd = new THREE.Vector3();
    camera.getWorldDirection(fwd);
    if (withThrow) {
      freeLab.dropItem(item, new THREE.Vector3(fwd.x * 5.5, 1.8, fwd.z * 5.5));
    } else {
      // 轻放：射线找放置表面（桌面/层板），否则放准星前方地面
      const halfH = item.shape && item.shape.radius ? item.shape.radius : (item.shape && item.shape.halfExtents ? item.shape.halfExtents.y : 0.08);
      // 摆正（保留水平朝向，去掉俯仰横滚）
      item.mesh.rotation.x = 0;
      item.mesh.rotation.z = 0;
      let place;
      const shits = raycaster.intersectObjects(freeLab.surfaces, false);
      if (shits.length && shits[0].distance < 6) {
        place = shits[0].point.clone().sub(roomOffset);
        place.y += halfH + 0.012;
      } else {
        place = new THREE.Vector3(player.pos.x + fwd.x * 1.3, halfH + 0.02, player.pos.z + fwd.z * 1.3);
      }
      item.mesh.position.copy(place);
      freeLab.dropItem(item, new THREE.Vector3(0, 0, 0));
    }
  }
}
function doPourOrDrop(target) {
  if (target.kind === 'faucet') {
    if (held && held.kind === 'container') {
      held.content.hasWater = true;
      held.content.volume = 1;
      freeLab.refill(held);
      showToast(`🚰 用${held.name}接满了水`);
    } else {
      const r = freeLab.turnOnWater();
      showToast(r.text);
    }
    return;
  }
  if (held && held.isMatch) {
    if (target.kind === 'container') {
      const r = freeLab.ignite(null, target);
      showToast(r.text);
    } else if (target.kind === 'solid') {
      const r = freeLab.ignite(target, null);
      showToast(r.text);
    } else {
      dropHeld(true);
    }
    return;
  }
  if (held && held.isTweezers) {
    if (target.kind === 'solid') {
      const r = freeLab.tweezePick(held, target);
      showToast(r.text);
    } else if (target.kind === 'container') {
      if (held.heldSolid) {
        const r = freeLab.tweezeDrop(target, held.heldSolid);
        showToast(r.text);
        held.heldSolid = null;
        held.tipBall.visible = false;
      } else {
        showToast('镊子里没有夹取物。先对准固体瓶按 E 夹取。');
      }
    } else {
      dropHeld(false);
    }
    return;
  }
  if (target.kind !== 'container') { dropHeld(false); return; }
  if (held.kind === 'reagent') {
    const r = freeLab.pour(target, held);
    showToast(r.text);
    if (r.bubbles) target.content.bubbling = r.bubbles * 2;
  } else if (held.kind === 'solid') {
    const r = freeLab.dropSolid(target, held);
    showToast(r.text);
    held = null;
    heldLabel.classList.add('hidden');
    if (r.bubbles) target.content.bubbling = r.bubbles * 2;
  } else if (held.isLamp) {
    const r = freeLab.heat(target);
    showToast(r.text);
    held.lit = !held.lit;
  } else {
    dropHeld(false);
  }
}

function handleClick() {
  if (hoverTaskBoard) { openPanel('tasks'); return; }
  if (hoverInteractive && hoverInteractive.onClick) {
    const r = hoverInteractive.onClick();
    if (r && r.panel) openPanel(r.panel);
    refreshPanel();
    return;
  }
  if (hoverPickable) {
    if (!held) pickUp(hoverPickable);
    else if (held === hoverPickable) dropHeld(false);
    else doPourOrDrop(hoverPickable);
    return;
  }
  if (held) dropHeld(false);
}

// ---------- 步骤引导 ----------
const STEPS_DEF = {
  electrolysis: [
    ['read', '查看实验器材与说明'],
    ['choose_catalyst', '选择一种催化剂'],
    ['set_voltage', '调节电源电压'],
    ['start', '点击「开始电解」'],
    ['observe', '观察气泡与电流表读数']
  ],
  circuit: [
    ['read', '观察电路台布局'],
    ['close_switch', '点击开关闭合电路'],
    ['drag_slider', '拖动滑片改变电阻'],
    ['open_switch', '断开开关，实验结束']
  ],
  titration: [
    ['read', '观察滴定台初始状态'],
    ['drip', '开始滴加（连续或逐滴）'],
    ['careful', '临近终点时逐滴滴加'],
    ['end', '到达滴定终点'],
    ['record', '点击「记录读数」完成实验']
  ]
};
function allStepsDone(expId) {
  const def = STEPS_DEF[expId];
  if (!def) return true;
  const s = labState[expId].steps;
  return def.every(([k]) => s[k]);
}
document.addEventListener('lab-step', () => {
  if (currentPanel && expMap[currentPanel]) refreshStepList(currentPanel);
  if (currentPanel && allStepsDone(currentPanel)) {
    showToast('🎉 全部步骤完成！实验成功！');
    refreshProgress();
  }
});
let elecRunTime = 0;

// ---------- 面板 ----------
const panelEl = document.getElementById('panel');
const panelBody = document.getElementById('panel-body');
const panelTitle = document.getElementById('panel-title');
let currentPanel = null;
const expMap = {};
for (const e of EXPERIMENTS) expMap[e.id] = e;
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

function openPanel(id) {
  currentPanel = id;
  panelEl.classList.remove('hidden');
  document.exitPointerLock && document.exitPointerLock();
  if (id === 'knowledge') buildKnowledgeBody();
  else if (id === 'freehelp') buildFreeHelpBody();
  else if (id === 'tasks') buildTasksBody();
  else if (expMap[id]) {
    panelTitle.textContent = '🧪 ' + expMap[id].name;
    completeStep(id, 'read');
    buildPanelBody(id);
  }
}
document.getElementById('panel-close').addEventListener('click', () => { panelEl.classList.add('hidden'); currentPanel = null; });

function stepsHtml(expId) {
  const def = STEPS_DEF[expId];
  if (!def) return '';
  const s = labState[expId].steps;
  let html = `<h3>🎯 实验步骤引导</h3><div class="steps">`;
  let currentFound = false;
  def.forEach(([k, label], i) => {
    const done = !!s[k];
    if (!done && !currentFound) { currentFound = true; html += `<div class="step current">▶ ${i + 1}. ${esc(label)}</div>`; }
    else html += `<div class="step ${done ? 'done' : ''}">${done ? '✓' : '○'} ${i + 1}. ${esc(label)}</div>`;
  });
  html += `</div>`;
  return html;
}
function refreshStepList(expId) {
  const el = panelBody.querySelector('#step-guide');
  if (el) el.outerHTML = `<div id="step-guide">${stepsHtml(expId)}</div>`;
}

function buildKnowledgeBody() {
  panelTitle.textContent = '📚 高中实验知识库';
  if (!KNOWLEDGE) { panelBody.innerHTML = '<p>知识库加载失败</p>'; return; }
  let html = `<h3>🧪 化学实验</h3>`;
  for (const e of KNOWLEDGE.chemistry) {
    html += `<div class="quiz-item"><b>${esc(e.title)}</b><div style="color:#9fb4ff;font-size:12px">器材：${esc(e.items.join('、'))}</div><ul>${e.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul></div>`;
  }
  html += `<h3>🔭 物理实验</h3>`;
  for (const e of KNOWLEDGE.physics) {
    html += `<div class="quiz-item"><b>${esc(e.title)}</b><div style="color:#9fb4ff;font-size:12px">器材：${esc(e.items.join('、'))}</div><ul>${e.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul></div>`;
  }
  panelBody.innerHTML = html;
}
function buildFreeHelpBody() {
  panelTitle.textContent = '🔬 自由实验室指南';
  panelBody.innerHTML = `
  <h3>怎么玩</h3><ul>
  <li><b>拿</b>：对准器材架/试剂架上的仪器与试剂，点击或按 E 拿起</li>
  <li><b>倒</b>：手持试剂瓶，对准烧杯/试管/锥形瓶按 E 倒入</li>
  <li><b>投</b>：手持固体瓶，对准容器按 E 放入固体</li>
  <li><b>水</b>：点击水龙头开水；手持容器对准水龙头按 E 接水</li>
  <li><b>热</b>：手持酒精灯，对准装有水的容器按 E 加热（观察沸腾）</li>
  <li><b>抛</b>：手持物品对准空地按 E 放下（带抛掷速度）</li>
  </ul>
  <h3>试试这些反应（高中范围）</h3><ul>
  <li>锌粒 + 盐酸 → 产生气泡（氢气）</li>
  <li>大理石 + 盐酸 → 产生气泡（二氧化碳）</li>
  <li>酚酞 + NaOH → 溶液变红；再加盐酸中和 → 红色褪去</li>
  <li>石蕊 + 盐酸 → 变红；石蕊 + NaOH → 变蓝</li>
  <li>CuSO₄ + NaOH → 蓝色沉淀；FeCl₃ + NaOH → 红褐色沉淀；FeCl₂ + NaOH → 白→灰绿</li>
  <li>AgNO₃ + NaCl → 白色沉淀 AgCl（检验 Cl⁻）；BaCl₂ + H₂SO₄ → 白色沉淀 BaSO₄</li>
  <li>KSCN + FeCl₃ → 溶液变血红色（检验 Fe³⁺）</li>
  <li>铁片 + CuSO₄ → 表面析出红色铜；铜片 + AgNO₃ → 析出银白色 Ag</li>
  <li>钠 + 水 → 浮游燃烧（黄色火焰）；镁条 + 火柴点燃 → 耀眼白光</li>
  <li>氯水 + KI → 溶液变黄（I₂）；再加淀粉 → 变蓝</li>
  <li>乙醇使酸性 KMnO₄ 褪色；乙醛 + 银氨溶液加热 → 银镜；NaOH 溶于水 → 放热</li>
  <li><b>火柴用法</b>：拿火柴对准固体瓶/容器按 E 点燃（镁/铝/铁/硫/碳可燃烧）</li>
  </ul>
  <div class="note">⚠️ 反应现象为教学演示（颜色/气泡定性示意），非真实定量数据。</div>`;
}

function buildTasksBody() {
  panelTitle.textContent = '📋 实验任务板（照着做，做完自动点亮）';
  let html = `<p style="color:#9fb4ff;font-size:12.5px">操作要领：点击/E 拿起器材和试剂 → 手持试剂对准容器按 E 倒入/放入 → 火柴对准可燃物按 E 点燃 → 酒精灯对准容器按 E 加热。</p>`;
  let doneCount = 0;
  for (const t of TASKS) {
    const done = !!freeState.tasks[t.id];
    if (done) doneCount++;
    html += `<div class="quiz-item" style="${done ? 'border:1px solid rgba(125,255,176,.5)' : ''}">
      <b>${done ? '✅' : t.icon} ${esc(t.name)}</b>
      <ul>${t.steps.map((s, i) => `<li style="${done ? 'color:#7dffb0' : ''}">${i + 1}. ${esc(s)}</li>`).join('')}</ul>
    </div>`;
  }
  html = `<div class="reading">完成进度 <b>${doneCount}/${TASKS.length}</b></div>` + html;
  panelBody.innerHTML = html;
}

function buildPanelBody(id) {
  const exp = expMap[id];
  let html = `<div id="step-guide">${stepsHtml(id)}</div>`;
  html += `<h3>实验目的</h3><p>${esc(exp.purpose)}</p>`;
  html += `<h3>实验器材</h3><ul>${exp.equipment.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
  html += `<h3>实验原理</h3><p>${esc(exp.principle)}</p>`;
  html += `<h3>实验步骤</h3><ul>${exp.steps.map((x, i) => `<li>${i + 1}. ${esc(x)}</li>`).join('')}</ul>`;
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
      <div class="btn-row"><button class="pbtn" id="ctl-run">${labState.electrolysis.running ? '⏹ 停止电解' : '▶ 开始电解'}</button></div>
      <div class="reading">电流表 <b id="ctl-amp">0.00 A</b></div>
      <div class="reading">催化剂电阻 <b id="ctl-cres">6.0 Ω</b></div>
      <div class="reading">状态 <b id="ctl-status">${labState.electrolysis.running ? '电解中' : '待机'}</b></div>`;
  } else if (id === 'circuit') {
    html += `
      <label>开关</label>
      <div class="btn-row"><button class="pbtn alt" id="ctl-switch">${labState.circuit.on ? '断开开关' : '闭合开关'}</button></div>
      <label>滑动变阻器滑片</label>
      <input type="range" id="ctl-slider" min="0" max="1" step="0.01" value="${labState.circuit.slider}">
      <label>更换定值电阻</label>
      <select id="ctl-resistor">
        <option value="2" ${labState.circuit.resistor === 2 ? 'selected' : ''}>2 Ω（小电阻 · 灯泡亮）</option>
        <option value="5" ${labState.circuit.resistor === 5 ? 'selected' : ''}>5 Ω</option>
        <option value="20" ${labState.circuit.resistor === 20 ? 'selected' : ''}>20 Ω</option>
        <option value="100" ${labState.circuit.resistor === 100 ? 'selected' : ''}>100 Ω（大电阻 · 灯泡暗）</option>
      </select>
      <div class="reading">电路总电阻 <b id="ctl-rtotal">${(labState.circuit.resistor + 20 * labState.circuit.slider).toFixed(1)} Ω</b></div>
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
      <div class="btn-row">
        <button class="pbtn" id="ctl-record" ${labState.titration.done ? '' : 'disabled style="opacity:.45"'}>📝 记录读数</button>
        <button class="pbtn alt" id="ctl-reset">🔄 重置重做</button>
      </div>`;
  }
  html += `</div>`;
  html += `<h3>安全提示</h3><ul>${exp.safety.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
  html += `<h3>自测题</h3>`;
  exp.quiz.forEach((q, qi) => {
    html += `<div class="quiz-item" data-q="${qi}"><b>${qi + 1}. ${esc(q.question)}</b>`;
    q.options.forEach((o, oi) => { html += `<span class="opt" data-q="${qi}" data-o="${oi}">${String.fromCharCode(65 + oi)}. ${esc(o)}</span>`; });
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
    sel.addEventListener('change', () => { labState.electrolysis.catalyst = sel.value; completeStep('electrolysis', 'choose_catalyst'); });
    range.addEventListener('input', () => { labState.electrolysis.voltage = parseFloat(range.value); vread.textContent = labState.electrolysis.voltage.toFixed(1) + ' V'; completeStep('electrolysis', 'set_voltage'); });
    run.addEventListener('click', () => {
      labState.electrolysis.running = !labState.electrolysis.running;
      if (labState.electrolysis.running) { labState.progress.electrolysis = true; completeStep('electrolysis', 'start'); elecRunTime = 0; }
      run.textContent = labState.electrolysis.running ? '⏹ 停止电解' : '▶ 开始电解';
    });
  } else if (id === 'circuit') {
    const sw = panelBody.querySelector('#ctl-switch');
    const range = panelBody.querySelector('#ctl-slider');
    sw.addEventListener('click', () => {
      labState.circuit.on = !labState.circuit.on;
      if (labState.circuit.on) { labState.progress.circuit = true; completeStep('circuit', 'close_switch'); }
      else completeStep('circuit', 'open_switch');
      sw.textContent = labState.circuit.on ? '断开开关' : '闭合开关';
    });
    range.addEventListener('input', () => { labState.circuit.slider = parseFloat(range.value); completeStep('circuit', 'drag_slider'); });
    const res = panelBody.querySelector('#ctl-resistor');
    if (res) res.addEventListener('change', () => { labState.circuit.resistor = parseFloat(res.value); });
  } else if (id === 'titration') {
    const stream = panelBody.querySelector('#ctl-stream');
    const drop = panelBody.querySelector('#ctl-drop');
    const shake = panelBody.querySelector('#ctl-shake');
    const record = panelBody.querySelector('#ctl-record');
    const reset = panelBody.querySelector('#ctl-reset');
    stream.addEventListener('click', () => {
      if (labState.titration.done) labState.titration.done = false;
      labState.titration.streaming = !labState.titration.streaming;
      completeStep('titration', 'drip');
      stream.textContent = labState.titration.streaming ? '⏸ 停止滴加' : '💧 连续滴加';
    });
    drop.addEventListener('click', () => {
      lab.titrate();
      completeStep('titration', 'drip');
      if (labState.titration.volume >= 18) completeStep('titration', 'careful');
      refreshPanelReadings();
    });
    shake.addEventListener('click', () => { labState.titration.shaking = 1.2; });
    record.addEventListener('click', () => {
      if (!labState.titration.done) return;
      completeStep('titration', 'record');
      labState.progress.titration = true;
      showToast('📝 实验数据已记录！滴定实验完成 🎉');
      refreshProgress();
    });
    reset.addEventListener('click', () => {
      labState.titration.volume = 0; labState.titration.done = false; labState.titration.streaming = false;
      labState.progress.titration = false;
      labState.titration.steps = {};
      stream.textContent = '💧 连续滴加';
      refreshStepList('titration');
    });
  }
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
function refreshPanel() { if (currentPanel && expMap[currentPanel]) buildPanelBody(currentPanel); }

function refreshPanelReadings() {
  if (!currentPanel) return;
  if (currentPanel === 'electrolysis') {
    const el = panelBody.querySelector('#ctl-amp');
    if (el) {
      const c = { graphite: 6, nickel: 3, platinum: 1.5 }[labState.electrolysis.catalyst];
      const I = labState.electrolysis.running ? labState.electrolysis.voltage / c : 0;
      el.textContent = I.toFixed(2) + ' A';
      const cres = panelBody.querySelector('#ctl-cres');
      if (cres) cres.textContent = c.toFixed(1) + ' Ω';
      const st = panelBody.querySelector('#ctl-status');
      if (st) st.textContent = labState.electrolysis.running ? '电解中' : '待机';
    }
  } else if (currentPanel === 'circuit') {
    const el = panelBody.querySelector('#ctl-amp');
    if (el) {
      const R = labState.circuit.resistor + 20 * labState.circuit.slider;
      const I = labState.circuit.on ? 3 / R : 0;
      el.textContent = I.toFixed(2) + ' A';
      panelBody.querySelector('#ctl-volt').textContent = (I * 2).toFixed(2) + ' V';
      const rt = panelBody.querySelector('#ctl-rtotal');
      if (rt) rt.textContent = R.toFixed(1) + ' Ω';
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
        else if (labState.titration.done) hint.textContent = '🎉 溶液恰好变为无色，到达滴定终点！点击「记录读数」完成实验。';
        else hint.textContent = '';
      }
      const rec = panelBody.querySelector('#ctl-record');
      if (rec) rec.disabled = !labState.titration.done;
    }
  }
  refreshProgress();
}

// ---------- 进度 ----------
function refreshProgress() {
  for (const el of document.querySelectorAll('#progress-dots i')) {
    el.classList.toggle('done', !!labState.progress[el.dataset.exp]);
  }
  const f = document.querySelector('#progress-dots i[data-exp="free"]');
  if (f) f.classList.toggle('done', !!freeState.done);
}

// ---------- 2D 桌宠 ----------
const pet2d = initPet2D({
  onOpenChat: () => {
    document.getElementById('chat').classList.remove('hidden');
    document.exitPointerLock && document.exitPointerLock();
  }
});

// ---------- AI 助教 ----------
initAssistant({
  getContext: () => ({
    currentExperiment: currentPanel && expMap[currentPanel] ? currentPanel : null,
    progress: { ...labState.progress, free: freeState.done },
    experiments: EXPERIMENTS
  }),
  onReply: (text) => pet2d.say(text)
});

// ---------- 主循环 ----------
const clock = new THREE.Clock();
let physAcc = 0;
const FIXED = 1 / 60;

function move(dt) {
  if (isTyping()) return;
  const f = (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) - (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0);
  const s = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);
  const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
  const dx = (-sin * f + cos * s) * SPEED * dt;
  const dz = (-cos * f - sin * s) * SPEED * dt;
  player.pos.x += dx; collide(player.pos);
  player.pos.z += dz; collide(player.pos);
  // 蹲下 / 跳跃
  const crouching = !!(keys['ShiftLeft'] || keys['ShiftRight']);
  if (!player.grounded) {
    player.vy -= 20 * dt;
    player.pos.y += player.vy * dt;
    if (player.pos.y <= 1.62) { player.pos.y = 1.62; player.vy = 0; player.grounded = true; }
  } else {
    const targetY = crouching ? 1.05 : 1.62;
    player.pos.y += (targetY - player.pos.y) * Math.min(1, dt * 12);
    if (keys['Space'] && !crouching) { player.vy = 6.8; player.grounded = false; }
  }
  camera.position.copy(player.pos).add(roomOffset);
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;
}

let frameCount = 0;
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05);

  // 物理仅在自由实验室房间运行（离开后物品不再乱动）
  if (currentRoomId === 'free') {
    physAcc += dt;
    while (physAcc >= FIXED) { world.step(FIXED); physAcc -= FIXED; }
    freeLab.update(dt);
  } else {
    physAcc = 0;
  }

  if (started) move(dt);
  lab.update(dt);

  // 电解观察步骤（运行 3 秒后完成）
  if (labState.electrolysis.running) {
    elecRunTime += dt;
    if (elecRunTime > 3) completeStep('electrolysis', 'observe');
  }
  // 滴定终点步骤
  if (labState.titration.done) completeStep('titration', 'end');

  // 手持物位置
  if (held) {
    const fwd = new THREE.Vector3();
    camera.getWorldDirection(fwd);
    const hp = held.mesh.position;
    const targetX = player.pos.x + fwd.x * 1.5;
    const targetY = player.pos.y + fwd.y * 1.5 - 0.28;
    const targetZ = player.pos.z + fwd.z * 1.5;
    hp.x += (targetX - hp.x) * Math.min(1, dt * 10);
    hp.y += (targetY - hp.y) * Math.min(1, dt * 10);
    hp.z += (targetZ - hp.z) * Math.min(1, dt * 10);
    held.mesh.rotation.y += dt * 0.5;
  }

  raycast();
  frameCount++;
  if (frameCount % 30 === 0 && currentPanel) refreshPanelReadings();
  composer.render();
}
loop();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
});

// 健康报告
try {
  composer.render();
  const gl = renderer.getContext();
  const pr = renderer.getPixelRatio();
  const px = new Uint8Array(4);
  gl.readPixels(Math.floor(innerWidth * pr / 2), Math.floor(innerHeight * pr / 2), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const summary = `three ready; exps=${EXPERIMENTS.length}; interactives=${lab.interactives.length}; pickables=${freeLab.pickables.length}; knowledge=${KNOWLEDGE ? 'ok' : 'no'}; rooms=4; centerRGBA=${px.join(',')}`;
  console.log(summary);
  fetch('/api/log', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'ready', msg: summary }) }).catch(() => {});
} catch (e) {
  fetch('/api/log', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'ready-fail', msg: String(e && e.message || e) }) }).catch(() => {});
}
