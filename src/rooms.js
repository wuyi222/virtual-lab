// 四间独立实验室房间（每间精细装修：窗景/窗帘/海报/木纹）
import * as THREE from './vendor/three.module.js';

function std(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: opts.roughness ?? 0.7, metalness: opts.metalness ?? 0.05, transparent: opts.transparent ?? false, opacity: opts.opacity ?? 1 });
}
function box(w, h, d, color, opts) { return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), std(color, opts)); }
function cyl(rt, rb, h, color, opts) { return new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 20), std(color, opts)); }
function makeCanvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function tileTex(base, line, size = 256) {
  const t = makeCanvasTex(size, size, (c) => {
    c.fillStyle = base; c.fillRect(0, 0, size, size);
    c.strokeStyle = line; c.lineWidth = 4;
    for (let i = 0; i <= size; i += size / 4) {
      c.beginPath(); c.moveTo(i, 0); c.lineTo(i, size); c.stroke();
      c.beginPath(); c.moveTo(0, i); c.lineTo(size, i); c.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  return t;
}
// 木纹纹理
function woodTex(base = '#b58a4e', dark = '#8a6238') {
  const t = makeCanvasTex(256, 256, (c) => {
    c.fillStyle = base; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 22; i++) {
      const y = Math.random() * 256;
      c.strokeStyle = i % 2 ? dark : '#c49a5e';
      c.lineWidth = 1 + Math.random() * 2;
      c.globalAlpha = 0.35 + Math.random() * 0.3;
      c.beginPath(); c.moveTo(0, y);
      c.bezierCurveTo(80, y + (Math.random() - 0.5) * 14, 170, y + (Math.random() - 0.5) * 14, 256, y + (Math.random() - 0.5) * 10);
      c.stroke();
    }
    c.globalAlpha = 1;
    for (let i = 0; i < 3; i++) {
      c.fillStyle = dark; c.globalAlpha = 0.55;
      c.beginPath(); c.ellipse(40 + Math.random() * 180, 40 + Math.random() * 180, 6, 10, Math.random() * 3, 0, 7); c.fill();
    }
    c.globalAlpha = 1;
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 1);
  return t;
}
function poster(title, sub, lines, bg = '#f5f1e6', accent = '#c0392b') {
  return makeCanvasTex(512, 640, (c) => {
    c.fillStyle = bg; c.fillRect(0, 0, 512, 640);
    c.strokeStyle = accent; c.lineWidth = 14; c.strokeRect(16, 16, 480, 608);
    c.fillStyle = '#2a4a8a'; c.font = 'bold 54px "Microsoft YaHei",sans-serif'; c.textAlign = 'center';
    c.fillText(title, 256, 110);
    c.fillStyle = '#333'; c.font = '30px "Microsoft YaHei",sans-serif';
    if (sub) c.fillText(sub, 256, 170);
    c.font = '26px "Microsoft YaHei",sans-serif';
    lines.forEach((l, i) => c.fillText(l, 256, 240 + i * 52));
  });
}

const S = 12;
const H = 4.6;

function makeRoomBase(cx, cz, opts) {
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  const wallMat = new THREE.MeshStandardMaterial({ color: opts.wallColor ?? 0x2a3350, roughness: 0.95 });

  const floorTex = tileTex(opts.floorBase ?? '#969db0', opts.floorLine ?? '#5c6478');
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(S, S), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.85 }));
  floor.rotation.x = -Math.PI / 2;
  g.add(floor);

  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(S, S), new THREE.MeshStandardMaterial({ color: 0x333a58, roughness: 0.95 }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = H;
  g.add(ceil);

  const hw = S / 2;
  const walls = [
    [0, H / 2, -hw, S, H], [0, H / 2, hw, S, H],
    [-hw, H / 2, 0, 1, H], [hw, H / 2, 0, 1, H]
  ];
  for (const [x, y, z, w, h] of walls) {
    const wl = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.3), wallMat);
    wl.position.set(x, y, z);
    g.add(wl);
  }

  // 白瓷砖墙裙
  const wainscotTex = tileTex('#e8ecef', '#b4bec9', 128);
  wainscotTex.repeat.set(6, 1);
  const wsMat = new THREE.MeshStandardMaterial({ map: wainscotTex, roughness: 0.45 });
  const wsPieces = [
    [0, 0.55, -hw + 0.03, S, 0.02], [0, 0.55, hw - 0.03, S, 0.02],
    [-hw + 0.03, 0.55, 0, 0.02, S], [hw - 0.03, 0.55, 0, 0.02, S]
  ];
  for (const [x, y, z, w, d] of wsPieces) {
    const ws = new THREE.Mesh(new THREE.BoxGeometry(w, 1.1, d), wsMat);
    ws.position.set(x, y, z);
    g.add(ws);
  }
  for (const [x, y, z, w, d] of wsPieces) {
    const kb = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d + 0.01), std(0x3a4358));
    kb.position.set(x, 1.16, z);
    g.add(kb);
  }

  if (opts.lampStyle === 'panel') {
    for (const lx of [-3, 3]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.07, 1.2), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.35 }));
      bar.position.set(lx, H - 0.08, 0);
      g.add(bar);
      const pl = new THREE.PointLight(0xdde6ff, 0.5, 10, 2);
      pl.position.set(lx, H - 0.25, 0);
      g.add(pl);
    }
  } else {
    for (const [lx, lz] of [[-3, -2], [3, -2], [0, 2]]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 10), std(0x333333));
      rod.position.set(lx, H - 0.45, lz);
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.22, 18, 1, true), new THREE.MeshStandardMaterial({ color: 0xd8e0ec, side: THREE.DoubleSide }));
      shade.position.set(lx, H - 0.25, lz);
      const pl = new THREE.PointLight(0xfff0dd, 0.55, 9, 2);
      pl.position.set(lx, H - 0.35, lz);
      g.add(rod, shade, pl);
    }
  }

  const signTex = makeCanvasTex(512, 128, (c) => {
    c.fillStyle = 'rgba(10,16,30,0.92)'; c.fillRect(0, 0, 512, 128);
    c.strokeStyle = opts.accent ?? '#7aa8ff'; c.lineWidth = 6; c.strokeRect(6, 6, 500, 116);
    c.fillStyle = '#e8efff'; c.font = 'bold 50px "Microsoft YaHei",sans-serif'; c.textAlign = 'center';
    c.fillText(opts.name, 256, 82);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.75), new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide }));
  sign.position.set(0, 3.9, -hw + 0.05);
  g.add(sign);

  // 门（后墙中央）
  const doorFrame = box(1.6, 2.6, 0.12, 0x4a3a28, { roughness: 0.6 });
  doorFrame.position.set(0, 1.3, hw - 0.14);
  const doorPanel = box(1.4, 2.4, 0.06, 0x8a6a3a, { roughness: 0.55 });
  doorPanel.position.set(0, 1.3, hw - 0.11);
  const doorKnob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), std(0xc9a24a, { metalness: 0.7, roughness: 0.3 }));
  doorKnob.position.set(0.55, 1.3, hw - 0.06);
  g.add(doorFrame, doorPanel, doorKnob);

  return { g, hw };
}

