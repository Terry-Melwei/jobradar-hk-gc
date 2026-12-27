import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_PROFILE,
  computeDynamicRisks,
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
  pruneExpiredArchive,
  upsertArchiveEntry,
} from '../web/archive.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const jobsPath = path.join(__dirname, '..', 'web', 'data', 'jobs.json');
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

// 6. Test Applied Job Snapshot Archive (capture, survival after delist, applied_at pruning, CSV/MD/AI exports)
let archiveMap = {};
const sampleJob = jobs[0];
const pastDeadlineJob = {
  ...jobs[1],
  id: 'delisted-test-job',
  deadline_date: '2026-01-01', // Deadline passed long ago, but applied recently
};
archiveMap = upsertArchiveEntry(archiveMap, sampleJob, 'applied', 'Referred by alumni', '2026-05-01T10:00:00.000Z');
archiveMap = upsertArchiveEntry(archiveMap, pastDeadlineJob, 'in_progress', 'Round 1 next week', '2026-12-01T10:00:00.000Z');
assert.equal(Object.keys(archiveMap).length, 2);
assert.equal(archiveMap[sampleJob.id].summary_what_you_do, sampleJob.summary_what_you_do);
assert.equal(computeArchiveExpiryDate('2026-12-01T10:00:00.000Z', '180d'), '2027-05-30');
assert.equal(computeArchiveExpiryDate('2026-12-01T10:00:00.000Z', 'never'), null);

// Pruning anchored on applied_at (NOT deadline_date):
// On 2026-12-26: sampleJob (applied 2026-05-01 = 239 days ago) pruned under 180d, kept under 365d & never.
// pastDeadlineJob (deadline 2026-01-01, applied 2026-12-01 = 25 days ago) MUST be kept under 180d!
const nowRef = new Date('2026-12-26T12:00:00.000Z');
const pruned180 = pruneExpiredArchive(archiveMap, '180d', nowRef);
assert.equal(pruned180.removedCount, 1);
assert.ok(!pruned180.kept[sampleJob.id], '239-day-old application should prune under 180d');
assert.ok(pruned180.kept['delisted-test-job'], 'Recent application with passed deadline must survive 180d pruning');

const pruned365 = pruneExpiredArchive(archiveMap, '365d', nowRef);
assert.equal(pruned365.removedCount, 0);
assert.equal(Object.keys(pruned365.kept).length, 2);

const prunedNever = pruneExpiredArchive(archiveMap, 'never', nowRef);
assert.equal(prunedNever.removedCount, 0);

// Exports (CSV, Markdown, Single-job AI Prep) in both zh & en (0 CJK leaks in en)
const liveSet = new Set([sampleJob.id]);
const archEntries = Object.values(archiveMap);
const csvZh = exportArchiveToCsv(archEntries, liveSet, 'zh');
const csvEn = exportArchiveToCsv(archEntries, liveSet, 'en');
assert.ok(csvZh.startsWith('\ufeff') && csvZh.includes('官网已下架'));
assert.ok(csvEn.startsWith('\ufeff') && csvEn.includes('Closed (JD Preserved)'));
assert.ok(!/[\u4e00-\u9fff]/.test(csvEn), 'EN archive CSV must have zero CJK');

const mdZh = exportArchiveToMarkdown(archEntries, liveSet, 'zh');
const mdEn = exportArchiveToMarkdown(archEntries, liveSet, 'en');
assert.ok(mdZh.includes('已投递岗位 JD 存档') && mdZh.includes('官网已下架'));
assert.ok(mdEn.includes('Applied Job Archive') && mdEn.includes('Closed (Preserved Locally)'));
assert.ok(!/[\u4e00-\u9fff]/.test(mdEn), 'EN archive Markdown must have zero CJK');

const aiPromptZh = formatSingleJobForAiPrep(archiveMap[sampleJob.id], 'zh');
const aiPromptEn = formatSingleJobForAiPrep(archiveMap[sampleJob.id], 'en');
assert.ok(aiPromptZh.includes('面试通知') && aiPromptZh.includes('Referred by alumni'));
assert.ok(aiPromptEn.includes('upcoming interview') && !/[\u4e00-\u9fff]/.test(aiPromptEn));

console.log(
  `ALL FRONTEND LOGIC TESTS PASSED (${jobs.length} total jobs, ${scopedConsulting.length} consulting-only scoped, ${parsed.skills.length} resume skills, archive vault verified, 0 CJK leaks in EN mode).`
);
