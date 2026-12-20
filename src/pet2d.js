// 2D 桌宠挂件（左上角）：Canvas 绘制可爱形象 + 说话气泡
export function initPet2D({ onReply, onOpenChat }) {
  const canvas = document.getElementById('pet2d-canvas');
  const g = canvas.getContext('2d');
  let talking = false;
  let blinkT = 2;

  function draw(t) {
    g.clearRect(0, 0, 120, 120);
    const cx = 60, cy = 58 + Math.sin(t * 2) * 3;
    // 身体
    g.fillStyle = '#f4f8ff';
    g.beginPath(); g.arc(cx, cy, 38, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#c3d2ee'; g.lineWidth = 2.5; g.stroke();
    // 耳朵
    g.fillStyle = '#7aa8ff';
    g.beginPath(); g.moveTo(cx - 34, cy - 28); g.lineTo(cx - 45, cy - 54); g.lineTo(cx - 15, cy - 42); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(cx + 34, cy - 28); g.lineTo(cx + 45, cy - 54); g.lineTo(cx + 15, cy - 42); g.closePath(); g.fill();
    // 天线
    g.strokeStyle = '#8890a8'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(cx, cy - 38); g.lineTo(cx, cy - 58); g.stroke();
    g.fillStyle = '#6fc8ff';
    g.beginPath(); g.arc(cx, cy - 62, 7, 0, 7); g.fill();
    // 眼睛
    const eyeY = cy - 4;
    if (blinkT < 0.12) {
      g.strokeStyle = '#20242e'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(cx - 21, eyeY); g.lineTo(cx - 5, eyeY); g.stroke();
      g.beginPath(); g.moveTo(cx + 5, eyeY); g.lineTo(cx + 21, eyeY); g.stroke();
    } else {
      g.fillStyle = '#20242e';
      g.beginPath(); g.arc(cx - 13, eyeY, 8, 0, 7); g.fill();
      g.beginPath(); g.arc(cx + 13, eyeY, 8, 0, 7); g.fill();
      g.fillStyle = '#fff';
      g.beginPath(); g.arc(cx - 10, eyeY - 3, 3, 0, 7); g.fill();
      g.beginPath(); g.arc(cx + 16, eyeY - 3, 3, 0, 7); g.fill();
    }
    // 嘴
    if (talking) {
      g.fillStyle = '#5a4a5a';
      g.beginPath(); g.arc(cx, cy + 17, 8 + Math.abs(Math.sin(t * 15)) * 4, 0, Math.PI * 2); g.fill();
    } else {
      g.strokeStyle = '#5a4a5a'; g.lineWidth = 3;
      g.beginPath(); g.arc(cx, cy + 14, 8, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
    }
    // 小手
    g.fillStyle = '#f4f8ff'; g.strokeStyle = '#c3d2ee'; g.lineWidth = 2.5;
    g.beginPath(); g.arc(cx - 44, cy + 8 + Math.sin(t * 2.5) * 3, 9, 0, 7); g.fill(); g.stroke();
    g.beginPath(); g.arc(cx + 44, cy + 8 - Math.sin(t * 2.5) * 3, 9, 0, 7); g.fill(); g.stroke();
    // 光环
    g.strokeStyle = 'rgba(122,168,255,0.5)'; g.lineWidth = 3;
    g.beginPath(); g.ellipse(cx, cy + 48, 26, 7, 0, 0, 7); g.stroke();
  }

  let last = performance.now();
  function loop(now) {
    blinkT -= (now - last) / 1000;
    last = now;
    if (blinkT < -0.2) blinkT = 2.5 + Math.random() * 3;
    draw(now / 1000);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  const bubble = document.getElementById('pet2d-bubble');
  const bubbleText = document.getElementById('pet2d-bubble-text');
  let bubbleTimer = null;
  function say(text) {
    talking = true;
    bubbleText.textContent = text.length > 80 ? text.slice(0, 80) + '…' : text;
    bubble.classList.remove('hidden');
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => { talking = false; bubble.classList.add('hidden'); }, Math.min(6000, 1500 + text.length * 25));
  }
  canvas.addEventListener('click', () => onOpenChat && onOpenChat());
  bubble.addEventListener('click', () => onOpenChat && onOpenChat());
  return { say };
}
