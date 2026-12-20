// 三个实验台的程序化低模构建与交互更新
import * as THREE from './vendor/three.module.js';

export const labState = {
  electrolysis: { running: false, voltage: 3, catalyst: 'graphite', steps: {} },
  circuit: { on: false, slider: 0.5, resistor: 2, steps: {} },          // slider 0..1 -> 变阻器 0..20Ω
  titration: { volume: 0, done: false, mode: 'drop', streaming: false, shaking: 0, steps: {} },
  progress: { electrolysis: false, circuit: false, titration: false }
};

// 步骤引导：完成某步骤后广播事件
export function completeStep(exp, key) {
  const s = labState[exp] && labState[exp].steps;
  if (!s || s[key]) return;
  s[key] = true;
  document.dispatchEvent(new CustomEvent('lab-step', { detail: { exp, key } }));
}

const CATALYSTS = { graphite: { label: '石墨', R: 6, factor: 1.0 }, nickel: { label: '镍', R: 3, factor: 2.2 }, platinum: { label: '铂', R: 1.5, factor: 3.5 } };

// ---------- 材质/几何 helper ----------
function std(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: opts.roughness ?? 0.7, metalness: opts.metalness ?? 0.05, transparent: opts.transparent ?? false, opacity: opts.opacity ?? 1 });
}
function box(w, h, d, color, opts) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), std(color, opts));
  return m;
}
function cyl(rt, rb, h, color, opts) {
  return new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 20), std(color, opts));
}
function glassMat() { return new THREE.MeshPhysicalMaterial({ color: 0xcfe4f5, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0, side: THREE.DoubleSide }); }
function wire(points, color = 0x8a93a8, r = 0.014) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, r, 6), std(color, { roughness: 0.4 }));
  return { mesh, curve };
}

// 表盘 Canvas 纹理
function meterTexture(label, maxVal, unit) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const cx = 128, cy = 140, R = 96;
  g.clearRect(0, 0, 256, 256);
  g.fillStyle = '#f4f6fa'; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#223'; g.lineWidth = 6;
  g.beginPath(); g.arc(cx, cy, R, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 1.15 + (Math.PI * 0.7) * (i / 10);
    const r1 = R - 12, r2 = R - (i % 5 === 0 ? 24 : 18);
    g.strokeStyle = '#223'; g.lineWidth = i % 5 === 0 ? 4 : 2;
    g.beginPath(); g.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); g.stroke();
    if (i % 5 === 0) {
      g.fillStyle = '#223'; g.font = 'bold 20px sans-serif'; g.textAlign = 'center';
      g.fillText(String(Math.round(maxVal * i / 10)), cx + Math.cos(a) * (R - 40), cy + Math.sin(a) * (R - 40) + 7);
    }
  }
  g.fillStyle = '#223'; g.font = 'bold 22px sans-serif'; g.textAlign = 'center';
  g.fillText(label, cx, 40);
  g.font = '16px sans-serif'; g.fillText(unit, cx, 224);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makeMeter(label, maxVal, unit) {
  const g = new THREE.Group();
  const face = box(0.24, 0.24, 0.05, 0x111111, { roughness: 0.4 });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), new THREE.MeshBasicMaterial({ map: meterTexture(label, maxVal, unit) }));
  front.position.z = 0.026;
  const pointer = box(0.012, 0.14, 0.012, 0xff3333, { roughness: 0.3 });
  pointer.geometry.translate(0, 0.05, 0);
  pointer.position.z = 0.04;
  const pin = cyl(0.015, 0.015, 0.03, 0x333333);
  pin.rotation.x = Math.PI / 2; pin.position.z = 0.04;
  g.add(face, front, pointer, pin);
  g.userData.pointer = pointer;
  return g;
}

