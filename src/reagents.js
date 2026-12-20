// 高中化学试剂库 + 反应规则引擎（教学演示）
export const REAGENTS = {
  hcl:      { name: '稀盐酸', color: 0xd8e6f0, ions: ['h+', 'cl-'], acid: 1, label: 'HCl' },
  h2so4:    { name: '稀硫酸', color: 0xd8e6f0, ions: ['h+', 'h+', 'so42-'], acid: 1, label: 'H₂SO₄' },
  h2so4c:   { name: '浓硫酸', color: 0xe8e8d0, ions: ['h+', 'so42-'], acid: 2, label: '浓H₂SO₄', danger: true },
  hno3:     { name: '稀硝酸', color: 0xe8f0e0, ions: ['h+', 'no3-'], acid: 1, label: 'HNO₃' },
  hac:      { name: '醋酸', color: 0xe8f0f0, ions: ['h+', 'ac-'], acid: 1, label: 'CH₃COOH' },
  naoh:     { name: 'NaOH溶液', color: 0xd8e6f0, ions: ['na+', 'oh-'], base: 1, label: 'NaOH' },
  nh3:      { name: '氨水', color: 0xd8e8f0, ions: ['nh4+', 'oh-'], base: 1, label: '氨水' },
  caoh2:    { name: '石灰水', color: 0xe8eef2, ions: ['ca2+', 'oh-'], base: 1, label: 'Ca(OH)₂' },
  cuso4:    { name: 'CuSO₄溶液', color: 0x4a8ad8, ions: ['cu2+', 'so42-'], label: 'CuSO₄' },
  fecl3:    { name: 'FeCl₃溶液', color: 0xd8a428, ions: ['fe3+', 'cl-', 'cl-', 'cl-'], label: 'FeCl₃' },
  fecl2:    { name: 'FeCl₂溶液', color: 0x9ab89a, ions: ['fe2+', 'cl-', 'cl-'], label: 'FeCl₂' },
  feso4:    { name: 'FeSO₄溶液', color: 0x9ab89a, ions: ['fe2+', 'so42-'], label: 'FeSO₄' },
  alcl3:    { name: 'AlCl₃溶液', color: 0xdce8f2, ions: ['al3+', 'cl-', 'cl-', 'cl-'], label: 'AlCl₃' },
  agno3:    { name: 'AgNO₃溶液', color: 0xe8eef2, ions: ['ag+', 'no3-'], label: 'AgNO₃' },
  ki:       { name: 'KI溶液', color: 0xe8e2c8, ions: ['k+', 'i-'], label: 'KI' },
  kbr:      { name: 'KBr溶液', color: 0xe8e2d0, ions: ['k+', 'br-'], label: 'KBr' },
  kscn:     { name: 'KSCN溶液', color: 0xe8e8e8, ions: ['k+', 'scn-'], label: 'KSCN' },
  kmno4:    { name: 'KMnO₄溶液', color: 0x9a2ad0, ions: ['k+', 'mno4-'], label: 'KMnO₄' },
  k2cr2o7:  { name: 'K₂Cr₂O₇溶液', color: 0xd08828, ions: ['k+', 'k+', 'cr2o72-'], label: 'K₂Cr₂O₇' },
  nacl:     { name: 'NaCl溶液', color: 0xdce8f2, ions: ['na+', 'cl-'], label: 'NaCl' },
  na2co3:   { name: 'Na₂CO₃溶液', color: 0xdce8f2, ions: ['na+', 'na+', 'co32-'], label: 'Na₂CO₃' },
  nahco3:   { name: 'NaHCO₃溶液', color: 0xdce8f2, ions: ['na+', 'hco3-'], label: 'NaHCO₃' },
  bacl2:    { name: 'BaCl₂溶液', color: 0xdce8f2, ions: ['ba2+', 'cl-', 'cl-'], label: 'BaCl₂' },
  phenol:   { name: '酚酞试液', color: 0xf4f4f4, label: '酚酞' },
  litmus:   { name: '石蕊试液', color: 0x9a7fd0, label: '石蕊' },
  clwater:  { name: '氯水', color: 0xd8e8b8, ions: ['cl2', 'h+', 'cl-'], acid: 0.5, label: '氯水' },
  brwater:  { name: '溴水', color: 0xd8a048, ions: ['br2'], label: '溴水' },
  pinhong:  { name: '品红溶液', color: 0xd84a6a, label: '品红' },
  starch:   { name: '淀粉溶液', color: 0xe8e8e8, ions: ['starch'], label: '淀粉' },
  protein:  { name: '蛋白质溶液', color: 0xe8e4d8, label: '蛋白液' },
  ethanol:  { name: '乙醇', color: 0xe8f0f0, ions: ['ethanol'], label: 'C₂H₅OH' },
  benzene:  { name: '苯', color: 0xe8ecf0, label: 'C₆H₆' },
  ccl4:     { name: '四氯化碳', color: 0xe8f0e8, label: 'CCl₄' },
  oil:      { name: '植物油', color: 0xe8d890, label: '植物油' },
  water:    { name: '蒸馏水', color: 0xcfe8ff, label: 'H₂O' },
  acidkmno4:{ name: '酸性KMnO₄', color: 0x9a2ad0, ions: ['h+', 'mno4-'], acid: 1, label: '酸性KMnO₄' },
  agnh3:    { name: '银氨溶液', color: 0xdce8f2, ions: ['ag(nh3)2+', 'oh-'], label: '银氨溶液' },
  cuoh2:    { name: '新制Cu(OH)₂', color: 0x7a9ad8, ions: ['cu(oh)2', 'oh-'], label: 'Cu(OH)₂' },
  ethanal:  { name: '乙醛', color: 0xe8f0f0, ions: ['acetaldehyde'], label: 'CH₃CHO' }
};

