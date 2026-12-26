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

export function extractResumeProfile(rawText) {
  const text = String(rawText || '').trim();
  if (!text) {
    return {
      charCount: 0,
      skills: [],
      inferredGradYear: null,
      inferredDegree: null,
      inferredCantonese: null,
      inferredTracks: [],
      rawSnippet: '',
    };
  }

  const skills = SKILL_PATTERNS.filter(([, re]) => re.test(text)).map(([name]) => name);

  // Infer graduation year (latest year between 2026 and 2030 mentioned near grad/education)
  const years = [...text.matchAll(/\b(202[6-9]|2030)\b/g)].map((m) => Number(m[1]));
  const inferredGradYear = years.length ? Math.max(...years) : null;

  // Infer degree
  let inferredDegree = null;
  if (/\bphd\b|doctor\s+of|博士/i.test(text)) inferredDegree = 'phd';
  else if (/\bmaster\b|\bmba\b|\bmsc\b|\bmfin\b|硕士/i.test(text)) inferredDegree = 'master';
  else if (/\bbachelor\b|\bbba\b|\bbsc\b|\bba\b|本科|学士/i.test(text)) inferredDegree = 'undergrad';

  // Infer Cantonese
  let inferredCantonese = null;
  if (/(fluent|native|母语|流利)[^.\n]{0,20}(cantonese|粤语|廣東話)|(cantonese|粤语|廣東話)[^.\n]{0,15}(fluent|native|母语|流利)/i.test(text)) {
    inferredCantonese = 'fluent';
  }

  // Infer likely tracks from skills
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

  return {
    charCount: text.length,
    skills,
    inferredGradYear,
    inferredDegree,
    inferredCantonese,
    inferredTracks,
    rawSnippet: text.slice(0, 4000),
  };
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
