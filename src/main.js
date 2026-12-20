// 主场景：四区实验室 + 第一人称 + 传送 + 物理拾取 + 桌宠
import * as THREE from './vendor/three.module.js';
import * as CANNON from './vendor/cannon-es.js';
import { buildLab, labState } from './lab.js';
import { buildFreeLab, freeState } from './freeLab.js';
import { buildPet } from './pet.js';
import { initAssistant } from './assistant.js';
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
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x141a28);
scene.fog = new THREE.Fog(0x141a28, 16, 46);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 80);
camera.rotation.order = 'YXZ';
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.3, 0.45, 0.82);
composer.addPass(bloomPass);

// ---------- 灯光 ----------
scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x2c323d, 1.1));
const dir = new THREE.DirectionalLight(0xfff2dd, 1.4);
dir.position.set(6, 12, 5);
scene.add(dir);
const dir2 = new THREE.DirectionalLight(0x8899ff, 0.35);
dir2.position.set(-6, 8, -4);
scene.add(dir2);

// ---------- Canvas 纹理 helper ----------
function makeCanvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function std(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: opts.roughness ?? 0.7, metalness: opts.metalness ?? 0.05, transparent: opts.transparent ?? false, opacity: opts.opacity ?? 1 });
}
function box(w, h, d, color, opts) {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), std(color, opts));
}

