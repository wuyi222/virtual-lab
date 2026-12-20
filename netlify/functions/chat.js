// Netlify Function：/api/chat（DeepSeek API + AI 助教工具调用）
// 实验数据内嵌（部署环境不可读项目文件）
const EXPERIMENTS = [
  {
    "id": "electrolysis",
    "name": "氢电催化实验",
    "purpose": "认识电催化分解水制氢的基本思路，理解电极、电解质与催化剂各自的作用，学会把「电压/催化剂」与「电流和气泡变化」联系起来。",
    "equipment": ["虚拟电解槽（含两个电极）", "可调直流电源（0-6V）", "电解质溶液（虚拟）", "催化剂电极片（石墨/镍/铂，可更换）", "虚拟电流表", "气体收集管（虚拟）"],
    "principle": "水分子自己不容易分开，通电相当于给了一个「推力」，让电子在电极表面帮忙把水拆成氢气和氧气，所以电极上会冒气泡：阴极析氢、阳极析氧，氢氧体积比约 2:1。催化剂就像给反应修了一条更省力的小路：同样的推力下，反应更容易发生、气泡更活跃。不用记公式，抓住一条因果线：调电压或换催化剂 → 电流表读数和气泡快慢跟着变。",
    "steps": ["查看电解槽、电源与仪表初始状态", "选择催化剂：石墨 / 镍 / 铂", "从低到高调节电源电压（1.5~6V）", "点击「开始电解」，观察两电极气泡快慢与电流表读数", "更换催化剂或调整电压再试一次，对比差异"],
    "safety": ["先确认连接再通电，结束时先断电再收尾", "真实实验涉及通电与氢气，需在教师指导下进行", "演示现象非真实定量结果，请以实验指导书为准"],
    "quiz": [
      { "question": "电催化实验中，催化剂的主要作用是什么？", "options": ["让水变得更轻", "降低反应难度，让同样条件下反应更容易发生", "直接提供电子，代替电源"], "answerIndex": 1 },
      { "question": "在虚拟实验中把电源电压调高，最合理的预期是？", "options": ["气泡与电流读数都不再变化", "电流与气泡产生的快慢出现相应变化", "电解质溶液的颜色一定改变"], "answerIndex": 1 }
    ],
    "interaction": { "type": "electrolysis", "description": "选择催化剂、调节电压、开始电解，观察气泡速率与电流变化" }
  },
  {
    "id": "circuit",
    "name": "基础电路实验",
    "purpose": "认识电源、导线、开关与灯泡组成的最简单回路，理解「通路才亮」以及电阻对电流的影响，学会用虚拟仪表做定性判断。",
    "equipment": ["虚拟直流电源（电池盒）", "开关", "导线若干", "小灯泡", "滑动变阻器（虚拟）", "接线板", "虚拟电流表与电压表"],
    "principle": "把电流想成在闭合跑道上跑的队伍：跑道完全连通，队伍才能一直跑，灯泡才会亮；断开开关就是跑道断了一节。电阻像跑道里的窄门，让队伍变慢、灯泡变暗——电压一定时电阻越大电流越小（欧姆定律 I=U/R）。电流表串联、电压表并联，指针的摆动帮我们定性地看懂「电流大小」和「灯泡亮暗」的对应关系。",
    "steps": ["观察电路台：电池、开关、灯泡、滑动变阻器与仪表已连成回路", "点击开关闭合，观察灯泡点亮与导线上的流动光点", "拖动滑动变阻器滑片，观察灯泡亮度与电流表/电压表读数变化", "再断开开关对比，体会「通路才亮」"],
    "safety": ["改接电路前先断开开关，避免养成带电改接的习惯", "真实电路实验涉及用电安全，需在教师指导下进行", "演示仪表为定性示意，读数以实际仪器为准"],
    "quiz": [
      { "question": "电源和灯泡都是好的，但灯泡不亮，最可能的原因是？", "options": ["回路没有闭合（开关断开或导线未接好）", "灯泡颜色不对", "电源放得太远"], "answerIndex": 0 },
      { "question": "电压一定时，把电阻调大，灯泡会？", "options": ["更亮", "变暗", "没有变化"], "answerIndex": 1 }
    ],
    "interaction": { "type": "circuit", "description": "点击开关控制灯泡亮灭与导线光点，拖动滑片观察亮度与表针变化" }
  },
  {
    "id": "titration",
    "name": "酸碱滴定实验",
    "purpose": "认识酸碱中和与滴定终点的判断，学会滴定管、锥形瓶、指示剂的基本使用与读数顺序，理解「接近终点要慢」的操作原因。",
    "equipment": ["虚拟滴定管（装 HCl 溶液）", "锥形瓶（装 NaOH 溶液）", "指示剂（酚酞，虚拟）", "铁架台", "白瓷板", "虚拟 pH 色带指示"],
    "principle": "酸和碱碰到一起会互相「抵消」，叫中和。滴定就是把一种溶液慢慢滴进已知量的另一种溶液里，靠指示剂的颜色变化告诉大家「刚好抵消完」的那一刻，也就是终点：颜色一变且不再褪去就停，再看一共用了多少。快到终点时颜色变化非常灵敏，所以必须一滴一滴加，多一滴就可能错过那一刻。",
    "steps": ["查看滴定台：滴定管已装满 HCl、锥形瓶内 NaOH 溶液已滴入酚酞（呈粉红色）", "选择滴加模式：连续滴加（快）或逐滴滴加（慢）", "观察锥形瓶颜色与 pH 色带随滴加的变化", "出现「局部变色、摇动后消失」提示时，切换到逐滴模式并摇动锥形瓶", "溶液恰好变为无色时停止，界面标记「到达终点」，记录滴定管读数"],
    "safety": ["滴定管固定牢靠、活塞慢开，读数时视线与液面平齐", "真实实验涉及腐蚀性酸碱，需佩戴护具并在教师指导下进行", "pH 色带为定性显示，请以实验指导书为准"],
    "quiz": [
      { "question": "滴定时判断「终点」主要依靠什么？", "options": ["溶液温度突然升高", "指示剂颜色发生稳定、不再褪去的变化", "锥形瓶变重了"], "answerIndex": 1 },
      { "question": "接近终点时为什么要改成逐滴加入？", "options": ["为了节省时间", "为避免一滴过量错过颜色突变点", "为了让滴定管更好看"], "answerIndex": 1 }
    ],
    "interaction": { "type": "titration", "description": "切换连续/逐滴模式滴加并摇动，观察液面下降、颜色渐变与终点判定" }
  }
];