// ---------- 窗外风景纹理 ----------
function windowViewTex() {
  return makeCanvasTex(512, 384, (c) => {
    // 天空
    const grad = c.createLinearGradient(0, 0, 0, 384);
    grad.addColorStop(0, '#6fa8e0');
    grad.addColorStop(0.55, '#a8cdf0');
    grad.addColorStop(1, '#dcedf8');
    c.fillStyle = grad;
    c.fillRect(0, 0, 512, 384);
    // 太阳
    c.fillStyle = '#fff8d8';
    c.beginPath(); c.arc(420, 70, 34, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,248,200,0.35)';
    c.beginPath(); c.arc(420, 70, 60, 0, 7); c.fill();
    // 云
    c.fillStyle = 'rgba(255,255,255,0.9)';
    c.beginPath(); c.arc(90, 60, 30, 0, 7); c.arc(130, 48, 38, 0, 7); c.arc(172, 62, 28, 0, 7); c.fill();
    c.beginPath(); c.arc(280, 120, 26, 0, 7); c.arc(315, 108, 32, 0, 7); c.arc(350, 122, 24, 0, 7); c.fill();
    // 远山
    c.fillStyle = '#7d8fae';
    c.beginPath(); c.moveTo(0, 250); c.lineTo(90, 160); c.lineTo(190, 235); c.lineTo(300, 150); c.lineTo(400, 240); c.lineTo(512, 190); c.lineTo(512, 260); c.lineTo(0, 260); c.closePath(); c.fill();
    c.fillStyle = '#93a5c2';
    c.beginPath(); c.moveTo(0, 275); c.lineTo(140, 205); c.lineTo(260, 268); c.lineTo(390, 215); c.lineTo(512, 265); c.lineTo(512, 290); c.lineTo(0, 290); c.closePath(); c.fill();
    // 草地
    c.fillStyle = '#7fae6a'; c.fillRect(0, 285, 512, 99);
    c.fillStyle = '#8fbe7a'; c.fillRect(0, 285, 512, 20);
    // 树
    for (const [tx, s] of [[60, 1], [250, 1.25], [430, 0.9]]) {
      c.fillStyle = '#6a5238'; c.fillRect(tx - 5, 240, 10, 70);
      c.fillStyle = '#4e7a44';
      c.beginPath(); c.arc(tx, 215, 38 * s, 0, 7); c.fill();
      c.fillStyle = '#5d8a52';
      c.beginPath(); c.arc(tx - 18, 235, 26 * s, 0, 7); c.fill();
    }
    // 栅栏
    c.fillStyle = '#f2ede2';
    c.fillRect(0, 322, 512, 10);
    for (let i = 0; i <= 512; i += 44) c.fillRect(i, 314, 7, 34);
    // 小鸟
    c.strokeStyle = '#3a4358'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(180, 90); c.quadraticCurveTo(188, 82, 196, 90); c.quadraticCurveTo(204, 82, 212, 90); c.stroke();
  });
}