// 电源屏幕 Canvas
function screenTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 192;
  const g = c.getContext('2d');
  g.fillStyle = '#04121f'; g.fillRect(0, 0, 128, 192);
  g.fillStyle = '#39ff9e'; g.font = 'bold 30px sans-serif'; g.textAlign = 'center';
  g.fillText('DC', 64, 40);
  g.font = '26px sans-serif'; g.fillText('POWER', 64, 76);
  g.fillStyle = '#9fe8ff'; g.font = '22px sans-serif';
  g.fillText('0.0V', 64, 130);
  g.fillText('0.00A', 64, 162);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.userData = { c, g };
  return t;
}

function makeSmallLabel(text) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 52;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 52);
  g.strokeStyle = '#2a4a8a'; g.lineWidth = 3; g.strokeRect(2, 2, 124, 48);
  g.fillStyle = '#1a2a4a'; g.font = 'bold 20px sans-serif'; g.textAlign = 'center';
  g.fillText(text, 64, 34);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- 实验台底座 ----------
function buildTable(x, z, w = 2.4, d = 1.1) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const top = box(w, 0.08, d, 0xd8d3c8, { roughness: 0.5 });
  top.position.y = 0.96;
  g.add(top);
  for (const [lx, lz] of [[-w / 2 + 0.12, -d / 2 + 0.12], [w / 2 - 0.12, -d / 2 + 0.12], [-w / 2 + 0.12, d / 2 - 0.12], [w / 2 - 0.12, d / 2 - 0.12]]) {
    const leg = box(0.09, 0.96, 0.09, 0x777e8a, { metalness: 0.4, roughness: 0.4 });
    leg.position.set(lx, 0.48, lz);
    g.add(leg);
  }
  return g;
}