// ---------- 房间 20x20 ----------
const W = 20, D = 20, H = 4.6;
function buildRoom() {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x2a3350, roughness: 0.95 });
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0x333a58, roughness: 0.95 });

  // 瓷砖地面
  const floorTex = makeCanvasTex(256, 256, (c) => {
    c.fillStyle = '#8f97a8'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i <= 2; i++) for (let j = 0; j <= 2; j++) {
      const x = i * 128, y = j * 128;
      c.fillStyle = (i + j) % 2 ? '#969db0' : '#9aa2b4';
      c.fillRect(x, y, 128, 128);
    }
    c.strokeStyle = '#5c6478'; c.lineWidth = 4;
    for (let i = 0; i <= 256; i += 128) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 256); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(256, i); c.stroke(); }
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(5, 5);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2;
  g.add(floor);

  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), ceilMat);
  ceil.rotation.x = Math.PI / 2; ceil.position.y = H;
  g.add(ceil);

  const walls = [
    [0, H / 2, -D / 2, W, H, 1], [0, H / 2, D / 2, W, H, 1],
    [-W / 2, H / 2, 0, 1, H, D], [W / 2, H / 2, 0, 1, H, D]
  ];
  for (const [x, y, z, w, h, d] of walls) {
    const wl = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    wl.position.set(x, y, z);
    g.add(wl);
  }

  // 腰线
  for (const [x, z, w, d] of [[0, -D / 2 + 0.01, W, 0.02], [0, D / 2 - 0.01, W, 0.02], [-W / 2 + 0.01, 0, 0.02, D], [W / 2 - 0.01, 0, 0.02, D]]) {
    const tr = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), new THREE.MeshStandardMaterial({ color: 0x4a5a8a }));
    tr.position.set(x, 1.15, z);
    g.add(tr);
  }

  // 白瓷砖墙裙
  const wainscotTex = makeCanvasTex(256, 256, (c) => {
    c.fillStyle = '#e8ecef'; c.fillRect(0, 0, 256, 256);
    c.strokeStyle = '#b4bec9'; c.lineWidth = 4;
    for (let i = 0; i <= 256; i += 64) {
      c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 256); c.stroke();
      c.beginPath(); c.moveTo(0, i); c.lineTo(256, i); c.stroke();
    }
  });
  wainscotTex.wrapS = wainscotTex.wrapT = THREE.RepeatWrapping;
  wainscotTex.repeat.set(12, 1);
  const wainscotMat = new THREE.MeshStandardMaterial({ map: wainscotTex, roughness: 0.45 });
  const wainscotW = new THREE.Mesh(new THREE.BoxGeometry(W, 1.1, 0.02), wainscotMat);
  wainscotW.position.set(0, 0.55, -D / 2 + 0.025);
  const wainscotE = wainscotW.clone(); wainscotE.position.z = D / 2 - 0.025;
  const wainscotN = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.1, D), wainscotMat);
  wainscotN.position.set(-W / 2 + 0.025, 0.55, 0);
  const wainscotS = wainscotN.clone(); wainscotS.position.x = W / 2 - 0.025;
  g.add(wainscotW, wainscotE, wainscotN, wainscotS);

  // 窗户（左右墙，窗外天空）
  const winTex = makeCanvasTex(512, 320, (c) => {
    const grad = c.createLinearGradient(0, 0, 0, 320);
    grad.addColorStop(0, '#9cc8f0'); grad.addColorStop(1, '#d8ecf8');
    c.fillStyle = grad; c.fillRect(0, 0, 512, 320);
    c.fillStyle = '#ffffff';
    c.beginPath(); c.arc(110, 70, 42, 0, 7); c.arc(160, 60, 52, 0, 7); c.arc(205, 76, 36, 0, 7); c.fill();
    c.beginPath(); c.arc(360, 150, 44, 0, 7); c.arc(412, 136, 52, 0, 7); c.fill();
    c.fillStyle = '#7fae6a'; c.fillRect(0, 245, 512, 75);
    c.fillStyle = '#6a9a58';
    c.beginPath(); c.arc(70, 245, 42, Math.PI, 0); c.arc(190, 245, 58, Math.PI, 0); c.arc(330, 245, 48, Math.PI, 0); c.arc(455, 245, 42, Math.PI, 0); c.fill();
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x4a3a28, roughness: 0.6 });
  for (const side of [-1, 1]) {
    for (const wz of [-6, 3]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.9), new THREE.MeshBasicMaterial({ map: winTex }));
      win.position.set(side * (W / 2 - 0.02), 2.45, wz);
      win.rotation.y = side * -Math.PI / 2;
      g.add(win);
      const frames = [
        [0, 0.97, 0, 2.7, 0.08, 0.06], [0, -0.97, 0, 2.7, 0.08, 0.06],
        [-1.3, 0, 0, 0.08, 1.95, 0.06], [1.3, 0, 0, 0.08, 1.95, 0.06],
        [0, 0, 0, 0.08, 1.95, 0.06]
      ];
      for (const [fx, fy, fz, fw, fh, fd] of frames) {
        const fm = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, fd), frameMat);
        fm.position.set(side * (W / 2 - 0.015), 2.45 + fy, wz + fz);
        g.add(fm);
      }
    }
  }

  // 通风橱（左墙前）
  const fume = new THREE.Group();
  fume.position.set(-W / 2 + 1.35, 0, -6);
  const fumeBody = box(2.0, 2.3, 1.0, 0xb8c4d0, { roughness: 0.55 });
  fumeBody.position.y = 1.6;
  const fumeTable = box(2.15, 0.9, 1.05, 0x77828f, { roughness: 0.6 });
  fumeTable.position.y = 0.45;
  const fumeGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.15), new THREE.MeshPhysicalMaterial({ color: 0xd8e8f4, transparent: true, opacity: 0.2 }));
  fumeGlass.position.set(0, 1.9, 0.505);
  const fumeLight = new THREE.PointLight(0xeef4ff, 0.8, 3, 2);
  fumeLight.position.set(0, 2.2, 0.2);
  fume.add(fumeBody, fumeTable, fumeGlass, fumeLight);
  fume.rotation.y = Math.PI / 2;
  g.add(fume);

  // 灭火器
  const ext = new THREE.Group();
  ext.position.set(-W / 2 + 0.8, 0, 8.6);
  const extBody = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.5, 18), std(0xd03030, { roughness: 0.45 }));
  extBody.position.y = 0.55;
  const extTop = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.13, 10), std(0x222222, { metalness: 0.5 }));
  extTop.position.y = 0.85;
  const extHandle = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 8, 14), std(0x333333, { metalness: 0.5 }));
  extHandle.position.y = 0.9;
  ext.add(extBody, extTop, extHandle);
  g.add(ext);

  // 急救箱
  const kit = box(0.5, 0.4, 0.16, 0xf2f2f2, { roughness: 0.5 });
  kit.position.set(W / 2 - 0.75, 1.55, 8.6);
  const crossTex = makeCanvasTex(64, 64, (c) => {
    c.fillStyle = '#f2f2f2'; c.fillRect(0, 0, 64, 64);
    c.fillStyle = '#d03030'; c.fillRect(24, 8, 16, 48); c.fillRect(8, 24, 48, 16);
  });
  const cross = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), new THREE.MeshBasicMaterial({ map: crossTex }));
  cross.position.set(W / 2 - 0.75, 1.55, 8.6 + 0.085);
  g.add(kit, cross);

  // 灯管
  for (const lx of [-6, 0, 6]) for (const lz of [-5, 5]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.06, 0.14), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.3 }));
    bar.position.set(lx, H - 0.06, lz);
    g.add(bar);
    const pl = new THREE.PointLight(0xdde6ff, 0.42, 12, 2);
    pl.position.set(lx, H - 0.25, lz);
    g.add(pl);
  }

  // 区域地毯
  const zoneCols = [0x4d5a9e, 0x8a6a3a, 0x9e4d6a, 0x3a8a5e];
  const zones = [
    { x: -6, z: -7.5, label: '氢电催化实验区' },
    { x: 0, z: -7.5, label: '基础电路实验区' },
    { x: 6, z: -7.5, label: '酸碱滴定实验区' },
    { x: 0, z: 2, label: '自由实验室' }
  ];
  zones.forEach((z, i) => {
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.4), new THREE.MeshStandardMaterial({ color: zoneCols[i], roughness: 0.95, transparent: true, opacity: 0.5 }));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(z.x, 0.012, z.z);
    g.add(rug);
    // 名牌
    const signTex = makeCanvasTex(512, 128, (c) => {
      c.fillStyle = 'rgba(10,16,30,0.9)'; c.fillRect(0, 0, 512, 128);
      c.strokeStyle = '#7aa8ff'; c.lineWidth = 6; c.strokeRect(6, 6, 500, 116);
      c.fillStyle = '#e8efff'; c.font = 'bold 52px "Microsoft YaHei",sans-serif'; c.textAlign = 'center';
      c.fillText(z.label, 256, 82);
    });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8), new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide }));
    sign.position.set(z.x, 3.6, z.z - 1.4);
    g.add(sign);
  });

  // 安全海报（后墙上方）
  const posters = [
    { text: '安全第一', sub: '实验前检查装置气密性', x: -3 },
    { text: '规范操作', sub: '加热时试管口不对人', x: 0 },
    { text: '节约药品', sub: '取用药品遵守用量规则', x: 3 }
  ];
  posters.forEach(p => {
    const t = makeCanvasTex(256, 320, (c) => {
      c.fillStyle = '#f5f1e6'; c.fillRect(0, 0, 256, 320);
      c.strokeStyle = '#d8a050'; c.lineWidth = 10; c.strokeRect(8, 8, 240, 304);
      c.fillStyle = '#c0392b'; c.font = 'bold 44px "Microsoft YaHei",sans-serif'; c.textAlign = 'center';
      c.fillText(p.text, 128, 110);
      c.fillStyle = '#333'; c.font = '22px "Microsoft YaHei",sans-serif';
      c.fillText(p.sub, 128, 170);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.4), new THREE.MeshBasicMaterial({ map: t }));
    m.position.set(p.x, 2.9, -D / 2 + 0.03);
    g.add(m);
  });

  // 元素周期表（左墙简化版）
  const ptTex = makeCanvasTex(640, 360, (c) => {
    c.fillStyle = '#f4f2ec'; c.fillRect(0, 0, 640, 360);
    c.strokeStyle = '#999'; c.lineWidth = 2;
    const els = ['H', 'He', 'Li', 'Be', 'B', 'C', 'N', 'O', 'F', 'Ne', 'Na', 'Mg', 'Al', 'Si', 'P', 'S', 'Cl', 'Ar'];
    for (let i = 0; i < 18; i++) {
      const x = 40 + (i % 8) * 72, y = 50 + Math.floor(i / 8) * 130;
      c.strokeRect(x, y, 60, 60);
      c.fillStyle = '#2a4a8a'; c.font = 'bold 30px sans-serif'; c.textAlign = 'center';
      c.fillText(els[i], x + 30, y + 42);
    }
    c.fillStyle = '#333'; c.font = 'bold 36px "Microsoft YaHei",sans-serif';
    c.fillText('元素周期表（节选）', 320, 330);
  });
  const pt = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.9), new THREE.MeshBasicMaterial({ map: ptTex }));
  pt.position.set(-W / 2 + 0.03, 2.4, -4);
  pt.rotation.y = Math.PI / 2;
  g.add(pt);

  // 黑板（右墙：今日实验清单）
  const boardTex = makeCanvasTex(640, 260, (c) => {
    c.fillStyle = '#17322a'; c.fillRect(0, 0, 640, 260);
    c.fillStyle = '#cfe8d8'; c.font = '40px KaiTi,serif'; c.textAlign = 'center';
    c.fillText('今日实验清单', 320, 70);
    c.font = '28px KaiTi,serif';
    c.fillText('氢电催化 · 基础电路 · 酸碱滴定', 320, 130);
    c.fillText('自由实验室：混合试剂 · 观察反应', 320, 180);
    c.fillText('AI 助教随时答疑', 320, 230);
  });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.4), new THREE.MeshBasicMaterial({ map: boardTex }));
  board.position.set(W / 2 - 0.03, 2.6, -4);
  board.rotation.y = -Math.PI / 2;
  g.add(board);

  return g;
}
scene.add(buildRoom());

