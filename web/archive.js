/**
 * Immutable Local Applied Job Snapshot Vault for JobRadar HK/GC.
 * Captures complete JDs & requirements in localStorage the moment a user marks
 * a role as Applied or Interviewing, so closed/delisted links never break
 * interview prep weeks later. Pure ES module — unit-testable in Node.js.
 */

import {
  formatCompany,
  formatJobDetails,
  formatJobType,
  formatLocation,
  formatRoleTitle,
  formatTrack,
  formatWorkMode,
} from './i18n.js';

export const ARCHIVE_STORAGE_KEY = 'jobradar_applied_archive_v1';
export const ARCHIVE_SETTINGS_KEY = 'jobradar_archive_settings_v1';

export const DEFAULT_ARCHIVE_SETTINGS = {
  retention: '180d', // '180d' (6 months default) | '365d' (1 year) | 'never' (manual only)
};

const RETENTION_DAYS = {
  '180d': 180,
  '365d': 365,
  never: null,
};

export function createSnapshotFromJob(job, status = 'applied', notes = '', appliedAtIso = null, userJdText = '') {
  const nowIso = appliedAtIso || new Date().toISOString();
  const resolvedUserJd =
    typeof userJdText === 'string' && userJdText.trim()
      ? userJdText.trim()
      : typeof job.user_jd_text === 'string'
        ? job.user_jd_text.trim()
        : '';
  return {
    id: job.id,
    company: job.company || '',
    role_title: job.role_title || '',
    track: job.track || '',
    level: job.level || 'intern_summer',
    internship_type: job.internship_type || '',
    location: job.location || '',
    locations: Array.isArray(job.locations) ? [...job.locations] : [job.location || ''],
    work_mode: job.work_mode || '',
    deadline: job.deadline || '',
    deadline_date: job.deadline_date || null,
    apply_url: job.apply_url || '',
    fallback_url: job.fallback_url || null,
    skills_required: Array.isArray(job.skills_required) ? [...job.skills_required] : [],
    eligible_grad_years: Array.isArray(job.eligible_grad_years) ? [...job.eligible_grad_years] : [],
    degree_levels: Array.isArray(job.degree_levels) ? [...job.degree_levels] : [],
    gpa_threshold: job.gpa_threshold ?? null,
    cantonese_requirement: job.cantonese_requirement || 'none',
    english_requirement: job.english_requirement || 'fluent',
    visa_policy: job.visa_policy || 'unknown',
    risk_flags: Array.isArray(job.risk_flags) ? [...job.risk_flags] : [],
    summary_what_you_do: job.summary_what_you_do || '',
    company_overview: job.company_overview || '',
    requirements_detail: job.requirements_detail || '',
    referral_process: job.referral_process || '',
    how_to_apply: job.how_to_apply || '',
    user_jd_text: resolvedUserJd,
    first_seen: job.first_seen || '',
    last_verified: job.last_verified || '',
    applied_at: nowIso,
    updated_at: nowIso,
    status: status === 'in_progress' ? 'in_progress' : 'applied',
    notes: String(notes || ''),
  };
}

export function upsertArchiveEntry(archiveMap, job, status = 'applied', notes = '', nowIso = null, userJdText = undefined) {
  const ts = nowIso || new Date().toISOString();
  const next = { ...(archiveMap || {}) };
  const existing = next[job.id];
  if (existing) {
    const existingUserJd = String(existing.user_jd_text || existing.full_jd_text || '').trim();
    const resolvedUserJd =
      userJdText !== undefined && userJdText !== null ? String(userJdText).trim() : existingUserJd;
    const { full_jd_text: _legacyFull, jd_source: _legacySrc, ...cleanExisting } = existing;
    next[job.id] = {
      ...cleanExisting,
      status: status === 'in_progress' ? 'in_progress' : 'applied',
      notes: notes !== undefined && notes !== null ? String(notes) : existing.notes || '',
      user_jd_text: resolvedUserJd,
      updated_at: ts,
    };
  } else {
    next[job.id] = createSnapshotFromJob(job, status, notes, ts, userJdText || '');
  }
  return next;
}