// ---------- 窗户（含窗框/窗台/窗帘/光斑）----------
function makeWindow(g, wx, wz, rotY, tex) {
  const win = new THREE.Group();
  win.position.set(wx, 0, wz);
  win.rotation.y = rotY;
  // 玻璃（风景）
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.85), new THREE.MeshBasicMaterial({ map: tex }));
  glass.position.set(0, 2.35, 0.005);
  win.add(glass);
  // 窗框 + 十字棂
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x4a3a28, roughness: 0.55 });
  const parts = [
    [0, 0.95, 2.62, 0.09], [0, -0.95, 2.62, 0.09], [-1.26, 0, 0.09, 1.87], [1.26, 0, 0.09, 1.87], [0, 0, 0.09, 1.87]
  ];
  for (const [fx, fy, fw, fh] of parts) {
    const fm = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, 0.1), frameMat);
    fm.position.set(fx, 2.35 + fy, 0.01);
    win.add(fm);
  }
  // 窗台
  const sill = box(2.75, 0.07, 0.3, 0x5a4a32, { roughness: 0.5 });
  sill.position.set(0, 1.4, 0.03);
  win.add(sill);
  // 窗帘（两侧）
  const curtainMat = new THREE.MeshStandardMaterial({ color: 0x9a7a5a, roughness: 0.85, side: THREE.DoubleSide });
  for (const cx of [-1.42, 1.42]) {
    const cur = new THREE.Mesh(new THREE.BoxGeometry(0.34, 2.15, 0.08), curtainMat);
    cur.position.set(cx, 2.5, 0.06);
    win.add(cur);
  }
  // 帘头
  const pelmet = box(2.72, 0.18, 0.12, 0x8a6a4a, { roughness: 0.6 });
  pelmet.position.set(0, 3.55, 0.05);
  win.add(pelmet);
  g.add(win);
  // 窗下光斑
  const lightPatch = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.3), new THREE.MeshStandardMaterial({ color: 0xfff2c8, emissive: 0xffe8a0, emissiveIntensity: 0.28, transparent: true, opacity: 0.55, roughness: 1 }));
  lightPatch.rotation.x = -Math.PI / 2;
  lightPatch.position.set(wx + (rotY > 0 ? -1 : 1) * 1.8, 0.012, wz);
  g.add(lightPatch);
}