// ---------- 物理世界 ----------
const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) });
world.broadphase = new CANNON.SAPBroadphase(world);
world.allowSleep = true;
const groundBody = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() });
groundBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
world.addBody(groundBody);
// 四周墙（防球飞出）
const wallBodies = [
  [0, 0, -D / 2, 20, 1], [0, 0, D / 2, 20, 1], [-W / 2, 0, 0, 1, 20], [W / 2, 0, 0, 1, 20]
];
for (const [x, y, z, w, d] of wallBodies) {
  const b = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(w / 2, 2.5, d / 2)), position: new CANNON.Vec3(x, 2.5, z) });
  world.addBody(b);
}

// ---------- 三个实验台（移到新位置） ----------
const lab = buildLab(scene);
lab.groups.electrolysis.position.set(-6, 0, -7.5);
lab.groups.circuit.position.set(0, 0, -7.5);
lab.groups.titration.position.set(6, 0, -7.5);

// ---------- 自由实验室 ----------
const freeLab = buildFreeLab(scene, world);
for (const p of freeLab.pickables) {
  p.mesh.traverse(o => { o.userData.__pickable = p; });
}

// ---------- 桌宠 ----------
const pet = buildPet(scene);
for (const child of pet.group.children) child.userData.__pet = true;

// ---------- 玩家 ----------
const player = { pos: new THREE.Vector3(0, 1.62, 6.2), yaw: 0, pitch: 0 };
const keys = {};
const SPEED = 3.4;
const R = 0.35;
const colliders = [
  { minX: -9.55, maxX: 9.55, minZ: -9.85, maxZ: -9.35 }, { minX: -9.55, maxX: 9.55, minZ: 9.35, maxZ: 9.85 },
  { minX: -9.85, maxX: -9.35, minZ: -9.85, maxZ: 9.85 }, { minX: 9.35, maxX: 9.85, minZ: -9.85, maxZ: 9.85 },
  { minX: -7.35, maxX: -4.65, minZ: -8.2, maxZ: -6.95 }, { minX: -1.35, maxX: 1.35, minZ: -8.2, maxZ: -6.95 },
  { minX: 4.65, maxX: 7.35, minZ: -8.2, maxZ: -6.95 },
  { minX: -1.75, maxX: 1.75, minZ: 1.15, maxZ: 2.9 },
  { minX: -6.6, maxX: -4.4, minZ: 1.65, maxZ: 2.4 }, { minX: 4.4, maxX: 6.6, minZ: 1.65, maxZ: 2.4 },
  { minX: -6.4, maxX: -4.6, minZ: -4.6, maxZ: -3.4 }
  , { minX: 2.3, maxX: 5.7, minZ: 8.55, maxZ: 9.85 }, { minX: 5.9, maxX: 9.3, minZ: 8.55, maxZ: 9.85 }
];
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

