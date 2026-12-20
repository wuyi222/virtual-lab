// 自由实验室（沙盒）：器材架 + 试剂架 + 物理角 + 试剂柜，拿起/放下/抛掷 + 高中化学反应规则
import * as THREE from './vendor/three.module.js';
import * as CANNON from './vendor/cannon-es.js';

export const freeState = { done: false };

const REAGENTS = {
  hcl:     { name: '稀盐酸 HCl', color: 0xd8e6f0, acid: 1 },
  naoh:    { name: '氢氧化钠 NaOH', color: 0xd8e6f0, base: 1 },
  litmus:  { name: '石蕊试液', color: 0x9a7fd0 },
  phenol:  { name: '酚酞试液', color: 0xf4f4f4 },
  water:   { name: '蒸馏水', color: 0xcfe8ff },
  limewater: { name: '石灰水', color: 0xeef2f7 },
  cuso4:   { name: '硫酸铜 CuSO₄', color: 0x4a8ad8 },
  fecl3:   { name: '氯化铁 FeCl₃', color: 0xd8a428 }
};
const SOLIDS = {
  zn:      { name: '锌粒 Zn', color: 0xb8c4cc },
  mg:      { name: '镁条 Mg', color: 0xd8d8d8 },
  marble:  { name: '大理石 CaCO₃', color: 0xe8e2d4 }
};

function std(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: opts.roughness ?? 0.6, metalness: opts.metalness ?? 0.05, transparent: opts.transparent ?? false, opacity: opts.opacity ?? 1 });
}
function glassMat() { return new THREE.MeshPhysicalMaterial({ color: 0xdfeef8, transparent: true, opacity: 0.25, roughness: 0.06 }); }
function box(w, h, d, color, opts) { return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), std(color, opts)); }
function cyl(rt, rb, h, color, opts) { return new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 18), std(color, opts)); }