// ============ 1. 氢电催化（电解水）实验台 ============
function buildElectrolysis(scene) {
  const group = buildTable(-3.2, -2.6);
  const interactives = [];

  // 水槽
  const tank = box(0.92, 0.42, 0.56, 0x9fd8ff, { transparent: true, opacity: 0.18, roughness: 0.05 });
  tank.position.set(0, 1.32, 0); group.add(tank);
  // 水槽底座与边框
  const tankBase = box(1.0, 0.05, 0.64, 0x2b2f36, { roughness: 0.5 });
  tankBase.position.set(0, 1.08, 0);
  group.add(tankBase);
  for (const [bx, bz, bw, bd] of [[0, -0.29, 0.96, 0.03], [0, 0.29, 0.96, 0.03], [-0.47, 0, 0.03, 0.6], [0.47, 0, 0.03, 0.6]]) {
    const edge = box(bw, 0.05, bd, 0xd8d8d8, { roughness: 0.4 });
    edge.position.set(bx, 1.55, bz);
    group.add(edge);
  }
  const tankLabel = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.13), new THREE.MeshBasicMaterial({ map: makeSmallLabel('H₂O 电解槽') }));
  tankLabel.position.set(0, 1.3, 0.285);
  group.add(tankLabel);
  // 电极夹
  for (const cx of [-0.22, 0.22]) {
    const clampBase = box(0.05, 0.03, 0.09, 0x555b66, { metalness: 0.5 });
    clampBase.position.set(cx, 1.72, 0);
    group.add(clampBase);
  }
  const water = box(0.86, 0.02, 0.5, 0x4d9be6, { transparent: true, opacity: 0.75, roughness: 0.1 });
  water.position.set(0, 1.47, 0); group.add(water);
  const waterTop = 1.47;

  // 电极
  const cathode = cyl(0.022, 0.022, 0.5, 0x2b2f36, { roughness: 0.4 });
  cathode.position.set(-0.22, 1.5, 0); group.add(cathode);
  const anode = cyl(0.022, 0.022, 0.5, 0x2b2f36, { roughness: 0.4 });
  anode.position.set(0.22, 1.5, 0); group.add(anode);

  // 倒扣试管（收集气体）
  const tubeGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.42, 20, 1, true);
  const mkTube = (x) => {
    const t = new THREE.Group();
    const glass = new THREE.Mesh(tubeGeo, glassMat());
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 20), std(0xdddddd));
    cap.position.y = 0.21;
    const gas = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.001, 20), std(0xffffff, { roughness: 0.3 }));
    gas.position.y = -0.2; gas.scale.y = 0.01;
    t.add(glass, cap, gas);
    t.position.set(x, 1.72, 0);
    return { t, gas };
  };
  const tubeH = mkTube(-0.22); tubeH.gas.material = std(0xf4f8ff, { roughness: 0.3 });
  const tubeO = mkTube(0.22); tubeO.gas.material = std(0xbfe0ff, { roughness: 0.3 });
  group.add(tubeH.t, tubeO.t);

  // 电源
  const psu = box(0.4, 0.22, 0.5, 0x161c26, { roughness: 0.35 });
  psu.position.set(0.72, 1.07, 0);
  const screenTex = screenTexture();
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.46), new THREE.MeshBasicMaterial({ map: screenTex }));
  screen.rotation.y = Math.PI / 2; screen.position.set(0.96, 1.07, 0);
  group.add(psu, screen);
  // 旋钮 + 屏幕边框
  const knob = cyl(0.032, 0.032, 0.04, 0x444a55, { metalness: 0.5 });
  knob.rotation.x = Math.PI / 2;
  knob.position.set(0.6, 1.26, 0);
  const screenFrame = box(0.34, 0.5, 0.02, 0x333a45, { roughness: 0.4 });
  screenFrame.rotation.y = Math.PI / 2;
  screenFrame.position.set(0.97, 1.07, 0);
  group.add(knob, screenFrame);

  // 导线
  group.add(wire([[0.72, 1.0, 0], [0.72, 1.25, 0], [0.3, 1.25, 0], [0.3, 1.3, 0], [0.22, 1.3, 0]]).mesh);
  group.add(wire([[0.72, 0.96, 0], [0.72, 1.42, 0], [-0.3, 1.42, 0], [-0.3, 1.3, 0], [-0.22, 1.3, 0]]).mesh);

  // 气泡粒子池
  const bubbles = [];
  const pool = 46;
  for (let i = 0; i < pool; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), std(0xffffff, { transparent: true, opacity: 0.8, roughness: 0.2 }));
    s.visible = false;
    group.add(s);
    bubbles.push({ mesh: s, vx: 0, vy: 0, life: 0 });
  }
  let accH = 0, accO = 0;
  const state = () => labState.electrolysis;
  const cur = () => CATALYSTS[state().catalyst] || CATALYSTS.graphite;

  function spawnBubble(x, vy) {
    const b = bubbles.find(b => !b.mesh.visible);
    if (!b) return;
    b.mesh.visible = true;
    b.mesh.position.set(x + (Math.random() - 0.5) * 0.02, 1.2 + Math.random() * 0.1, (Math.random() - 0.5) * 0.1);
    b.vy = vy; b.vx = (Math.random() - 0.5) * 0.04;
    b.mesh.scale.setScalar(0.6 + Math.random() * 1.1);
  }

  // 交互：点击电源打开面板
  interactives.push({ mesh: psu, hint: '电源 · 点击打开控制面板', panel: 'electrolysis', onClick: () => ({ panel: 'electrolysis' }) });
  interactives.push({ mesh: tank, hint: '电解槽 · 点击打开控制面板', panel: 'electrolysis', onClick: () => ({ panel: 'electrolysis' }) });

  const api = {
    group, interactives,
    update(dt) {
      const st = state(), c = cur();
      // 屏幕读数
      const I = st.running ? st.voltage / c.R : 0;
      const { g, c: cv } = screenTex.userData;
      g.fillStyle = '#04121f'; g.fillRect(0, 108, 128, 84);
      g.fillStyle = '#9fe8ff'; g.font = '22px sans-serif';
      g.fillText((st.running ? st.voltage : 0).toFixed(1) + 'V', 64, 130);
      g.fillText(I.toFixed(2) + 'A', 64, 162);
      screenTex.needsUpdate = true;

      // 气泡
      if (st.running) {
        const rateH = 7 * (st.voltage / 3) * c.factor;   // 阴极氢
        const rateO = rateH / 2;                          // 阳极氧
        accH += rateH * dt; accO += rateO * dt;
        while (accH >= 1) { accH -= 1; spawnBubble(-0.22, 0.22 + Math.random() * 0.25); }
        while (accO >= 1) { accO -= 1; spawnBubble(0.22, 0.18 + Math.random() * 0.2); }
        tubeH.gas.scale.y = Math.min(1, tubeH.gas.scale.y + dt * 0.09 * (st.voltage / 3) * c.factor);
        tubeO.gas.scale.y = Math.min(1, tubeO.gas.scale.y + dt * 0.045 * (st.voltage / 3) * c.factor);
      }
      for (const b of bubbles) {
        if (!b.mesh.visible) continue;
        b.mesh.position.y += b.vy * dt;
        b.mesh.position.x += b.vx * dt;
        if (b.mesh.position.y >= waterTop - 0.01) b.mesh.visible = false;
      }
    }
  };
  return api;
}

