// 桌宠小机器人：漂浮跟随 + 眨眼 + 悬浮动画 + 说话跳动
import * as THREE from './vendor/three.module.js';

export function buildPet(scene) {
  const group = new THREE.Group();
  group.position.set(1.2, 1.5, 2);

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.35 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x7aa8ff, roughness: 0.4 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.2, 26, 20), bodyMat);
  group.add(body);

  // 耳朵/角
  const earL = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.09, 10), accentMat);
  earL.position.set(-0.13, 0.22, 0);
  earL.rotation.z = 0.35;
  const earR = earL.clone();
  earR.position.x = 0.13;
  earR.rotation.z = -0.35;
  group.add(earL, earR);

  // 天线
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.1, 8), new THREE.MeshStandardMaterial({ color: 0x8890a8 }));
  ant.position.y = 0.26;
  const antBall = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), new THREE.MeshStandardMaterial({ color: 0x6fc8ff, emissive: 0x3a7aff, emissiveIntensity: 1.6 }));
  antBall.position.y = 0.32;
  group.add(ant, antBall);

  // 眼睛
  const eyeGeo = new THREE.SphereGeometry(0.042, 14, 12);
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x20242e, roughness: 0.2 });
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.075, 0.05, 0.16);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.075, 0.05, 0.16);
  const glintGeo = new THREE.SphereGeometry(0.014, 8, 8);
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const glintL = new THREE.Mesh(glintGeo, glintMat);
  glintL.position.set(-0.062, 0.065, 0.195);
  const glintR = new THREE.Mesh(glintGeo, glintMat);
  glintR.position.set(0.088, 0.065, 0.195);
  group.add(eyeL, eyeR, glintL, glintR);

  // 嘴（说话时张开）
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshStandardMaterial({ color: 0x5a4a5a }));
  mouth.scale.set(1.4, 0.5, 0.5);
  mouth.position.set(0, -0.055, 0.17);
  group.add(mouth);

  // 小手
  const handGeo = new THREE.SphereGeometry(0.045, 12, 10);
  const handL = new THREE.Mesh(handGeo, bodyMat);
  handL.position.set(-0.22, 0.02, 0);
  const handR = new THREE.Mesh(handGeo, bodyMat);
  handR.position.set(0.22, 0.02, 0);
  group.add(handL, handR);

  // 小光环
  const glow = new THREE.PointLight(0x8ab4ff, 0.9, 3, 2);
  glow.position.y = 0.05;
  group.add(glow);

  // 下方小光环盘
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.015, 8, 24), new THREE.MeshBasicMaterial({ color: 0x7aa8ff, transparent: true, opacity: 0.5 }));
  halo.rotation.x = Math.PI / 2;
  halo.position.y = -0.34;
  group.add(halo);

  scene.add(group);

  let blinkT = 2 + Math.random() * 3;
  let talking = false;
  let baseY = 1.5;

  const api = {
    group,
    setTalking(on) { talking = on; },
    setBaseY(y) { baseY = y; },
    update(dt, t, target) {
      // 跟随
      group.position.x += (target.x - group.position.x) * Math.min(1, dt * 4);
      group.position.z += (target.z - group.position.z) * Math.min(1, dt * 4);
      const targetY = baseY + Math.sin(t * 2.1) * 0.07 + (talking ? Math.sin(t * 14) * 0.02 : 0);
      group.position.y += (targetY - group.position.y) * Math.min(1, dt * 5);
      group.rotation.y = Math.sin(t * 0.7) * 0.25;
      // 眨眼
      blinkT -= dt;
      if (blinkT < 0.12) {
        const s = Math.abs(Math.sin((0.12 - blinkT) / 0.12 * Math.PI));
        eyeL.scale.y = eyeR.scale.y = Math.max(0.06, s);
      } else {
        eyeL.scale.y = eyeR.scale.y = 1;
        if (blinkT < 0) blinkT = 2.5 + Math.random() * 3.5;
      }
      // 手摆动
      handL.position.z = Math.sin(t * 2.5) * 0.02;
      handR.position.z = -Math.sin(t * 2.5) * 0.02;
      // 嘴
      mouth.scale.y = talking ? 0.7 + Math.sin(t * 18) * 0.35 : 0.5;
      // 光环旋转
      halo.rotation.z += dt * 1.5;
      glow.intensity = 0.9 + (talking ? 0.5 : 0) + Math.sin(t * 2.1) * 0.15;
    }
  };
  return api;
}