function makeLabel(text, bg = '#ffffff', fg = '#1a2a4a') {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 128, 64);
  g.strokeStyle = '#333'; g.lineWidth = 2; g.strokeRect(2, 2, 124, 60);
  g.fillStyle = fg; g.font = 'bold 22px "Microsoft YaHei",sans-serif'; g.textAlign = 'center';
  g.fillText(text, 64, 42);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildFreeLab(scene, world, offset) {
  const group = new THREE.Group();
  scene.add(group);
  const pickables = [];
  const bubblePool = [];
  const O = new THREE.Vector3(offset.x, offset.y, offset.z);

  // ---------- 自由室物理墙（局部 ±6）----------
  for (const [x, z, w, d] of [[0, -6, 12, 0.4], [0, 6, 12, 0.4], [-6, 0, 0.4, 12], [6, 0, 0.4, 12]]) {
    const wb = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(w / 2, 2.5, d / 2)), position: new CANNON.Vec3(x + O.x, 2.5, z + O.z) });
    world.addBody(wb);
  }

  // ---------- 大实验桌 ----------
  const table = new THREE.Group();
  table.position.set(0, 0, 2.5);
  const tableTop = box(3.0, 0.08, 1.4, 0xcfd6e0, { roughness: 0.5 });
  tableTop.position.y = 0.96;
  table.add(tableTop);
  for (const [lx, lz] of [[-1.4, -0.6], [1.4, -0.6], [-1.4, 0.6], [1.4, 0.6]]) {
    const leg = box(0.1, 0.96, 0.1, 0x6a7280, { metalness: 0.4 });
    leg.position.set(lx, 0.48, lz);
    table.add(leg);
  }
  group.add(table);
  const tableBody = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(1.5, 0.04, 0.7)), position: new CANNON.Vec3(O.x, 0.96 + O.y, 2.5 + O.z) });
  world.addBody(tableBody);

  // ---------- 加热位：酒精灯 + 铁架台 ----------
  const lampPos = new THREE.Vector3(-1.1, 0.96, 2.8);
  const standLamp = new THREE.Group();
  standLamp.position.copy(lampPos);
  const lampBase = cyl(0.09, 0.1, 0.08, 0x8a5a2a);
  lampBase.position.y = 0.04;
  const lampBodyM = cyl(0.06, 0.075, 0.09, 0xb8863c);
  lampBodyM.position.y = 0.12;
  const lampNeck = cyl(0.015, 0.02, 0.04, 0x777777, { metalness: 0.6 });
  lampNeck.position.y = 0.19;
  const wick = cyl(0.008, 0.008, 0.05, 0xf0e0b0);
  wick.position.y = 0.23;
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffa028 }));
  flame.position.y = 0.27;
  flame.visible = false;
  const flameLight = new THREE.PointLight(0xffa050, 0, 2.5, 2);
  flameLight.position.set(0, 0.3, 0);
  standLamp.add(lampBase, lampBodyM, lampNeck, wick, flame, flameLight);
  group.add(standLamp);
  pickables.push({ id: 'alcohol-lamp', name: '酒精灯', kind: 'tool', mesh: standLamp, body: null, noBody: true, isLamp: true, flame, flameLight, lit: false });

  // ---------- 器材架（左侧）----------
  function buildRack(x, label) {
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
    }
    group.add(rack);
    for (let s = 0; s < 3; s++) {
      const sb = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(0.83, 0.015, 0.25)), position: new CANNON.Vec3(x + O.x, 0.55 + s * 0.6 + O.y, 2.5 + O.z) });
      world.addBody(sb);
    }
    return rack;
  }
  const rackL = buildRack(-4.6);
  const rackR = buildRack(4.6);

  // ---------- 器材（可拾取）----------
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
    }
    pickables.push(item);
    return item;
  }

  function makeContainer({ name, mesh, liquidMesh, size, precipMesh }) {
    const item = {
      id: 'c' + Math.random().toString(36).slice(2, 6), name, kind: 'container', mesh, liquidMesh, precipMesh, mass: 0.35,
      shape: new CANNON.Box(new CANNON.Vec3(size[0], size[1], size[2])), body: null,
      content: { acid: 0, base: 0, indicator: null, solids: [], cuso4: 0, fecl3: 0, hasWater: false, color: 0xcfe8ff, volume: 0.5, heating: 0, warm: 0, precip: null }
    };
    liquidMesh.material = std(item.content.color, { transparent: true, opacity: 0.85, roughness: 0.15 });
    if (precipMesh) precipMesh.visible = false;
    return item;
  }

  // 试管 ×2
  for (let i = 0; i < 2; i++) {
    const t = new THREE.Group();
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.24, 14, 1, true), glassMat());
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.08, 14), std(0xcfe8ff, { transparent: true, opacity: 0.85 }));
    liquid.position.y = -0.07;
    const precip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.04, 12), std(0x4a8ad8));
    precip.position.y = -0.11;
    t.add(tube, liquid, precip);
    register(makeContainer({ name: '试管', mesh: t, liquidMesh: liquid, precipMesh: precip, size: [0.03, 0.12, 0.03] }), new THREE.Vector3(-4.9 + i * 0.14, 0.62, 2.62));
  }
  // 烧杯 ×2
  for (let i = 0; i < 2; i++) {
    const b = new THREE.Group();
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.16, 20, 1, true), glassMat());
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.068, 0.07, 20), std(0xcfe8ff, { transparent: true, opacity: 0.85 }));
    liquid.position.y = -0.02;
    const precip = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.065, 0.035, 20), std(0x4a8ad8));
    precip.position.y = -0.045;
    b.add(glass, liquid, precip);
    register(makeContainer({ name: '烧杯', mesh: b, liquidMesh: liquid, precipMesh: precip, size: [0.09, 0.08, 0.09] }), new THREE.Vector3(-4.1 + i * 0.26, 0.62, 2.62));
  }
  // 锥形瓶
  {
    const f = new THREE.Group();
    const bodyM = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.15, 18), glassMat());
    bodyM.position.y = 0.07;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.07, 12, 1, true), glassMat());
    neck.position.y = 0.17;
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.085, 0.06, 18), std(0xcfe8ff, { transparent: true, opacity: 0.85 }));
    liquid.position.y = 0.05;
    const precip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 0.03, 18), std(0x4a8ad8));
    precip.position.y = 0.03;
    f.add(bodyM, neck, liquid, precip);
    register(makeContainer({ name: '锥形瓶', mesh: f, liquidMesh: liquid, precipMesh: precip, size: [0.1, 0.12, 0.1] }), new THREE.Vector3(-4.4, 0.62, 1.78));
  }
  // 量筒
  {
    const c = new THREE.Group();
    const bodyM = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.18, 16, 1, true), glassMat());
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.033, 0.08, 16), std(0xcfe8ff, { transparent: true, opacity: 0.85 }));
    liquid.position.y = -0.03;
    const precip = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.032, 0.03, 16), std(0x4a8ad8));
    precip.position.y = -0.05;
    c.add(bodyM, liquid, precip);
    register(makeContainer({ name: '量筒', mesh: c, liquidMesh: liquid, precipMesh: precip, size: [0.04, 0.09, 0.04] }), new THREE.Vector3(-4.1, 0.62, 1.78));
  }

  // ---------- 试剂瓶 ----------
  function makeReagentBottle(reagentKey) {
    const r = REAGENTS[reagentKey];
    const b = new THREE.Group();
    const bodyM = cyl(0.05, 0.05, 0.13, 0xf2f2f2, { roughness: 0.4 });
    bodyM.position.y = 0.065;
    const neck = cyl(0.022, 0.022, 0.05, 0xf2f2f2);
    neck.position.y = 0.15;
    const cap = cyl(0.025, 0.025, 0.025, 0x2a4a8a);
    cap.position.y = 0.18;
    const liquid = cyl(0.042, 0.042, 0.1, r.color, { transparent: true, opacity: 0.9, roughness: 0.15 });
    liquid.position.y = 0.06;
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.05), new THREE.MeshBasicMaterial({ map: makeLabel(r.name.split(' ')[0]) }));
    label.position.set(0, 0.06, 0.051);
    b.add(bodyM, neck, cap, liquid, label);
    return register({ id: 'r-' + reagentKey, name: r.name, kind: 'reagent', reagent: reagentKey, mesh: b, mass: 0.4, shape: new CANNON.Box(new CANNON.Vec3(0.05, 0.1, 0.05)), body: null }, new THREE.Vector3(4.6, 0.62, 2.6));
  }
  const bottleOrder = ['hcl', 'naoh', 'litmus', 'phenol', 'water', 'limewater', 'cuso4', 'fecl3'];
  bottleOrder.forEach((rk, i) => {
    const item = makeReagentBottle(rk);
    item.mesh.position.set(4.0 + (i % 3) * 0.3, 0.62 + Math.floor(i / 3) * 0.02, 2.6 - Math.floor(i / 3) * 0.3);
    item.home.copy(item.mesh.position);
    if (item.body) item.body.position.set(item.mesh.position.x + O.x, item.mesh.position.y + O.y, item.mesh.position.z + O.z);
  });

  // 固体瓶
  function makeSolidJar(solidKey) {
    const s = SOLIDS[solidKey];
    const b = new THREE.Group();
    const bodyM = cyl(0.05, 0.05, 0.11, 0xf2f2f2);
    bodyM.position.y = 0.055;
    const cap = cyl(0.052, 0.052, 0.03, 0x8a5a2a);
    cap.position.y = 0.13;
    const solidM = cyl(0.043, 0.043, 0.08, s.color, { roughness: 0.6 });
    solidM.position.y = 0.05;
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.05), new THREE.MeshBasicMaterial({ map: makeLabel(s.name.split(' ')[0], '#fff3d0', '#6a4a10') }));
    label.position.set(0, 0.05, 0.051);
    b.add(bodyM, cap, solidM, label);
    return register({ id: 's-' + solidKey, name: s.name, kind: 'solid', solidType: solidKey, mesh: b, mass: 0.5, shape: new CANNON.Box(new CANNON.Vec3(0.05, 0.09, 0.05)), body: null }, new THREE.Vector3(5.6, 0.62, 1.9));
  }
  ['zn', 'mg', 'marble'].forEach((sk, i) => {
    const item = makeSolidJar(sk);
    item.mesh.position.set(5.6, 0.62 + (i % 3) * 0.18, 1.62 + Math.floor(i / 3) * 0.28);
    item.home.copy(item.mesh.position);
    if (item.body) item.body.position.set(item.mesh.position.x + O.x, item.mesh.position.y + O.y, item.mesh.position.z + O.z);
  });

  // ---------- 物理角 ----------
  const ramp = box(1.0, 0.03, 0.7, 0x9a8a70);
  ramp.position.set(-4.5, 0.35, -3);
  ramp.rotation.z = -0.35;
  group.add(ramp);
  const rampBody = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(0.5, 0.015, 0.35)), position: new CANNON.Vec3(-4.5 + O.x, 0.35 + O.y, -3 + O.z) });
  rampBody.quaternion.setFromEuler(0, 0, -0.35);
  world.addBody(rampBody);
  for (let i = 0; i < 2; i++) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 16), std(0xff7a4d, { roughness: 0.4 }));
    register({ id: 'ball-' + i, name: '弹力球', kind: 'toy', mesh: ball, mass: 0.5, shape: new CANNON.Sphere(0.11), body: null, restitution: 0.8 }, new THREE.Vector3(-4.9 + i * 0.5, 0.8, -2.7));
  }
  for (let i = 0; i < 2; i++) {
    const cube = box(0.18, 0.18, 0.18, 0xc89a5a, { roughness: 0.8 });
    register({ id: 'cube-' + i, name: '木块', kind: 'toy', mesh: cube, mass: 0.6, shape: new CANNON.Box(new CANNON.Vec3(0.09, 0.09, 0.09)), body: null, restitution: 0.3 }, new THREE.Vector3(-4.0 + i * 0.35, 0.6, -3.3));
  }

  // ---------- 化学试剂柜 ×2（装饰）----------
  const bottleCols = [0x8a5a2a, 0xd8e6f0, 0x9a7fd0, 0xf0c060, 0x6ab04c, 0xe06060, 0x3a5ad8, 0xf2f2f2];
  for (let ci = 0; ci < 2; ci++) {
    const cab = new THREE.Group();
    cab.position.set(1.6 - ci * 3.4, 0, 5.3);
    const cabBody = box(2.2, 2.25, 0.5, 0x8a6a3a, { roughness: 0.55 });
    cabBody.position.y = 1.12;
    const cabInner = box(1.95, 1.05, 0.42, 0x4a3a22);
    cabInner.position.set(0, 1.5, -0.01);
    const cabGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 1.06), new THREE.MeshPhysicalMaterial({ color: 0xd8e8f4, transparent: true, opacity: 0.18 }));
    cabGlass.position.set(0, 1.5, 0.235);
    for (let r = 0; r < 2; r++) for (let c2 = 0; c2 < 4; c2++) {
      const btl = new THREE.Group();
      const bb = cyl(0.045, 0.045, 0.17, 0xe8e8e8, { roughness: 0.4 });
      bb.position.y = 0.085;
      const liq = cyl(0.036, 0.036, 0.12, bottleCols[(r * 4 + c2 + ci * 5) % 8], { transparent: true, opacity: 0.9, roughness: 0.15 });
      liq.position.y = 0.08;
      const cap2 = cyl(0.02, 0.02, 0.028, 0x3a3a3a);
      cap2.position.y = 0.185;
      btl.add(bb, liq, cap2);
      btl.position.set(-0.72 + c2 * 0.48, 1.02 + r * 0.5, 0.2);
      cab.add(btl);
    }
    const door = box(1.95, 0.75, 0.03, 0x7a5a30);
    door.position.set(0, 0.38, 0.24);
    const handle = box(0.24, 0.03, 0.035, 0xcccccc, { metalness: 0.7 });
    handle.position.set(0.7, 0.38, 0.26);
    const cabLabel = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.24), new THREE.MeshBasicMaterial({ map: makeLabel('化学试剂柜', '#1a2a4a', '#ffffff') }));
    cabLabel.position.set(0, 2.28, 0.255);
    cab.add(cabBody, cabInner, cabGlass, door, handle, cabLabel);
    group.add(cab);
    const cabPhys = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(1.1, 1.13, 0.25)), position: new CANNON.Vec3(1.6 - ci * 3.4 + O.x, 1.12 + O.y, 5.3 + O.z) });
    world.addBody(cabPhys);
  }

  // ---------- 水槽 + 水龙头 ----------
  const sinkGroup = new THREE.Group();
  sinkGroup.position.set(1.1, 0.96, 2.8);
  const sinkBox = box(0.52, 0.07, 0.42, 0x9aa4b4, { metalness: 0.5, roughness: 0.3 });
  const sinkHole = box(0.44, 0.09, 0.34, 0x232a38);
  sinkHole.position.y = -0.015;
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
  sinkGroup.add(sinkBox, sinkHole, faucetBase, faucetArm, spout, stream);
  group.add(sinkGroup);
  pickables.push({ id: 'faucet', name: '水龙头', kind: 'faucet', mesh: spout, body: null, noBody: true, stream });
  let waterTimer = 0;
  const splashPool = [];
  for (let i = 0; i < 26; i++) {
    const sp = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), std(0x9fd8ff, { transparent: true, opacity: 0.85 }));
    sp.visible = false;
    group.add(sp);
    splashPool.push({ mesh: sp, vy: 0, vx: 0, life: 0 });
  }

  // ---------- 气泡池 ----------
  for (let i = 0; i < 80; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), std(0xffffff, { transparent: true, opacity: 0.75 }));
    s.visible = false;
    group.add(s);
    bubblePool.push(s);
  }
  const activeBubbles = new Map();
  function emitBubbles(container, rate, life) {
    if (Math.random() >= rate) return;
    const s = bubblePool.find(x => !x.visible);
    if (!s) return;
    s.visible = true;
    s.position.copy(container.mesh.position);
    s.position.x += (Math.random() - 0.5) * 0.14;
    s.position.y += 0.14;
    s.position.z += (Math.random() - 0.5) * 0.14;
    activeBubbles.set(s, { vy: 0.4 + Math.random() * 0.5, life });
  }

  // ---------- 反应逻辑 ----------
  function recolor(container) {
    const c = container.content;
    let col;
    if (c.precip === 'blue') col = 0x3a6ab8;
    else if (c.precip === 'brown') col = 0xa85428;
    else if (c.indicator === 'litmus') col = c.acid > c.base ? 0xe05050 : (c.base > c.acid ? 0x3a5ad8 : 0x9a7fd0);
    else if (c.indicator === 'phenol') col = c.base > c.acid ? 0xd4286a : 0xdce8f2;
    else if (c.cuso4 > 0) col = 0x4a8ad8;
    else if (c.fecl3 > 0) col = 0xd8a428;
    else col = 0xcfe8ff;
    c.color = col;
    if (container.liquidMesh) container.liquidMesh.material.color.setHex(col);
    if (container.precipMesh) {
      container.precipMesh.visible = !!c.precip;
      container.precipMesh.material.color.setHex(c.precip === 'blue' ? 0x2a4a9e : 0x8a4a20);
    }
  }

  const api = {
    group, pickables,
    turnOnWater() {
      const f = pickables.find(p => p.id === 'faucet');
      if (f) { f.stream.visible = true; waterTimer = 6; }
      return { text: '🚰 水龙头打开，水流出来了（可以清洗器材/接水）' };
    },
    refill(container) {
      const c = container.content;
      c.hasWater = true;
      c.volume = 1;
      c.precip = null;
      c.cuso4 = 0; c.fecl3 = 0; c.solids = [];
      recolor(container);
    },
    pour(container, reagentItem) {
      const c = container.content;
      const rk = reagentItem.reagent;
      if (!rk) return { text: '这个不能倒入', bubbles: 0 };
      let text = `向${container.name}加入 ${REAGENTS[rk].name}`;
      let bub = 0;
      if (rk === 'hcl') c.acid += 1;
      if (rk === 'naoh') {
        c.base += 1;
        // 沉淀反应
        if (c.cuso4 > 0) { c.precip = 'blue'; text += '，产生蓝色沉淀 Cu(OH)₂！'; }
        else if (c.fecl3 > 0) { c.precip = 'brown'; text += '，产生红褐色沉淀 Fe(OH)₃！'; }
        // 溶解放热
        else if (c.hasWater && c.solids.length === 0) { c.warm = 4; text += '，NaOH 溶于水放热，温度升高！'; }
      }
      if (rk === 'cuso4') { c.cuso4 += 1; if (c.base > 0 && !c.precip) { c.precip = 'blue'; text += '，产生蓝色沉淀 Cu(OH)₂！'; } }
      if (rk === 'fecl3') { c.fecl3 += 1; if (c.base > 0 && !c.precip) { c.precip = 'brown'; text += '，产生红褐色沉淀 Fe(OH)₃！'; } }
      if (rk === 'litmus') c.indicator = 'litmus';
      if (rk === 'phenol') c.indicator = 'phenol';
      if (rk === 'water' || rk === 'limewater') { c.volume = Math.min(1, c.volume + 0.1); c.hasWater = true; }
      freeState.done = true;
      recolor(container);
      if (c.solids.length && c.acid > c.base) {
        bub = 1;
        text += `，${SOLIDS[c.solids[0]].name}与酸反应，产生气泡！`;
      } else if (c.indicator === 'phenol' && c.base > c.acid) {
        text += '，溶液变为红色（碱性）';
      } else if (c.indicator === 'litmus') {
        text += '，溶液变色（石蕊指示酸碱）';
      } else if (rk === 'hcl' && c.base > 0 && c.base > c.acid) {
        text += '，正在中和…';
      }
      if (c.acid > 0 && c.base > 0 && c.acid === c.base && c.indicator === 'phenol') text += '，恰好中和，红色褪去！';
      return { text, bubbles: bub, solidReact: c.solids.length && c.acid > c.base ? c.solids.length : 0 };
    },
    dropSolid(container, solidItem) {
      const c = container.content;
      if (c.solids.length < 4) c.solids.push(solidItem.solidType);
      solidItem.mesh.visible = false;
      solidItem.hidden = true;
      let text = `将${SOLIDS[solidItem.solidType].name}放入${container.name}`;
      if (c.acid > c.base) text += `，与酸反应产生大量气泡！`;
      freeState.done = true;
      return { text, bubbles: c.acid > c.base ? 1 : 0, solidReact: c.acid > c.base ? 1 : 0 };
    },
    heat(container) {
      const c = container.content;
      if (c.heating <= 0) c.heating = 12;
      freeState.done = true;
      return { text: `加热${container.name}，水开始沸腾，产生气泡`, bubbles: 1 };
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
      // 水流与溅水
      if (waterTimer > 0) {
        waterTimer -= dt;
        if (Math.random() < 0.65) {
          const sp = splashPool.find(x => !x.mesh.visible);
          if (sp) {
            sp.mesh.visible = true;
            sp.mesh.position.set(1.1 + (Math.random() - 0.5) * 0.32, 0.72 + Math.random() * 0.16, 2.8 + (Math.random() - 0.5) * 0.26);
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
      // 容器气泡（反应/沸腾/放热）
      for (const p of pickables) {
        if (p.kind !== 'container') continue;
        const c = p.content;
        if (c.bubbling > 0) { c.bubbling -= dt; emitBubbles(p, 0.5, 0.9); }
        if (c.heating > 0) { c.heating -= dt; emitBubbles(p, 0.6, 1.2); }
        if (c.warm > 0) { c.warm -= dt; emitBubbles(p, 0.3, 0.7); }
      }
      for (const [s, st] of activeBubbles) {
        st.life -= dt;
        s.position.y += st.vy * dt;
        if (st.life <= 0) { s.visible = false; activeBubbles.delete(s); }
      }
    }
  };
  return api;
}