// ---------- 传送 ----------
const SPOTS = {
  electrolysis: { pos: [-6, 1.62, -5.3], yaw: 0 },
  circuit: { pos: [0, 1.62, -5.3], yaw: 0 },
  titration: { pos: [6, 1.62, -5.3], yaw: 0 },
  free: { pos: [0, 1.62, 6.6], yaw: 0 }
};
function teleport(spotId) {
  const s = SPOTS[spotId];
  if (!s) return;
  player.pos.set(s.pos[0], s.pos[1], s.pos[2]);
  player.yaw = s.yaw;
  player.pitch = 0;
}

// ---------- 开场选择 ----------
const overlay = document.getElementById('overlay');
const loading = document.getElementById('loading');
let locked = false, started = false;

function enterFromOverlay(spotId, panelId) {
  if (started) return;
  loading.classList.remove('hidden');
  requestAnimationFrame(() => requestAnimationFrame(() => {
    loading.classList.add('hidden');
    overlay.classList.add('hidden');
    started = true;
    teleport(spotId);
    if (panelId) openPanel(panelId);
    else canvas.requestPointerLock && canvas.requestPointerLock();
  }));
}
document.getElementById('enter-electrolysis').addEventListener('click', () => enterFromOverlay('electrolysis', 'electrolysis'));
document.getElementById('enter-circuit').addEventListener('click', () => enterFromOverlay('circuit', 'circuit'));
document.getElementById('enter-titration').addEventListener('click', () => enterFromOverlay('titration', 'titration'));
document.getElementById('enter-free').addEventListener('click', () => enterFromOverlay('free', null));

