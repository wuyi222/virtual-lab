// Vercel Serverless：/api/chat（DeepSeek API + 助教工具调用）
const fs = require('fs');
const path = require('path');

const API_KEY = process.env.DEEPSEEK_API_KEY || '';
const BASE_URL = process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com';

function loadExperiments() {
  try {
    return JSON.parse(fs.readFileSync(path.join(process.cwd(), 'experiments', 'experiments.json'), 'utf8')).experiments;
  } catch (e) { return []; }
}

const TOOLS = [
  { type: 'function', function: { name: 'get_current_experiment', description: '获取学生当前正在看的实验 ID 与名称', parameters: { type: 'object', properties: {} } } },
  { type: 'function', function: { name: 'get_experiment_content', description: '获取某个实验的完整内容（目的/器材/原理/步骤/安全/自测题）', parameters: { type: 'object', properties: { experimentId: { type: 'string' } }, required: ['experimentId'] } } },
  { type: 'function', function: { name: 'get_progress', description: '获取学生三个实验的完成进度', parameters: { type: 'object', properties: {} } } },
  { type: 'function', function: { name: 'record_progress', description: '记录某实验已完成', parameters: { type: 'object', properties: { experimentId: { type: 'string' } }, required: ['experimentId'] } } }
];

function execTool(name, args, ctx, experiments) {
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
      return '完成进度：\n' + experiments.map(e => `${e.name}: ${ctx.progress && ctx.progress[e.id] ? '已完成' : '未完成'}`).join('\n');
    }
    case 'record_progress':
      return `已记录 ${args.experimentId} 完成`;
    default:
      return 'unknown tool';
  }
}

async function callDeepSeek(messages, tools) {
  const res = await fetch(`${BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + API_KEY },
    body: JSON.stringify({ model: 'deepseek-chat', messages, tools, tool_choice: 'auto', temperature: 0.4, max_tokens: 1200 }),
    signal: AbortSignal.timeout(30000)
  });
  const j = await res.json();
  if (j.error) throw new Error(j.error.message || JSON.stringify(j.error));
  return j;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.status(405).json({ error: 'method' }); return; }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (!API_KEY) { res.status(200).json({ error: 'no_key' }); return; }
  const experiments = loadExperiments();
  const body = req.body || {};
  const ctx = body.context || {};
  const sys = `你是「第一人称虚拟实验室」的 AI 实验助教，帮助大学生理解并完成三个虚拟实验。
实验室里有：${experiments.map(e => e.name + '（' + e.id + '）').join('、')}。
规则：回答简短友好、中文分点；涉及实验内容先用工具 get_experiment_content 检索再引用作答，不要编造；问进度用 get_progress；答对自测题或完成操作用 record_progress；安全问题必须引用 safety；所有实验为教学演示模型，数据非真实，以实验指导书为准。`;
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
          const out = execTool(name, args, ctx, experiments);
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
    res.status(200).json({ reply, trace });
  } catch (e) {
    res.status(200).json({ error: String(e && e.message || e), trace });
  }
}