export const SOLIDS = {
  na:      { name: '钠 Na', color: 0xc8c8cc, metal: 'na' },
  k:       { name: '钾 K', color: 0xb8b8c0, metal: 'k' },
  mg:      { name: '镁条 Mg', color: 0xd8d8d8, metal: 'mg' },
  al:      { name: '铝片 Al', color: 0xc0c8d0, metal: 'al' },
  fe:      { name: '铁粉 Fe', color: 0x6a6a72, metal: 'fe' },
  cu:      { name: '铜片 Cu', color: 0xc07838, metal: 'cu' },
  zn:      { name: '锌粒 Zn', color: 0xb8c4cc, metal: 'zn' },
  s:       { name: '硫粉 S', color: 0xe8d858 },
  carbon:  { name: '活性炭 C', color: 0x2a2a2e },
  na2o2:   { name: '过氧化钠', color: 0xe8e0c8 },
  cuo:     { name: '氧化铜 CuO', color: 0x2a2a2a },
  mno2:    { name: '二氧化锰', color: 0x3a3a3a },
  caco3:   { name: '碳酸钙', color: 0xe8e2d4 },
  marble:  { name: '大理石', color: 0xd8d2c4 },
  glucose: { name: '葡萄糖', color: 0xf2f2f2 },
  sucrose: { name: '蔗糖', color: 0xf8f8f8 },
  starchS: { name: '淀粉', color: 0xf4f4f0 },
  match:   { name: '火柴', color: 0xc88a4a }
};

const METAL_ACTIVITY = { na: 5, k: 5, mg: 4, al: 3, zn: 2, fe: 1, cu: 0 };