// 装饰水槽（实验台角落）
function addDecoSink(g, x, y, z) {
  const s = new THREE.Group();
  s.position.set(x, y, z);
  const basin = box(0.5, 0.06, 0.36, 0xe8ecf2, { roughness: 0.35 });
  const hole = box(0.4, 0.07, 0.26, 0x2a3038);
  hole.position.y = -0.012;
  const tap = cyl(0.02, 0.024, 0.14, 0xb8bcc8, { metalness: 0.7 });
  tap.position.set(0, 0.14, -0.15);
  const arm = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.014, 8, 14, Math.PI), std(0xb8bcc8, { metalness: 0.7 }));
  arm.rotation.x = -Math.PI / 2;
  arm.position.set(0, 0.18, -0.08);
  s.add(basin, hole, tap, arm);
  g.add(s);
}

// 灭火器（带软管与喷口）
function makeExtinguisher(g, x, y, z, rotY = 0) {
  const ext = new THREE.Group();
  ext.position.set(x, y, z);
  ext.rotation.y = rotY;
  const body = cyl(0.09, 0.09, 0.55, 0xd03030, { roughness: 0.45 });
  body.position.y = 0.32;
  const valve = cyl(0.045, 0.05, 0.08, 0x333333, { metalness: 0.6 });
  valve.position.y = 0.62;
  const handleL = box(0.16, 0.02, 0.03, 0x222222, { metalness: 0.6 });
  handleL.position.set(-0.05, 0.68, 0);
  const handleU = box(0.14, 0.02, 0.03, 0x222222, { metalness: 0.6 });
  handleU.position.set(0.03, 0.72, 0);
  const gauge = cyl(0.022, 0.022, 0.02, 0xf2f2f2);
  gauge.rotation.x = Math.PI / 2;
  gauge.position.set(0, 0.66, 0.075);
  const hoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.05, 0.62, 0),
    new THREE.Vector3(0.12, 0.5, 0),
    new THREE.Vector3(0.14, 0.3, 0.02),
    new THREE.Vector3(0.06, 0.18, 0.06)
  ]);
  const hose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 16, 0.014, 8), std(0x2a2a2a, { roughness: 0.6 }));
  const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.12, 12), std(0x2a2a2a, { roughness: 0.5 }));
  nozzle.position.set(0.06, 0.18, 0.06);
  nozzle.rotation.z = 0.55;
  ext.add(body, valve, handleL, handleU, gauge, hose, nozzle);
  g.add(ext);
}