// HUD 区域切换
for (const [id, spot] of [['zone-electrolysis', 'electrolysis'], ['zone-circuit', 'circuit'], ['zone-titration', 'titration'], ['zone-free', 'free']]) {
  const btn = document.getElementById(id);
  if (btn) btn.addEventListener('click', () => { if (started) { teleport(spot); if (spot !== 'free') openPanel(spot); } });
}
const kbBtn = document.getElementById('zone-knowledge');
if (kbBtn) kbBtn.addEventListener('click', () => { if (started) openPanel('knowledge'); });
const fhBtn = document.getElementById('zone-freehelp');
if (fhBtn) fhBtn.addEventListener('click', () => { if (started) openPanel('freehelp'); });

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
  player.yaw -= e.movementX * 0.0022;
  player.pitch -= e.movementY * 0.0022;
  player.pitch = Math.max(-1.35, Math.min(1.35, player.pitch));
});
function isTyping() {
  const el = document.activeElement;
  return el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA');
}
addEventListener('keydown', e => { keys[e.code] = true; if (e.code === 'KeyE' && !isTyping()) handleClick(); });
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
let hoverInteractive = null, hoverPickable = null, hoverPet = false;

function raycast() {
  raycaster.setFromCamera(center, camera);
  hoverInteractive = null;
  const ihits = raycaster.intersectObjects(lab.interactives.map(i => i.mesh), true);
  for (const h of ihits) {
    let o = h.object;
    while (o) {
      if (o.userData && o.userData.__interactive) { hoverInteractive = o.userData.__interactive; break; }
      o = o.parent;
    }
    if (hoverInteractive) break;
  }
  hoverPickable = null;
  if (!hoverInteractive) {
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
  hoverPet = false;
  if (!hoverInteractive && !hoverPickable) {
    const petHits = raycaster.intersectObjects(pet.group.children, true);
    hoverPet = petHits.length > 0;
  }
  // 提示
  if (hoverInteractive) { promptEl.classList.remove('hidden'); promptText.textContent = hoverInteractive.hint + '（点击 或 按 E）'; }
  else if (hoverPet) { promptEl.classList.remove('hidden'); promptText.textContent = '🤖 点击与 AI 助教对话'; }
  else if (hoverPickable) {
    promptEl.classList.remove('hidden');
    if (held) {
      if (hoverPickable.kind === 'container' && (held.kind === 'reagent' || held.kind === 'solid' || held.isLamp)) {
        promptText.textContent = held.isLamp ? `用酒精灯加热${hoverPickable.name}（点击/E）` : `将${held.name}加入${hoverPickable.name}（点击/E）`;
      } else promptText.textContent = `放下 ${held.name}（点击/E，抛掷）`;
    } else promptText.textContent = `拿起 ${hoverPickable.name}（点击 或 按 E）`;
  } else promptEl.classList.add('hidden');
}
for (const it of lab.interactives) it.mesh.userData.__interactive = it;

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
  showToast('拿起了 ' + item.name + '，对准容器按 E 可倒入/放入，对准空地按 E 放下');
}
function dropHeld(withThrow) {
  const item = held;
  if (!item) return;
  item.held = false;
  held = null;
  heldLabel.classList.add('hidden');
  if (!item.body) {
    // 无物理体的器具（酒精灯）：放回原位
    if (item.home) item.mesh.position.copy(item.home);
    item.mesh.rotation.set(0, 0, 0);
  } else {
    const p = item.mesh.position;
    item.body.position.set(p.x, p.y, p.z);
    item.body.velocity.setZero();
    item.body.angularVelocity.setZero();
    if (withThrow) {
      const fwd = new THREE.Vector3();
      camera.getWorldDirection(fwd);
      item.body.velocity.set(fwd.x * 5.5, 1.8, fwd.z * 5.5);
    }
    item.body.type = CANNON.Body.DYNAMIC;
    item.body.wakeUp();
  }
}
function doPourOrDrop(target) {
  if (target.kind !== 'container') { dropHeld(true); return; }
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
    dropHeld(true);
  }
}

