// 虚拟实验室后端：静态服务 + /api/chat（DeepSeek API + 工具调用）
const http = require('http');
const fs = require('fs');
const path = require('path');
const https = require('https');

const PORT = process.env.PORT || 8080;
const API_KEY = process.env.DEEPSEEK_API_KEY || readEnvFile();
const BASE_URL = process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com';

const ROOT = path.join(__dirname, 'src');
const EXP_JSON = path.join(__dirname, 'experiments', 'experiments.json');

function readEnvFile() {
  try {
    const p = path.join(__dirname, '.env');
    if (fs.existsSync(p)) {
      const txt = fs.readFileSync(p, 'utf8');
      for (const line of txt.split(/\r?\n/)) {
        const m = line.match(/^\s*DEEPSEEK_API_KEY\s*=\s*(.+?)\s*$/);
        if (m && m[1] && m[1][0] !== '#') return m[1];
      }
    }
  } catch (e) {}
  return '';
}

let experiments = [];
try { experiments = JSON.parse(fs.readFileSync(EXP_JSON, 'utf8')).experiments; } catch (e) {}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.webm': 'video/webm', '.woff2': 'font/woff2'
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname === '/api/chat' && req.method === 'POST') return handleChat(req, res);
    if (url.pathname.startsWith('/experiments/')) return serveFile(res, path.join(__dirname, url.pathname.replace(/^\//, '')));
    if (url.pathname === '/api/health') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ ok: true, ai: !!API_KEY, time: new Date().toISOString() })); }
    if (url.pathname === '/api/log' && req.method === 'POST') {
      let raw = '';
      req.on('data', c => raw += c);
      req.on('end', () => {
        try {
          const j = JSON.parse(raw || '{}');
          const line = `[${new Date().toISOString()}] ${j.type || 'log'}: ${j.msg}\n`;
          fs.appendFileSync(path.join(__dirname, 'logs', 'client.log'), line);
          console.log('CLIENT', j.type, ':', j.msg);
        } catch (e) {}
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end('{}');
      });
      return;
    }
    let p = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    p = path.normalize(p);
    if (p.startsWith('..')) { res.writeHead(403); return res.end('forbidden'); }
    return serveFile(res, path.join(ROOT, p));
  } catch (e) {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: String(e && e.message || e) }));
  }
});

function serveFile(res, file) {
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('404'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    res.end(buf);
  });
}

// ---------- AI 助教 ----------
const TOOLS = [
  {
    type: 'function',
    function: {
      name: 'get_current_experiment',
      description: '获取学生当前正在看的实验 ID 与名称',
      parameters: { type: 'object', properties: {}, required: [] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_experiment_content',
      description: '获取某个实验的完整内容（目的/器材/原理/步骤/安全/自测题）',
      parameters: { type: 'object', properties: { experimentId: { type: 'string', enum: experiments.map(e => e.id) } }, required: ['experimentId'] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_progress',
      description: '获取学生三个实验的完成进度',
      parameters: { type: 'object', properties: {}, required: [] }
    }
  },
  {
    type: 'function',
    function: {
      name: 'record_progress',
      description: '记录某实验已完成（回答正确或操作完成时调用）',
      parameters: { type: 'object', properties: { experimentId: { type: 'string' } }, required: ['experimentId'] }
    }
  }
];

function execTool(name, args, ctx) {
  switch (name) {
    case 'get_current_experiment': {
      const e = experiments.find(x => x.id === ctx.currentExperiment);
      return e ? `当前实验：${e.name}（${e.id}）` : '当前没有打开实验面板';
    }
    case 'get_experiment_content': {
      const e = experiments.find(x => x.id === args.experimentId);
      return e ? JSON.stringify(e, null, 1) : '未找到该实验';
    }
    case 'get_progress': {
      const list = experiments.map(e => `${e.name}: ${ctx.progress[e.id] ? '已完成' : '未完成'}`);
      return '完成进度：\n' + list.join('\n');
    }
    case 'record_progress':
      return `已记录 ${args.experimentId} 完成`;
    default:
      return 'unknown tool';
  }
}

function callDeepSeek(messages, tools) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({ model: 'deepseek-chat', messages, tools, tool_choice: 'auto', temperature: 0.4, max_tokens: 1200 });
    const u = new URL('/chat/completions', BASE_URL);
    const req = https.request(u, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + API_KEY },
      timeout: 30000
    }, res => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => {
        try {
          const j = JSON.parse(data);
          if (j.error) return reject(new Error(j.error.message || JSON.stringify(j.error)));
          resolve(j);
        } catch (e) { reject(e); }
      });
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(new Error('DeepSeek API 超时')); });
    req.end(body);
  });
}

function handleChat(req, res) {
  let raw = '';
  req.on('data', c => raw += c);
  req.on('end', async () => {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    if (!API_KEY) return res.end(JSON.stringify({ error: 'no_key' }));
    let body;
    try { body = JSON.parse(raw || '{}'); } catch (e) { return res.end(JSON.stringify({ error: 'bad_json' })); }
    const ctx = body.context || {};
    const sys = `你是「第一人称虚拟实验室」的 AI 实验助教，帮助郑州航空学院学生理解并完成三个虚拟实验。
实验室里有三个实验：${experiments.map(e => e.name + '（' + e.id + '）').join('、')}。
规则：
1. 回答简短、友好，用中文，尽量分点，面向大学生，适当鼓励。
2. 涉及实验内容时，先用工具 get_experiment_content 检索真实内容，再引用作答，不要凭空编造步骤或数据。
3. 学生问进度时用 get_progress；学生答对自测题或明显完成了某实验操作时用 record_progress。
4. 涉及安全问题时必须引用实验的 safety 内容。
5. 所有实验均为教学演示模型，非真实数据，若学生问数据真实性要说明以实验指导书为准。
6. 先尝试用工具，再综合作答；工具结果已经足够时直接回答。`;
    const messages = [{ role: 'system', content: sys }, ...(body.messages || []).slice(-10)];
    const trace = [];
    try {
      let reply = '';
      let last = await callDeepSeek(messages, TOOLS);
      for (let round = 0; round < 3; round++) {
        const msg = last.choices[0].message;
        if (msg.tool_calls && msg.tool_calls.length) {
          messages.push(msg);
          for (const tc of msg.tool_calls) {
            const name = tc.function.name;
            const args = JSON.parse(tc.function.arguments || '{}');
            const out = execTool(name, args, ctx);
            trace.push(`${name}(${JSON.stringify(args)}) → ${out.length > 60 ? out.slice(0, 60) + '…' : out}`);
            messages.push({ role: 'tool', tool_call_id: tc.id, content: out });
          }
          last = await callDeepSeek(messages, TOOLS);
        } else {
          reply = msg.content || '';
          break;
        }
      }
      if (!reply && last.choices && last.choices[0] && last.choices[0].message) reply = last.choices[0].message.content || '';
      res.end(JSON.stringify({ reply, trace }));
    } catch (e) {
      res.end(JSON.stringify({ error: String(e && e.message || e), trace }));
    }
  });
}

server.listen(PORT, '0.0.0.0', () => {
  console.log('🧪 虚拟实验室服务已启动: http://localhost:' + PORT);
  console.log('AI 助教:', API_KEY ? '✅ DeepSeek API 已配置' : '⚠️ 未配置 API Key（使用本地知识库降级）');
  console.log('实验数据:', experiments.length, '个');
});
