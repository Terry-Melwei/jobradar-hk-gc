/**
 * 100% Client-Side Privacy-Preserving Resume Parser for JobRadar HK/GC.
 * Resumes are parsed strictly inside browser memory — NEVER uploaded to any server.
 * PDF.js and Mammoth.js are lazy-loaded from jsDelivr CDN only when a file is dropped.
 */

const SKILL_PATTERNS = [
  ['Python', /\bpython\b/i],
  ['SQL', /\bsql\b|postgresql|mysql/i],
  ['Excel', /\bexcel\b/i],
  ['VBA', /\bvba\b|office\s*scripts?|宏/i],
  ['Pandas', /\bpandas\b|numpy/i],
  ['Power BI', /power\s*bi|tableau/i],
  ['Bloomberg', /\bbloomberg\b|bql|wind|capital\s*iq|factset/i],
  ['Financial Modeling', /financial\s+model|three[- ]statement|三表|财务建模/i],
  ['DCF', /\bdcf\b|discounted\s+cash\s+flow/i],
  ['Valuation', /\bvaluation\b|估值|可比公司/i],
  ['Accounting', /\baccounting\b|会计|审计|audit/i],
  ['Consulting', /\bconsult(ing|ant)\b|咨询|mbb/i],
  ['Strategy', /\bstrateg(y|ic)\b|战略|商业化/i],
  ['Case Analysis', /\bcase\b|商赛|案例分析/i],
  ['Market Research', /market\s+research|industry\s+research|行研|行业研究/i],
  ['Go-To-Market', /\bgtm\b|go[\s-]to[\s-]market|渠道增长/i],
  ['AI Workflow', /\b(ai|llm|genai|agent|mcp|rag|chatgpt|claude|prompt)\b|大模型/i],
  ['Data Analysis', /data\s+analy|数据分析|商业分析|\bba\b/i],
  ['Equity Research', /equity\s+research|股票研究|二级研究|买方/i],
  ['Fixed Income', /fixed\s+income|bond|credit|dcm|债市|固定收益/i],
  ['ECM', /\becm\b|ipo|equity\s+capital/i],
  ['M&A', /\bm&a\b|mergers?\s+and\s+acquisitions?|并购|fdd/i],
  ['Global Markets', /global\s+markets|sales\s*&?\s*trading|macro\s+research|外汇|大宗商品/i],
  ['Risk Management', /risk\s+management|credit\s+risk|风控|定价建模/i],
  ['Leadership', /president|captain|founder|主席|队长|创始人/i],
  ['Project Management', /project\s+management|项目管理|pmo/i],
  ['Presentation', /pitch|powerpoint|think-cell|ppt|路演/i],
  ['Operations', /operations|bizops|运营/i],
  ['Alternative Data', /alternative\s+data|另类数据|数据清洗/i],
  ['English', /english|ielts|toefl|英语|流利英文/i],
];

const SCHOOL_TIER_RULES = [
  [
    'hk_top3',
    '香港前三/港五',
    /\b(cuhk|hku|hkust|polyu|cityu)\b|chinese\s+university\s+of\s+hong\s+kong|university\s+of\s+hong\s+kong|hong\s+kong\s+university\s+of\s+science|香港中文大学|香港大学|香港科技大学|香港理工大学|香港城市大学/i,
  ],
  [
    'overseas_top50',
    '海外名校 Top 50',
    /\b(oxford|cambridge|harvard|stanford|mit|wharton|upenn|university\s+of\s+pennsylvania|columbia\s+university|cornell|uchicago|university\s+of\s+chicago|uc\s*berkeley|ucla|nyu|new\s+york\s+university|lse|london\s+school\s+of\s+economics|imperial\s+college|ucl|nus|national\s+university\s+of\s+singapore|ntu|nanyang\s+technological|university\s+of\s+toronto|university\s+of\s+melbourne|university\s+of\s+sydney|yale|princeton|duke|northwestern|university\s+of\s+michigan|warwick)\b|牛津|剑桥|哈佛|斯坦福|麻省理工|沃顿|哥伦比亚大学|康奈尔|芝加哥大学|伯克利|伦敦政经|帝国理工|伦敦大学学院|新加坡国立|南洋理工/i,
  ],
  [
    'c9_985',
    '内地 C9 / 985',
    /\b(tsinghua|peking\s+university|pku|fudan|sjtu|shanghai\s+jiao\s*tong|zhejiang\s+university|zju|nanjing\s+university|nju|ustc|renmin\s+university|ruc|sun\s+yat[- ]sen|wuhan\s+university|nankai|tongji|xiamen\s+university|beihang|harbin\s+institute)\b|清华大学|北京大学|北大|复旦大学|复旦|上海交通大学|上海交大|浙江大学|南京大学|中国科学技术大学|中科大|中国人民大学|中山大学|武汉大学|南开大学|同济大学|厦门大学|北京航空航天|哈尔滨工业大学|985/i,
  ],
  [
    '211_fin',
    '内地 211 / 财经强校',
    /\b(sufe|cufe|uibe|swufe|zuel)\b|上海财经|中央财经|对外经济贸易|西南财经|中南财经政法|中国政法|211/i,
  ],
];