const TOOLS = [
  { type: 'function', function: { name: 'get_current_experiment', description: '获取学生当前正在看的实验 ID 与名称', parameters: { type: 'object', properties: {} } } },
  { type: 'function', function: { name: 'get_experiment_content', description: '获取某个实验的完整内容（目的/器材/原理/步骤/安全/自测题）', parameters: { type: 'object', properties: { experimentId: { type: 'string' } }, required: ['experimentId'] } } },
  { type: 'function', function: { name: 'get_progress', description: '获取学生三个实验的完成进度', parameters: { type: 'object', properties: {} } } },
  { type: 'function', function: { name: 'record_progress', description: '记录某实验已完成', parameters: { type: 'object', properties: { experimentId: { type: 'string' } }, required: ['experimentId'] } } }
];

function execTool(name, args, ctx) {
  switch (name) {
    case 'get_current_experiment': {
      const e = EXPERIMENTS.find(x => x.id === ctx.currentExperiment);
      return e ? `当前实验：${e.name}（${e.id}）` : '当前没有打开实验面板';
    }
    case 'get_experiment_content': {
      const e = EXPERIMENTS.find(x => x.id === args.experimentId);
      return e ? JSON.stringify(e, null, 1) : '未找到该实验';
    }
    case 'get_progress': {
      return '完成进度：\n' + EXPERIMENTS.map(e => `${e.name}: ${ctx.progress && ctx.progress[e.id] ? '已完成' : '未完成'}`).join('\n');
    }
    case 'record_progress':
      return `已记录 ${args.experimentId} 完成`;
    default:
      return 'unknown tool';
  }
}

async function callDeepSeek(messages, tools, apiKey, baseUrl) {
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey },
    body: JSON.stringify({ model: 'deepseek-chat', messages, tools, tool_choice: 'auto', temperature: 0.4, max_tokens: 1200 }),
    signal: AbortSignal.timeout(30000)
  });
  const j = await res.json();
  if (j.error) throw new Error(j.error.message || JSON.stringify(j.error));
  return j;
}

function json(statusCode, obj) {
  return { statusCode, headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify(obj) };
}

exports.handler = async (event) => {
  if (event.httpMethod === 'GET') return json(200, { ok: true, ai: !!process.env.DEEPSEEK_API_KEY, time: new Date().toISOString() });
  if (event.httpMethod !== 'POST') return json(405, { error: 'method' });
  const apiKey = process.env.DEEPSEEK_API_KEY || '';
  const baseUrl = process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com';
  if (!apiKey) return json(200, { error: 'no_key' });
  let body;
  try { body = JSON.parse(event.body || '{}'); } catch (e) { return json(200, { error: 'bad_json' }); }
  const ctx = body.context || {};
  const sys = `你是「第一人称虚拟实验室」的 AI 实验助教，帮助大学生理解并完成三个虚拟实验。
实验室里有：${EXPERIMENTS.map(e => e.name + '（' + e.id + '）').join('、')}。
规则：回答简短友好、中文分点、适当鼓励；涉及实验内容先用工具 get_experiment_content 检索再引用作答，不要编造步骤或数据；问进度用 get_progress；答对自测题或完成操作用 record_progress；安全问题必须引用 safety；所有实验为教学演示模型，数据非真实，以实验指导书为准。`;
  const messages = [{ role: 'system', content: sys }, ...(body.messages || []).slice(-10)];
  const trace = [];
  try {
    let reply = '';
    let last = await callDeepSeek(messages, TOOLS, apiKey, baseUrl);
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
        last = await callDeepSeek(messages, TOOLS, apiKey, baseUrl);
      } else {
        reply = msg.content || '';
        break;
      }
    }
    if (!reply && last.choices && last.choices[0] && last.choices[0].message) reply = last.choices[0].message.content || '';
    return json(200, { reply, trace });
  } catch (e) {
    return json(200, { error: String(e && e.message || e), trace });
  }
};
