import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ALL_LEVELS,
  DEFAULT_PROFILE,
  computeDynamicRisks,
  countLocationCandidates,
  filterAndSortJobs,
  getProfileScopedJobs,
  scoreJob,
} from '../web/matcher.js';
import { extractResumeProfile, formatAutoFilledLabels } from '../web/resume-parser.js';
import { formatCompany, formatJobDetails, formatRoleTitle, formatTrack } from '../web/i18n.js';
import {
  computeArchiveExpiryDate,
  exportArchiveToCsv,
  exportArchiveToMarkdown,
  formatSingleJobForAiPrep,
  getArchivedFullJd,
  pruneExpiredArchive,
  setArchiveUserJd,
  upsertArchiveEntry,
} from '../web/archive.js';
import { buildDeadlineIcs, buildShareUrl, parseDeepLinkParams } from '../web/ics.js';
import { CURRENT_APP_VERSION, LATEST_RELEASE } from '../web/changelog.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const jobsPath = path.join(__dirname, '..', 'web', 'data', 'jobs.json');
const webJdsPath = path.join(__dirname, '..', 'web', 'data', 'jds.json');
const dataJdsPath = path.join(__dirname, '..', 'data', 'jds.json');
const feed = JSON.parse(fs.readFileSync(jobsPath, 'utf-8'));
const jobs = feed.jobs;

assert.ok(jobs.length >= 20, `Expected >=20 jobs, got ${jobs.length}`);

// 1. Test client-side resume extractor (bilingual school tier, GPA, grad year, Cantonese, skills)
const sampleResume = `
The Chinese University of Hong Kong (CUHK)
Bachelor of Business Administration (Finance), Expected Graduation: May 2028
GPA: 3.72 / 4.00 | Languages: Mandarin (Native), English (Fluent), Cantonese (Fluent)
Skills: Python (Pandas), SQL, Excel VBA, Bloomberg, DCF Valuation, Financial Modeling, AI Workflow (Claude / ChatGPT).
Experience: Management Consulting Intern (Strategy & GTM), Equity Research Intern.
`;
const parsed = extractResumeProfile(sampleResume);
assert.equal(parsed.inferredSchoolTier, 'hk_top3');
assert.equal(parsed.inferredGradYear, 2028);
assert.equal(parsed.inferredDegree, 'undergrad');
assert.equal(parsed.inferredGpaBand, 'high');
assert.equal(parsed.inferredCantonese, 'fluent');
assert.ok(parsed.autoFilledLabels.length >= 4);
assert.ok(parsed.skills.includes('Python'));
assert.ok(parsed.skills.includes('DCF'));
assert.ok(parsed.skills.includes('Bloomberg'));

const c9Resume = `复旦大学 金融硕士 2025-2027 预计2027届毕业 GPA 3.35/4.0`;
const parsedC9 = extractResumeProfile(c9Resume);
assert.equal(parsedC9.inferredSchoolTier, 'c9_985');
assert.equal(parsedC9.inferredDegree, 'master');
assert.equal(parsedC9.inferredGradYear, 2027);
assert.equal(parsedC9.inferredGpaBand, 'mid');

// 2. Test strict profile-scoped real-time filtering (e.g., keeping ONLY 管理与战略咨询)
const consultingOnlyProfile = {
  ...DEFAULT_PROFILE,
  tracks: ['管理与战略咨询'],
};
const scopedConsulting = getProfileScopedJobs(jobs, consultingOnlyProfile);
assert.ok(scopedConsulting.length > 0 && scopedConsulting.length < jobs.length, 'Consulting scope should narrow jobs');
assert.ok(
  scopedConsulting.every((j) => j.track === '管理与战略咨询'),
  'All scoped jobs must belong to 管理与战略咨询'
);
const filteredConsulting = filterAndSortJobs(
  jobs,
  { activeTab: 'pending' },
  consultingOnlyProfile,
  null,
  {},
  '2026-12-26'
);
assert.equal(filteredConsulting.length, scopedConsulting.length);
assert.ok(filteredConsulting.every((j) => j.track === '管理与战略咨询'));

// 3. Test dynamic risk & matched/mismatch split
const personaNol = {
  ...DEFAULT_PROFILE,
  gradYear: 2028,
  cantonese: 'basic',
  gpaBand: 'mid',
  visaStatus: 'hk_nol',
};