const DEGREE_LABELS = {
  phd: '博士在读',
  master: '硕士/MBA',
  undergrad: '本科在读',
};

const GPA_LABELS = {
  high: 'GPA ≥ 3.5',
  mid: 'GPA 3.2–3.5',
  low: 'GPA < 3.2',
};

function inferGradYear(text) {
  // 1. Prioritize explicit graduation / expected cues
  const cuePatterns = [
    /(?:expected(?:\s+graduation)?|graduat(?:ing|ion)|class\s+of|预计毕业|预计|毕业时间|届)[^0-9]{0,24}\b(202[6-9]|2030)\b/gi,
    /\b(202[6-9]|2030)\s*届/g,
    /\b202[0-6]\s*(?:[-–—~]|to|至)\s*(?:(?:may|jun|june|jul|july|aug|dec|0?[5-8]月?)\s*)?(202[6-9]|2030)\b/gi,
  ];
  const cueYears = [];
  for (const pat of cuePatterns) {
    for (const m of text.matchAll(pat)) {
      const y = Number(m[1]);
      if (y >= 2026 && y <= 2030) cueYears.push(y);
    }
  }
  if (cueYears.length) return Math.max(...cueYears);

  // 2. Fallback to latest year in 2026-2030
  const allYears = [...text.matchAll(/\b(202[6-9]|2030)\b/g)].map((m) => Number(m[1]));
  return allYears.length ? Math.max(...allYears) : null;
}

function inferGpaBand(text) {
  const values = [];
  for (const m of text.matchAll(/gpa[^0-9]{0,16}([234]\.\d{1,2})/gi)) {
    const v = parseFloat(m[1]);
    if (v >= 2.0 && v <= 4.3) values.push(v);
  }
  for (const m of text.matchAll(/\b([234]\.\d{1,2})\s*\/\s*4(?:\.00?)?\b/g)) {
    const v = parseFloat(m[1]);
    if (v >= 2.0 && v <= 4.3) values.push(v);
  }
  if (values.length) {
    const best = Math.max(...values);
    if (best >= 3.5) return 'high';
    if (best >= 3.2) return 'mid';
    return 'low';
  }
  if (/first\s+class\s+hon|upper\s+second|\b2:1\b/i.test(text)) {
    return 'high';
  }
  return null;
}

const SCHOOL_LABELS_EN = {
  hk_top3: 'HK Top 3 / Top 5',
  overseas_top50: 'Global Top 50',
  c9_985: 'China C9 / 985',
  '211_fin': 'China 211 / Finance Target',
};

const DEGREE_LABELS_EN = {
  phd: 'PhD',
  master: "Master's / MBA",
  undergrad: 'Undergraduate',
};

const GPA_LABELS_EN = {
  high: 'GPA ≥ 3.5',
  mid: 'GPA 3.2–3.5',
  low: 'GPA < 3.2',
};

export function formatAutoFilledLabels(parsed, lang = 'zh') {
  if (!parsed) return [];
  const isEn = lang === 'en';
  const labels = [];
  if (parsed.inferredSchoolTier) {
    const zhMap = Object.fromEntries(SCHOOL_TIER_RULES.map(([k, lbl]) => [k, lbl]));
    labels.push(isEn ? SCHOOL_LABELS_EN[parsed.inferredSchoolTier] : zhMap[parsed.inferredSchoolTier]);
  }
  if (parsed.inferredDegree) {
    labels.push(isEn ? DEGREE_LABELS_EN[parsed.inferredDegree] : DEGREE_LABELS[parsed.inferredDegree]);
  }
  if (parsed.inferredGradYear) {
    labels.push(isEn ? `Class of ${parsed.inferredGradYear}` : `${parsed.inferredGradYear}届`);
  }
  if (parsed.inferredGpaBand) {
    labels.push(isEn ? GPA_LABELS_EN[parsed.inferredGpaBand] : GPA_LABELS[parsed.inferredGpaBand]);
  }
  if (parsed.inferredCantonese === 'fluent') {
    labels.push(isEn ? 'Fluent Cantonese' : '粤语流利');
  }
  if (parsed.inferredTracks?.length) {
    labels.push(isEn ? `${parsed.inferredTracks.length} Target Tracks` : `${parsed.inferredTracks.length} 个意向行业`);
  }
  return labels.filter(Boolean);
}