/**
 * Saves or clears a user's locally pasted full JD for an archived job.
 * Stored strictly inside browser localStorage — never uploaded to any server.
 */
export function setArchiveUserJd(archiveMap, jobId, jdText, nowIso = null) {
  const next = { ...(archiveMap || {}) };
  const existing = next[jobId];
  if (!existing) return next;
  const { full_jd_text: _legacyFull, jd_source: _legacySrc, ...cleanExisting } = existing;
  next[jobId] = {
    ...cleanExisting,
    user_jd_text: String(jdText || '').trim(),
    updated_at: nowIso || new Date().toISOString(),
  };
  return next;
}

/**
 * Prioritizes the user's locally pasted full JD; if not pasted yet, gracefully
 * falls back to objective structured facts & requirements in the requested language.
 */
export function getArchivedFullJd(entry, lang = 'zh') {
  const pasted = String(entry?.user_jd_text || entry?.full_jd_text || '').trim();
  if (pasted.length > 0) {
    return { text: pasted, isUserSavedFullJd: true };
  }
  const details = formatJobDetails(entry || {}, lang);
  const text =
    lang === 'en'
      ? [
          `[Role Overview]\n${details.summary}`,
          `[Organization & Track]\n${details.overview}`,
          `[Eligibility & Requirements]\n${details.requirements}`,
        ].join('\n\n')
      : [
          `【岗位核心内容】\n${details.summary}`,
          `【公司与团队速览】\n${details.overview}`,
          `【具体要求与门槛】\n${details.requirements}`,
        ].join('\n\n');
  return { text, isUserSavedFullJd: false };
}

