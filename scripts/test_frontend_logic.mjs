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

console.log(
  `ALL FRONTEND LOGIC TESTS PASSED (${jobs.length} total jobs, ${scopedConsulting.length} consulting-only scoped, ${parsed.skills.length} resume skills, 0 CJK leaks in EN mode).`
);
