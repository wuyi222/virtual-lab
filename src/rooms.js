// 四间独立实验室房间（每间精细装修）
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

const S = 12;           // 房间边长
const H = 4.6;          // 层高
const ROOM_WALL = 0.3;

function makeRoomBase(cx, cz, opts) {
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  const wallColor = opts.wallColor ?? 0x2a3350;
  const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.95 });

  // 地板（差异化纹理）
  const floorTex = tileTex(opts.floorBase ?? '#969db0', opts.floorLine ?? '#5c6478');
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(S, S), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.85 }));
  floor.rotation.x = -Math.PI / 2;
  g.add(floor);

  // 天花板
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(S, S), new THREE.MeshStandardMaterial({ color: 0x333a58, roughness: 0.95 }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = H;
  g.add(ceil);

  // 四面墙
  const hw = S / 2;
  const walls = [
    [0, H / 2, -hw, S, H], [0, H / 2, hw, S, H],
    [-hw, H / 2, 0, 1, H], [hw, H / 2, 0, 1, H]
  ];
  for (const [x, y, z, w, h] of walls) {
    const wl = new THREE.Mesh(new THREE.BoxGeometry(w, h, ROOM_WALL), wallMat);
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

  // 踢脚线
  for (const [x, z, w, d] of wsPieces) {
    const kb = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d + 0.01), std(0x3a4358));
    kb.position.set(x, 1.16, z);
    g.add(kb);
  }

  // 灯（造型可选）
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

  // 门牌
  const signTex = makeCanvasTex(512, 128, (c) => {
    c.fillStyle = 'rgba(10,16,30,0.92)'; c.fillRect(0, 0, 512, 128);
    c.strokeStyle = opts.accent ?? '#7aa8ff'; c.lineWidth = 6; c.strokeRect(6, 6, 500, 116);
    c.fillStyle = '#e8efff'; c.font = 'bold 50px "Microsoft YaHei",sans-serif'; c.textAlign = 'center';
    c.fillText(opts.name, 256, 82);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.75), new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide }));
  sign.position.set(0, 3.9, -hw + 0.05);
  g.add(sign);

  // 门（后墙中央，装饰门框 + 门）
  const doorFrame = box(1.6, 2.6, 0.12, 0x4a3a28, { roughness: 0.6 });
  doorFrame.position.set(0, 1.3, hw - 0.14);
  const doorPanel = box(1.4, 2.4, 0.06, 0x8a6a3a, { roughness: 0.55 });
  doorPanel.position.set(0, 1.3, hw - 0.11);
  const doorKnob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), std(0xc9a24a, { metalness: 0.7, roughness: 0.3 }));
  doorKnob.position.set(0.55, 1.3, hw - 0.06);
  g.add(doorFrame, doorPanel, doorKnob);

  return { g, hw };
}

// ---------- 1. 电解室（氢能主题 · 蓝调）----------
export function buildElectrolysisRoom() {
  const { g, hw } = makeRoomBase(-9, -9, { name: '氢电催化实验室', wallColor: 0x24304d, floorBase: '#7f8aa3', floorLine: '#4c566f', lampStyle: 'panel', accent: '#5aa8ff' });

  // 氢能主题海报
  const p1 = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.6), new THREE.MeshBasicMaterial({
    map: poster('氢能源', '绿氢未来', ['2H₂O → 2H₂↑ + O₂↑', '清洁能源 · 零碳排放', '催化剂降低过电位'])
  }));
  p1.position.set(-hw + 0.06, 2.2, -2);
  p1.rotation.y = Math.PI / 2;
  g.add(p1);

  // 安全守则
  const p2 = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.6), new THREE.MeshBasicMaterial({
    map: poster('安全守则', null, ['① 先连接后通电', '② 氢气远离明火', '③ 实验后先断电', '④ 废液分类回收'], '#eef4ff', '#2a5a9e')
  }));
  p2.position.set(-hw + 0.06, 2.2, 2.5);
  p2.rotation.y = Math.PI / 2;
  g.add(p2);

  // 窗户
  const winTex = makeCanvasTex(512, 320, (c) => {
    const grad = c.createLinearGradient(0, 0, 0, 320);
    grad.addColorStop(0, '#9cc8f0'); grad.addColorStop(1, '#d8ecf8');
    c.fillStyle = grad; c.fillRect(0, 0, 512, 320);
    c.fillStyle = '#ffffff';
    c.beginPath(); c.arc(150, 80, 46, 0, 7); c.arc(205, 68, 54, 0, 7); c.fill();
    c.fillStyle = '#7fae6a'; c.fillRect(0, 245, 512, 75);
  });
  const win = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.7), new THREE.MeshBasicMaterial({ map: winTex }));
  win.position.set(hw - 0.02, 2.4, 0);
  win.rotation.y = -Math.PI / 2;
  g.add(win);

  // 实验台（蓝灰，在装置下方由 lab.js 提供装置；这里放辅助台）
  const sideTable = box(2.6, 0.1, 1.0, 0x5a6a85, { roughness: 0.5 });
  sideTable.position.set(-2.6, 0.95, -hw + 1.2);
  for (const [lx, lz] of [[-1.2, -0.4], [1.2, -0.4], [-1.2, 0.4], [1.2, 0.4]]) {
    const leg = box(0.09, 0.95, 0.09, 0x4a5468, { metalness: 0.4 });
    leg.position.set(-2.6 + lx, 0.475, -hw + 1.2 + lz);
    g.add(leg);
  }
  g.add(sideTable);

  // 灭火器
  const extBody = cyl(0.085, 0.085, 0.5, 0xd03030, { roughness: 0.45 });
  extBody.position.set(hw - 0.5, 0.55, -hw + 0.6);
  g.add(extBody);

  return { group: g, spawn: [0, 1.62, hw - 2.2], colliders: [
    { minX: -hw + 0.35, maxX: hw - 0.35, minZ: -hw + 0.35, maxZ: -hw + 0.65 },
    { minX: -hw + 0.35, maxX: hw - 0.35, minZ: hw - 0.65, maxZ: hw - 0.35 },
    { minX: -hw + 0.35, maxX: -hw + 0.65, minZ: -hw + 0.35, maxZ: hw - 0.35 },
    { minX: hw - 0.65, maxX: hw - 0.35, minZ: -hw + 0.35, maxZ: hw - 0.35 },
    { minX: -3.5, maxX: -1.7, minZ: -hw + 0.5, maxZ: -hw + 1.9 }
  ] };
}

