// 自由实验室（沙盒）：大型试剂柜（57 种药品带标签）+ 器材 + 物理角 + 反应/燃烧/银镜特效
import * as THREE from './vendor/three.module.js';
import * as CANNON from './vendor/cannon-es.js';
import { REAGENTS, SOLIDS, applyPour, applySolid, applyIgnite, applyHeat, computeColor, setFreeMarker } from './reagents.js';

export const freeState = { done: false };
setFreeMarker(() => { freeState.done = true; });

// 高中经典实验任务（学生照着做，做完自动点亮）
export const TASKS = [
  { id: 'na_water', name: '钠与水的反应', icon: '🔥', steps: ['拿烧杯', '到水龙头接水', '从柜中拿「钠 Na」瓶', '把钠投入烧杯'], check: c => c.hasWater && c.metals.includes('na') },
  { id: 'mg_burn', name: '镁条燃烧（耀眼白光）', icon: '✨', steps: ['拿镊子', '用镊子夹取镁条', '放入蒸发皿', '拿火柴点燃蒸发皿'], fire: 'mg' },
  { id: 'fe_cuso4', name: '铁与硫酸铜置换', icon: '🟥', steps: ['拿烧杯', '倒入 CuSO₄ 溶液', '投入铁粉'], check: c => c.metals.includes('fe') && c.ions.includes('cu2+') },
  { id: 'fe3_test', name: '检验 Fe³⁺（血红色）', icon: '🩸', steps: ['拿试管', '倒入 FeCl₃ 溶液', '滴入 KSCN 溶液'], check: c => c.ions.includes('fe3+') && c.ions.includes('scn-') },
  { id: 'silver_mirror', name: '银镜反应', icon: '🪞', steps: ['拿试管', '倒入银氨溶液', '加入乙醛', '用酒精灯加热试管'], check: c => c.mirror },
  { id: 'precip', name: 'Cu(OH)₂ 蓝色沉淀', icon: '🔵', steps: ['拿烧杯', '倒入 CuSO₄ 溶液', '加入 NaOH 溶液'], check: c => !!c.precip && c.precip.name.includes('Cu(OH)') },
  { id: 'zn_hcl', name: '锌与盐酸制氢气', icon: '💨', steps: ['拿烧杯', '投入锌粒', '倒入稀盐酸'], check: c => c.metals.includes('zn') && c.acid > 0 },
  { id: 'starch_iodine', name: '淀粉遇碘变蓝', icon: '💙', steps: ['拿烧杯', '倒入 KI 溶液', '加氯水（生成 I₂）', '加淀粉溶液'], check: c => c.ions.includes('i2') && c.ions.includes('starch') }
];
freeState.tasks = {};
let onTaskDone = null;
function checkTasks(pickables) {
  for (const t of TASKS) {
    if (freeState.tasks[t.id]) continue;
    let done = false;
    if (t.fire) done = pickables.some(p => p.kind === 'container' && p.content.solids.includes(t.fire) && p.flameTime > 0);
    else done = pickables.some(p => p.kind === 'container' && t.check(p.content));
    if (done) {
      freeState.tasks[t.id] = true;
      if (onTaskDone) onTaskDone(t);
    }
  }
}

function std(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: opts.roughness ?? 0.6, metalness: opts.metalness ?? 0.05, transparent: opts.transparent ?? false, opacity: opts.opacity ?? 1 });
}
function glassMat() { return new THREE.MeshPhysicalMaterial({ color: 0xdfeef8, transparent: true, opacity: 0.25, roughness: 0.06 }); }
function box(w, h, d, color, opts) { return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), std(color, opts)); }
function cyl(rt, rb, h, color, opts) { return new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 16), std(color, opts)); }