// ============ 2. 基础电路实验台 ============
function buildCircuit(scene) {
  const group = buildTable(0, -2.6);
  const interactives = [];

  // 电池
  const battery = box(0.18, 0.11, 0.3, 0x2e7d46, { roughness: 0.5 });
  battery.position.set(-0.85, 1.05, 0);
  group.add(battery);
  // 面包板（带插孔）
  const bb = box(0.42, 0.04, 0.2, 0xf2f2f2, { roughness: 0.5 });
  bb.position.set(-0.85, 1.05, 0.42);
  const bbTex = (() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, 128, 64);
    g.fillStyle = '#8a93a8';
    for (let r = 0; r < 5; r++) for (let col = 0; col < 12; col++) {
      g.beginPath(); g.arc(12 + col * 9.6, 10 + r * 11, 2.6, 0, 7); g.fill();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const bbTop = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.2), new THREE.MeshBasicMaterial({ map: bbTex }));
  bbTop.rotation.x = -Math.PI / 2;
  bbTop.position.set(-0.85, 1.071, 0.42);
  group.add(bb, bbTop);

  // 开关（点击切换）
  const sw = new THREE.Group();
  sw.position.set(-0.45, 1.02, 0);
  const swBase = box(0.18, 0.03, 0.12, 0x3a3f47);
  const swLever = box(0.16, 0.015, 0.035, 0xd8d8d8, { metalness: 0.6, roughness: 0.3 });
  swLever.position.y = 0.03;
  sw.add(swBase, swLever);
  group.add(sw);
  sw.userData.lever = swLever;

  // 灯泡
  const bulbGroup = new THREE.Group();
  bulbGroup.position.set(0.05, 1.05, 0);
  const bulbBase = cyl(0.045, 0.05, 0.05, 0x999999, { metalness: 0.6 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 20, 14), new THREE.MeshStandardMaterial({ color: 0xfff3d0, emissive: 0xffc860, emissiveIntensity: 0, roughness: 0.3 }));
  bulb.position.y = 0.06;
  bulbGroup.add(bulbBase, bulb);
  group.add(bulbGroup);
  const bulbLight = new THREE.PointLight(0xffd27d, 0, 3.5, 2);
  bulbLight.position.set(0.05, 1.12, 0);
  group.add(bulbLight);

  // 滑动变阻器
  const rheo = new THREE.Group();
  rheo.position.set(0.6, 1.02, 0);
  const rheoBody = box(0.5, 0.05, 0.13, 0xbfa06a, { roughness: 0.6 });
  const rheoSlider = box(0.05, 0.09, 0.15, 0x222222, { roughness: 0.4 });
  rheoSlider.position.x = 0.15;
  rheo.add(rheoBody, rheoSlider);
  group.add(rheo);
  rheo.userData.slider = rheoSlider;

  // 电流表 / 电压表
  const meterA = makeMeter('A', 1.5, 'A');
  meterA.position.set(-0.6, 1.16, 0.25);
  meterA.rotation.y = -0.15;
  const meterV = makeMeter('V', 3, 'V');
  meterV.position.set(0.62, 1.16, 0.25);
  meterV.rotation.y = -0.15;
  group.add(meterA, meterV);

  // 导线回路（收集曲线用于流动光点）
  const wireCurves = [];
  const addWire = (pts) => {
    const w = wire(pts);
    wireCurves.push(w.curve);
    group.add(w.mesh);
  };
  addWire([[-0.85, 1.0, -0.15], [-0.85, 0.98, 0.2], [-0.62, 0.98, 0.2], [-0.6, 1.04, 0.25]]);
  addWire([[-0.6, 1.3, 0.25], [-0.6, 0.98, -0.2], [-0.45, 0.98, -0.2], [-0.45, 1.0, -0.06]]);
  addWire([[-0.45, 1.0, 0.06], [-0.45, 0.98, 0.2], [0.02, 0.98, 0.2], [0.05, 1.02, 0.09]]);
  addWire([[0.05, 1.02, -0.06], [0.05, 0.98, -0.2], [0.55, 0.98, -0.2], [0.6, 1.0, -0.06]]);
  addWire([[0.6, 1.0, 0.06], [0.6, 0.98, 0.2], [0.62, 1.04, 0.25]]);
  addWire([[0.62, 1.3, 0.25], [0.62, 0.98, -0.25], [-0.85, 0.98, -0.25], [-0.85, 1.0, 0.15]]);

  // 导线流动光点（通电时沿回路移动）
  const flowDots = [];
  for (const curve of wireCurves) {
    for (let i = 0; i < 3; i++) {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.017, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffe066 }));
      dot.visible = false;
      group.add(dot);
      flowDots.push({ dot, curve, u: i / 3, speed: 0.35 + Math.random() * 0.1 });
    }
  }

  const st = () => labState.circuit;
  function setSwitch(on) {
    st().on = on;
    swLever.rotation.x = on ? -0.55 : 0.55;
    if (on) { labState.progress.circuit = true; completeStep('circuit', 'close_switch'); }
    else completeStep('circuit', 'open_switch');
  }
  interactives.push({ mesh: swLever, hint: '开关 · 点击闭合/断开', onClick: () => { setSwitch(!st().on); return null; } });
  interactives.push({ mesh: rheo, hint: '滑动变阻器 · 点击打开控制面板', onClick: () => ({ panel: 'circuit' }) });
  interactives.push({ mesh: bulb, hint: '小灯泡 · 点击打开控制面板', onClick: () => ({ panel: 'circuit' }) });
  interactives.push({ mesh: meterA, hint: '电流表 · 点击打开控制面板', onClick: () => ({ panel: 'circuit' }) });

  const api = {
    group, interactives,
    update(dt) {
      const s = st();
      const R = s.resistor + 20 * s.slider;
      const I = s.on ? 3 / R : 0;
      const U = I * 2;
      // 灯泡
      bulb.material.emissiveIntensity = s.on ? Math.min(1.4, I / 1.5 * 1.3) : 0;
      bulbLight.intensity = s.on ? I / 1.5 * 1.7 : 0;
      // 流动光点
      for (const fd of flowDots) {
        fd.dot.visible = s.on;
        if (!s.on) continue;
        fd.u += fd.speed * dt;
        if (fd.u > 1) fd.u -= 1;
        fd.dot.position.copy(fd.curve.getPointAt(fd.u));
      }
      // 表针
      meterA.userData.pointer.rotation.z = THREE.MathUtils.mapLinear(Math.min(I, 1.5), 0, 1.5, -1.05, 1.05);
      meterV.userData.pointer.rotation.z = THREE.MathUtils.mapLinear(Math.min(U, 3), 0, 3, -1.05, 1.05);
      // 滑片位置
      rheoSlider.position.x = THREE.MathUtils.mapLinear(s.slider, 0, 1, -0.22, 0.22);
    }
  };
  return api;
}