// ---------- 2. 电路室（电子实验室 · 暖灰调）----------
export function buildCircuitRoom() {
  const { g, hw } = makeRoomBase(9, -9, { name: '基础电路实验室', wallColor: 0x3a3340, floorBase: '#8f8a8a', floorLine: '#5a5658', lampStyle: 'hang', accent: '#ffb84d' });

  // 欧姆定律海报
  const p1 = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.6), new THREE.MeshBasicMaterial({
    map: poster('欧姆定律', 'I = U / R', ['电压一定 · 电阻越大电流越小', '串联电路电流处处相等', '电流表串联 · 电压表并联'], '#fff8ea', '#b07a20')
  }));
  p1.position.set(-hw + 0.06, 2.2, -2);
  p1.rotation.y = Math.PI / 2;
  g.add(p1);

  // 电路图海报
  const cktTex = makeCanvasTex(512, 640, (c) => {
    c.fillStyle = '#f7f3ea'; c.fillRect(0, 0, 512, 640);
    c.strokeStyle = '#b07a20'; c.lineWidth = 14; c.strokeRect(16, 16, 480, 608);
    c.fillStyle = '#2a4a8a'; c.font = 'bold 48px "Microsoft YaHei",sans-serif'; c.textAlign = 'center';
    c.fillText('简单串联电路', 256, 100);
    c.strokeStyle = '#333'; c.lineWidth = 6;
    // 画电路示意图
    c.beginPath(); c.moveTo(120, 300); c.lineTo(392, 300); c.stroke();
    c.beginPath(); c.moveTo(392, 300); c.lineTo(392, 480); c.stroke();
    c.beginPath(); c.moveTo(392, 480); c.lineTo(120, 480); c.stroke();
    c.beginPath(); c.moveTo(120, 480); c.lineTo(120, 300); c.stroke();
    // 电池
    c.fillStyle = '#333'; c.font = 'bold 44px sans-serif';
    c.fillText('━', 120, 312); c.fillText('━', 120, 322);
    // 灯泡
    c.fillStyle = '#d03030'; c.beginPath(); c.arc(392, 390, 30, 0, 7); c.fill();
    // 开关
    c.strokeStyle = '#333'; c.beginPath(); c.moveTo(120, 470); c.lineTo(160, 450); c.stroke();
    c.font = '26px "Microsoft YaHei",sans-serif'; c.fillStyle = '#333';
    c.fillText('电池', 60, 340); c.fillText('灯泡', 392, 540); c.fillText('开关', 60, 470);
  });
  const p2 = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.6), new THREE.MeshBasicMaterial({ map: cktTex }));
  p2.position.set(-hw + 0.06, 2.2, 2.5);
  p2.rotation.y = Math.PI / 2;
  g.add(p2);

  // 元件柜
  const cab = box(1.8, 2.0, 0.5, 0x6a5a44, { roughness: 0.55 });
  cab.position.set(hw - 1.0, 1.0, -2.5);
  g.add(cab);
  const cabLabel = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), new THREE.MeshBasicMaterial({ map: makeCanvasTex(256, 64, (c) => { c.fillStyle = '#1a2a4a'; c.fillRect(0, 0, 256, 64); c.fillStyle = '#fff'; c.font = 'bold 30px "Microsoft YaHei",sans-serif'; c.textAlign = 'center'; c.fillText('元件柜', 128, 42); }) }));
  cabLabel.position.set(hw - 1.0, 1.6, -2.24);
  g.add(cabLabel);

  return { group: g, spawn: [0, 1.62, hw - 2.2], colliders: [
    { minX: -hw + 0.35, maxX: hw - 0.35, minZ: -hw + 0.35, maxZ: -hw + 0.65 },
    { minX: -hw + 0.35, maxX: hw - 0.35, minZ: hw - 0.65, maxZ: hw - 0.35 },
    { minX: -hw + 0.35, maxX: -hw + 0.65, minZ: -hw + 0.35, maxZ: hw - 0.35 },
    { minX: hw - 0.65, maxX: hw - 0.35, minZ: -hw + 0.35, maxZ: hw - 0.35 },
    { minX: hw - 2.0, maxX: hw - 0.35, minZ: -3.4, maxZ: -1.6 }
  ] };
}

