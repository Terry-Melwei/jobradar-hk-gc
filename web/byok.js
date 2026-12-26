/**
 * Optional BYOK (Bring Your Own Key) 1v1 AI Diagnosis module.
 * Requests go directly from the user's browser to their chosen LLM provider.
 * Keys default to sessionStorage (cleared when tab closes) unless user opts into localStorage.
 */

const PRESETS = {
  deepseek: {
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
    label: 'DeepSeek (推荐低成本)',
  },
  gemini: {
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model: 'gemini-2.5-flash',
    label: 'Google Gemini (OpenAI 兼容接口)',
  },
  openai: {
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    label: 'OpenAI',
  },
};

const STORAGE_KEY = 'jobradar_byok_config_v1';

export function loadByokConfig() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY) || localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  return {
    preset: 'deepseek',
    baseUrl: PRESETS.deepseek.baseUrl,
    model: PRESETS.deepseek.model,
    apiKey: '',
    rememberLocal: false,
  };
}

export function saveByokConfig(cfg) {
  const clean = {
    preset: cfg.preset || 'deepseek',
    baseUrl: (cfg.baseUrl || '').trim(),
    model: (cfg.model || '').trim(),
    apiKey: (cfg.apiKey || '').trim(),
    rememberLocal: Boolean(cfg.rememberLocal),
  };
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    if (clean.rememberLocal) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch (_) {}
}

export function getPresets() {
  return PRESETS;
}

export async function runByokDiagnosis({ config, job, profile, resumeSnippet, lang = 'zh' }) {
  const isEn = lang === 'en';
  if (!config.apiKey) {
    throw new Error(
      isEn
        ? 'Please enter your own API Key first (stored locally in your browser only).'
        : '请先填入你的 API Key（仅保存在本地浏览器，不会经过本站服务器）。'
    );
  }
  const url = `${config.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const userContext = resumeSnippet
    ? `Candidate Resume Excerpt:\n${resumeSnippet.slice(0, 3000)}`
    : `Candidate Profile: schoolTier=${profile.schoolTier}, degree=${profile.degree}, gradYear=${profile.gradYear}, cantonese=${profile.cantonese}, gpaBand=${profile.gpaBand}, visaStatus=${profile.visaStatus}`;

  const prompt = isEn
    ? `You are a senior Hong Kong & Greater China career advisor. Compare the role and candidate below and reply in concise English with 3 sections:
1) Honest Fit Assessment (2-3 key strengths + 1-2 gaps/risks)
2) Targeted Resume Tweaks (2 concrete bullet emphasis suggestions without inventing facts)
3) Short LinkedIn Alumni Coffee Chat Outreach Draft (under 100 words)

[Role]
Company: ${job.company}
Role: ${job.role_title}
Location: ${job.location} (${job.work_mode})
Track: ${job.track}

[Candidate]
${userContext}`
    : `你是一位资深香港与大中华区求职顾问。请对照以下岗位与候选人信息，用简洁中文输出 3 个模块：
1) 真实匹配度诊断（2-3条核心优势 + 1-2条最需要补齐的短板/风险）
2) 简历针对性微调建议（给出 2 条可直接参考的量化改写方向，绝不编造经历）
3) 一段 100 字以内礼貌专业的英文 LinkedIn Coffee Chat / 校友内推私信草稿

【目标岗位】
公司：${job.company}
岗位：${job.role_title}
地点：${job.location}（${job.work_mode}）
赛道：${job.track}
要求摘要：${job.requirements_detail || job.summary_what_you_do}

【候选人信息】
${userContext}`;

  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.3,
      messages: [
        { role: 'system', content: '你输出务实、克制、可直接执行的求职建议，不编造候选人不存在的经历。' },
        { role: 'user', content: prompt },
      ],
    }),
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`模型接口返回 HTTP ${resp.status}：${errText.slice(0, 200)}`);
  }
  const data = await resp.json();
  return data?.choices?.[0]?.message?.content || '未返回有效内容。';
}
