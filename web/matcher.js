/**
 * Pure client-side matching & dynamic risk engine for JobRadar HK/GC.
 * Zero backend calls — also directly unit-testable under Node.js.
 */

export const ALL_TRACKS = [
  '管理与战略咨询',
  '投行与资本市场',
  '买方投研与一级市场',
  '科技/AI战略与商分',
  '跨国企业管培/商分/财务',
];

export const ALL_LEVELS = [
  { key: 'intern_summer', label: '暑期实习 (Summer)' },
  { key: 'intern_daily', label: '日常/Off-cycle 实习' },
  { key: 'grad', label: '应届全职 (Grad)' },
  { key: 'junior', label: '社招 Junior (1-3年)', note: '扩展中' },
  { key: 'senior', label: '社招 Senior (3年+)', note: '扩展中' },
];

export const ALL_LOCATIONS = [
  '香港',
  '深圳',
  '上海',
  '北京',
  '新加坡/APAC',
  '远程',
];

export const DEFAULT_PROFILE = {
  schoolTier: 'hk_top3',
  degree: 'undergrad',
  gradYear: 2028,
  levels: ['intern_summer', 'intern_daily', 'grad'],
  tracks: [...ALL_TRACKS],
  locations: ['香港', '深圳', '上海', '北京'],
  cantonese: 'basic',
  gpaBand: 'mid',
  visaStatus: 'hk_nol',
};