// 沉淀规则（离子对）
const PRECIP_RULES = [
  { a: 'ag+', b: 'cl-', color: 0xffffff, name: '白色沉淀 AgCl' },
  { a: 'ba2+', b: 'so42-', color: 0xffffff, name: '白色沉淀 BaSO₄' },
  { a: 'cu2+', b: 'oh-', color: 0x4a7ad8, name: '蓝色沉淀 Cu(OH)₂' },
  { a: 'fe3+', b: 'oh-', color: 0xa85428, name: '红褐色沉淀 Fe(OH)₃' },
  { a: 'fe2+', b: 'oh-', color: 0x8a9a7a, name: '白色沉淀迅速变灰绿 Fe(OH)₂' },
  { a: 'al3+', b: 'oh-', color: 0xf2f4f4, name: '白色胶状沉淀 Al(OH)₃' },
  { a: 'ca2+', b: 'co32-', color: 0xffffff, name: '白色沉淀 CaCO₃' },
  { a: 'ba2+', b: 'co32-', color: 0xffffff, name: '白色沉淀 BaCO₃' }
];
// 颜色规则（离子对）
const COLOR_RULES = [
  { a: 'fe3+', b: 'scn-', color: 0xd02020, name: '溶液变血红色（检验 Fe³⁺）' },
  { a: 'i-', b: 'cl2', color: 0xc8a030, name: '溶液变黄（生成 I₂）' },
  { a: 'i2', b: 'starch', color: 0x1e2440, name: '溶液变蓝（淀粉遇碘变蓝）' }
];

export function applyPour(content, reagentKey) {
  const r = REAGENTS[reagentKey];
  if (!r) return { text: '这个不能倒入', bubbles: 0, flame: false };
  const ions = content.ions;
  (r.ions || []).forEach(i => { if (!ions.includes(i)) ions.push(i); });
  if (r.acid) content.acid += r.acid;
  if (r.base) content.base += r.base;
  if (reagentKey === 'litmus') content.indicator = 'litmus';
  if (reagentKey === 'phenol') content.indicator = 'phenol';
  if (reagentKey === 'water') { content.hasWater = true; content.volume = Math.min(1, content.volume + 0.1); }
  content.poured.push(reagentKey);
  freeMark(content);

  let text = `向容器加入 ${r.name}`;
  let bubbles = 0, flame = false;

  // 沉淀规则
  if (!content.precip) {
    for (const rule of PRECIP_RULES) {
      if (ions.includes(rule.a) && ions.includes(rule.b)) {
        content.precip = { color: rule.color, name: rule.name };
        text += `，产生${rule.name}！`;
        break;
      }
    }
  }
  // 颜色规则
  for (const rule of COLOR_RULES) {
    if (ions.includes(rule.a) && ions.includes(rule.b)) {
      content.colorRule = rule;
      text += `，${rule.name}` + (content.precip ? '' : '！');
      if (!content.precip) text += '！';
      break;
    }
  }
  // 酸性高锰酸钾 + 乙醇 → 褪色
  if (ions.includes('mno4-') && ions.includes('h+') && ions.includes('ethanol')) {
    content.colorRule = { color: 0xdce8f2, name: '紫色褪去（乙醇被氧化）' };
    text += '，紫色褪去（乙醇使酸性高锰酸钾褪色）！';
  }
  // 指示剂
  if (!content.precip) {
    if (content.indicator === 'phenol' && content.base > content.acid) text += '，溶液变红（碱性）';
    else if (content.indicator === 'litmus') text += '，石蕊变色';
  }
  // 金属 + 酸
  if (content.metals.length && content.acid > content.base) {
    const act = Math.max(...content.metals.map(m => METAL_ACTIVITY[m] ?? 0));
    if (act > 0) { bubbles = act; text += `，金属与酸反应产生气泡（H₂）！`; }
    else if (content.metals.includes('cu')) text += '，铜与酸无明显现象';
  }
  // 金属 + 水（Na/K）
  if (content.hasWater && content.metals.some(m => m === 'na' || m === 'k')) {
    flame = true; bubbles = 3;
    text += `，${content.metals.includes('na') ? '钠' : '钾'}浮在水面剧烈反应，四处游动并燃烧（黄色火焰）！`;
  }
  // 放热
  if (reagentKey === 'naoh' && content.hasWater && !content.precip && !flame) {
    content.warm = 4;
    text += '，NaOH 溶于水放热，温度升高！';
  }
  return { text, bubbles, flame };
}

