import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_PROFILE,
  computeDynamicRisks,
  filterAndSortJobs,
  scoreJob,
} from '../web/matcher.js';
import { extractResumeProfile } from '../web/resume-parser.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const jobsPath = path.join(__dirname, '..', 'web', 'data', 'jobs.json');
const feed = JSON.parse(fs.readFileSync(jobsPath, 'utf-8'));
const jobs = feed.jobs;

assert.ok(jobs.length >= 20, `Expected >=20 jobs, got ${jobs.length}`);

// 1. Test client-side resume extractor
const sampleResume = `
Bachelor of Business Administration (Finance), Expected Graduation: May 2028
Skills: Python (Pandas), SQL, Excel VBA, Bloomberg, DCF Valuation, Financial Modeling, AI Workflow (Claude / ChatGPT), English fluent.
Experience: Management Consulting Intern (Strategy & GTM), Equity Research Intern.
`;
const parsed = extractResumeProfile(sampleResume);
assert.equal(parsed.inferredGradYear, 2028);
assert.equal(parsed.inferredDegree, 'undergrad');
assert.ok(parsed.skills.includes('Python'));
assert.ok(parsed.skills.includes('DCF'));
assert.ok(parsed.skills.includes('Bloomberg'));
assert.ok(parsed.skills.includes('AI Workflow'));

// 2. Test dynamic risk detection for HK NOL + non-Cantonese + mid GPA persona
const personaNol = {
  ...DEFAULT_PROFILE,
  gradYear: 2028,
  cantonese: 'basic',
  gpaBand: 'mid',
  visaStatus: 'hk_nol',
};

const scbPrJob = jobs.find((j) => j.visa_policy === 'local_pr_required');
if (scbPrJob) {
  const risks = computeDynamicRisks(scbPrJob, personaNol, '2026-12-26');
  assert.ok(
    risks.some((r) => r.includes('NOL') || r.includes('永久')),
    'Should warn HK NOL student when job requires permanent right to work'
  );
}

const cantoneseJob = {
  ...jobs[0],
  cantonese_requirement: 'required',
  gpa_threshold: 3.5,
  eligible_grad_years: [2027],
  risk_flags: [],
};
const dynRisks = computeDynamicRisks(cantoneseJob, personaNol, '2026-12-26');
assert.ok(dynRisks.some((r) => r.includes('粤语')), 'Should flag Cantonese requirement');
assert.ok(dynRisks.some((r) => r.includes('GPA')), 'Should flag GPA >= 3.5');
assert.ok(dynRisks.some((r) => r.includes('毕业年份')), 'Should flag grad year mismatch');

// 3. Test scoring & filtering with resume vs without resume
const scored = scoreJob(jobs[0], personaNol, parsed, '2026-12-26');
assert.ok(scored.score >= 15 && scored.score <= 99, `Score out of range: ${scored.score}`);
assert.ok(scored.stars >= 1 && scored.stars <= 5);

const userState = { [jobs[0].id]: { status: 'dropped', notes: 'skip' } };
const pending = filterAndSortJobs(jobs, { activeTab: 'pending' }, personaNol, parsed, userState, '2026-12-26');
assert.ok(!pending.some((j) => j.id === jobs[0].id), 'Dropped job must not appear in pending tab');

const dropped = filterAndSortJobs(jobs, { activeTab: 'dropped' }, personaNol, parsed, userState, '2026-12-26');
assert.equal(dropped.length, 1);

console.log(`ALL FRONTEND LOGIC TESTS PASSED (${jobs.length} jobs scored, ${parsed.skills.length} resume skills extracted).`);