// ---------- 1. 电解室 ----------
export function buildElectrolysisRoom() {
  const { g, hw } = makeRoomBase(-9, -9, { name: '氢电催化实验室', wallColor: 0x24304d, floorBase: '#7f8aa3', floorLine: '#4c566f', lampStyle: 'panel', accent: '#5aa8ff' });

  // 窗户（左右墙各 1）
  const wt = windowViewTex();
  makeWindow(g, -hw + 0.04, -1.5, Math.PI / 2, wt);
  makeWindow(g, hw - 0.04, 2, -Math.PI / 2, wt);

  // 海报（后墙门两侧）
  const p1 = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.6), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: poster('氢能源', '绿氢未来', ['2H₂O → 2H₂↑ + O₂↑', '清洁能源 · 零碳排放', '催化剂降低过电位']) }));
  p1.position.set(-2.6, 2.2, hw - 0.06);
  g.add(p1);
  const p2 = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.6), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: poster('安全守则', null, ['① 先连接后通电', '② 氢气远离明火', '③ 实验后先断电', '④ 废液分类回收'], '#eef4ff', '#2a5a9e') }));
  p2.position.set(2.6, 2.2, hw - 0.06);
  g.add(p2);

  // 实验台（辅助台，木纹面）
  const sideTable = box(2.6, 0.1, 1.0, 0x5a6a85, { roughness: 0.5 });
  sideTable.position.set(-2.6, 0.95, -hw + 1.2);
  for (const [lx, lz] of [[-1.2, -0.4], [1.2, -0.4], [-1.2, 0.4], [1.2, 0.4]]) {
    const leg = box(0.09, 0.95, 0.09, 0x4a5468, { metalness: 0.4 });
    leg.position.set(-2.6 + lx, 0.475, -hw + 1.2 + lz);
    g.add(leg);
  }
  g.add(sideTable);

  makeExtinguisher(g, hw - 0.55, 0, -hw + 0.7);
  addDecoSink(g, 1.05, 1.0, -2.85);

  return { group: g, spawn: [0, 1.62, hw - 2.2, 0], colliders: [
    { minX: -hw + 0.35, maxX: hw - 0.35, minZ: -hw + 0.35, maxZ: -hw + 0.65 },
    { minX: -hw + 0.35, maxX: hw - 0.35, minZ: hw - 0.65, maxZ: hw - 0.35 },
    { minX: -hw + 0.35, maxX: -hw + 0.65, minZ: -hw + 0.35, maxZ: hw - 0.35 },
    { minX: hw - 0.65, maxX: hw - 0.35, minZ: -hw + 0.35, maxZ: hw - 0.35 },
    { minX: -1.6, maxX: 1.6, minZ: -3.3, maxZ: -1.7 },
    { minX: -3.5, maxX: -1.7, minZ: -hw + 0.5, maxZ: -hw + 1.9 }
  ] };
}

