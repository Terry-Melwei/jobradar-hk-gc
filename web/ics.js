/**
 * Pure client-side RFC 5545 (.ics) deadline reminder & deep-link share helpers.
 * Zero DOM or backend dependencies — unit-testable under Node.js.
 */

import { formatCompany, formatLocation, formatRoleTitle, formatTrack } from './i18n.js';

function icsEscape(str) {
  return String(str || '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function nextYmd(dateStr) {
  const m = String(dateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + 1));
  const y = d.getUTCFullYear();
  const mo = String(d.getUTCMonth() + 1).padStart(2, '0');
  const da = String(d.getUTCDate()).padStart(2, '0');
  return `${y}${mo}${da}`;
}

function formatUtcStamp(date = new Date()) {
  const y = date.getUTCFullYear();
  const mo = String(date.getUTCMonth() + 1).padStart(2, '0');
  const da = String(date.getUTCDate()).padStart(2, '0');
  const h = String(date.getUTCHours()).padStart(2, '0');
  const mi = String(date.getUTCMinutes()).padStart(2, '0');
  const s = String(date.getUTCSeconds()).padStart(2, '0');
  return `${y}${mo}${da}T${h}${mi}${s}Z`;
}

/**
 * Generates an RFC 5545 .ics calendar string for a job with a fixed YYYY-MM-DD deadline_date.
 * Includes a 3-day-prior VALARM reminder. Returns null for rolling roles without fixed deadlines.
 */
export function buildDeadlineIcs(job, lang = 'zh', nowDate = new Date()) {
  const ddl = String(job?.deadline_date || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ddl)) return null;

  const dtStart = ddl.replace(/-/g, '');
  const dtEnd = nextYmd(ddl);
  if (!dtEnd) return null;

  const isEn = lang === 'en';
  const company = formatCompany(job.company, lang);
  const role = formatRoleTitle(job.role_title, lang);
  const track = formatTrack(job.track, lang);
  const loc = formatLocation(job.location, lang);
  const url = String(job.apply_url || '').trim();

  const summary = isEn
    ? `[Deadline] ${company} — ${role}`
    : `[网申截止] ${company} — ${role}`;
  const desc = isEn
    ? `Official application deadline for ${company} — ${role} (${track} | ${loc}).\nOfficial Apply URL: ${url}\n\nGenerated locally via JobRadar HK/GC.`
    : `${company} — ${role}（${track} ｜ ${loc}）官方网申截止日。\n官网直达链接：${url}\n\n由 JobRadar HK/GC 本地生成。`;
  const alarmDesc = isEn
    ? `3 days left to apply: ${company} — ${role}`
    : `距网申截止还有 3 天：${company} — ${role}`;

  const uid = `${String(job.id || 'job').replace(/[^a-zA-Z0-9_-]/g, '')}-${dtStart}@jobradar-hk-gc`;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//JobRadar HK-GC//Deadline Reminder//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${formatUtcStamp(nowDate)}`,
    `DTSTART;VALUE=DATE:${dtStart}`,
    `DTEND;VALUE=DATE:${dtEnd}`,
    `SUMMARY:${icsEscape(summary)}`,
    `DESCRIPTION:${icsEscape(desc)}`,
    ...(url ? [`URL:${url}`] : []),
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:-P3D',
    `DESCRIPTION:${icsEscape(alarmDesc)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ];
  return lines.join('\r\n');
}

/**
 * Parses URL search parameters for shareable deep links (?job=, ?track=, ?loc=, ?level=).
 */
export function parseDeepLinkParams(searchStr = '') {
  const params = new URLSearchParams(String(searchStr || ''));
  return {
    jobId: (params.get('job') || '').trim(),
    track: (params.get('track') || '').trim(),
    loc: (params.get('loc') || '').trim(),
    level: (params.get('level') || '').trim(),
  };
}

/**
 * Constructs a clean shareable deep-link URL pointing directly to a specific job card.
 */
export function buildShareUrl(baseHref, jobId) {
  try {
    const u = new URL(String(baseHref || 'https://jobradar-hk-gc.terry162450.workers.dev/'));
    u.search = '';
    u.hash = '';
    if (jobId) u.searchParams.set('job', jobId);
    return u.toString();
  } catch (_) {
    return jobId ? `?job=${encodeURIComponent(jobId)}` : '';
  }
}