export function applySolid(content, solidKey) {
  const s = SOLIDS[solidKey];
  if (!s) return { text: '', bubbles: 0, flame: false };
  let text = `将${s.name}放入容器`;
  let bubbles = 0, flame = false;
  if (s.metal) {
    content.metals.push(s.metal);
    // 金属 + 盐溶液置换
    if (content.ions.includes('cu2+') && ['fe', 'al', 'zn', 'mg', 'na', 'k'].includes(s.metal)) {
      content.displace = { color: 0xc07838, name: '金属表面覆盖红色物质（Cu 析出）' };
      content.colorRule = { color: s.metal === 'fe' ? 0x9ab89a : 0xdce8f2, name: '溶液由蓝色变为' + (s.metal === 'fe' ? '浅绿色' : '无色') };
      text += `，${s.name}表面覆盖一层红色物质（Cu 析出），溶液由蓝色逐渐变成${s.metal === 'fe' ? '浅绿色' : '无色'}！`;
      freeMark(content);
      return { text, bubbles, flame };
    }
    if (content.ions.includes('ag+') && s.metal === 'cu') {
      content.displace = { color: 0xe8e8f0, name: '铜片表面覆盖银白色物质（Ag 析出）' };
      content.colorRule = { color: 0x4a8ad8, name: '溶液逐渐变成蓝色' };
      text += '，铜片表面覆盖一层银白色物质（Ag 析出），溶液由无色逐渐变成蓝色！';
      freeMark(content);
      return { text, bubbles, flame };
    }
    // 铜 + 硝酸 → 红棕色气体（NO₂）
    if (s.metal === 'cu' && content.poured.includes('hno3')) {
      content.ions.push('cu2+');
      content.colorRule = { color: 0x4a8ad8, name: '溶液变蓝' };
      text = '铜片溶解，产生红棕色气体（NO₂），溶液变蓝！';
      freeMark(content);
      return { text, bubbles, flame, gas: 'brown' };
    }
    // 乙醇 + 钠 → 气体
    if (content.ions.includes('ethanol') && (s.metal === 'na' || s.metal === 'k')) {
      bubbles = 1;
      text += '，乙醇与钠反应放出气体（H₂）！';
      freeMark(content);
      return { text, bubbles, flame };
    }
    const act = METAL_ACTIVITY[s.metal] ?? 0;
    if (content.acid > content.base) {
      if (act > 0) { bubbles = act; text += `，与酸反应产生气泡（H₂）！`; }
      else text += '，铜与酸无明显现象';
    } else if (content.hasWater && (s.metal === 'na' || s.metal === 'k')) {
      flame = true; bubbles = 3;
      text += `，${s.name}浮在水面剧烈反应、四处游动并燃烧（黄色火焰）！`;
    } else if (content.hasWater && act >= 4) {
      bubbles = 1; text += '，金属与水缓慢反应产生气泡';
    } else {
      text += '（无明显现象，可尝试加入酸）';
    }
  } else {
    content.solids.push(solidKey);
    // 氧化铜 + 酸 → 蓝色溶液
    if (solidKey === 'cuo' && content.acid > 0) {
      content.ions.push('cu2+');
      text += '，黑色固体溶解，溶液变成蓝色（Cu²⁺）！';
      freeMark(content);
      return { text, bubbles, flame };
    }
    // 过氧化钠 + 水 → 大量气泡
    if (solidKey === 'na2o2' && content.hasWater) {
      bubbles = 2;
      text += '，产生大量气泡（O₂），带火星的木条会复燃！';
      freeMark(content);
      return { text, bubbles, flame };
    }
    if (content.acid > content.base && (solidKey === 'caco3' || solidKey === 'marble' || solidKey === 'nahco3' || solidKey === 'na2co3')) {
      bubbles = 2; text += '，与酸反应产生气泡（CO₂）！';
    } else if (content.acid > content.base && solidKey === 'na2o2') {
      bubbles = 2; text += '，过氧化钠与酸反应冒气泡';
    } else {
      text += '（无明显现象，可尝试加入酸或碱）';
    }
  }
  if (solidKey === 'starchS' && content.ions.includes('i2')) {
    content.colorRule = { color: 0x1e2440, name: '溶液变蓝（淀粉遇碘变蓝）' };
    text += '，淀粉遇碘变蓝！';
  }
  freeMark(content);
  return { text, bubbles, flame };
}

