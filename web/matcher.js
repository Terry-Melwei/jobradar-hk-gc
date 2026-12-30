/**
 * Pure client-side matching, profile-scoping & dynamic risk engine for JobRadar HK/GC.
 * Zero backend calls — supports both 'zh' and 'en' and is unit-testable under Node.js.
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

export function getProfileScopedJobs(jobs, profile = DEFAULT_PROFILE) {
  if (!Array.isArray(jobs)) return [];
  const p = profile || DEFAULT_PROFILE;
  const selectedTracks = Array.isArray(p.tracks) ? p.tracks : [];
  const selectedLevels = Array.isArray(p.levels) ? p.levels : [];
  const selectedLocs = Array.isArray(p.locations) ? p.locations : [];

  return jobs.filter((job) => {
    if (selectedTracks.length > 0 && !selectedTracks.includes(job.track)) {
      return false;
    }
    if (selectedLevels.length > 0 && !selectedLevels.includes(job.level)) {
      return false;
    }
    if (selectedLocs.length > 0) {
      const jobLocs =
        Array.isArray(job.locations) && job.locations.length ? job.locations : [job.location];
      const locHit =
        jobLocs.some((loc) => selectedLocs.includes(loc)) ||
        (selectedLocs.includes('远程') && job.work_mode === '远程');
      if (!locHit) return false;
    }
    return true;
  });
}

export function countLocationCandidates(jobs, profile = DEFAULT_PROFILE, targetLocation = '新加坡/APAC') {
  if (!Array.isArray(jobs)) return 0;
  const p = profile || DEFAULT_PROFILE;
  const selectedTracks = Array.isArray(p.tracks) ? p.tracks : [];
  const selectedLevels = Array.isArray(p.levels) ? p.levels : [];

  return jobs.filter((job) => {
    if (selectedTracks.length > 0 && !selectedTracks.includes(job.track)) return false;
    if (selectedLevels.length > 0 && !selectedLevels.includes(job.level)) return false;
    const jobLocs = Array.isArray(job.locations) && job.locations.length ? job.locations : [job.location];
    if (targetLocation === '远程') {
      return jobLocs.includes('远程') || job.work_mode === '远程';
    }
    return jobLocs.includes(targetLocation);
  }).length;
}

function cleanRiskLabel(raw) {
  return String(raw || '')
    .replace(/^[⚠️🔥❗\s]+/, '')
    .trim();
}

export function computeDynamicRisks(job, profile = DEFAULT_PROFILE, todayStr = '2026-12-26', lang = 'zh') {
  const isEn = lang === 'en';
  const mismatches = [];
  const pushUnique = (msg) => {
    const clean = cleanRiskLabel(msg);
    if (!clean) return;
    const key = clean.slice(0, 10).toLowerCase();
    if (!mismatches.some((r) => r.toLowerCase().includes(key))) {
      mismatches.push(clean);
    }
  };

  // 1. Graduation year mismatch
  const eligYears = Array.isArray(job.eligible_grad_years) ? job.eligible_grad_years : [];
  if (
    eligYears.length > 0 &&
    profile.gradYear &&
    profile.gradYear !== 'working' &&
    !eligYears.includes(Number(profile.gradYear))
  ) {
    pushUnique(
      isEn
        ? `Targets Class of ${eligYears.join('/')}`
        : `毕业年份偏好 ${eligYears.join('/')} 届`
    );
  }

  // 2. Degree mismatch
  const degs = Array.isArray(job.degree_levels) ? job.degree_levels : [];
  if (degs.length > 0 && profile.degree && !degs.includes(profile.degree)) {
    const labelZh = degs.includes('master') && !degs.includes('undergrad') ? '硕士/MBA' : degs.join('/');
    const labelEn = degs.includes('master') && !degs.includes('undergrad') ? "Master's / MBA" : degs.join('/');
    pushUnique(isEn ? `Prefers ${labelEn}` : `学历偏好 ${labelZh}`);
  }

  // 3. Cantonese mismatch
  if (job.cantonese_requirement === 'required' && profile.cantonese !== 'fluent') {
    pushUnique(isEn ? 'Fluent Cantonese Required' : '要求粤语流利');
  }

  // 4. GPA mismatch
  if (typeof job.gpa_threshold === 'number' && job.gpa_threshold >= 3.5) {
    if (profile.gpaBand === 'mid') {
      pushUnique(
        isEn
          ? `GPA ≥ ${job.gpa_threshold.toFixed(1)} Stated (Stretch)`
          : `标明 GPA ≥ ${job.gpa_threshold.toFixed(1)}（可用专业GPA/实习冲刺）`
      );
    } else if (profile.gpaBand === 'low') {
      pushUnique(
        isEn
          ? `GPA ≥ ${job.gpa_threshold.toFixed(1)} Cutoff Risk`
          : `标明 GPA ≥ ${job.gpa_threshold.toFixed(1)}（硬筛风险）`
      );
    }
  }

  // 5. Visa / HK NOL mismatch
  if (job.visa_policy === 'local_pr_required' && profile.visaStatus === 'hk_nol') {
    pushUnique(
      isEn
        ? 'Verify HK NOL / Local Work Right Required'
        : '需核实是否接受 HK NOL（JD 标明需本地永久工作权）'
    );
  } else if (job.visa_policy === 'cn_citizen_or_permit' && profile.visaStatus === 'hk_local_only') {
    pushUnique(
      isEn ? 'Mainland China Work Permit Required' : '岗位位于内地，需确认内地工作许可'
    );
  }

  // 6. Add at most 1 concise static job warning in ZH mode (skip Chinese static strings in EN mode)
  if (!isEn) {
    const staticFlags = Array.isArray(job.risk_flags) ? job.risk_flags : [];
    for (const rf of staticFlags) {
      if (mismatches.length >= 3) break;
      const cleaned = cleanRiskLabel(rf);
      if (!cleaned) continue;
      if (/官方\s*ATS\s*滚动审核|滚动招满即止，建议尽早/.test(cleaned)) continue;
      if (/粤语|GPA|毕业|永久|NOL|截止/.test(cleaned) && mismatches.length > 0) continue;
      pushUnique(cleaned.length > 42 ? cleaned.slice(0, 42) + '…' : cleaned);
    }
  } else if (job.visa_policy === 'verify_nol' && profile.visaStatus === 'hk_nol' && mismatches.length < 3) {
    pushUnique('Confirm HK NOL on Portal');
  }

  return mismatches;
}

export function scoreJob(
  job,
  profile = DEFAULT_PROFILE,
  resumeData = null,
  todayStr = '2026-12-26',
  lang = 'zh'
) {
  const isEn = lang === 'en';
  let score = 0;
  const matchedItems = [];
  const hasResume = Boolean(resumeData && Array.isArray(resumeData.skills) && resumeData.skills.length > 0);

  // 1. Track alignment (30 pts — no redundant pill since active filter already scopes track)
  const selectedTracks = Array.isArray(profile.tracks) ? profile.tracks : [];
  if (selectedTracks.length === 0 || selectedTracks.includes(job.track)) {
    score += 30;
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
    if (eligYears.length > 0 && profile.gradYear && profile.gradYear !== 'working') {
      matchedItems.push(isEn ? `Class of ${profile.gradYear}` : `${profile.gradYear}届对口`);
    }
  } else if (levelHit) {
    score += 13;
  } else if (gradHit) {
    score += 10;
  } else {
    score += 4;
  }

  // 3. Location fit (15 pts — no redundant pill since active filter already scopes location)
  const selectedLocs = Array.isArray(profile.locations) ? profile.locations : [];
  const jobLocs = Array.isArray(job.locations) && job.locations.length ? job.locations : [job.location];
  const locHit =
    selectedLocs.length === 0 ||
    jobLocs.some((loc) => selectedLocs.includes(loc)) ||
    (selectedLocs.includes('远程') && job.work_mode === '远程');
  if (locHit) {
    score += 15;
  } else {
    score += 3;
  }

  // 4. Resume skill overlap OR profile baseline (20 pts)
  const jobSkills = Array.isArray(job.skills_required) ? job.skills_required : [];
  let matchedSkills = [];
  if (hasResume) {
    const userSkillSet = new Set(resumeData.skills.map((s) => s.toLowerCase()));
    matchedSkills = jobSkills.filter((sk) => userSkillSet.has(sk.toLowerCase()));
    const ratio = jobSkills.length > 0 ? matchedSkills.length / jobSkills.length : 0.5;
    score += Math.round(8 + ratio * 12);
    if (matchedSkills.length > 0) {
      matchedItems.push(
        isEn
          ? `Skills: ${matchedSkills.slice(0, 3).join(' / ')}`
          : `简历命中: ${matchedSkills.slice(0, 3).join(' / ')}`
      );
    }
  } else {
    const tierBonus = ['hk_top3', 'overseas_top50', 'c9_985'].includes(profile.schoolTier) ? 16 : 13;
    score += tierBonus;
  }

  // 5. Friction / Language / GPA / Visa (10 pts)
  let friction = 10;
  if (job.cantonese_requirement === 'required' && profile.cantonese !== 'fluent') friction -= 5;
  if (typeof job.gpa_threshold === 'number' && job.gpa_threshold >= 3.5 && profile.gpaBand === 'low') friction -= 4;
  if (job.visa_policy === 'local_pr_required' && profile.visaStatus === 'hk_nol') friction -= 3;
  if (job.visa_policy === 'open_or_nol_ok' && profile.visaStatus === 'hk_nol') {
    matchedItems.push(isEn ? 'HK NOL Friendly' : '支持 HK NOL');
  }
  if (profile.cantonese === 'fluent' && ['required', 'preferred'].includes(job.cantonese_requirement)) {
    matchedItems.push(isEn ? 'Cantonese Plus' : '粤语加分');
  }
  score += Math.max(0, friction);

  score = Math.max(15, Math.min(99, Math.round(score)));
  const stars = score >= 88 ? 5 : score >= 76 ? 4 : score >= 62 ? 3 : score >= 48 ? 2 : 1;
  const mismatchItems = computeDynamicRisks(job, profile, todayStr, lang);

  let eligibilityTier = 'strong';
  let eligibilityLabel = isEn ? 'Strong Fit' : '高度符合';
  if (mismatchItems.length === 1) {
    eligibilityTier = 'caution';
    eligibilityLabel = isEn ? '1 Eligibility Flag' : '1项门槛提示';
  } else if (mismatchItems.length >= 2) {
    eligibilityTier = 'stretch';
    eligibilityLabel = isEn ? `${mismatchItems.length} Flags · Stretch` : `冲刺项 (${mismatchItems.length}项提示)`;
  }

  return {
    score,
    stars,
    hasResume,
    eligibilityTier,
    eligibilityLabel,
    reasons: matchedItems,
    matchedItems,
    mismatchItems,
    matchedSkills,
    dynamicRisks: mismatchItems,
  };
}

export function filterAndSortJobs(
  jobs,
  filters,
  profile,
  resumeData,
  userState,
  todayStr,
  lang = 'zh'
) {
  const {
    activeTab = 'pending',
    track = '',
    location = '',
    level = '',
    onlyProfileMatch = false,
    onlyStrongFit = false,
    sinceDate = '',
    sortBy = 'recommended',
    ignoreProfileScope = false,
    query = '',
  } = filters || {};
  const q = (query || '').trim().toLowerCase();

  const scoped = ignoreProfileScope ? jobs : getProfileScopedJobs(jobs, profile);

  const enriched = scoped.map((job) => {
    const st = (userState && userState[job.id] && userState[job.id].status) || 'new';
    const notes = (userState && userState[job.id] && userState[job.id].notes) || '';
    const match = scoreJob(job, profile, resumeData, todayStr, lang);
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

    if (sinceDate && String(job.first_seen || '') <= sinceDate) return false;

    if (track && job.track !== track) return false;
    if (level && job.level !== level) return false;
    if (location) {
      const locs = Array.isArray(job.locations) ? job.locations : [job.location];
      if (!locs.includes(location) && !(job.location || '').includes(location)) return false;
    }

    if (onlyStrongFit || onlyProfileMatch) {
      if (job._match.hasResume) {
        if (job._match.score < 70) return false;
      } else if (job._match.eligibilityTier !== 'strong') {
        return false;
      }
    }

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
    const da = daysUntil(a.deadline_date, todayStr);
    const db = daysUntil(b.deadline_date, todayStr);

    if (sortBy === 'deadline') {
      const aHas = da !== null && da >= 0;
      const bHas = db !== null && db >= 0;
      if (aHas !== bHas) return aHas ? -1 : 1;
      if (aHas && bHas && da !== db) return da - db;
      return b._match.score - a._match.score;
    }
    if (sortBy === 'newest') {
      const cmp = String(b.first_seen || '').localeCompare(String(a.first_seen || ''));
      if (cmp !== 0) return cmp;
      return b._match.score - a._match.score;
    }
    if (sortBy === 'match') {
      if (b._match.score !== a._match.score) return b._match.score - a._match.score;
      if (a._match.mismatchItems.length !== b._match.mismatchItems.length) {
        return a._match.mismatchItems.length - b._match.mismatchItems.length;
      }
      return String(b.first_seen || '').localeCompare(String(a.first_seen || ''));
    }

    // Default: 'recommended'
    const aUrgent = da !== null && da >= 0 && da <= 14;
    const bUrgent = db !== null && db >= 0 && db <= 14;
    if (aUrgent !== bUrgent) return aUrgent ? -1 : 1;
    if (aUrgent && bUrgent && da !== db) return da - db;
    if (b._match.score !== a._match.score) return b._match.score - a._match.score;
    return String(b.first_seen || '').localeCompare(String(a.first_seen || ''));
  });

  return filtered;
}