// ---------- 2. 电路室 ----------
export function buildCircuitRoom() {
  const { g, hw } = makeRoomBase(9, -9, { name: '基础电路实验室', wallColor: 0x3a3340, floorBase: '#8f8a8a', floorLine: '#5a5658', lampStyle: 'hang', accent: '#ffb84d' });

  const wt = windowViewTex();
  makeWindow(g, -hw + 0.04, 2, Math.PI / 2, wt);
  makeWindow(g, hw - 0.04, -1.5, -Math.PI / 2, wt);

  const p1 = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.6), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: poster('欧姆定律', 'I = U / R', ['电压一定 · 电阻越大电流越小', '串联电路电流处处相等', '电流表串联 · 电压表并联'], '#fff8ea', '#b07a20') }));
  p1.position.set(-2.6, 2.2, hw - 0.06);
  g.add(p1);
  const cktTex = makeCanvasTex(512, 640, (c) => {
    c.fillStyle = '#f7f3ea'; c.fillRect(0, 0, 512, 640);
    c.strokeStyle = '#b07a20'; c.lineWidth = 14; c.strokeRect(16, 16, 480, 608);
    c.fillStyle = '#2a4a8a'; c.font = 'bold 48px "Microsoft YaHei",sans-serif'; c.textAlign = 'center';
    c.fillText('简单串联电路', 256, 100);
    c.strokeStyle = '#333'; c.lineWidth = 6;
    c.beginPath(); c.moveTo(120, 300); c.lineTo(392, 300); c.stroke();
    c.beginPath(); c.moveTo(392, 300); c.lineTo(392, 480); c.stroke();
    c.beginPath(); c.moveTo(392, 480); c.lineTo(120, 480); c.stroke();
    c.beginPath(); c.moveTo(120, 480); c.lineTo(120, 300); c.stroke();
    c.fillStyle = '#333'; c.font = 'bold 44px sans-serif';
    c.fillText('━', 120, 312); c.fillText('━', 120, 322);
    c.fillStyle = '#d03030'; c.beginPath(); c.arc(392, 390, 30, 0, 7); c.fill();
    c.strokeStyle = '#333'; c.beginPath(); c.moveTo(120, 470); c.lineTo(160, 450); c.stroke();
    c.font = '26px "Microsoft YaHei",sans-serif'; c.fillStyle = '#333';
    c.fillText('电池', 60, 340); c.fillText('灯泡', 392, 540); c.fillText('开关', 60, 470);
  });
  const p2 = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.6), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: cktTex }));
  p2.position.set(2.6, 2.2, hw - 0.06);
  g.add(p2);

  // 元件柜（开口式，带玻璃门与元件）
  const cabG = new THREE.Group();
  cabG.position.set(hw - 0.95, 0, -2.5);
  const woodC2 = 0x6a5a44;
  const cback = box(0.05, 2.0, 1.6, woodC2, { roughness: 0.55 });
  cback.position.set(0.42, 1.0, 0);
  const ctop = box(0.9, 0.05, 1.6, woodC2, { roughness: 0.55 });
  ctop.position.set(0, 2.0, 0);
  const cbot = box(0.9, 0.05, 1.6, woodC2, { roughness: 0.55 });
  cbot.position.set(0, 0.03, 0);
  const cs1 = box(0.9, 0.05, 0.05, woodC2);
  cs1.position.set(0, 1.0, -0.775);
  const cs2 = cs1.clone();
  cs2.position.z = 0.775;
  cabG.add(cback, ctop, cbot, cs1, cs2);
  for (const sy of [0.7, 1.35]) {
    const sh = box(0.82, 0.03, 1.5, 0x7a5a30);
    sh.position.set(0, sy, 0);
    cabG.add(sh);
  }
  const cglass = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.9), new THREE.MeshPhysicalMaterial({ color: 0xd8e8f4, transparent: true, opacity: 0.18 }));
  cglass.position.set(-0.42, 1.0, 0);
  cglass.rotation.y = -Math.PI / 2;
  cabG.add(cglass);
  // 彩色环电阻 ×4
  const ringCols = [[0x8a5a2a, 0x111111, 0xd03030, 0xc9a24a], [0x8a5a2a, 0x111111, 0x2a8a2a, 0xc9a24a], [0xd03030, 0x111111, 0x2a2a8a, 0xc9a24a], [0x2a8a2a, 0x2a2a8a, 0xd03030, 0xc9a24a]];
  for (let i = 0; i < 4; i++) {
    const bodyR = cyl(0.014, 0.014, 0.09, 0xd8c8a8);
    bodyR.rotation.z = Math.PI / 2;
    bodyR.position.set(-0.1, i < 2 ? 0.72 : 1.37, -0.5 + (i % 2) * 1.0);
    cabG.add(bodyR);
    for (let ring = 0; ring < 4; ring++) {
      const rr = cyl(0.0155, 0.0155, 0.014, ringCols[i][ring]);
      rr.rotation.z = Math.PI / 2;
      rr.position.set(-0.1, i < 2 ? 0.72 : 1.37, -0.5 + (i % 2) * 1.0 + (ring - 1.5) * 0.026);
      cabG.add(rr);
    }
  }
  const bat = cyl(0.03, 0.03, 0.1, 0x2e7d46);
  bat.rotation.z = Math.PI / 2;
  bat.position.set(-0.1, 0.72, 0.2);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), std(0xd03030, { emissive: 0xd03030, emissiveIntensity: 0.6 }));
  led.position.set(-0.1, 1.37, 0.2);
  cabG.add(bat, led);
  g.add(cabG);
  const cabLabel = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.26), new THREE.MeshBasicMaterial({ map: makeCanvasTex(256, 64, (c) => { c.fillStyle = '#1a2a4a'; c.fillRect(0, 0, 256, 64); c.fillStyle = '#fff'; c.font = 'bold 30px "Microsoft YaHei",sans-serif'; c.textAlign = 'center'; c.fillText('元件柜', 128, 42); }) }));
  cabLabel.position.set(hw - 0.95, 2.2, -2.5);
  cabLabel.rotation.y = -Math.PI / 2;
  g.add(cabLabel);
  addDecoSink(g, 1.05, 1.0, -2.85);
  makeExtinguisher(g, hw - 0.55, 0, -hw + 0.7);

  return { group: g, spawn: [0, 1.62, hw - 2.2, 0], colliders: [
    { minX: -hw + 0.35, maxX: hw - 0.35, minZ: -hw + 0.35, maxZ: -hw + 0.65 },
    { minX: -hw + 0.35, maxX: hw - 0.35, minZ: hw - 0.65, maxZ: hw - 0.35 },
    { minX: -hw + 0.35, maxX: -hw + 0.65, minZ: -hw + 0.35, maxZ: hw - 0.35 },
    { minX: hw - 0.65, maxX: hw - 0.35, minZ: -hw + 0.35, maxZ: hw - 0.35 },
    { minX: -1.6, maxX: 1.6, minZ: -3.3, maxZ: -1.7 },
    { minX: hw - 2.0, maxX: hw - 0.35, minZ: -3.4, maxZ: -1.6 }
  ] };
}