function handleClick() {
  if (hoverPet) { document.getElementById('chat').classList.remove('hidden'); document.exitPointerLock && document.exitPointerLock(); return; }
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
  if (held) dropHeld(true);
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
  currentPanel = id;
  panelEl.classList.remove('hidden');
  document.exitPointerLock && document.exitPointerLock();
  if (id === 'knowledge') buildKnowledgeBody();
  else if (id === 'freehelp') buildFreeHelpBody();
  else if (expMap[id]) { panelTitle.textContent = '🧪 ' + expMap[id].name; buildPanelBody(id); }
}
document.getElementById('panel-close').addEventListener('click', () => { panelEl.classList.add('hidden'); currentPanel = null; });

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
  <li><b>热</b>：手持酒精灯，对准装有水的容器按 E 加热（观察沸腾）</li>
  <li><b>抛</b>：手持物品对准空地按 E 放下（带抛掷速度）</li>
  <li><b>玩</b>：物理角有弹力球和木块，抛起来看碰撞弹跳！</li>
  </ul>
  <h3>试试这些反应（高中范围）</h3><ul>
  <li>锌粒 + 盐酸 → 产生气泡（氢气）</li>
  <li>镁条 + 盐酸 → 剧烈气泡</li>
  <li>大理石 + 盐酸 → 产生气泡（二氧化碳）</li>
  <li>酚酞 + NaOH → 溶液变红；再加盐酸中和 → 红色褪去</li>
  <li>石蕊 + 盐酸 → 变红；石蕊 + NaOH → 变蓝</li>
  </ul>
  <div class="note">⚠️ 反应现象为教学演示（颜色/气泡定性示意），非真实定量数据。</div>`;
}

function buildPanelBody(id) {
  const exp = expMap[id];
  let html = `<h3>实验目的</h3><p>${esc(exp.purpose)}</p>`;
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
    drop.addEventListener('click', () => { lab.titrate(); refreshPanelReadings(); });
    shake.addEventListener('click', () => { labState.titration.shaking = 1.2; });
    reset.addEventListener('click', () => {
      labState.titration.volume = 0; labState.titration.done = false; labState.titration.streaming = false;
      labState.progress.titration = false;
      stream.textContent = '💧 连续滴加';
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

// ---------- 进度 ----------
function refreshProgress() {
  for (const el of document.querySelectorAll('#progress-dots i')) {
    el.classList.toggle('done', !!labState.progress[el.dataset.exp]);
  }
  const f = document.querySelector('#progress-dots i[data-exp="free"]');
  if (f) f.classList.toggle('done', !!freeState.done);
}

// ---------- 桌宠气泡 ----------
const petBubble = document.getElementById('pet-bubble');
const petBubbleText = document.getElementById('pet-bubble-text');
const bubbleV = new THREE.Vector3();
let bubbleTimer = null;
function petSay(text) {
  pet.setTalking(true);
  petBubbleText.textContent = text.length > 90 ? text.slice(0, 90) + '…' : text;
  petBubble.classList.remove('hidden');
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => {
    pet.setTalking(false);
    petBubble.classList.add('hidden');
  }, Math.min(6000, 1500 + text.length * 25));
  petBubble._full = text;
}
petBubble.addEventListener('click', () => {
  document.getElementById('chat').classList.remove('hidden');
  document.exitPointerLock && document.exitPointerLock();
});

// ---------- AI 助教 ----------
initAssistant({
  getContext: () => ({
    currentExperiment: currentPanel && expMap[currentPanel] ? currentPanel : null,
    progress: { ...labState.progress, free: freeState.done },
    experiments: EXPERIMENTS
  }),
  onReply: (text) => petSay(text)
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
  camera.position.copy(player.pos);
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;
}

let frameCount = 0;
const heldOffset = new THREE.Vector3();
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = performance.now() / 1000;

  // 物理
  physAcc += dt;
  while (physAcc >= FIXED) { world.step(FIXED); physAcc -= FIXED; }

  if (started) move(dt);
  lab.update(dt);
  freeLab.update(dt);

  // 手持物位置
  if (held) {
    const fwd = new THREE.Vector3();
    camera.getWorldDirection(fwd);
    heldOffset.copy(camera.position).addScaledVector(fwd, 1.5);
    heldOffset.y -= 0.28;
    held.mesh.position.lerp(heldOffset, Math.min(1, dt * 10));
    held.mesh.rotation.y += dt * 0.5;
  }

  // 桌宠跟随
  const petTarget = new THREE.Vector3(
    camera.position.x + Math.sin(player.yaw + Math.PI / 2) * 1.0,
    1.35,
    camera.position.z + Math.cos(player.yaw + Math.PI / 2) * 1.0
  );
  pet.update(dt, t, petTarget);

  // 气泡定位（宠物头顶 → 屏幕）
  if (!petBubble.classList.contains('hidden')) {
    bubbleV.copy(pet.group.position);
    bubbleV.y += 0.5;
    bubbleV.project(camera);
    if (bubbleV.z > 1 || bubbleV.z < -1) { petBubble.classList.add('hidden'); return; }
    const sx = (bubbleV.x * 0.5 + 0.5) * innerWidth;
    const sy = (-bubbleV.y * 0.5 + 0.5) * innerHeight;
    petBubble.style.left = Math.min(innerWidth - 230, Math.max(8, sx - 110)) + 'px';
    petBubble.style.top = Math.max(8, Math.min(innerHeight - 60, sy - 46)) + 'px';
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
  const summary = `three ready; exps=${EXPERIMENTS.length}; interactives=${lab.interactives.length}; pickables=${freeLab.pickables.length}; knowledge=${KNOWLEDGE ? 'ok' : 'no'}; centerRGBA=${px.join(',')}`;
  console.log(summary);
  fetch('/api/log', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'ready', msg: summary }) }).catch(() => {});
} catch (e) {
  fetch('/api/log', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'ready-fail', msg: String(e && e.message || e) }) }).catch(() => {});
}