const cantoneseJob = {
  ...jobs[0],
  cantonese_requirement: 'required',
  gpa_threshold: 3.5,
  eligible_grad_years: [2027],
  visa_policy: 'local_pr_required',
  risk_flags: [],
};
const scoredEdge = scoreJob(cantoneseJob, personaNol, parsed, '2026-12-26');
assert.ok(Array.isArray(scoredEdge.matchedItems));
assert.ok(Array.isArray(scoredEdge.mismatchItems));
assert.ok(scoredEdge.mismatchItems.some((r) => r.includes('粤语')), 'Should flag Cantonese mismatch');
assert.ok(scoredEdge.mismatchItems.some((r) => r.includes('GPA')), 'Should flag GPA mismatch');
assert.ok(scoredEdge.mismatchItems.some((r) => r.includes('毕业年份')), 'Should flag grad year mismatch');
assert.ok(scoredEdge.mismatchItems.some((r) => r.includes('NOL')), 'Should flag HK NOL mismatch');

// 4. Test dropped status exclusion from pending
const userState = { [jobs[0].id]: { status: 'dropped', notes: 'skip' } };
const pending = filterAndSortJobs(jobs, { activeTab: 'pending' }, personaNol, parsed, userState, '2026-12-26');
assert.ok(!pending.some((j) => j.id === jobs[0].id), 'Dropped job must not appear in pending tab');

// 5. Test pure English ('en') mode has zero leaked CJK characters on cards & matchers
const enScored = scoreJob(cantoneseJob, personaNol, parsed, '2026-12-26', 'en');
assert.ok(enScored.matchedItems.length > 0 && enScored.matchedItems.every((x) => !/[\u4e00-\u9fff]/.test(x)), 'EN matchedItems must have zero CJK');
assert.ok(enScored.mismatchItems.length > 0 && enScored.mismatchItems.every((x) => !/[\u4e00-\u9fff]/.test(x)), 'EN mismatchItems must have zero CJK');
const enLabels = formatAutoFilledLabels(parsed, 'en');
assert.ok(enLabels.length >= 4 && enLabels.every((x) => !/[\u4e00-\u9fff]/.test(x)), 'EN autoFilledLabels must have zero CJK');
for (const j of jobs) {
  const details = formatJobDetails(j, 'en');
  const c = formatCompany(j.company, 'en');
  const r = formatRoleTitle(j.role_title, 'en');
  const tr = formatTrack(j.track, 'en');
  for (const field of [c, r, tr, details.summary, details.overview, details.requirements, details.referral, details.howToApply]) {
    assert.ok(!/[\u4e00-\u9fff]/.test(field), `CJK leak in EN mode for job ${j.id}: ${field.slice(0, 80)}`);
  }
}

// 6. Test zero verbatim JD hosting in public data
assert.ok(!fs.existsSync(webJdsPath), 'web/data/jds.json must not exist');
assert.ok(!fs.existsSync(dataJdsPath), 'data/jds.json must not exist');
assert.ok(jobs.every((j) => !Object.prototype.hasOwnProperty.call(j, 'full_jd_text')), 'jobs.json must not contain full_jd_text');
assert.ok(jobs.every((j) => !Object.prototype.hasOwnProperty.call(j, 'has_full_jd')), 'jobs.json must not contain has_full_jd');

// 7. Test Applied Archive: user-pasted local JD priority vs structured fallback + applied_at pruning + bilingual exports
let archiveMap = {};
const sampleJobA = jobs[0];
const sampleJobB = {
  ...jobs[1],
  id: 'delisted-test-job',
  deadline_date: '2026-01-01', // Deadline passed long ago, but applied recently
};
archiveMap = upsertArchiveEntry(archiveMap, sampleJobA, 'applied', 'Referred by alumni', '2026-05-01T10:00:00.000Z');
archiveMap = upsertArchiveEntry(archiveMap, sampleJobB, 'in_progress', 'Round 1 next week', '2026-12-01T10:00:00.000Z');
assert.equal(Object.keys(archiveMap).length, 2);

// Case A: Before pasting local JD -> structured fallback in both zh & en (0 CJK in en)
const beforePasteEn = getArchivedFullJd(archiveMap[sampleJobA.id], 'en');
assert.equal(beforePasteEn.isUserSavedFullJd, false);
assert.ok(beforePasteEn.text.includes('[Role Overview]') && !/[\u4e00-\u9fff]/.test(beforePasteEn.text));

const beforePasteZh = getArchivedFullJd(archiveMap[sampleJobA.id], 'zh');
assert.equal(beforePasteZh.isUserSavedFullJd, false);
assert.ok(beforePasteZh.text.includes('【岗位核心内容】'));

// Case B: User pastes official JD strictly into local browser storage via setArchiveUserJd
const userPastedJd =
  'Responsibilities: Build valuation models (DCF, LBO, comparable companies), prepare client pitch decks, and collaborate with Hong Kong M&A deal teams.\nQualifications: Strong Excel, Python, and financial accounting fundamentals.';