// ---------- 3. 滴定室 ----------
export function buildTitrationRoom() {
  const { g, hw } = makeRoomBase(-9, 9, { name: '酸碱滴定实验室', wallColor: 0x3d3648, floorBase: '#b8b0a2', floorLine: '#8a8274', lampStyle: 'hang', accent: '#ff8ab0' });

  const wt = windowViewTex();
  makeWindow(g, -hw + 0.04, 2, Math.PI / 2, wt);
  makeWindow(g, hw - 0.04, -1.5, -Math.PI / 2, wt);

  const t1 = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.6), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: poster('滴定要点', null, ['① 滴定管排气泡', '② 锥形瓶摇动', '③ 逐滴加至终点', '④ 读数平视液面'], '#fdf3f6', '#b04a72') }));
  t1.position.set(-2.6, 2.2, hw - 0.06);
  g.add(t1);
  const t2 = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.6), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: poster('酚酞指示剂', null, ['酸性 / 中性：无色', '碱性：红色', '终点：恰好褪色'], '#fdf3f6', '#b04a72') }));
  t2.position.set(2.6, 2.2, hw - 0.06);
  g.add(t2);

  const cab = box(1.8, 2.0, 0.5, 0x8a6a3a, { roughness: 0.55 });
  cab.position.set(hw - 1.0, 1.0, -2.5);
  g.add(cab);
  const glassDoor = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.2), new THREE.MeshPhysicalMaterial({ color: 0xd8e8f4, transparent: true, opacity: 0.2 }));
  glassDoor.position.set(hw - 1.0, 1.5, -2.24);
  g.add(glassDoor);

  const tile = box(0.6, 0.02, 0.5, 0xf5f5f0, { roughness: 0.7 });
  tile.position.set(1.5, 1.01, 1.2);
  g.add(tile);
  addDecoSink(g, 1.05, 1.0, -2.85);
  makeExtinguisher(g, hw - 0.55, 0, -hw + 0.7);

  return { group: g, spawn: [0, 1.62, hw - 2.2, 0], colliders: [
    { minX: -hw + 0.35, maxX: hw - 0.35, minZ: -hw + 0.35, maxZ: -hw + 0.65 },
    { minX: -hw + 0.35, maxX: hw - 0.35, minZ: hw - 0.65, maxZ: hw - 0.35 },
    { minX: -hw + 0.35, maxX: -hw + 0.65, minZ: -hw + 0.35, maxZ: hw - 0.35 },
    { minX: hw - 0.65, maxX: hw - 0.35, minZ: -hw + 0.35, maxZ: hw - 0.35 },
    { minX: -1.6, maxX: 1.6, minZ: -3.3, maxZ: -1.7 },
    { minX: hw - 2.0, maxX: hw - 0.35, minZ: -3.4, maxZ: -1.6 }
  ] };
}