export function computeArchiveExpiryDate(appliedAtIso, retention = '180d') {
  const days = RETENTION_DAYS[retention];
  if (!days || !appliedAtIso) return null;
  const d = new Date(appliedAtIso);
  if (Number.isNaN(d.getTime())) return null;
  d.setUTCDate(d.getUTCDate() + days);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Prunes entries strictly based on `applied_at` age (NOT `deadline_date`),
 * so post-deadline interview invites 2–8 weeks later always retain full JD snapshots.
 */
export function pruneExpiredArchive(archiveMap, retention = '180d', nowDate = new Date()) {
  const limitDays = RETENTION_DAYS[retention];
  const entries = archiveMap && typeof archiveMap === 'object' ? archiveMap : {};
  if (!limitDays) {
    return { kept: { ...entries }, removedCount: 0 };
  }
  const nowMs = nowDate.getTime();
  const maxAgeMs = limitDays * 24 * 60 * 60 * 1000;
  const kept = {};
  let removedCount = 0;

  for (const [id, item] of Object.entries(entries)) {
    const appliedMs = new Date(item?.applied_at || item?.updated_at || nowMs).getTime();
    if (!Number.isNaN(appliedMs) && nowMs - appliedMs > maxAgeMs) {
      removedCount++;
    } else {
      kept[id] = item;
    }
  }
  return { kept, removedCount };
}

function csvEsc(v) {
  return `"${String(v ?? '').replace(/"/g, '""')}"`;
}

export function exportArchiveToCsv(entries, liveIdSet = new Set(), lang = 'zh') {
  const isEn = lang === 'en';
  const header = isEn
    ? [
        'Applied Date',
        'Status',
        'Portal State',
        'JD Coverage',
        'Company',
        'Role Title',
        'Industry',
        'Type',
        'Location',
        'Deadline',
        'Key Skills',
        'Full JD / Structured Brief',
        'Requirements',
        'Personal Notes',
        'Official Apply URL',
      ]
    : [
        '投递日期',
        '推进状态',
        '官网在招状态',
        'JD 完整度',
        '公司',
        '岗位名称',
        '所属行业',
        '类型',
        '地点',
        '截止/机制',
        '核心技能',
        '完整 JD / 结构化要点',
        '任职要求与门槛',
        '个人备注',
        '原官网链接',
      ];

  const rows = entries.map((e) => {
    const details = formatJobDetails(e, lang);
    const jd = getArchivedFullJd(e, lang);
    const isLive = liveIdSet.has(e.id);
    const statusText = isEn
      ? e.status === 'in_progress'
        ? 'Interviewing'
        : 'Applied'
      : e.status === 'in_progress'
        ? '笔面试中'
        : '已申请';
    const liveText = isEn
      ? isLive
        ? 'Still Open'
        : 'Closed (Snapshot Saved)'
      : isLive
        ? '官网仍在招'
        : '官网已下架（存档已保留）';
    const coverageText = isEn
      ? jd.isUserSavedFullJd
        ? 'Full JD Saved Locally'
        : 'Structured Brief Only'
      : jd.isUserSavedFullJd
        ? '已本机保全完整 JD'
        : '仅含结构化要点';

    return [
      String(e.applied_at || '').slice(0, 10),
      statusText,
      liveText,
      coverageText,
      formatCompany(e.company, lang),
      formatRoleTitle(e.role_title, lang),
      formatTrack(e.track, lang),
      formatJobType(e, lang),
      `${formatLocation(e.location, lang)} (${formatWorkMode(e.work_mode, lang)})`,
      e.deadline_date || (isEn ? 'Rolling' : e.deadline || '滚动招聘'),
      (e.skills_required || []).join(', '),
      jd.text,
      details.requirements,
      e.notes || '',
      e.apply_url || '',
    ]
      .map(csvEsc)
      .join(',');
  });

  return '\ufeff' + [header.map(csvEsc).join(','), ...rows].join('\n');
}

/**
 * Generates a clean, AI-ready Markdown knowledge base prioritizing user-pasted
 * local JDs and gracefully falling back to structured role briefs.
 */
export function exportArchiveToMarkdown(entries, liveIdSet = new Set(), lang = 'zh') {
  const isEn = lang === 'en';
  const dateStr = new Date().toISOString().slice(0, 10);
  const lines = isEn
    ? [
        `# JobRadar HK/GC — Applied Job Archive (${dateStr})`,
        '',
        `> Total archived applications: **${entries.length}**. Drop this file into your local AI assistant (Claude Code, Antigravity, Cursor, ChatGPT, or Obsidian) for mock interview prep. Roles where you pasted the official JD locally include your full saved JD; others fall back to structured facts.`,
        '',
      ]
    : [
        `# JobRadar HK/GC · 已投递岗位本地存档（${dateStr}）`,
        '',
        `> 共收录已投递岗位：**${entries.length}** 个。你可以直接把本 Markdown 文件拖给自己的本地 AI（Antigravity / Claude Code / Cursor / ChatGPT 等）做面试准备。你在本机粘贴保存过官网 JD 的岗位将优先输出完整原文，其余岗位自动回退为客观结构化要点。`,
        '',
      ];

  entries.forEach((e, idx) => {
    const jd = getArchivedFullJd(e, lang);
    const isLive = liveIdSet.has(e.id);
    const company = formatCompany(e.company, lang);
    const role = formatRoleTitle(e.role_title, lang);
    const track = formatTrack(e.track, lang);
    const type = formatJobType(e, lang);
    const loc = formatLocation(e.location, lang);
    const mode = formatWorkMode(e.work_mode, lang);
    const skills = (e.skills_required || []).join(', ') || '-';
    const appliedDate = String(e.applied_at || '').slice(0, 10);

    if (isEn) {
      lines.push(`## ${idx + 1}. ${company} — ${role}`);
      lines.push(
        `- **Applied Date**: ${appliedDate} | **Status**: ${e.status === 'in_progress' ? 'Interviewing' : 'Applied'} | **Portal State**: ${isLive ? 'Still Open' : 'Closed (Snapshot Saved)'} | **JD Coverage**: ${jd.isUserSavedFullJd ? 'Full JD Saved Locally' : 'Structured Brief Only'}`
      );
      lines.push(`- **Industry / Type**: ${track} | ${type} | ${loc} (${mode})`);
      lines.push(`- **Key Skills**: ${skills}`);
      lines.push(`- **Original Apply URL**: ${e.apply_url || '-'}`);
      if (e.notes) lines.push(`- **Personal Notes**: ${e.notes}`);
      lines.push('');
      lines.push(jd.isUserSavedFullJd ? '### User-Saved Full Job Description' : '### Structured Role Brief (No Full JD Pasted Yet)');
      lines.push(jd.text);
      lines.push('');
    } else {
      lines.push(`## ${idx + 1}. ${company} — ${role}`);
      lines.push(
        `- **投递日期**：${appliedDate} ｜ **状态**：${e.status === 'in_progress' ? '笔面试中' : '已申请'} ｜ **官网状态**：${isLive ? '官网仍在招' : '官网已下架（存档已保留）'} ｜ **JD 状态**：${jd.isUserSavedFullJd ? '已本机保全完整 JD' : '仅含结构化要点'}`
      );
      lines.push(`- **行业 / 类型 / 地点**：${track} ｜ ${type} ｜ ${loc}（${mode}）`);
      lines.push(`- **核心技能关键词**：${skills}`);
      lines.push(`- **原官网链接**：${e.apply_url || '-'}`);
      if (e.notes) lines.push(`- **个人备注**：${e.notes}`);
      lines.push('');
      lines.push(jd.isUserSavedFullJd ? '### 本机自存完整岗位 JD' : '### 客观结构化岗位要点（未粘贴官网全文）');
      lines.push(jd.text);
      lines.push('');
    }
  });

  return lines.join('\n');
}

/**
 * Formats a single archived job into a ready-to-paste interview prep prompt
 * prioritizing user's locally pasted full JD with graceful structured fallback.
 */
export function formatSingleJobForAiPrep(entry, lang = 'zh') {
  const jd = getArchivedFullJd(entry, lang);
  const company = formatCompany(entry.company, lang);
  const role = formatRoleTitle(entry.role_title, lang);
  const track = formatTrack(entry.track, lang);
  const loc = formatLocation(entry.location, lang);
  const skills = (entry.skills_required || []).join(', ') || '-';
  const appliedDate = String(entry.applied_at || '').slice(0, 10);

  if (lang === 'en') {
    const jdHeading = jd.isUserSavedFullJd
      ? 'User-Saved Full Job Description:'
      : 'Structured Role Brief & Requirements (No Full JD Pasted Yet):';
    return [
      `I have an upcoming interview for the role below (applied on ${appliedDate}). Please help me prepare targeted behavioral, technical/case, and role-specific interview questions based strictly on this role description and my resume:`,
      '',
      `Company: ${company}`,
      `Role: ${role}`,
      `Industry & Location: ${track} | ${loc}`,
      `Key Skills: ${skills}`,
      entry.notes ? `My Application Notes: ${entry.notes}` : '',
      '',
      jdHeading,
      jd.text,
    ]
      .filter((v, idx, arr) => v !== '' || (idx > 0 && arr[idx - 1] !== ''))
      .join('\n');
  }

  const jdHeadingZh = jd.isUserSavedFullJd
    ? '本机自存完整岗位 JD：'
    : '客观结构化岗位要点与要求（未粘贴官网全文）：';
  return [
    `我刚收到以下岗位的面试通知（投递于 ${appliedDate}）。请结合这份当时存档的岗位信息、要求以及我的简历，帮我拆解高频面试考点、针对性追问和 30 秒自我介绍侧重点：`,
    '',
    `公司：${company}`,
    `岗位：${role}`,
    `行业与地点：${track} ｜ ${loc}`,
    `核心技能要求：${skills}`,
    entry.notes ? `我当时的投递备注：${entry.notes}` : '',
    '',
    jdHeadingZh,
    jd.text,
  ]
    .filter((v, idx, arr) => v !== '' || (idx > 0 && arr[idx - 1] !== ''))
    .join('\n');
}