archiveMap = setArchiveUserJd(archiveMap, sampleJobA.id, userPastedJd, '2026-05-01T11:00:00.000Z');
assert.equal(archiveMap[sampleJobA.id].user_jd_text, userPastedJd);

const afterPasteEn = getArchivedFullJd(archiveMap[sampleJobA.id], 'en');
assert.equal(afterPasteEn.isUserSavedFullJd, true);
assert.equal(afterPasteEn.text, userPastedJd);

assert.equal(computeArchiveExpiryDate('2026-12-01T10:00:00.000Z', '180d'), '2027-05-30');
assert.equal(computeArchiveExpiryDate('2026-12-01T10:00:00.000Z', 'never'), null);

// Pruning anchored on applied_at (NOT deadline_date):
const nowRef = new Date('2026-12-26T12:00:00.000Z');
const pruned180 = pruneExpiredArchive(archiveMap, '180d', nowRef);
assert.equal(pruned180.removedCount, 1);
assert.ok(!pruned180.kept[sampleJobA.id], '239-day-old application should prune under 180d');
assert.ok(pruned180.kept['delisted-test-job'], 'Recent application with passed deadline must survive 180d pruning');

const pruned365 = pruneExpiredArchive(archiveMap, '365d', nowRef);
assert.equal(pruned365.removedCount, 0);
assert.equal(Object.keys(pruned365.kept).length, 2);

const prunedNever = pruneExpiredArchive(archiveMap, 'never', nowRef);
assert.equal(prunedNever.removedCount, 0);

// Exports (CSV, Markdown, AI Prep) prioritize user-pasted JD on sampleJobA and fall back on delisted-test-job
const liveSet = new Set([sampleJobA.id]);
const archEntries = Object.values(archiveMap);

const csvZh = exportArchiveToCsv(archEntries, liveSet, 'zh');
const csvEn = exportArchiveToCsv(archEntries, liveSet, 'en');
assert.ok(csvZh.startsWith('\ufeff') && csvZh.includes('已本机保全完整 JD') && csvZh.includes('仅含结构化要点') && csvZh.includes('Build valuation models'));
assert.ok(csvEn.startsWith('\ufeff') && csvEn.includes('Full JD Saved Locally') && csvEn.includes('Structured Brief Only') && csvEn.includes('Build valuation models'));
assert.ok(!/[\u4e00-\u9fff]/.test(csvEn), 'EN archive CSV must have zero CJK');

const mdZh = exportArchiveToMarkdown(archEntries, liveSet, 'zh');
const mdEn = exportArchiveToMarkdown(archEntries, liveSet, 'en');
assert.ok(mdZh.includes('本机自存完整岗位 JD') && mdZh.includes('客观结构化岗位要点') && mdZh.includes('Build valuation models'));
assert.ok(mdEn.includes('User-Saved Full Job Description') && mdEn.includes('Structured Role Brief') && mdEn.includes('Build valuation models'));
assert.ok(!/[\u4e00-\u9fff]/.test(mdEn), 'EN archive Markdown must have zero CJK');

const aiPromptPastedZh = formatSingleJobForAiPrep(archiveMap[sampleJobA.id], 'zh');
const aiPromptPastedEn = formatSingleJobForAiPrep(archiveMap[sampleJobA.id], 'en');
assert.ok(aiPromptPastedZh.includes('本机自存完整岗位 JD') && aiPromptPastedZh.includes('Build valuation models'));
assert.ok(aiPromptPastedEn.includes('User-Saved Full Job Description') && aiPromptPastedEn.includes('Build valuation models') && !/[\u4e00-\u9fff]/.test(aiPromptPastedEn));

const aiPromptFallbackEn = formatSingleJobForAiPrep(archiveMap['delisted-test-job'], 'en');
assert.ok(aiPromptFallbackEn.includes('Structured Role Brief') && !/[\u4e00-\u9fff]/.test(aiPromptFallbackEn));

// Case C: Clearing user-pasted JD reverts to structured fallback
const clearedMap = setArchiveUserJd(archiveMap, sampleJobA.id, '   ');
assert.equal(getArchivedFullJd(clearedMap[sampleJobA.id], 'en').isUserSavedFullJd, false);

// 8. Test UX Overhaul: HK + Mainland default scope, Singapore (+N) counter, honest eligibility vs resume match, sorting, .ics & deep-link
assert.ok(!DEFAULT_PROFILE.locations.includes('新加坡/APAC'), 'Default locations must focus on HK + Mainland Tier-1 only');
assert.ok(!ALL_LEVELS.some((l) => l.key === 'senior'), 'Empty senior level must be removed from ALL_LEVELS');
const sgCount = countLocationCandidates(jobs, DEFAULT_PROFILE, '新加坡/APAC');
assert.ok(sgCount > 0, `Expected >0 opt-in Singapore/APAC roles, got ${sgCount}`);

