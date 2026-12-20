// AI 实验助教：优先走 /api/chat（后端 + DeepSeek），失败时降级本地知识库
const chatEl = document.getElementById('chat');
const chatMsg = document.getElementById('chat-msg');
const chatInput = document.getElementById('chat-input');
const chatSend = document.getElementById('chat-send');
const chatQuick = document.getElementById('chat-quick');
const assistantBtn = document.getElementById('assistant-btn');
const chatClose = document.getElementById('chat-close');

let getContext = () => ({});
let onReplyCb = null;
let history = [];

const QUICK = ['这个实验要注意什么？', '我现在做到哪一步了？', '实验原理是什么？', '我做得对吗？'];

export function initAssistant(ctx) {
  getContext = ctx.getContext;
  onReplyCb = ctx.onReply || null;
  assistantBtn.addEventListener('click', () => {
    chatEl.classList.toggle('hidden');
    if (!chatEl.classList.contains('hidden')) document.exitPointerLock && document.exitPointerLock();
  });
  chatClose.addEventListener('click', () => chatEl.classList.add('hidden'));
  chatSend.addEventListener('click', send);
  chatInput.addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
  for (const q of QUICK) {
    const b = document.createElement('button');
    b.textContent = q;
    b.addEventListener('click', () => { chatInput.value = q; send(); });
    chatQuick.appendChild(b);
  }
  addMsg('bot', '你好！我是 AI 实验助教 🤖\n你可以问我实验原理、步骤、安全事项，也可以让我看你做到哪一步了。', '');
}

function addMsg(role, text, trace) {
  const div = document.createElement('div');
  div.className = 'm ' + role;
  div.textContent = text;
  if (trace) {
    const t = document.createElement('span');
    t.className = 'trace';
    for (const line of trace) {
      const i = document.createElement('i');
      i.textContent = '🔧 ' + line;
      t.appendChild(i);
    }
    div.appendChild(t);
  }
  chatMsg.appendChild(div);
  chatMsg.scrollTop = chatMsg.scrollHeight;
  return div;
}

function send() {
  const q = chatInput.value.trim();
  if (!q) return;
  chatInput.value = '';
  addMsg('user', q);
  history.push({ role: 'user', content: q });
  const ctx = getContext();
  const thinking = addMsg('bot', '…思考中');

  fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: history.slice(-10), context: ctx })
  }).then(r => r.json()).then(data => {
    thinking.remove();
    if (data.reply) {
      addMsg('bot', data.reply, data.trace && data.trace.length ? data.trace : null);
      history.push({ role: 'assistant', content: data.reply });
      if (onReplyCb) onReplyCb(data.reply);
    } else {
      const local = localAnswer(q, ctx);
      addMsg('bot', local, null);
      history.push({ role: 'assistant', content: local });
      if (onReplyCb) onReplyCb(local);
    }
  }).catch(() => {
    thinking.remove();
    const local = localAnswer(q, ctx);
    addMsg('bot', local, null);
    history.push({ role: 'assistant', content: local });
    if (onReplyCb) onReplyCb(local);
  });
}

// ---------- 本地知识库降级 ----------
function localAnswer(q, ctx) {
  const exps = ctx.experiments || [];
  const cur = exps.find(e => e.id === ctx.currentExperiment);
  const prog = ctx.progress || {};
  const keys = [
    ['电解', '氢', '催化', '气泡', '氢气', '氧气'], ['电路', '灯泡', '开关', '电流', '电压', '电阻', '滑动变阻器'], ['滴定', '酚酞', '中和', '锥形瓶', '酸碱', '指示剂', 'pH', 'PH', 'Ph']
  ];
  let hitIdx = -1;
  q = q.toLowerCase();
  keys.forEach((kws, i) => { if (kws.some(k => q.includes(k.toLowerCase()))) hitIdx = i; });
  if (hitIdx < 0 && cur) hitIdx = exps.indexOf(cur);

  let head = '（本地知识库模式 · AI 服务未连接）\n';
  if (/注意|安全|危险|小心/.test(q) && hitIdx >= 0) {
    const e = exps[hitIdx];
    return head + `【${e.name}】安全提示：\n` + e.safety.map((s, i) => `${i + 1}. ${s}`).join('\n');
  }
  if (/进度|做到哪|接下来|下一步|完成|做了/.test(q)) {
    const done = Object.values(prog).filter(Boolean).length;
    const list = exps.map(e => `${prog[e.id] ? '✅' : '⬜'} ${e.name}`).join('\n');
    let step = '还没有完成的实验。走到实验台前点击设备试试吧！';
    if (hitIdx >= 0 && prog[exps[hitIdx].id]) step = `「${exps[hitIdx].name}」已完成，可以试试其他实验台。`;
    return head + `当前进度（完成 ${done}/3）：\n${list}\n\n${step}`;
  }
  if (hitIdx >= 0) {
    const e = exps[hitIdx];
    return head + `【${e.name}】\n🎯 目的：${e.purpose}\n\n📖 原理：${e.principle}\n\n🧭 步骤：\n` + e.steps.map((s, i) => `${i + 1}. ${s}`).join('\n') + `\n\n💡 动手：${e.interaction.description}`;
  }
  return head + '你可以这样问我：\n· “滴定实验要注意什么？”\n· “电路实验的原理是什么？”\n· “我现在做到哪一步了？”\n\n也可以走到实验台前，点击设备开始动手。';
}