export function parseDate(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const m = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function daysUntil(deadlineDateStr, todayStr) {
  const d = parseDate(deadlineDateStr);
  const t = parseDate(todayStr);
  if (!d || !t) return null;
  return Math.round((d - t) / (1000 * 60 * 60 * 24));
}

export function isRecentWeek(firstSeenStr, todayStr) {
  const d = parseDate(firstSeenStr);
  const t = parseDate(todayStr);
  if (!d || !t) return false;
  const diff = Math.round((t - d) / (1000 * 60 * 60 * 24));
  return diff >= 0 && diff <= 7;
}

export function computeDynamicRisks(job, profile, todayStr) {
  const risks = [...(Array.isArray(job.risk_flags) ? job.risk_flags : [])];
  const pushUnique = (msg) => {
    if (!risks.some((r) => r.includes(msg.slice(0, 10)))) {
      risks.push(msg);
    }
  };

  // 1. Deadline urgency
  const days = daysUntil(job.deadline_date, todayStr);
  if (days !== null && days >= 0 && days <= 7) {
    pushUnique(`🔥 紧急：距离截止仅剩 ${days === 0 ? '今天' : days + ' 天'}（${job.deadline_date}）`);
  }

  // 2. Graduation year mismatch
  const eligYears = Array.isArray(job.eligible_grad_years) ? job.eligible_grad_years : [];
  if (
    eligYears.length > 0 &&
    profile.gradYear &&
    profile.gradYear !== 'working' &&
    !eligYears.includes(Number(profile.gradYear))
  ) {
    pushUnique(`⚠️ 毕业年份边缘匹配（岗位面向 ${eligYears.join('/')} 届）`);
  }

  // 3. Degree check
  const degs = Array.isArray(job.degree_levels) ? job.degree_levels : [];
  if (degs.length > 0 && profile.degree && !degs.includes(profile.degree)) {
    const label = degs.includes('master') && !degs.includes('undergrad') ? '硕士/MBA' : degs.join('/');
    pushUnique(`⚠️ 学历偏好提醒（岗位偏好 ${label}）`);
  }

  // 4. Cantonese check
  if (job.cantonese_requirement === 'required' && profile.cantonese !== 'fluent') {
    pushUnique('⚠️ 岗位要求粤语流利');
  }

  // 5. GPA check
  if (typeof job.gpa_threshold === 'number' && job.gpa_threshold >= 3.5) {
    if (profile.gpaBand === 'mid') {
      pushUnique(`⚠️ 标明 GPA ≥ ${job.gpa_threshold.toFixed(1)}（建议用专业 GPA 或强实习冲刺）`);
    } else if (profile.gpaBand === 'low') {
      pushUnique(`⚠️ 标明 GPA ≥ ${job.gpa_threshold.toFixed(1)}（存在硬筛风险）`);
    }
  }

  // 6. HK Visa / NOL check
  if (job.visa_policy === 'local_pr_required' && profile.visaStatus === 'hk_nol') {
    pushUnique('⚠️ JD 标注需香港永久工作权（非本地生请核实是否接受 NOL）');
  } else if (job.visa_policy === 'cn_citizen_or_permit' && profile.visaStatus === 'hk_local_only') {
    pushUnique('⚠️ 岗位位于内地，需确认内地工作许可/回乡证口径');
  }

  return risks;
}

export function scoreJob(job, profile = DEFAULT_PROFILE, resumeData = null, todayStr = '2026-12-26') {
  let score = 0;
  const reasons = [];

  // 1. Track alignment (30 pts)
  const selectedTracks = Array.isArray(profile.tracks) ? profile.tracks : [];
  if (selectedTracks.length === 0 || selectedTracks.includes(job.track)) {
    score += 30;
    reasons.push('✓ 赛道匹配');
  } else {
    score += 6;
  }

  // 2. Level & Graduation Year eligibility (25 pts)
  const selectedLevels = Array.isArray(profile.levels) ? profile.levels : [];
  const levelHit = selectedLevels.length === 0 || selectedLevels.includes(job.level);
  const eligYears = Array.isArray(job.eligible_grad_years) ? job.eligible_grad_years : [];
  const gradHit =
    eligYears.length === 0 ||
    profile.gradYear === 'working' ||
    eligYears.includes(Number(profile.gradYear));

  if (levelHit && gradHit) {
    score += 25;
    if (profile.gradYear && profile.gradYear !== 'working') {
      reasons.push(`✓ ${profile.gradYear}届匹配`);
    }
  } else if (levelHit) {
    score += 13;
  } else if (gradHit) {
    score += 10;
  } else {
    score += 4;
  }

  // 3. Location fit (15 pts)
  const selectedLocs = Array.isArray(profile.locations) ? profile.locations : [];
  const jobLocs = Array.isArray(job.locations) && job.locations.length ? job.locations : [job.location];
  const locHit =
    selectedLocs.length === 0 ||
    jobLocs.some((loc) => selectedLocs.includes(loc)) ||
    (selectedLocs.includes('远程') && job.work_mode === '远程');
  if (locHit) {
    score += 15;
    reasons.push(`✓ 地点契合`);
  } else {
    score += 3;
  }

  // 4. Resume skill overlap OR profile baseline (20 pts)
  const jobSkills = Array.isArray(job.skills_required) ? job.skills_required : [];
  let matchedSkills = [];
  if (resumeData && Array.isArray(resumeData.skills) && resumeData.skills.length > 0) {
    const userSkillSet = new Set(resumeData.skills.map((s) => s.toLowerCase()));
    matchedSkills = jobSkills.filter((sk) => userSkillSet.has(sk.toLowerCase()));
    const ratio = jobSkills.length > 0 ? matchedSkills.length / jobSkills.length : 0.5;
    score += Math.round(8 + ratio * 12);
    if (matchedSkills.length > 0) {
      reasons.push(`✓ 简历命中: ${matchedSkills.slice(0, 3).join(' / ')}`);
    }
  } else {
    // Baseline score from school tier & quality
    const tierBonus = ['hk_top3', 'overseas_top50', 'c9_985'].includes(profile.schoolTier) ? 16 : 13;
    score += tierBonus;
  }

  // 5. Friction / Language / GPA / Visa (10 pts)
  let friction = 10;
  if (job.cantonese_requirement === 'required' && profile.cantonese !== 'fluent') friction -= 5;
  if (typeof job.gpa_threshold === 'number' && job.gpa_threshold >= 3.5 && profile.gpaBand === 'low') friction -= 4;
  if (job.visa_policy === 'local_pr_required' && profile.visaStatus === 'hk_nol') friction -= 3;
  score += Math.max(0, friction);

  score = Math.max(15, Math.min(99, Math.round(score)));
  const stars = score >= 88 ? 5 : score >= 76 ? 4 : score >= 62 ? 3 : score >= 48 ? 2 : 1;
  const dynamicRisks = computeDynamicRisks(job, profile, todayStr);

  return {
    score,
    stars,
    reasons,
    matchedSkills,
    dynamicRisks,
  };
}

export function filterAndSortJobs(jobs, filters, profile, resumeData, userState, todayStr) {
  const {
    activeTab = 'pending',
    track = '',
    location = '',
    level = '',
    onlyProfileMatch = false,
    query = '',
  } = filters || {};
  const q = (query || '').trim().toLowerCase();

  const enriched = jobs.map((job) => {
    const st = (userState && userState[job.id] && userState[job.id].status) || 'new';
    const notes = (userState && userState[job.id] && userState[job.id].notes) || '';
    const match = scoreJob(job, profile, resumeData, todayStr);
    return { ...job, _status: st, _notes: notes, _match: match };
  });

  const filtered = enriched.filter((job) => {
    const st = job._status;
    const days = daysUntil(job.deadline_date, todayStr);
    const isUrgent = ['new', 'starred'].includes(st) && days !== null && days >= 0 && days <= 14;

    if (activeTab === 'pending' && !['new', 'starred'].includes(st)) return false;
    if (activeTab === 'week_new' && (!['new', 'starred'].includes(st) || !isRecentWeek(job.first_seen, todayStr))) return false;
    if (activeTab === 'urgent' && !isUrgent) return false;
    if (['starred', 'applied', 'in_progress', 'dropped'].includes(activeTab) && st !== activeTab) return false;

    if (track && job.track !== track) return false;
    if (level && job.level !== level) return false;
    if (location) {
      const locs = Array.isArray(job.locations) ? job.locations : [job.location];
      if (!locs.includes(location) && !(job.location || '').includes(location)) return false;
    }

    if (onlyProfileMatch && job._match.score < 65) return false;

    if (q) {
      const hay = [
        job.company,
        job.role_title,
        job.track,
        job.location,
        job.summary_what_you_do,
        job.requirements_detail,
        (job.skills_required || []).join(' '),
        job._notes,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    // 1) Profile match score bucket (high priority) combined with urgent deadline
    const da = daysUntil(a.deadline_date, todayStr);
    const db = daysUntil(b.deadline_date, todayStr);
    const aUrgent = da !== null && da >= 0 && da <= 14;
    const bUrgent = db !== null && db >= 0 && db <= 14;
    if (aUrgent !== bUrgent) return aUrgent ? -1 : 1;
    if (aUrgent && bUrgent && da !== db) return da - db;
    if (b._match.score !== a._match.score) return b._match.score - a._match.score;
    return String(b.first_seen || '').localeCompare(String(a.first_seen || ''));
  });

  return filtered;
}