function makeLabel(text, bg = '#ffffff', fg = '#1a2a4a', small = false) {
  const c = document.createElement('canvas'); c.width = 160; c.height = small ? 44 : 64;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 160, c.height);
  g.strokeStyle = '#444'; g.lineWidth = 2; g.strokeRect(2, 2, 156, c.height - 4);
  g.fillStyle = fg; g.font = (small ? 'bold 15px' : 'bold 20px') + ' "Microsoft YaHei",sans-serif'; g.textAlign = 'center';
  g.fillText(text, 80, small ? 29 : 42);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildFreeLab(scene, world, offset) {
  const group = new THREE.Group();
  scene.add(group);
  const pickables = [];
  const surfaces = [];
  const bubblePool = [];
  const flamePool = [];
  const gasPool = [];
  const O = new THREE.Vector3(offset.x, offset.y, offset.z);

  // ---------- 自由室物理墙 ----------
  for (const [x, z, w, d] of [[0, -6, 12, 0.4], [0, 6, 12, 0.4], [-6, 0, 0.4, 12], [6, 0, 0.4, 12]]) {
    const wb = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(w / 2, 2.5, d / 2)), position: new CANNON.Vec3(x + O.x, 2.5, z + O.z) });
    world.addBody(wb);
  }

  // ---------- 大实验桌 ----------
  const table = new THREE.Group();
  table.position.set(0, 0, 2.6);
  const tableTop = box(3.0, 0.08, 1.4, 0xcfd6e0, { roughness: 0.5 });
  tableTop.position.y = 0.96;
  table.add(tableTop);
  surfaces.push(tableTop);
  for (const [lx, lz] of [[-1.4, -0.6], [1.4, -0.6], [-1.4, 0.6], [1.4, 0.6]]) {
    const leg = box(0.1, 0.96, 0.1, 0x6a7280, { metalness: 0.4 });
    leg.position.set(lx, 0.48, lz);
    table.add(leg);
  }
  group.add(table);
  world.addBody(new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(1.5, 0.04, 0.7)), position: new CANNON.Vec3(O.x, 0.96 + O.y, 2.6 + O.z) }));

  // ---------- 加热位 ----------
  const standLamp = new THREE.Group();
  standLamp.position.set(-1.1, 0.96, 2.9);
  const lampBase = cyl(0.09, 0.1, 0.08, 0x8a5a2a); lampBase.position.y = 0.04;
  const lampBodyM = cyl(0.06, 0.075, 0.09, 0xb8863c); lampBodyM.position.y = 0.12;
  const lampNeck = cyl(0.015, 0.02, 0.04, 0x777777, { metalness: 0.6 }); lampNeck.position.y = 0.19;
  const wick = cyl(0.008, 0.008, 0.05, 0xf0e0b0); wick.position.y = 0.23;
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffa028 }));
  flame.position.y = 0.27; flame.visible = false;
  const flameLight = new THREE.PointLight(0xffa050, 0, 2.5, 2);
  flameLight.position.set(0, 0.3, 0);
  standLamp.add(lampBase, lampBodyM, lampNeck, wick, flame, flameLight);
  group.add(standLamp);
  pickables.push({ id: 'alcohol-lamp', name: '酒精灯', kind: 'tool', mesh: standLamp, body: null, noBody: true, isLamp: true, flame, flameLight, lit: false });

  // ---------- 火柴（点燃工具）----------
  const matchBox = new THREE.Group();
  matchBox.position.set(-1.1, 0.98, 2.55);
  const mbox = box(0.16, 0.06, 0.1, 0xc88a4a, { roughness: 0.6 });
  const mlabel = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.05), new THREE.MeshBasicMaterial({ map: makeLabel('火柴', '#e8d8c0', '#6a4a10', true) }));
  mlabel.position.y = 0.031;
  mbox.add(mlabel);
  matchBox.add(mbox);
  group.add(matchBox);
  pickables.push({ id: 'match', name: '火柴', kind: 'match', isMatch: true, mesh: matchBox, body: null, noBody: true });

  // 镊子（夹取固体）
  const twTray = box(0.3, 0.02, 0.1, 0x3a4358, { roughness: 0.5 });
  twTray.position.set(0.45, 0.98, 2.45);
  group.add(twTray);
  const tweezers = new THREE.Group();
  tweezers.position.set(0.45, 0.99, 2.45);
  const tw1 = box(0.016, 0.03, 0.24, 0xc8ccd8, { metalness: 0.7 });
  tw1.position.set(-0.016, 0.015, 0);
  const tw2 = tw1.clone();
  tw2.position.x = 0.016;
  const tipBall = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), std(0xd0d0d0, { roughness: 0.5 }));
  tipBall.visible = false;
  tweezers.add(tw1, tw2, tipBall);
  group.add(tweezers);
  pickables.push({ id: 'tweezers', name: '镊子', kind: 'tool', isTweezers: true, mesh: tweezers, body: null, noBody: true, heldSolid: null, tipBall });

  // 灭火器（可拾取，按 F 喷射）
  const ext = new THREE.Group();
  ext.position.set(3.2, 0, -0.4);
  const extBodyM = cyl(0.09, 0.09, 0.55, 0xd03030, { roughness: 0.45 });
  extBodyM.position.y = 0.32;
  const extValve = cyl(0.045, 0.05, 0.08, 0x333333, { metalness: 0.6 });
  extValve.position.y = 0.62;
  const extH1 = box(0.16, 0.02, 0.03, 0x222222, { metalness: 0.6 });
  extH1.position.set(-0.05, 0.68, 0);
  const extH2 = box(0.14, 0.02, 0.03, 0x222222, { metalness: 0.6 });
  extH2.position.set(0.03, 0.72, 0);
  const extGauge = cyl(0.022, 0.022, 0.02, 0xf2f2f2);
  extGauge.rotation.x = Math.PI / 2;
  extGauge.position.set(0, 0.66, 0.075);
  const extHoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.05, 0.62, 0), new THREE.Vector3(0.12, 0.5, 0),
    new THREE.Vector3(0.14, 0.3, 0.02), new THREE.Vector3(0.06, 0.18, 0.06)
  ]);
  const extHose = new THREE.Mesh(new THREE.TubeGeometry(extHoseCurve, 16, 0.014, 8), std(0x2a2a2a, { roughness: 0.6 }));
  const extNozzle = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.12, 12), std(0x2a2a2a, { roughness: 0.5 }));
  extNozzle.position.set(0.06, 0.18, 0.06);
  extNozzle.rotation.z = 0.55;
  ext.add(extBodyM, extValve, extH1, extH2, extGauge, extHose, extNozzle);
  group.add(ext);
  pickables.push({ id: 'extinguisher', name: '灭火器', kind: 'extinguisher', isExt: true, mesh: ext, body: null, noBody: true, home: new THREE.Vector3(3.2, 0, -0.4) });

  // ---------- 器材架 ×2（容器类）----------
  function buildRack(x) {
    const rack = new THREE.Group();
    rack.position.set(x, 0, 2.5);
    for (let i = 0; i < 4; i++) {
      const post = box(0.06, 2.0, 0.06, 0x7a6a50);
      post.position.set(-0.75 + i * 0.5, 1.0, 0);
      rack.add(post);
    }
    for (let s = 0; s < 3; s++) {
      const shelf = box(1.66, 0.03, 0.5, 0x8a7a5c);
      shelf.position.y = 0.55 + s * 0.6;
      rack.add(shelf);
      surfaces.push(shelf);
    }
    group.add(rack);
    for (let s = 0; s < 3; s++) {
      world.addBody(new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(0.83, 0.015, 0.25)), position: new CANNON.Vec3(x + O.x, 0.55 + s * 0.6 + O.y, 2.5 + O.z) }));
    }
    return rack;
  }
  buildRack(-4.9);
  buildRack(4.9);

  function register(item, pos) {
    item.mesh.position.copy(pos);
    item.home = pos.clone();
    group.add(item.mesh);
    if (!item.noBody) {
      item.body = new CANNON.Body({
        mass: item.mass ?? 0.4, shape: item.shape,
        position: new CANNON.Vec3(pos.x + O.x, pos.y + O.y, pos.z + O.z),
        material: new CANNON.Material()
      });
      item.body.sleepSpeedLimit = 0.1;
      world.addBody(item.body);
      item.body.sleep();
    }
    pickables.push(item);
    return item;
  }

  function makeContainer({ name, mesh, liquidMesh, size, precipMesh, mirrorMesh }) {
    const item = {
      id: 'c' + Math.random().toString(36).slice(2, 6), name, kind: 'container', mesh, liquidMesh, precipMesh, mirrorMesh, mass: 0.35,
      shape: new CANNON.Box(new CANNON.Vec3(size[0], size[1], size[2])), body: null,
      content: {
        ions: [], acid: 0, base: 0, indicator: null, solids: [], metals: [], poured: [],
        hasWater: false, color: 0xcfe8ff, volume: 0.5, heating: 0, warm: 0, bubbling: 0,
        precip: null, colorRule: null, displace: null, mirror: false, ester: false,
        flameTime: 0, flameKind: null
      }
    };
    liquidMesh.material = std(item.content.color, { transparent: true, opacity: 0.85, roughness: 0.15 });
    if (precipMesh) precipMesh.visible = false;
    if (mirrorMesh) mirrorMesh.visible = false;
    return item;
  }
  function recolor(container) {
    const c = container.content;
    c.color = computeColor(c);
    if (container.liquidMesh) container.liquidMesh.material.color.setHex(c.color);
    if (container.precipMesh) {
      container.precipMesh.visible = !!(c.precip || c.displace);
      container.precipMesh.material.color.setHex(c.precip ? c.precip.color : (c.displace ? c.displace.color : 0xffffff));
    }
    if (container.mirrorMesh) container.mirrorMesh.visible = !!c.mirror;
  }

  // 试管 ×2
  for (let i = 0; i < 2; i++) {
    const t = new THREE.Group();
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.24, 14, 1, true), glassMat());
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.08, 14), std(0xcfe8ff, { transparent: true, opacity: 0.85 }));
    liquid.position.y = -0.07;
    const precip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.04, 12), std(0xffffff));
    precip.position.y = -0.11;
    const mirror = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.09, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0xe8e8ee, metalness: 0.9, roughness: 0.15, side: THREE.DoubleSide }));
    mirror.position.y = -0.05;
    t.add(tube, liquid, precip, mirror);
    register(makeContainer({ name: '试管', mesh: t, liquidMesh: liquid, precipMesh: precip, mirrorMesh: mirror, size: [0.03, 0.12, 0.03] }), new THREE.Vector3(-5.2 + i * 0.15, 0.685, 2.62));
  }
  // 烧杯 ×2
  for (let i = 0; i < 2; i++) {
    const b = new THREE.Group();
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.16, 20, 1, true), glassMat());
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.068, 0.07, 20), std(0xcfe8ff, { transparent: true, opacity: 0.85 }));
    liquid.position.y = -0.02;
    const precip = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.065, 0.035, 20), std(0xffffff));
    precip.position.y = -0.045;
    const mirror = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.078, 0.1, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xe8e8ee, metalness: 0.9, roughness: 0.15, side: THREE.DoubleSide }));
    mirror.position.y = -0.01;
    b.add(glass, liquid, precip, mirror);
    register(makeContainer({ name: '烧杯', mesh: b, liquidMesh: liquid, precipMesh: precip, mirrorMesh: mirror, size: [0.09, 0.08, 0.09] }), new THREE.Vector3(-4.44 + i * 0.22, 0.645, 2.5));
  }
  // 锥形瓶 ×2
  for (let i = 0; i < 2; i++) {
    const f = new THREE.Group();
    const bodyM = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.15, 18), glassMat());
    bodyM.position.y = 0.07;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.07, 12, 1, true), glassMat());
    neck.position.y = 0.17;
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.085, 0.06, 18), std(0xcfe8ff, { transparent: true, opacity: 0.85 }));
    liquid.position.y = 0.05;
    const precip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 0.03, 18), std(0xffffff));
    precip.position.y = 0.03;
    f.add(bodyM, neck, liquid, precip);
    register(makeContainer({ name: '锥形瓶', mesh: f, liquidMesh: liquid, precipMesh: precip, size: [0.1, 0.12, 0.1] }), new THREE.Vector3(-5.05 + i * 0.3, 0.57, 2.5));
  }
  // 量筒
  {
    const c = new THREE.Group();
    const bodyM = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.18, 16, 1, true), glassMat());
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.033, 0.08, 16), std(0xcfe8ff, { transparent: true, opacity: 0.85 }));
    liquid.position.y = -0.03;
    const precip = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.032, 0.03, 16), std(0xffffff));
    precip.position.y = -0.05;
    c.add(bodyM, liquid, precip);
    register(makeContainer({ name: '量筒', mesh: c, liquidMesh: liquid, precipMesh: precip, size: [0.04, 0.09, 0.04] }), new THREE.Vector3(4.4, 0.655, 2.42));
  }
  // 圆底烧瓶
  {
    const f = new THREE.Group();
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.085, 18, 14), glassMat());
    ball.position.y = 0.06;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.03, 0.08, 12, 1, true), glassMat());
    neck.position.y = 0.14;
    const liquid = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), std(0xcfe8ff, { transparent: true, opacity: 0.85 }));
    liquid.position.y = 0.045;
    liquid.scale.y = 0.7;
    const precip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.03, 14), std(0xffffff));
    precip.position.y = -0.015;
    f.add(ball, neck, liquid, precip);
    register(makeContainer({ name: '圆底烧瓶', mesh: f, liquidMesh: liquid, precipMesh: precip, size: [0.09, 0.1, 0.09] }), new THREE.Vector3(5.1, 0.59, 2.62));
  }
  // 蒸发皿
  {
    const e = new THREE.Group();
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.05, 0.045, 20, 1, true), std(0xe8e4dc, { roughness: 0.6, side: THREE.DoubleSide }));
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.02, 18), std(0xcfe8ff, { transparent: true, opacity: 0.85 }));
    liquid.position.y = -0.008;
    const precip = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.055, 0.015, 18), std(0xffffff));
    precip.position.y = -0.012;
    e.add(dish, liquid, precip);
    register(makeContainer({ name: '蒸发皿', mesh: e, liquidMesh: liquid, precipMesh: precip, size: [0.09, 0.025, 0.09] }), new THREE.Vector3(5.4, 0.588, 2.42));
  }
  // 集气瓶
  {
    const j = new THREE.Group();
    const bodyM = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.18, 16, 1, true), glassMat());
    const capM = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.012, 16), std(0xe0e0e0));
    capM.position.y = 0.09;
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.1, 16), std(0xcfe8ff, { transparent: true, opacity: 0.85 }));
    liquid.position.y = -0.02;
    const precip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 16), std(0xffffff));
    precip.position.y = -0.05;
    j.add(bodyM, capM, liquid, precip);
    register(makeContainer({ name: '集气瓶', mesh: j, liquidMesh: liquid, precipMesh: precip, size: [0.06, 0.09, 0.06] }), new THREE.Vector3(5.2, 0.655, 2.42));
  }

  // ---------- 大型试剂柜 ×4（57 种药品带标签）----------
  const liquidKeys = Object.keys(REAGENTS);
  const solidKeys = Object.keys(SOLIDS);
  const totalItems = liquidKeys.length + solidKeys.length;
  const CAB_COUNT = 4;
  const perCab = Math.ceil(totalItems / CAB_COUNT); // 每柜格子数
  const cabinetXs = [-3.9, -1.3, 1.3, 3.9];

  function makeBottle(item, rk, isSolid) {
    const b = new THREE.Group();
    const bodyM = cyl(isSolid ? 0.038 : 0.034, isSolid ? 0.04 : 0.036, 0.13, isSolid ? 0xe8e8e8 : 0xf2f2f2, { roughness: 0.4 });
    bodyM.position.y = 0.065;
    const neck = cyl(0.016, 0.016, 0.04, 0xf2f2f2);
    neck.position.y = 0.145;
    const cap = cyl(0.019, 0.019, 0.022, isSolid ? 0x8a5a2a : 0x2a4a8a);
    cap.position.y = 0.17;
    const liquid = cyl(0.028, 0.028, 0.095, item.color, { transparent: true, opacity: 0.92, roughness: 0.15 });
    liquid.position.y = 0.06;
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.062, 0.034), new THREE.MeshBasicMaterial({ map: makeLabel(item.label || item.name.split(' ')[0], isSolid ? '#fff3d0' : '#ffffff', isSolid ? '#6a4a10' : '#1a2a4a', true) }));
    label.position.set(0, 0.055, isSolid ? 0.0385 : 0.0345);
    b.add(bodyM, neck, cap, liquid, label);
    const obj = {
      id: (isSolid ? 's-' : 'r-') + rk, name: item.name, kind: isSolid ? 'solid' : 'reagent',
      mesh: b, mass: 0.3,
      shape: new CANNON.Box(new CANNON.Vec3(0.038, 0.075, 0.038)), body: null,
      flameTime: 0, flameKind: null
    };
    if (isSolid) { obj.solidType = rk; obj.burnable = ['mg', 'al', 'fe', 's', 'carbon', 'cu'].includes(rk); }
    else obj.reagent = rk;
    return obj;
  }

  let idx = 0;
  const shelfYs = [0.55, 1.15, 1.75];
  for (let ci = 0; ci < CAB_COUNT; ci++) {
    const cabX = cabinetXs[ci];
    const cab = new THREE.Group();
    cab.position.set(cabX, 0, 5.35);
    cab.rotation.y = Math.PI;  // 玻璃门朝向房间内
    const wood = 0x8a6a3a;
    // 空心框架：背板 + 顶底 + 侧板
    const back = box(2.2, 2.3, 0.05, wood, { roughness: 0.55 });
    back.position.set(0, 1.15, -0.23);
    const topB = box(2.2, 0.06, 0.5, wood, { roughness: 0.55 });
    topB.position.set(0, 2.27, 0);
    const botB = box(2.2, 0.06, 0.5, wood, { roughness: 0.55 });
    botB.position.set(0, 0.05, 0);
    const sideL = box(0.06, 2.3, 0.5, wood, { roughness: 0.55 });
    sideL.position.set(-1.08, 1.15, 0);
    const sideR = box(0.06, 2.3, 0.5, wood, { roughness: 0.55 });
    sideR.position.set(1.08, 1.15, 0);
    cab.add(back, topB, botB, sideL, sideR);
    // 3 块层板（带物理支撑）
    for (const sy of shelfYs) {
      const shelfB = box(2.08, 0.03, 0.46, 0x7a5a30, { roughness: 0.6 });
      shelfB.position.set(0, sy, 0);
      cab.add(shelfB);
      world.addBody(new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(1.04, 0.015, 0.23)), position: new CANNON.Vec3(cabX + O.x, sy + O.y, 5.35 + O.z) }));
    }
    // 玻璃门 + 下部门
    const cabGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.06, 1.86), new THREE.MeshPhysicalMaterial({ color: 0xd8e8f4, transparent: true, opacity: 0.15 }));
    cabGlass.position.set(0, 1.32, 0.245);
    const door = box(2.06, 0.4, 0.03, wood, { roughness: 0.55 });
    door.position.set(0, 0.26, 0.245);
    const doorKnob = box(0.05, 0.14, 0.035, 0xcccccc, { metalness: 0.7 });
    doorKnob.position.set(0.85, 0.26, 0.255);
    cab.add(cabGlass, door, doorKnob);
    // 3 排 × 6 列瓶子（房间组坐标、镜像摆放、标签朝房内）
    const ROWS = 3, COLS = 6;
    for (let slot = 0; slot < ROWS * COLS; slot++) {
      const globalIdx = idx++;
      if (globalIdx >= totalItems) break;
      const isSolid = globalIdx >= liquidKeys.length;
      const key = isSolid ? solidKeys[globalIdx - liquidKeys.length] : liquidKeys[globalIdx];
      const item = isSolid ? SOLIDS[key] : REAGENTS[key];
      const bottle = makeBottle(item, key, isSolid);
      const r = Math.floor(slot / COLS), c2 = slot % COLS;
      const lx = -0.83 + c2 * 0.332;
      const ly = shelfYs[r] + 0.02;
      register(bottle, new THREE.Vector3(cabX - lx, ly, 5.2));
      bottle.mesh.rotation.y = Math.PI;
      if (bottle.body) bottle.body.quaternion.setFromEuler(0, Math.PI, 0);
      // 名牌（层板前沿，朝房内）
      const namePlate = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.07), new THREE.MeshBasicMaterial({ map: makeLabel(item.name, '#1a2a4a', '#ffffff', true) }));
      namePlate.rotation.y = Math.PI;
      namePlate.position.set(cabX - lx, shelfYs[r] + 0.1, 5.13);
      group.add(namePlate);
    }
    // 铭牌（朝房内）
    const cabLabel = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.24), new THREE.MeshBasicMaterial({ map: makeLabel('化学试剂柜', '#1a2a4a', '#ffffff') }));
    cabLabel.position.set(0, 2.4, 0.25);
    cab.add(cabLabel);
    group.add(cab);
    world.addBody(new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(1.1, 1.15, 0.25)), position: new CANNON.Vec3(cabX + O.x, 1.15 + O.y, 5.35 + O.z) }));
  }

  // ---------- 物理角 ----------
  const ramp = box(1.0, 0.03, 0.7, 0x9a8a70);
  ramp.position.set(-4.5, 0.35, -3);
  ramp.rotation.z = -0.35;
  group.add(ramp);
  surfaces.push(ramp);
  const rampBody = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(0.5, 0.015, 0.35)), position: new CANNON.Vec3(-4.5 + O.x, 0.35 + O.y, -3 + O.z) });
  rampBody.quaternion.setFromEuler(0, 0, -0.35);
  world.addBody(rampBody);
  for (let i = 0; i < 2; i++) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 16), std(0xff7a4d, { roughness: 0.4 }));
    register({ id: 'ball-' + i, name: '弹力球', kind: 'toy', mesh: ball, mass: 0.5, shape: new CANNON.Sphere(0.11), body: null, restitution: 0.8 }, new THREE.Vector3(-4.9 + i * 0.5, 0.12, -2.7));
  }
  for (let i = 0; i < 2; i++) {
    const cube = box(0.18, 0.18, 0.18, 0xc89a5a, { roughness: 0.8 });
    register({ id: 'cube-' + i, name: '木块', kind: 'toy', mesh: cube, mass: 0.6, shape: new CANNON.Box(new CANNON.Vec3(0.09, 0.09, 0.09)), body: null, restitution: 0.3 }, new THREE.Vector3(-4.0 + i * 0.35, 0.1, -3.3));
  }

  // ---------- 水槽 + 水龙头 ----------
  const sinkGroup = new THREE.Group();
  sinkGroup.position.set(1.1, 0.96, 2.9);
  const sinkBasin = box(0.7, 0.08, 0.5, 0xeef2f6, { roughness: 0.35 });
  const sinkHole = box(0.58, 0.1, 0.38, 0x2a3038, { roughness: 0.4 });
  sinkHole.position.y = -0.02;
  sinkGroup.add(sinkBasin);
  sinkGroup.add(sinkHole);
  // 陶瓷边沿
  for (const [bx, bz, bw, bd] of [[0, -0.26, 0.68, 0.05], [0, 0.26, 0.68, 0.05], [-0.34, 0, 0.05, 0.52], [0.34, 0, 0.05, 0.52]]) {
    const rim = box(bw, 0.07, bd, 0xdce4ec, { roughness: 0.3 });
    rim.position.set(bx, 0.02, bz);
    sinkGroup.add(rim);
  }
  const faucetBase = cyl(0.032, 0.042, 0.1, 0xb8bcc8, { metalness: 0.7, roughness: 0.3 });
  faucetBase.position.set(0, 0.11, -0.19);
  const faucetArm = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 8, 16, Math.PI), std(0xb8bcc8, { metalness: 0.7, roughness: 0.3 }));
  faucetArm.rotation.x = -Math.PI / 2;
  faucetArm.position.set(0, 0.17, -0.05);
  const spout = cyl(0.02, 0.02, 0.07, 0xb8bcc8, { metalness: 0.7 });
  spout.position.set(0, 0.17, 0.03);
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.017, 0.26, 10), new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.75 }));
  stream.position.set(0, 0.03, 0.03);
  stream.visible = false;
  sinkGroup.add(faucetBase, faucetArm, spout, stream);
  group.add(sinkGroup);
  pickables.push({ id: 'faucet', name: '水龙头', kind: 'faucet', mesh: sinkGroup, body: null, noBody: true, stream });
  let waterTimer = 0;
  const splashPool = [];
  for (let i = 0; i < 26; i++) {
    const sp = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), std(0x9fd8ff, { transparent: true, opacity: 0.85 }));
    sp.visible = false;
    group.add(sp);
    splashPool.push({ mesh: sp, vy: 0, vx: 0, life: 0 });
  }

  // ---------- 气泡池 + 火焰池 ----------
  for (let i = 0; i < 80; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), std(0xffffff, { transparent: true, opacity: 0.75 }));
    s.visible = false;
    group.add(s);
    bubblePool.push(s);
  }
  for (let i = 0; i < 60; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb040 }));
    s.visible = false;
    group.add(s);
    flamePool.push(s);
  }
  for (let i = 0; i < 24; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshBasicMaterial({ color: 0x8a4a20, transparent: true, opacity: 0.65 }));
    s.visible = false;
    group.add(s);
    gasPool.push(s);
  }
  const activeBubbles = new Map();
  const activeFlames = new Map();
  const activeGas = new Map();
  const flameLights = new Map(); // item -> PointLight

  function emitBubbles(container, rate, life) {
    if (Math.random() >= rate) return;
    const s = bubblePool.find(x => !x.visible);
    if (!s) return;
    s.visible = true;
    s.position.copy(container.mesh.position);
    s.position.x += (Math.random() - 0.5) * 0.14;
    s.position.y += 0.16;
    s.position.z += (Math.random() - 0.5) * 0.14;
    activeBubbles.set(s, { vx: 0, vy: 0.4 + Math.random() * 0.5, vz: 0, life });
  }
  function ensureFlameLight(item) {
    if (flameLights.has(item)) return flameLights.get(item);
    const pl = new THREE.PointLight(0xffa040, 0, 4, 2);
    pl.position.copy(item.mesh.position);
    pl.position.y += 0.22;
    group.add(pl);
    flameLights.set(item, pl);
    return pl;
  }
  const FLAME_COLORS = { white: 0xffffff, orange: 0xffa040, blue: 0x5a8aff, red: 0xff6a30 };
  function emitFlames(item, kind, rate) {
    const pl = ensureFlameLight(item);
    pl.position.copy(item.mesh.position);
    pl.position.y += 0.22;
    pl.intensity = kind === 'white' ? 4.5 : 2.2;
    if (Math.random() >= rate) return;
    const s = flamePool.find(x => !x.visible);
    if (!s) return;
    s.visible = true;
    s.material.color.setHex(FLAME_COLORS[kind] || 0xffb040);
    s.position.copy(item.mesh.position);
    s.position.x += (Math.random() - 0.5) * 0.1;
    s.position.y += 0.16;
    s.position.z += (Math.random() - 0.5) * 0.1;
    activeFlames.set(s, { vy: 0.7 + Math.random() * 0.6, life: 0.4 + Math.random() * 0.4 });
  }

  // ---------- API ----------
  const api = {
    group, pickables, surfaces,
    setTaskCallback(fn) { onTaskDone = fn; },
    turnOnWater() {
      const f = pickables.find(p => p.id === 'faucet');
      if (f) { f.stream.visible = true; waterTimer = 6; }
      return { text: '🚰 水龙头打开，水流出来了（可以清洗器材/接水）' };
    },
    refill(container) {
      const c = container.content;
      c.hasWater = true; c.volume = 1;
      c.ions = []; c.acid = 0; c.base = 0; c.precip = null; c.colorRule = null; c.displace = null; c.solids = []; c.metals = []; c.mirror = false; c.ester = false;
      recolor(container);
    },
    dropItem(item, velocity) {
      const mp = item.mesh.position;
      item.body.position.set(mp.x + O.x, mp.y + O.y, mp.z + O.z);
      item.body.velocity.set(velocity.x, velocity.y, velocity.z);
      item.body.angularVelocity.setZero();
      item.body.quaternion.copy(item.mesh.quaternion);
      item.body.type = CANNON.Body.DYNAMIC;
      item.body.wakeUp();
    },
    pour(container, reagentItem) {
      const r = applyPour(container.content, reagentItem.reagent);
      if (r.flame) container.content.flaming = 4;
      recolor(container);
      checkTasks(pickables);
      return r;
    },
    dropSolid(container, solidItem) {
      const r = applySolid(container.content, solidItem.solidType);
      if (r.flame) container.content.flaming = 4;
      if (r.gas) container.content.gassing = 4;
      solidItem.mesh.visible = false;
      solidItem.hidden = true;
      recolor(container);
      checkTasks(pickables);
      return r;
    },
    ignite(item, container) {
      // 火柴点燃：固体瓶或容器（容器内有固体/金属时）
      let target = item, key = null;
      if (!container) {
        return { text: '⚠️ 不能用火柴直接点燃整瓶药品！先用镊子夹取固体放入蒸发皿/烧杯，再点燃容器。' };
      }
      if (container) {
        const c = container.content;
        const sol = c.solids[c.solids.length - 1];
        const met = c.metals[c.metals.length - 1];
        key = sol || met;
        target = container;
        if (!key) return { text: '容器里没有可燃物。先把固体/金属放进去再用火柴点燃。' };
        const r = applyIgnite(container.content, key);
      if (r.flame && r.flame !== 'none') { target.flameTime = 6; target.flameKind = r.flame; }
      checkTasks(pickables);
      return { text: r.text, flame: r.flame };
      }
      if (!item.solidType) return { text: '火柴无法点燃这个。' };
      key = item.solidType;
      if (!item.burnable) return { text: `${item.name}不能燃烧。` };
      const r = applyIgnite(item.content || { ions: [], acid: 0, base: 0, indicator: null, solids: [], metals: [], hasWater: false }, key);
      if (r.flame && r.flame !== 'none') { item.flameTime = 6; item.flameKind = r.flame; }
      checkTasks(pickables);
      return { text: r.text, flame: r.flame };
    },
    tweezePick(tweezers, solidBottle) {
      tweezers.heldSolid = solidBottle.solidType;
      tweezers.tipBall.visible = true;
      tweezers.tipBall.material.color.setHex(SOLIDS[solidBottle.solidType].color);
      return { text: `🔬 用镊子夹取了一块${SOLIDS[solidBottle.solidType].name}（对准蒸发皿/烧杯按 E 放入）` };
    },
    tweezeDrop(container, solidKey) {
      const r = applySolid(container.content, solidKey);
      if (r.flame) container.content.flaming = 4;
      if (r.gas) container.content.gassing = 4;
      recolor(container);
      checkTasks(pickables);
      return r;
    },
    spray(origin, dir) {
      let count = 12;
      for (const s of bubblePool) {
        if (count <= 0) break;
        if (s.visible) continue;
        count--;
        s.visible = true;
        s.material.color.setHex(0xf4f4f0);
        s.position.copy(origin);
        const spreadX = (Math.random() - 0.5) * 1.6;
        const spreadY = (Math.random() - 0.5) * 1.6;
        const spreadZ = (Math.random() - 0.5) * 1.6;
        activeBubbles.set(s, { vx: dir.x * 6 + spreadX, vy: dir.y * 6 + spreadY + 0.5, vz: dir.z * 6 + spreadZ, life: 0.9 });
      }
    },
    heat(container) {
      const c = container.content;
      if (c.heating <= 0) c.heating = 12;
      const special = applyHeat(c);
      recolor(container);
      checkTasks(pickables);
      return { text: special || `加热${container.name}，水开始沸腾，产生气泡`, bubbles: 1 };
    },
    update(dt) {
      for (const p of pickables) {
        if (!p.body || p.held || p.hidden) continue;
        if (p.body.type === CANNON.Body.DYNAMIC) {
          p.mesh.position.copy(p.body.position).sub(O);
          p.mesh.quaternion.copy(p.body.quaternion);
        }
      }
      const lamp = pickables.find(p => p.isLamp);
      if (lamp) {
        lamp.flame.visible = lamp.lit;
        lamp.flameLight.intensity = lamp.lit ? 1.6 : 0;
        if (lamp.lit) lamp.flame.scale.setScalar(0.85 + Math.sin(performance.now() / 90) * 0.2);
      }
      // 燃烧特效（固体瓶/容器）
      for (const p of pickables) {
        if (p.flameTime && p.flameTime > 0) {
          p.flameTime -= dt;
          emitFlames(p, p.flameKind, 0.7);
          if (p.flameTime <= 0 && flameLights.has(p)) flameLights.get(p).intensity = 0;
        } else if (flameLights.has(p) && flameLights.get(p).intensity > 0) {
          flameLights.get(p).intensity = 0;
        }
      }
      for (const [s, st] of activeFlames) {
        st.life -= dt;
        s.position.y += st.vy * dt;
        if (st.life <= 0) { s.visible = false; activeFlames.delete(s); }
      }
      // 水流与溅水
      if (waterTimer > 0) {
        waterTimer -= dt;
        if (Math.random() < 0.65) {
          const sp = splashPool.find(x => !x.mesh.visible);
          if (sp) {
            sp.mesh.visible = true;
            sp.mesh.position.set(1.1 + (Math.random() - 0.5) * 0.32, 0.72 + Math.random() * 0.16, 2.9 + (Math.random() - 0.5) * 0.26);
            sp.vy = 0.7 + Math.random() * 1.3;
            sp.vx = (Math.random() - 0.5) * 1.5;
            sp.life = 0.5 + Math.random() * 0.3;
          }
        }
        for (const sp of splashPool) {
          if (!sp.mesh.visible) continue;
          sp.life -= dt;
          sp.vy -= 4.5 * dt;
          sp.mesh.position.y += sp.vy * dt;
          sp.mesh.position.x += sp.vx * dt;
          if (sp.life <= 0 || sp.mesh.position.y < 0.99) sp.mesh.visible = false;
        }
        if (waterTimer <= 0) {
          const f = pickables.find(p => p.id === 'faucet');
          if (f) f.stream.visible = false;
        }
      }
      // 容器气泡/沸腾/放热/钠燃烧
      for (const p of pickables) {
        if (p.kind !== 'container') continue;
        const c = p.content;
        if (c.bubbling > 0) { c.bubbling -= dt; emitBubbles(p, 0.5, 0.9); }
        if (c.heating > 0) { c.heating -= dt; emitBubbles(p, 0.6, 1.2); }
        if (c.warm > 0) { c.warm -= dt; emitBubbles(p, 0.3, 0.7); }
        if (c.flaming > 0) { c.flaming -= dt; emitFlames(p, 'orange', 0.5); }
      }
      for (const [s, st] of activeBubbles) {
        st.life -= dt;
        s.position.y += st.vy * dt;
        s.position.x += (st.vx || 0) * dt;
        s.position.z += (st.vz || 0) * dt;
        if (st.life <= 0) { s.visible = false; activeBubbles.delete(s); }
      }
      // 棕烟（NO₂）
      for (const p of pickables) {
        if (p.kind !== 'container' || !p.content.gassing) continue;
        const c = p.content;
        c.gassing -= dt;
        if (Math.random() < 0.5) {
          const s = gasPool.find(x => !x.visible);
          if (s) {
            s.visible = true;
            s.position.copy(p.mesh.position);
            s.position.x += (Math.random() - 0.5) * 0.08;
            s.position.y += 0.14;
            s.position.z += (Math.random() - 0.5) * 0.08;
            activeGas.set(s, { vy: 0.28 + Math.random() * 0.2, vx: (Math.random() - 0.5) * 0.25, life: 2.2 });
          }
        }
      }
      for (const [s, st] of activeGas) {
        st.life -= dt;
        s.position.y += st.vy * dt;
        s.position.x += st.vx * dt;
        s.scale.multiplyScalar(1 + dt * 0.6);
        s.material.opacity = Math.max(0.1, st.life / 2.2 * 0.65);
        if (st.life <= 0) { s.visible = false; s.scale.setScalar(1); activeGas.delete(s); }
      }
    }
  };
  return api;
}