export function extractResumeProfile(rawText, lang = 'zh') {
  const text = String(rawText || '').trim();
  if (!text) {
    return {
      charCount: 0,
      skills: [],
      inferredSchoolTier: null,
      inferredGradYear: null,
      inferredDegree: null,
      inferredGpaBand: null,
      inferredCantonese: null,
      inferredTracks: [],
      autoFilledLabels: [],
      rawSnippet: '',
    };
  }

  const skills = SKILL_PATTERNS.filter(([, re]) => re.test(text)).map(([name]) => name);

  let inferredSchoolTier = null;
  let schoolLabel = null;
  for (const [tierKey, label, re] of SCHOOL_TIER_RULES) {
    if (re.test(text)) {
      inferredSchoolTier = tierKey;
      schoolLabel = label;
      break;
    }
  }

  const inferredGradYear = inferGradYear(text);
  const inferredGpaBand = inferGpaBand(text);

  let inferredDegree = null;
  if (/\bphd\b|doctor\s+of|博士/i.test(text)) inferredDegree = 'phd';
  else if (/\bmaster\b|\bmba\b|\bmsc\b|\bmfin\b|\bmba\b|硕士/i.test(text)) inferredDegree = 'master';
  else if (/\bbachelor\b|\bbba\b|\bbsc\b|\bba\b|本科|学士/i.test(text)) inferredDegree = 'undergrad';

  let inferredCantonese = null;
  if (
    /(fluent|native|proficient|母语|流利)[^.\n]{0,20}(cantonese|粤语|廣東話)|(cantonese|粤语|廣東話)[^.\n]{0,15}(fluent|native|proficient|母语|流利)/i.test(
      text
    )
  ) {
    inferredCantonese = 'fluent';
  }

  const inferredTracks = [];
  if (skills.some((s) => ['Consulting', 'Strategy', 'Case Analysis'].includes(s))) {
    inferredTracks.push('管理与战略咨询');
  }
  if (skills.some((s) => ['ECM', 'M&A', 'Fixed Income', 'Global Markets', 'Valuation', 'Financial Modeling'].includes(s))) {
    inferredTracks.push('投行与资本市场');
  }
  if (skills.some((s) => ['Equity Research', 'DCF', 'Alternative Data', 'Bloomberg'].includes(s))) {
    inferredTracks.push('买方投研与一级市场');
  }
  if (skills.some((s) => ['AI Workflow', 'Go-To-Market', 'Python', 'SQL', 'Data Analysis'].includes(s))) {
    inferredTracks.push('科技/AI战略与商分');
  }
  if (skills.some((s) => ['Leadership', 'Project Management', 'Operations'].includes(s))) {
    inferredTracks.push('跨国企业管培/商分/财务');
  }

  const result = {
    charCount: text.length,
    skills,
    inferredSchoolTier,
    inferredGradYear,
    inferredDegree,
    inferredGpaBand,
    inferredCantonese,
    inferredTracks,
    rawSnippet: text.slice(0, 4000),
  };
  result.autoFilledLabels = formatAutoFilledLabels(result, lang);
  return result;
}

let pdfjsPromise = null;
async function loadPdfJs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs').then((mod) => {
      mod.GlobalWorkerOptions.workerSrc =
        'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';
      return mod;
    });
  }
  return pdfjsPromise;
}

let mammothPromise = null;
function loadMammoth() {
  if (!mammothPromise) {
    mammothPromise = new Promise((resolve, reject) => {
      if (window.mammoth) return resolve(window.mammoth);
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js';
      script.onload = () => resolve(window.mammoth);
      script.onerror = () => reject(new Error('无法加载 DOCX 解析库，请检查网络或直接粘贴简历文本'));
      document.head.appendChild(script);
    });
  }
  return mammothPromise;
}

export async function parseResumeFile(file) {
  const name = (file.name || '').toLowerCase();
  if (name.endsWith('.txt') || name.endsWith('.md')) {
    const text = await file.text();
    return extractResumeProfile(text);
  }

  if (name.endsWith('.pdf')) {
    const pdfjs = await loadPdfJs();
    const buf = await file.arrayBuffer();
    const doc = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise;
    const chunks = [];
    for (let i = 1; i <= Math.min(doc.numPages, 8); i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      chunks.push(content.items.map((it) => it.str || '').join(' '));
    }
    const text = chunks.join('\n').trim();
    if (text.length < 30) {
      throw new Error('该 PDF 疑似扫描图片版（未提取到可读文字），建议直接粘贴简历文本或使用左侧 6 维选项筛选。');
    }
    return extractResumeProfile(text);
  }

  if (name.endsWith('.docx')) {
    const mammoth = await loadMammoth();
    const buf = await file.arrayBuffer();
    const res = await mammoth.extractRawText({ arrayBuffer: buf });
    return extractResumeProfile(res.value || '');
  }

  throw new Error('暂仅支持 .pdf / .docx / .txt / .md 格式，或直接粘贴简历文本。');
}