// Without resume: honest eligibility badge & zero redundant 赛道匹配/地点契合 pills
const noResumeScored = scoreJob(jobs[0], DEFAULT_PROFILE, null, '2026-12-30', 'zh');
assert.equal(noResumeScored.hasResume, false);
assert.ok(['strong', 'caution', 'stretch'].includes(noResumeScored.eligibilityTier));
assert.ok(!noResumeScored.matchedItems.includes('赛道匹配') && !noResumeScored.matchedItems.includes('地点契合'));

const noResumeEn = scoreJob(cantoneseJob, personaNol, null, '2026-12-30', 'en');
assert.equal(noResumeEn.eligibilityTier, 'stretch');
assert.ok(!/[\u4e00-\u9fff]/.test(noResumeEn.eligibilityLabel));

// With resume: hasResume=true and matched skills shown
const withResumeScored = scoreJob(cantoneseJob, personaNol, parsed, '2026-12-30', 'en');
assert.equal(withResumeScored.hasResume, true);

// Sorting modes ('deadline', 'newest', 'match')
const byDeadline = filterAndSortJobs(jobs, { activeTab: 'all', sortBy: 'deadline' }, DEFAULT_PROFILE, null, {}, '2026-12-30', 'zh');
assert.ok(byDeadline.length > 0);
const byNewest = filterAndSortJobs(jobs, { activeTab: 'all', sortBy: 'newest' }, DEFAULT_PROFILE, null, {}, '2026-12-30', 'zh');
assert.equal(byNewest.length, byDeadline.length);

// .ics Calendar generator & Deep-link helpers
const fixedDdlJob = jobs.find((j) => /^\d{4}-\d{2}-\d{2}$/.test(String(j.deadline_date || '')));
const rollingJob = jobs.find((j) => !j.deadline_date);
assert.ok(fixedDdlJob, 'Expected at least 1 fixed-deadline job');
const icsZh = buildDeadlineIcs(fixedDdlJob, 'zh');
const icsEn = buildDeadlineIcs(fixedDdlJob, 'en');
assert.ok(icsZh && icsZh.includes('BEGIN:VCALENDAR') && icsZh.includes('BEGIN:VALARM') && icsZh.includes('END:VCALENDAR'));
assert.ok(icsEn && icsEn.includes('[Deadline]') && !/[\u4e00-\u9fff]/.test(icsEn), 'EN .ics must have zero CJK');
if (rollingJob) assert.equal(buildDeadlineIcs(rollingJob, 'zh'), null, 'Rolling job must return null for .ics');

const shareLink = buildShareUrl('https://jobradar-hk-gc.terry162450.workers.dev/?old=1#hash', fixedDdlJob.id);
assert.ok(shareLink.includes(`?job=${encodeURIComponent(fixedDdlJob.id)}`) && !shareLink.includes('old=1'));
const parsedLink = parseDeepLinkParams(`?job=${encodeURIComponent(fixedDdlJob.id)}&loc=%E9%A6%99%E6%B8%AF`);
assert.equal(parsedLink.jobId, fixedDdlJob.id);
assert.equal(parsedLink.loc, '香港');

// 9. Test Versioned What's New Release Changelog (0 CJK leaks in EN mode)
assert.ok(typeof CURRENT_APP_VERSION === 'string' && CURRENT_APP_VERSION.length > 0);
assert.ok(LATEST_RELEASE.zh.highlights.length >= 3 && LATEST_RELEASE.en.highlights.length >= 3);
assert.ok(LATEST_RELEASE.zh.tourSteps.length >= 3 && LATEST_RELEASE.en.tourSteps.length >= 3);
for (const text of [
  LATEST_RELEASE.en.badgeLabel,
  LATEST_RELEASE.en.title,
  LATEST_RELEASE.en.subtitle,
  LATEST_RELEASE.en.closeBtn,
  LATEST_RELEASE.en.tourBtn,
  ...LATEST_RELEASE.en.highlights.flatMap((h) => [h.tag, h.heading, h.desc]),
  ...LATEST_RELEASE.en.tourSteps.flatMap((s) => [s.title, s.body, s.actionTip]),
]) {
  assert.ok(!/[\u4e00-\u9fff]/.test(text), `CJK leak in EN changelog: ${text}`);
}

console.log(
  `ALL FRONTEND LOGIC TESTS PASSED (${jobs.length} total jobs, ${sgCount} opt-in SG roles, 0 public verbatim JDs, local paste-JD, honest eligibility, .ics, deep-links & What's New verified, ${parsed.skills.length} resume skills, 0 CJK leaks in EN mode).`
);