export function computeColor(content) {
  if (content.precip) return content.precip.color;
  if (content.displace) return content.colorRule ? content.colorRule.color : 0xcfe8ff;
  if (content.colorRule) return content.colorRule.color;
  if (content.indicator === 'litmus') return content.acid > content.base ? 0xe05050 : (content.base > content.acid ? 0x3a5ad8 : 0x9a7fd0);
  if (content.indicator === 'phenol') return content.base > content.acid ? 0xd4286a : 0xdce8f2;
  if (content.ions.includes('mno4-')) return 0x9a2ad0;
  if (content.ions.includes('cr2o72-')) return 0xd08828;
  if (content.ions.includes('cu2+')) return 0x4a8ad8;
  if (content.ions.includes('fe3+')) return 0xd8a428;
  if (content.ions.includes('fe2+')) return 0x9ab89a;
  if (content.ions.includes('i2')) return 0xc8a030;
  if (content.ions.includes('br2')) return 0xd8a048;
  if (content.ions.includes('cl2')) return 0xd8e8b8;
  return 0xcfe8ff;
}

// 点燃固体（燃烧现象）
export function applyIgnite(content, solidKey) {
  const BURN = {
    mg: { name: '镁条燃烧', flame: 'white', text: '发出耀眼白光，放出大量热，生成白色粉末（MgO）！' },
    al: { name: '铝燃烧', flame: 'white', text: '发出耀眼白光，放热，生成白色固体（Al₂O₃）！' },
    fe: { name: '铁丝燃烧', flame: 'orange', text: '火星四射，放出热量，生成黑色固体（Fe₃O₄）！' },
    s: { name: '硫燃烧', flame: 'blue', text: '发出明亮的蓝紫色火焰，生成有刺激性气味的气体（SO₂）！' },
    carbon: { name: '碳燃烧', flame: 'red', text: '发出白光，放出热量，生成的气体能使澄清石灰水变浑浊（CO₂）！' },
    cu: { name: '铜受热', flame: 'none', text: '铜丝表面变黑（生成 CuO）！' }
  };
  const b = BURN[solidKey];
  if (!b) return { text: `点燃${SOLIDS[solidKey] ? SOLIDS[solidKey].name : ''}（无明显燃烧现象）`, flame: null, glow: null };
  freeMark(content);
  return { text: b.text, flame: b.flame, glow: b.flame };
}

// 加热时发生的特殊反应（银镜/砖红沉淀/酯化）
export function applyHeat(content) {
  const ions = content.ions;
  if (ions.includes('ag(nh3)2+') && ions.includes('acetaldehyde')) {
    content.mirror = true;
    return '水浴加热，试管内壁出现光亮的银镜（乙醛被氧化）！';
  }
  if (ions.includes('cu(oh)2') && ions.includes('acetaldehyde')) {
    content.precip = { color: 0xc86030, name: '砖红色沉淀 Cu₂O' };
    return '加热后产生砖红色沉淀（Cu₂O）！';
  }
  if (ions.includes('cu(oh)2') && content.solids.includes('glucose')) {
    content.precip = { color: 0xc86030, name: '砖红色沉淀 Cu₂O' };
    return '加热后产生砖红色沉淀（Cu₂O，葡萄糖被氧化）！';
  }
  if (ions.includes('ethanol') && ions.includes('hac') && content.acid >= 2) {
    content.ester = true;
    return '加热后产生有香味的液体（乙酸乙酯生成）！';
  }
  if (ions.includes('so42-') && content.acid >= 2 && content.metals.includes('cu')) {
    content.ions.push('cu2+');
    content.colorRule = { color: 0x4a8ad8, name: '溶液变蓝' };
    return '铜与浓硫酸加热反应：铜片溶解、溶液变蓝，产生的气体能使品红溶液褪色！';
  }
  if (content.poured.includes('nahco3')) {
    return '加热后产生大量气泡（NaHCO₃ 受热分解产生 CO₂）！';
  }
  return null;
}

let markFn = null;
export function setFreeMarker(fn) { markFn = fn; }
function freeMark(content) { if (markFn) markFn(); }