// ============ 3. 酸碱滴定实验台 ============
function buildTitration(scene) {
  const group = buildTable(3.2, -2.6);
  const interactives = [];

  // 铁架台
  const standBase = box(0.34, 0.04, 0.2, 0x2b2f36, { metalness: 0.5 });
  standBase.position.set(0, 1.0, -0.2);
  const standPole = cyl(0.015, 0.015, 1.0, 0x3a3f47, { metalness: 0.6, roughness: 0.4 });
  standPole.position.set(0, 1.5, -0.2);
  const standArm = box(0.24, 0.015, 0.03, 0x3a3f47, { metalness: 0.6 });
  standArm.position.set(0.12, 1.86, -0.2);
  const clamp = box(0.05, 0.1, 0.05, 0x555b66, { metalness: 0.5 });
  clamp.position.set(0.12, 1.78, -0.2);
  group.add(standBase, standPole, standArm, clamp);
  // 蝴蝶夹
  const butterfly = box(0.1, 0.03, 0.05, 0x7a8494, { metalness: 0.5 });
  butterfly.position.set(0.12, 1.66, -0.2);
  group.add(butterfly);

  // 滴定管
  const burette = new THREE.Group();
  burette.position.set(0.12, 1.55, -0.2);
  const tubeGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.6, 20, 1, true), glassMat());
  const liquidTube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.5, 20), std(0xbfe0ff, { transparent: true, opacity: 0.9, roughness: 0.15 }));
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.008, 0.08, 20), std(0xdde6f2, { transparent: true, opacity: 0.5 }));
  tip.position.y = -0.33;
  const stopcock = box(0.07, 0.022, 0.09, 0xc9c9c9, { metalness: 0.5 });
  stopcock.position.y = -0.24;
  burette.add(tubeGlass, liquidTube, tip, stopcock);
  // 刻度条（0-25mL，贴在管前）
  const scaleTex = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(0, 0, 64, 512);
    g.strokeStyle = '#1a2438';
    for (let i = 0; i <= 25; i++) {
      const y = 20 + i * 18.6;
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(30, y); g.lineTo(46, y); g.stroke();
      if (i % 5 === 0) {
        g.lineWidth = 3;
        g.beginPath(); g.moveTo(22, y); g.lineTo(50, y); g.stroke();
        g.fillStyle = '#1a2438'; g.font = 'bold 13px sans-serif';
        g.fillText(String(i), 8, y + 4);
      }
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const scalePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.055, 0.46), new THREE.MeshBasicMaterial({ map: scaleTex, transparent: true }));
  scalePlane.position.set(0, 0.05, 0.034);
  burette.add(scalePlane);
  group.add(burette);

  // 锥形瓶
  const flask = new THREE.Group();
  flask.position.set(0.12, 1.0, -0.1);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.19, 0.26, 24), glassMat());
  body.position.y = 0.13;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.12, 20, 1, true), glassMat());
  neck.position.y = 0.3;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 8, 20), glassMat());
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.36;
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.16, 0.05, 24), std(0xe23a7a, { roughness: 0.2 }));
  liquid.position.y = 0.05;
  flask.add(body, neck, rim, liquid);
  group.add(flask);

  // 废液烧杯（台面边）
  const wasteCup = new THREE.Group();
  wasteCup.position.set(-0.7, 1.0, 0.25);
  const wcBody = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.12, 16, 1, true), glassMat());
  const wcLiquid = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.052, 0.06, 16), std(0x9ab89a, { transparent: true, opacity: 0.85 }));
  wcLiquid.position.y = -0.015;
  wasteCup.add(wcBody, wcLiquid);
  group.add(wasteCup);

  // 白纸
  const paper = box(0.4, 0.005, 0.32, 0xf5f5f0, { roughness: 0.8 });
  paper.position.set(-0.05, 1.0, 0.15);
  group.add(paper);

  // 滴液动画
  const drops = [];
  let streamAcc = 0;
  const st = () => labState.titration;

  function pHFor(v) {
    if (v < 18) return 13 - (v / 18) * 3;      // 13 -> 10
    if (v < 20) return 10 - (v - 18) / 2 * 3;  // 10 -> 7
    return 7 - (v - 20) * 0.5;
  }
  const pinkDeep = new THREE.Color(0xd4286a), pinkSoft = new THREE.Color(0xef8fae), clear = new THREE.Color(0xdce8f2);
  function colorFor(pH) {
    if (pH > 10) return pinkDeep.clone();
    if (pH > 8) return pinkSoft.clone().lerp(clear, (10 - pH) / 2);
    return clear.clone();
  }

  function addDrop() {
    if (st().done) return;
    if (st().volume >= 20) { st().done = true; st().streaming = false; labState.progress.titration = true; return; }
    st().volume += 0.5;
    if (st().volume >= 20) { st().done = true; st().streaming = false; labState.progress.titration = true; }
    completeStep('titration', 'drip');
    if (st().volume >= 18) completeStep('titration', 'careful');
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), std(0xbfe0ff, { transparent: true, opacity: 0.9 }));
    d.position.set(0.12, 1.95, -0.2);
    group.add(d);
    drops.push({ mesh: d, y: 1.95 });
  }

  interactives.push({ mesh: stopcock, hint: '滴定管活塞 · 点击滴加 0.5mL', onClick: () => { addDrop(); return null; } });
  interactives.push({ mesh: tubeGlass, hint: '滴定管 · 点击打开控制面板', onClick: () => ({ panel: 'titration' }) });
  interactives.push({ mesh: flask, hint: '锥形瓶 · 点击打开控制面板', onClick: () => ({ panel: 'titration' }) });

  const api = {
    group, interactives,
    update(dt) {
      // 连续滴加模式
      if (st().streaming && !st().done && st().volume < 20) {
        streamAcc += dt;
        while (streamAcc >= 0.28) { streamAcc -= 0.28; addDrop(); }
      }
      // 摇动动画
      if (st().shaking > 0) {
        st().shaking -= dt;
        flask.rotation.z = Math.sin(performance.now() / 55) * 0.07 * Math.min(1, st().shaking * 2.5);
      } else {
        flask.rotation.z = 0;
      }
      // 滴定管液面
      const v = st().volume;
      const h = Math.max(0.02, 0.5 * (1 - v / 25));
      liquidTube.scale.y = h / 0.5;
      liquidTube.position.y = 0.25 - h / 2;
      // 锥形瓶液体
      const flH = 0.03 + 0.13 * Math.min(v, 24) / 24;
      liquid.scale.y = flH / 0.05;
      liquid.position.y = 0.05 + (flH - 0.05) / 2;
      liquid.material.color.copy(colorFor(pHFor(Math.min(v, 24))));
      // 滴液
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        d.y -= 2.2 * dt;
        d.mesh.position.y = d.y;
        if (d.y <= 1.05) { group.remove(d.mesh); drops.splice(i, 1); }
      }
    },
    addDrop
  };
  return api;
}

// ---------- 汇总 ----------
export function buildLab(scene) {
  const elec = buildElectrolysis(scene);
  const cir = buildCircuit(scene);
  const titr = buildTitration(scene);
  const interactives = [...elec.interactives, ...cir.interactives, ...titr.interactives];
  elec.group.position.set(0, 0, -2.5);
  cir.group.position.set(0, 0, -2.5);
  titr.group.position.set(0, 0, -2.5);
  return {
    interactives,
    interactivesByRoom: { electrolysis: elec.interactives, circuit: cir.interactives, titration: titr.interactives },
    groups: { electrolysis: elec.group, circuit: cir.group, titration: titr.group },
    update(dt) { elec.update(dt); cir.update(dt); titr.update(dt); },
    titrate() { titr.addDrop(); },
    reset() {
      labState.electrolysis.running = false;
      labState.circuit.on = false;
      labState.titration.volume = 0;
      labState.titration.done = false;
      labState.titration.streaming = false;
      labState.titration.shaking = 0;
      labState.progress = { electrolysis: false, circuit: false, titration: false };
      labState.electrolysis.steps = {};
      labState.circuit.steps = {};
      labState.titration.steps = {};
    }
  };
}
