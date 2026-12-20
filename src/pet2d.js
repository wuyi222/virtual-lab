// 2D 桌宠挂件（左上角）：使用用户桌宠形象图片 + 说话气泡
export function initPet2D({ onReply, onOpenChat }) {
  const img = document.getElementById('pet2d-img');
  const bubble = document.getElementById('pet2d-bubble');
  const bubbleText = document.getElementById('pet2d-bubble-text');
  let bubbleTimer = null;

  function say(text) {
    img.classList.add('talking');
    bubbleText.textContent = text.length > 80 ? text.slice(0, 80) + '…' : text;
    bubble.classList.remove('hidden');
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => {
      img.classList.remove('talking');
      bubble.classList.add('hidden');
    }, Math.min(6000, 1500 + text.length * 25));
  }
  img.addEventListener('click', () => onOpenChat && onOpenChat());
  bubble.addEventListener('click', () => onOpenChat && onOpenChat());
  return { say };
}