// ---------- 4. 自由实验室 ----------
export function buildFreeRoom() {
  const { g, hw } = makeRoomBase(9, 9, { name: '自由探究实验室', wallColor: 0x27304a, floorBase: '#8d94a4', floorLine: '#555d70', lampStyle: 'panel', accent: '#5affa0' });

  const wt = windowViewTex();
  makeWindow(g, -hw + 0.04, -1.5, Math.PI / 2, wt);
  makeWindow(g, hw - 0.04, 2, -Math.PI / 2, wt);

  const p = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.6), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: poster('实验安全', null, ['① 取用药品守规则', '② 加热管口不对人', '③ 闻气体用手扇', '④ 废液入废液缸'], '#eef4ff', '#2a5a9e') }));
  p.position.set(-2.6, 2.2, hw - 0.06);
  g.add(p);

  // 废液缸（白色陶瓷 + 标签）
  const waste = cyl(0.24, 0.19, 0.5, 0xeef2f6, { roughness: 0.4 });
  waste.position.set(hw - 0.7, 0.25, -hw + 0.9);
  const wasteRim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.02, 8, 24), std(0xd8e0e8, { roughness: 0.3 }));
  wasteRim.rotation.x = Math.PI / 2;
  wasteRim.position.set(hw - 0.7, 0.5, -hw + 0.9);
  const wasteLabel = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.14), new THREE.MeshBasicMaterial({ map: makeCanvasTex(160, 44, (c) => { c.fillStyle = '#2a5a9e'; c.fillRect(0, 0, 160, 44); c.fillStyle = '#fff'; c.font = 'bold 22px "Microsoft YaHei",sans-serif'; c.textAlign = 'center'; c.fillText('废液缸', 80, 30); }) }));
  wasteLabel.position.set(hw - 0.7, 0.42, -hw + 0.71);
  g.add(waste, wasteRim, wasteLabel);

  // 实验任务板（点击查看任务）
  const boardTex = makeCanvasTex(640, 420, (c) => {
    c.fillStyle = '#1d3a2f'; c.fillRect(0, 0, 640, 420);
    c.strokeStyle = '#c9a24a'; c.lineWidth = 8; c.strokeRect(10, 10, 620, 400);
    c.fillStyle = '#cfe8d8'; c.font = 'bold 42px "Microsoft YaHei",sans-serif'; c.textAlign = 'center';
    c.fillText('实验任务板', 320, 62);
    c.font = '26px "Microsoft YaHei",sans-serif';
    c.fillText('1 钠与水反应      2 镁条燃烧', 320, 122);
    c.fillText('3 铁置换铜        4 检验 Fe³⁺', 320, 172);
    c.fillText('5 银镜反应        6 蓝色沉淀', 320, 222);
    c.fillText('7 锌制氢气        8 淀粉遇碘', 320, 272);
    c.fillStyle = '#ffd36e'; c.font = 'bold 30px "Microsoft YaHei",sans-serif';
    c.fillText('点击黑板查看步骤并完成挑战', 320, 336);
  });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.7), new THREE.MeshBasicMaterial({ map: boardTex }));
  board.position.set(-hw + 0.06, 2.3, 1.2);
  board.rotation.y = Math.PI / 2;
  board.userData.__taskBoard = true;
  g.add(board);
  makeExtinguisher(g, hw - 0.55, 0, -hw + 0.7);

  return { group: g, taskBoard: board, spawn: [0, 1.62, -2.2, Math.PI], colliders: [
    { minX: -hw + 0.35, maxX: hw - 0.35, minZ: -hw + 0.35, maxZ: -hw + 0.65 },
    { minX: -hw + 0.35, maxX: hw - 0.35, minZ: hw - 0.65, maxZ: hw - 0.35 },
    { minX: -hw + 0.35, maxX: -hw + 0.65, minZ: -hw + 0.35, maxZ: hw - 0.35 },
    { minX: hw - 0.65, maxX: hw - 0.35, minZ: -hw + 0.35, maxZ: hw - 0.35 },
    { minX: -5.1, maxX: -2.7, minZ: 4.95, maxZ: 5.85 }, { minX: -2.5, maxX: -0.1, minZ: 4.95, maxZ: 5.85 },
    { minX: 0.1, maxX: 2.5, minZ: 4.95, maxZ: 5.85 }, { minX: 2.7, maxX: 5.1, minZ: 4.95, maxZ: 5.85 },
    { minX: -5.9, maxX: -3.9, minZ: 2.15, maxZ: 2.9 }, { minX: 3.9, maxX: 5.9, minZ: 2.15, maxZ: 2.9 },
    { minX: -1.85, maxX: 1.85, minZ: 1.7, maxZ: 3.5 },
    { minX: -5.3, maxX: -3.7, minZ: -3.7, maxZ: -2.3 }
  ] };
}