// ---------- 3. 滴定室（分析化学 · 米白调）----------
export function buildTitrationRoom() {
  const { g, hw } = makeRoomBase(-9, 9, { name: '酸碱滴定实验室', wallColor: 0x3d3648, floorBase: '#b8b0a2', floorLine: '#8a8274', lampStyle: 'hang', accent: '#ff8ab0' });

  // 滴定操作图解
  const t1 = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.6), new THREE.MeshBasicMaterial({
    map: poster('滴定要点', null, ['① 滴定管排气泡', '② 锥形瓶摇动', '③ 逐滴加至终点', '④ 读数平视液面'], '#fdf3f6', '#b04a72')
  }));
  t1.position.set(-hw + 0.06, 2.2, -2);
  t1.rotation.y = Math.PI / 2;
  g.add(t1);

  // 酚酞变色海报
  const t2 = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.6), new THREE.MeshBasicMaterial({
    map: poster('酚酞指示剂', null, ['酸性 / 中性：无色', '碱性：红色', '终点：恰好褪色'], '#fdf3f6', '#b04a72')
  }));
  t2.position.set(-hw + 0.06, 2.2, 2.5);
  t2.rotation.y = Math.PI / 2;
  g.add(t2);

  // 试剂柜（室内版）
  const cab = box(1.8, 2.0, 0.5, 0x8a6a3a, { roughness: 0.55 });
  cab.position.set(hw - 1.0, 1.0, -2.5);
  g.add(cab);
  const glassDoor = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.2), new THREE.MeshPhysicalMaterial({ color: 0xd8e8f4, transparent: true, opacity: 0.2 }));
  glassDoor.position.set(hw - 1.0, 1.5, -2.24);
  g.add(glassDoor);

  // 白瓷板
  const tile = box(0.6, 0.02, 0.5, 0xf5f5f0, { roughness: 0.7 });
  tile.position.set(1.5, 1.01, 1.2);
  g.add(tile);

  return { group: g, spawn: [0, 1.62, hw - 2.2], colliders: [
    { minX: -hw + 0.35, maxX: hw - 0.35, minZ: -hw + 0.35, maxZ: -hw + 0.65 },
    { minX: -hw + 0.35, maxX: hw - 0.35, minZ: hw - 0.65, maxZ: hw - 0.35 },
    { minX: -hw + 0.35, maxX: -hw + 0.65, minZ: -hw + 0.35, maxZ: hw - 0.35 },
    { minX: hw - 0.65, maxX: hw - 0.35, minZ: -hw + 0.35, maxZ: hw - 0.35 },
    { minX: hw - 2.0, maxX: hw - 0.35, minZ: -3.4, maxZ: -1.6 }
  ] };
}

// ---------- 4. 自由实验室 ----------
export function buildFreeRoom() {
  const { g, hw } = makeRoomBase(9, 9, { name: '自由探究实验室', wallColor: 0x27304a, floorBase: '#8d94a4', floorLine: '#555d70', lampStyle: 'panel', accent: '#5affa0' });

  // 安全海报
  const p = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.6), new THREE.MeshBasicMaterial({
    map: poster('实验安全', null, ['① 取用药品守规则', '② 加热管口不对人', '③ 闻气体用手扇', '④ 废液入废液缸'], '#eef4ff', '#2a5a9e')
  }));
  p.position.set(-hw + 0.06, 2.2, -2);
  p.rotation.y = Math.PI / 2;
  g.add(p);

  // 废液缸
  const waste = cyl(0.22, 0.18, 0.45, 0x3a6a9a, { roughness: 0.5 });
  waste.position.set(hw - 0.6, 0.225, -hw + 0.8);
  g.add(waste);

  return { group: g, spawn: [0, 1.62, hw - 2.2], colliders: [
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
