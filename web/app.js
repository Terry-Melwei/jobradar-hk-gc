import {
  ALL_LEVELS,
  ALL_LOCATIONS,
  ALL_TRACKS,
  DEFAULT_PROFILE,
  daysUntil,
  filterAndSortJobs,
  getProfileScopedJobs,
} from './matcher.js';
import { extractResumeProfile, parseResumeFile } from './resume-parser.js';
import { getPresets, loadByokConfig, runByokDiagnosis, saveByokConfig } from './byok.js';
import { maybeStartTourOnFirstVisit, startTour } from './tour.js';

const REPO_SLUG = 'Terry-Melwei/jobradar-hk-gc';

const STORAGE_KEYS = {
  profile: 'jobradar_profile_v3',
  userState: 'jobradar_user_state_v2',
  resume: 'jobradar_resume_v2',
};

const ACTIVE_STATUS_LABELS = {
  starred: '⭐ 重点待投',
  applied: '✅ 已申请',
  in_progress: '🎯 笔面试中',
  dropped: '❌ 已放弃',
};

const TABS = [
  { key: 'pending', label: '待处理' },
  { key: 'urgent', label: '14天内截止' },
  { key: 'starred', label: '重点待投' },
  { key: 'applied', label: '已申请' },
  { key: 'in_progress', label: '笔面试中' },
  { key: 'dropped', label: '已放弃' },
  { key: 'all', label: '全部' },
];

const state = {
  feed: null,
  profile: loadJson(STORAGE_KEYS.profile, DEFAULT_PROFILE),
  userState: loadJson(STORAGE_KEYS.userState, {}),
  resumeData: loadJson(STORAGE_KEYS.resume, null),
  activeMode: 'wizard',
  activeTab: 'pending',
  expandedIds: new Set(),
  onlyProfileMatch: false,
  byokJobId: null,
  toastTimer: null,
  undoAction: null,
};

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return structuredClone(fallback);
    const parsed = JSON.parse(raw);
    return typeof fallback === 'object' && fallback !== null && !Array.isArray(fallback)
      ? { ...structuredClone(fallback), ...parsed }
      : parsed;
  } catch (_) {
    return structuredClone(fallback);
  }
}

function saveJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (_) {}
}

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeUrl(url) {
  if (!url || typeof url !== 'string') return '';
  const t = url.trim();
  return /^https?:\/\//i.test(t) ? t : '';
}

function nowHktDate() {
  const now = new Date();
  return new Date(now.getTime() + (8 * 60 + now.getTimezoneOffset()) * 60000);
}

function todayHktStr() {
  const hkt = nowHktDate();
  const y = hkt.getFullYear();
  const m = String(hkt.getMonth() + 1).padStart(2, '0');
  const d = String(hkt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function computeNextUpdateHktStr() {
  const hkt = nowHktDate();
  const next = new Date(hkt.getTime());
  if (hkt.getHours() >= 8) {
    next.setDate(next.getDate() + 1);
  }
  const y = next.getFullYear();
  const m = String(next.getMonth() + 1).padStart(2, '0');
  const d = String(next.getDate()).padStart(2, '0');
  return `${y}-${m}-${d} 08:00 HKT`;
}

function githubIssueUrl(template, params) {
  const base = `https://github.com/${REPO_SLUG}/issues/new`;
  const qs = new URLSearchParams({ template, ...params });
  return `${base}?${qs.toString()}`;
}

function trackEvent(name, props) {
  try {
    if (window.umami && typeof window.umami.track === 'function') {
      if (props) window.umami.track(name, props);
      else window.umami.track(name);
    }
  } catch (_) {}
}

function showToast(text, undoFn = null) {
  const toast = document.getElementById('toast');
  const toastText = document.getElementById('toastText');
  const undoBtn = document.getElementById('toastUndo');
  toastText.textContent = text;
  state.undoAction = undoFn;
  undoBtn.style.display = undoFn ? 'inline-block' : 'none';
  toast.classList.add('show');
  if (state.toastTimer) clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => toast.classList.remove('show'), 4200);
}

function pulseLiveScope() {
  const pill = document.getElementById('liveScopePill');
  if (!pill) return;
  pill.classList.remove('pulse');
  void pill.offsetWidth;
  pill.classList.add('pulse');
  setTimeout(() => pill.classList.remove('pulse'), 280);
}

function updateJobUserState(jobId, patch, toastLabel, prevStatus = null) {
  const prev = state.userState[jobId] || { status: 'new', notes: '' };
  state.userState[jobId] = {
    ...prev,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  saveJson(STORAGE_KEYS.userState, state.userState);
  renderDashboard();

  const undoFn =
    prevStatus && patch.status && prevStatus !== patch.status
      ? () =>
          updateJobUserState(
            jobId,
            { status: prevStatus },
            `已撤销，恢复为 ${ACTIVE_STATUS_LABELS[prevStatus] || '待处理'}`
          )
      : null;
  showToast(toastLabel, undoFn);
}

function renderScheduleStrip() {
  const strip = document.getElementById('scheduleStrip');
  const total = state.feed?.jobs?.length ?? 0;
  const genAt = state.feed?.generated_at ? state.feed.generated_at.replace('T', ' ').slice(0, 16) + ' HKT' : '-';
  const nextAt = computeNextUpdateHktStr();

  strip.innerHTML = `
    <span><span class="schedule-dot"></span>当前在招岗位：<strong>${total}</strong> 个</span>
    <span>更新周期：<strong>每日 08:00 (HKT)</strong> 自动巡检官网</span>
    <span>上次更新：<strong>${escapeHtml(genAt)}</strong></span>
    <span>下次预计更新：<strong>${escapeHtml(nextAt)}</strong></span>
  `;

  document.getElementById('submitJobBtn').href = githubIssueUrl('new-job.yml', {
    title: '[新岗位推荐] 公司名 - 岗位名称',
  });
  document.getElementById('githubRepoBtn').href = `https://github.com/${REPO_SLUG}`;
  document.getElementById('skillBtn').href = `https://github.com/${REPO_SLUG}/tree/main/skill/job-radar-hk-gc`;
}

function renderProfilePanel() {
  const p = state.profile;
  document.getElementById('schoolTier').value = p.schoolTier;
  document.getElementById('degreeLevel').value = p.degree;
  document.getElementById('gradYear').value = String(p.gradYear);
  document.getElementById('cantoneseLevel').value = p.cantonese;
  document.getElementById('gpaBand').value = p.gpaBand;
  document.getElementById('visaStatus').value = p.visaStatus;

  const levelWrap = document.getElementById('levelChips');
  levelWrap.innerHTML = ALL_LEVELS.map((lv) => {
    const sel = p.levels.includes(lv.key) ? 'selected' : '';
    const note = lv.note ? `<span class="chip-note">(${lv.note})</span>` : '';
    return `<button type="button" class="chip ${sel}" data-chip-group="levels" data-val="${lv.key}">${lv.label} ${note}</button>`;
  }).join('');

  const trackWrap = document.getElementById('trackChips');
  trackWrap.innerHTML = ALL_TRACKS.map((tr) => {
    const sel = p.tracks.includes(tr) ? 'selected' : '';
    return `<button type="button" class="chip ${sel}" data-chip-group="tracks" data-val="${escapeHtml(tr)}">${escapeHtml(tr)}</button>`;
  }).join('');

  const locWrap = document.getElementById('locationChips');
  locWrap.innerHTML = ALL_LOCATIONS.map((loc) => {
    const sel = p.locations.includes(loc) ? 'selected' : '';
    return `<button type="button" class="chip ${sel}" data-chip-group="locations" data-val="${escapeHtml(loc)}">${escapeHtml(loc)}</button>`;
  }).join('');

  document.querySelectorAll('[data-chip-group]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const grp = btn.dataset.chipGroup;
      const val = btn.dataset.val;
      const arr = [...(state.profile[grp] || [])];
      const idx = arr.indexOf(val);
      if (idx >= 0) arr.splice(idx, 1);
      else arr.push(val);
      state.profile[grp] = arr;
      saveJson(STORAGE_KEYS.profile, state.profile);
      renderProfilePanel();
      renderDashboard(true);
    });
  });

  renderResumeSummary();
}

function applyResumeToProfile(parsed) {
  if (!parsed) return;
  if (parsed.inferredSchoolTier) state.profile.schoolTier = parsed.inferredSchoolTier;
  if (parsed.inferredDegree) state.profile.degree = parsed.inferredDegree;
  if (parsed.inferredGradYear) state.profile.gradYear = parsed.inferredGradYear;
  if (parsed.inferredGpaBand) state.profile.gpaBand = parsed.inferredGpaBand;
  if (parsed.inferredCantonese) state.profile.cantonese = parsed.inferredCantonese;
  if (parsed.inferredTracks?.length) state.profile.tracks = [...parsed.inferredTracks];
  saveJson(STORAGE_KEYS.profile, state.profile);
}

function switchProfileMode(mode) {
  state.activeMode = mode;
  document.querySelectorAll('.mode-tab').forEach((t) => t.classList.toggle('active', t.dataset.mode === mode));
  document.getElementById('wizardPane').classList.toggle('hidden', mode !== 'wizard');
  document.getElementById('resumePane').classList.toggle('hidden', mode !== 'resume');
}

function renderResumeSummary() {
  const box = document.getElementById('resumeSummaryBox');
  const r = state.resumeData;
  if (!r || !r.charCount) {
    box.classList.add('hidden');
    return;
  }
  box.classList.remove('hidden');
  const skillsHtml = r.skills.length
    ? r.skills.map((s) => `<span class="pill-match">✓ ${escapeHtml(s)}</span>`).join('')
    : '<span class="pill-mismatch">暂未命中预设关键词（可继续结合 6 维选项使用）</span>';
  const filledLine =
    r.autoFilledLabels && r.autoFilledLabels.length
      ? `<div style="margin-top:6px;font-size:12.5px;color:var(--navy);">已自动为你勾选并同步至「免简历 · 6 维勾选」：<strong>${escapeHtml(r.autoFilledLabels.join(' · '))}</strong></div>`
      : '';
  box.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
      <strong>已在本地解析简历（${r.charCount} 字，命中 ${r.skills.length} 项核心技能）</strong>
      <div style="display:flex;gap:6px;">
        <button type="button" class="btn btn-sm btn-primary" id="viewSyncedProfileBtn">查看 / 微调已勾选画像 →</button>
        <button type="button" class="btn btn-sm" id="clearResumeBtn">清除本地简历</button>
      </div>
    </div>
    ${filledLine}
    <div class="resume-skills">${skillsHtml}</div>
  `;

  document.getElementById('viewSyncedProfileBtn').addEventListener('click', () => {
    switchProfileMode('wizard');
    showToast('已切换至 6 维画像，简历识别项已为你自动勾好，可随时微调');
  });

  document.getElementById('clearResumeBtn').addEventListener('click', () => {
    state.resumeData = null;
    localStorage.removeItem(STORAGE_KEYS.resume);
    document.getElementById('resumePaste').value = '';
    renderResumeSummary();
    renderDashboard(true);
    showToast('已清除本地浏览器中的简历数据');
  });
}

function renderKpis(scopedJobs, today) {
  let pending = 0,
    urgent = 0,
    starred = 0,
    applied = 0,
    inProgress = 0,
    dropped = 0;

  for (const j of scopedJobs) {
    const st = (state.userState[j.id] && state.userState[j.id].status) || 'new';
    const d = daysUntil(j.deadline_date, today);
    if (['new', 'starred'].includes(st)) {
      pending++;
      if (d !== null && d >= 0 && d <= 14) urgent++;
    }
    if (st === 'starred') starred++;
    if (st === 'applied') applied++;
    if (st === 'in_progress') inProgress++;
    if (st === 'dropped') dropped++;
  }

  const items = [
    { key: 'pending', label: '待处理', value: pending, cls: '' },
    { key: 'urgent', label: '14天内截止', value: urgent, cls: 'kpi-urgent' },
    { key: 'starred', label: '重点待投', value: starred, cls: '' },
    { key: 'applied', label: '已申请', value: applied, cls: 'kpi-applied' },
    { key: 'in_progress', label: '笔面试中', value: inProgress, cls: 'kpi-progress' },
    { key: 'dropped', label: '已放弃', value: dropped, cls: '' },
  ];

  const grid = document.getElementById('kpiGrid');
  grid.innerHTML = items
    .map(
      (it) => `
    <div class="kpi-card ${it.cls} ${state.activeTab === it.key ? 'active' : ''}" data-tab="${it.key}">
      <div class="kpi-label">${it.label}</div>
      <div class="kpi-value">${it.value}</div>
    </div>
  `
    )
    .join('');

  grid.querySelectorAll('.kpi-card').forEach((el) => {
    el.addEventListener('click', () => {
      state.activeTab = el.dataset.tab;
      renderDashboard();
    });
  });
}

function renderTabs() {
  const wrap = document.getElementById('statusTabs');
  wrap.innerHTML = TABS.map(
    (t) =>
      `<button type="button" class="tab ${state.activeTab === t.key ? 'active' : ''}" data-tab="${t.key}">${t.label}</button>`
  ).join('');
  wrap.querySelectorAll('.tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeTab = btn.dataset.tab;
      renderDashboard();
    });
  });
}

function formatMechanism(job, today) {
  const days = daysUntil(job.deadline_date, today);
  if (days !== null) {
    if (days < 0) {
      return { text: `固定截止 · 已过期 (${job.deadline_date})`, urgent: true };
    }
    if (days <= 14) {
      const rem = days === 0 ? '今日截止' : `剩 ${days} 天`;
      return { text: `固定截止 · ${job.deadline_date}（${rem}）`, urgent: true };
    }
    return { text: `固定截止 · ${job.deadline_date}`, urgent: false };
  }
  return { text: '滚动招聘 (Rolling)', urgent: false };
}

function renderJobs(scopedJobs, today) {
  const list = document.getElementById('jobList');
  const countEl = document.getElementById('resultCount');
  const allJobs = state.feed?.jobs || [];

  const filters = {
    activeTab: state.activeTab,
    track: document.getElementById('trackFilter').value,
    location: document.getElementById('locationFilter').value,
    level: document.getElementById('levelFilter').value,
    onlyProfileMatch: state.onlyProfileMatch,
    query: document.getElementById('searchInput').value,
  };

  const jobs = filterAndSortJobs(allJobs, filters, state.profile, state.resumeData, state.userState, today);
  countEl.textContent = `当前显示 ${jobs.length} 个岗位（画像范围内共 ${scopedJobs.length} 个）`;

  if (jobs.length === 0) {
    list.innerHTML = `
      <div class="empty-state">
        <h3>当前条件下暂无岗位</h3>
        <p>你可以在上方增加行业/地点勾选、切换状态标签，或点击「重置条件」恢复全部范围。</p>
      </div>
    `;
    return;
  }

  list.innerHTML = jobs
    .map((job, idx) => {
      const st = job._status;
      const isOpen = state.expandedIds.has(job.id);
      const url = safeUrl(job.apply_url);
      const score = job._match.score;
      const scoreCls = score >= 82 ? 'score-high' : score >= 65 ? 'score-mid' : 'score-low';
      const matchedItems = job._match.matchedItems || [];
      const mismatchItems = job._match.mismatchItems || [];
      const mech = formatMechanism(job, today);

      const statusBadgeHtml =
        st && st !== 'new' && ACTIVE_STATUS_LABELS[st]
          ? `<span class="active-status-tag st-${escapeHtml(st)}">${ACTIVE_STATUS_LABELS[st]}</span>`
          : '';

      const expiredIssueUrl = githubIssueUrl('report-expired.yml', {
        title: `[报错已截止] ${job.company} - ${job.role_title}`,
        job_id: job.id,
        apply_url: job.apply_url,
      });

      const isWorkday = /myworkdayjobs\.com/i.test(url);
      const fallbackUrl = safeUrl(job.fallback_url);
      const workdayHintHtml = isWorkday
        ? `<p style="margin-top:8px;font-size:12px;color:var(--muted);">提示：该岗位使用 Workday 系统，每周六下午（香港时间约 13:00–18:00）常有例行维护导致短暂打不开，非链接失效，稍后刷新即可。${
            fallbackUrl
              ? ` <a href="${escapeHtml(fallbackUrl)}" target="_blank" rel="noopener noreferrer" style="color:var(--blue);">企业官网主入口备用 ↗</a>`
              : ''
          }</p>`
        : '';

      return `
        <article class="job-card status-${escapeHtml(st)}" data-id="${escapeHtml(job.id)}" ${idx === 0 ? 'data-tour="first-card"' : ''}>
          <div class="job-header">
            <div class="job-title-row">
              <span class="company-name">${escapeHtml(job.company)}</span>
              <span class="role-title">${escapeHtml(job.role_title)}</span>
            </div>
            ${statusBadgeHtml}
          </div>

          <!-- Row 1: Objective Facts (Industry, Summer/Daily/Grad, Location, Rolling/Deadline Mechanism) -->
          <div class="facts-row">
            <span class="fact-item"><span class="fact-label">行业</span><span class="fact-val">${escapeHtml(job.track)}</span></span>
            <span class="fact-item"><span class="fact-label">类型</span><span class="fact-val">${escapeHtml(job.internship_type)}</span></span>
            <span class="fact-item"><span class="fact-label">地点</span><span class="fact-val">${escapeHtml(job.location)}${job.work_mode ? ' · ' + escapeHtml(job.work_mode) : ''}</span></span>
            <span class="fact-item"><span class="fact-label">机制</span><span class="${mech.urgent ? 'fact-urgent' : 'fact-val'}">${escapeHtml(mech.text)}</span></span>
          </div>

          <!-- Row 2: Leading Match Score + Matched Items + Mismatch/Gap Items -->
          <div class="match-row">
            <span class="score-badge ${scoreCls}">匹配 ${score}分</span>
            ${matchedItems.map((m) => `<span class="pill-match">✓ ${escapeHtml(m)}</span>`).join('')}
            ${mismatchItems.map((g) => `<span class="pill-mismatch">! ${escapeHtml(g)}</span>`).join('')}
          </div>

          <p class="summary-preview">${escapeHtml(job.summary_what_you_do || '')}</p>

          <div class="action-bar">
            <div class="status-buttons">
              <button type="button" class="status-btn ${st === 'applied' ? 'active-applied' : ''}" data-action="status" data-status="applied">✅ 已申请</button>
              <button type="button" class="status-btn ${st === 'dropped' ? 'active-dropped' : ''}" data-action="status" data-status="dropped">❌ 放弃</button>
              <button type="button" class="status-btn ${st === 'starred' ? 'active-starred' : ''}" data-action="status" data-status="starred">⭐ 重点</button>
              <button type="button" class="status-btn ${st === 'in_progress' ? 'active-in_progress' : ''}" data-action="status" data-status="in_progress">🎯 笔面试中</button>
            </div>
            <div class="utility-buttons">
              ${
                url
                  ? `<a class="btn btn-primary btn-sm" data-action="apply-link" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">直达官网申请 ↗</a>`
                  : ''
              }
              <button type="button" class="btn btn-sm" data-action="share">分享</button>
              <button type="button" class="btn btn-sm" data-action="byok">AI诊断</button>
              <button type="button" class="btn btn-sm" data-action="toggle">${isOpen ? '收起详情 ▴' : '展开详情 ▾'}</button>
            </div>
          </div>

          <div class="details-panel ${isOpen ? 'open' : ''}">
            <div class="detail-box">
              <h4>1. 岗位核心内容</h4>
              <p>${escapeHtml(job.summary_what_you_do || '暂无说明')}</p>
            </div>
            <div class="detail-box">
              <h4>2. 公司与团队速览</h4>
              <p>${escapeHtml(job.company_overview || '暂无说明')}</p>
            </div>
            <div class="detail-box full-span">
              <h4>3. 具体要求与门槛</h4>
              <p>${escapeHtml(job.requirements_detail || '请以官网 JD 为准')}</p>
            </div>
            <div class="detail-box">
              <h4>4. 内推 / Coffee Chat 建议</h4>
              <p>${escapeHtml(job.referral_process || '建议通过 LinkedIn 联系校友了解团队风格。')}</p>
            </div>
            <div class="detail-box">
              <h4>5. 申请步骤与流程</h4>
              <p>${escapeHtml(job.how_to_apply || '点击上方直达官网入口申请。')}</p>
              ${workdayHintHtml}
            </div>
            <div class="detail-box full-span">
              <h4>6. 个人备注（仅保存在本机浏览器）</h4>
              <textarea class="notes-area" data-role="notes" placeholder="记录内推人、OA 截止日、面试进度...">${escapeHtml(job._notes || '')}</textarea>
              <div class="notes-footer">
                <span>首次收录：${escapeHtml(job.first_seen)} ｜ 最近核验：${escapeHtml(job.last_verified)}</span>
                <div style="display:flex;gap:8px;align-items:center;">
                  <a class="btn btn-sm btn-ghost" href="${escapeHtml(expiredIssueUrl)}" target="_blank" rel="noopener noreferrer">报错已截止 ↗</a>
                  <button type="button" class="btn btn-sm" data-action="save-notes">保存备注</button>
                </div>
              </div>
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  attachCardListeners(list, jobs);
}

function attachCardListeners(list, renderedJobs) {
  const byId = new Map(renderedJobs.map((j) => [j.id, j]));

  list.querySelectorAll('.job-card').forEach((card) => {
    const jobId = card.dataset.id;
    const job = byId.get(jobId);

    card.querySelectorAll('[data-action="status"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.status;
        const prev = job._status || 'new';
        const next = prev === target ? 'new' : target;
        trackEvent('job_status_change', { status: next });
        updateJobUserState(
          jobId,
          { status: next },
          `已保存到本机浏览器：${ACTIVE_STATUS_LABELS[next] || '待处理'}`,
          prev
        );
      });
    });

    card.querySelector('[data-action="toggle"]').addEventListener('click', () => {
      if (state.expandedIds.has(jobId)) state.expandedIds.delete(jobId);
      else state.expandedIds.add(jobId);
      renderDashboard();
    });

    const applyLink = card.querySelector('[data-action="apply-link"]');
    if (applyLink) {
      applyLink.addEventListener('click', () => {
        trackEvent('apply_click', {
          company: job.company,
          track: job.track,
          level: job.level,
        });
      });
    }

    card.querySelector('[data-action="share"]').addEventListener('click', async () => {
      trackEvent('share_copy', { company: job.company });
      const shareText = [
        `【真在招】${job.company} — ${job.role_title}`,
        `行业：${job.track}｜类型：${job.internship_type}｜地点：${job.location} (${job.work_mode})`,
        `截止：${job.deadline_date || job.deadline}`,
        `官方直达：${job.apply_url}`,
        `— 来自开源公益「JobRadar HK/GC 求职雷达」`,
      ].join('\n');
      try {
        await navigator.clipboard.writeText(shareText);
        showToast('已复制岗位分享文案，可直接转发给求职搭子');
      } catch (_) {
        window.prompt('请复制下方分享文案：', shareText);
      }
    });

    card.querySelector('[data-action="byok"]').addEventListener('click', () => openByokModal(job));

    const notesArea = card.querySelector('[data-role="notes"]');
    const saveNotes = () => {
      if (notesArea.value !== (job._notes || '')) {
        updateJobUserState(jobId, { notes: notesArea.value }, '已保存个人备注');
      }
    };
    notesArea.addEventListener('blur', saveNotes);
    card.querySelector('[data-action="save-notes"]').addEventListener('click', saveNotes);
  });
}

function openByokModal(job) {
  state.byokJobId = job.id;
  const modal = document.getElementById('byokModal');
  document.getElementById('byokJobTitle').textContent = `${job.company} — ${job.role_title}`;
  const cfg = loadByokConfig();
  document.getElementById('byokPreset').value = cfg.preset || 'deepseek';
  document.getElementById('byokBaseUrl').value = cfg.baseUrl;
  document.getElementById('byokModel').value = cfg.model;
  document.getElementById('byokApiKey').value = cfg.apiKey;
  document.getElementById('byokRemember').checked = Boolean(cfg.rememberLocal);
  document.getElementById('byokOutput').textContent =
    '点击下方「运行 1v1 诊断」后，浏览器将直接向你选择的模型接口请求针对性诊断（本站不经手你的 API Key 或简历）。';
  modal.classList.add('open');
}

function exportBackupJson() {
  const payload = {
    exportedAt: new Date().toISOString(),
    profile: state.profile,
    userState: state.userState,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `jobradar-backup-${todayHktStr()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('已导出本地进度备份 JSON');
}

function exportCsv() {
  const jobs = getProfileScopedJobs(state.feed?.jobs || [], state.profile);
  const header = ['状态', '公司', '岗位', '行业', '类型', '地点', '截止/机制', '直达链接', '个人备注'];
  const csvEsc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = jobs.map((j) => {
    const u = state.userState[j.id] || {};
    return [
      ACTIVE_STATUS_LABELS[u.status] || '待处理',
      j.company,
      j.role_title,
      j.track,
      j.internship_type,
      j.location,
      j.deadline_date || j.deadline,
      j.apply_url,
      u.notes || '',
    ]
      .map(csvEsc)
      .join(',');
  });
  const blob = new Blob(['\ufeff' + [header.map(csvEsc).join(','), ...rows].join('\n')], {
    type: 'text/csv;charset=utf-8',
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `jobradar-tracker-${todayHktStr()}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
  trackEvent('export_csv');
  showToast('已导出 Excel 兼容 CSV 跟踪表');
}

function renderDashboard(animatePulse = false) {
  if (!state.feed) return;
  const today = todayHktStr();
  const allJobs = state.feed.jobs || [];
  const scopedJobs = getProfileScopedJobs(allJobs, state.profile);

  const pill = document.getElementById('liveScopePill');
  pill.textContent = `已实时匹配 ${scopedJobs.length} / ${allJobs.length} 个岗位`;
  if (animatePulse) pulseLiveScope();

  renderScheduleStrip();
  renderKpis(scopedJobs, today);
  renderTabs();
  renderJobs(scopedJobs, today);
}

function bindGlobalEvents() {
  // Onboarding Tour trigger
  document.getElementById('startTourBtn').addEventListener('click', startTour);

  // In-page Contribute Modal
  const contribModal = document.getElementById('contributeModal');
  document.getElementById('openContributeBtn').addEventListener('click', () => contribModal.classList.add('open'));
  document.getElementById('closeContributeBtn').addEventListener('click', () => contribModal.classList.remove('open'));
  contribModal.addEventListener('click', (e) => {
    if (e.target === contribModal) contribModal.classList.remove('open');
  });
  document.getElementById('copyTemplateBtn').addEventListener('click', async () => {
    const tpl = [
      '【JobRadar 岗位补充】',
      '公司名称：',
      '岗位名称：',
      '所属行业：咨询 / 投行 / 买方 / 科技AI商分 / 跨国管培',
      '岗位类型：2027暑期 / 日常实习 / 应届全职',
      '工作地点：香港 / 深圳 / 上海 / 北京 / 新加坡',
      '官网直达链接：https://',
      '截止日期或滚动：',
    ].join('\n');
    try {
      await navigator.clipboard.writeText(tpl);
      showToast('已复制岗位补充模板，可直接发送给维护者或评论区');
      contribModal.classList.remove('open');
    } catch (_) {
      window.prompt('请复制模板：', tpl);
    }
  });

  // Reset profile
  document.getElementById('resetProfileBtn').addEventListener('click', () => {
    state.profile = structuredClone(DEFAULT_PROFILE);
    saveJson(STORAGE_KEYS.profile, state.profile);
    document.getElementById('trackFilter').value = '';
    document.getElementById('locationFilter').value = '';
    document.getElementById('levelFilter').value = '';
    document.getElementById('searchInput').value = '';
    renderProfilePanel();
    renderDashboard(true);
    showToast('已重置全部画像筛选条件');
  });

  // Toast undo
  document.getElementById('toastUndo').addEventListener('click', () => {
    if (state.undoAction) {
      const fn = state.undoAction;
      state.undoAction = null;
      fn();
    }
    document.getElementById('toast').classList.remove('show');
  });

  // Personalization mode switcher
  document.querySelectorAll('.mode-tab').forEach((tab) => {
    tab.addEventListener('click', () => switchProfileMode(tab.dataset.mode));
  });

  // Collapse personalization panel
  const collapseBtn = document.getElementById('toggleProfileBtn');
  const bodyEl = document.getElementById('profileBody');
  collapseBtn.addEventListener('click', () => {
    const hidden = bodyEl.classList.toggle('hidden');
    collapseBtn.textContent = hidden ? '展开 ▾' : '收起 ▴';
  });

  // Profile dropdowns
  const bindSelect = (id, key, isNum = false) => {
    document.getElementById(id).addEventListener('change', (e) => {
      state.profile[key] = isNum && e.target.value !== 'working' ? Number(e.target.value) : e.target.value;
      saveJson(STORAGE_KEYS.profile, state.profile);
      renderDashboard(true);
    });
  };
  bindSelect('schoolTier', 'schoolTier');
  bindSelect('degreeLevel', 'degree');
  bindSelect('gradYear', 'gradYear', true);
  bindSelect('cantoneseLevel', 'cantonese');
  bindSelect('gpaBand', 'gpaBand');
  bindSelect('visaStatus', 'visaStatus');

  // Resume dropzone & file input
  const dropzone = document.getElementById('resumeDropzone');
  const fileInput = document.getElementById('resumeFileInput');
  const handleFile = async (file) => {
    if (!file) return;
    showToast(`正在本地解析 ${file.name}...`);
    try {
      const parsed = await parseResumeFile(file);
      state.resumeData = parsed;
      saveJson(STORAGE_KEYS.resume, parsed);
      applyResumeToProfile(parsed);
      renderProfilePanel();
      renderDashboard(true);
      trackEvent('resume_parsed', { source: 'file', skills_count: parsed.skills.length });
      showToast(`解析完成并已自动勾选 6 维画像（命中 ${parsed.skills.length} 项技能）`);
    } catch (err) {
      showToast('解析提示：' + err.message);
    }
  };
  dropzone.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('dragover');
  });
  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    handleFile(e.dataTransfer.files[0]);
  });
  fileInput.addEventListener('change', (e) => handleFile(e.target.files[0]));

  document.getElementById('parsePasteBtn').addEventListener('click', () => {
    const text = document.getElementById('resumePaste').value;
    if (!text.trim()) {
      showToast('请先粘贴一段简历文本');
      return;
    }
    const parsed = extractResumeProfile(text);
    state.resumeData = parsed;
    saveJson(STORAGE_KEYS.resume, parsed);
    applyResumeToProfile(parsed);
    renderProfilePanel();
    renderDashboard(true);
    trackEvent('resume_parsed', { source: 'paste', skills_count: parsed.skills.length });
    showToast(`文本解析完成并已自动勾选 6 维画像（命中 ${parsed.skills.length} 项技能）`);
  });

  // Secondary filters
  ['trackFilter', 'locationFilter', 'levelFilter'].forEach((id) => {
    document.getElementById(id).addEventListener('change', () => renderDashboard());
  });
  document.getElementById('searchInput').addEventListener('input', () => renderDashboard());
  document.getElementById('onlyMatchToggle').addEventListener('change', (e) => {
    state.onlyProfileMatch = e.target.checked;
    renderDashboard();
  });

  // Backup / Export
  document.getElementById('exportJsonBtn').addEventListener('click', exportBackupJson);
  document.getElementById('exportCsvBtn').addEventListener('click', exportCsv);
  const importInput = document.getElementById('importJsonInput');
  document.getElementById('importJsonBtn').addEventListener('click', () => importInput.click());
  importInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (data.profile) {
        state.profile = { ...DEFAULT_PROFILE, ...data.profile };
        saveJson(STORAGE_KEYS.profile, state.profile);
      }
      if (data.userState) {
        state.userState = data.userState;
        saveJson(STORAGE_KEYS.userState, state.userState);
      }
      renderProfilePanel();
      renderDashboard(true);
      showToast('已成功恢复本地进度备份');
    } catch (_) {
      showToast('备份文件格式无效');
    }
  });

  // BYOK Modal events
  const modal = document.getElementById('byokModal');
  document.getElementById('closeByokBtn').addEventListener('click', () => modal.classList.remove('open'));
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.remove('open');
  });

  const presets = getPresets();
  document.getElementById('byokPreset').addEventListener('change', (e) => {
    const p = presets[e.target.value];
    if (p) {
      document.getElementById('byokBaseUrl').value = p.baseUrl;
      document.getElementById('byokModel').value = p.model;
    }
  });

  document.getElementById('runByokBtn').addEventListener('click', async () => {
    const cfg = {
      preset: document.getElementById('byokPreset').value,
      baseUrl: document.getElementById('byokBaseUrl').value,
      model: document.getElementById('byokModel').value,
      apiKey: document.getElementById('byokApiKey').value,
      rememberLocal: document.getElementById('byokRemember').checked,
    };
    saveByokConfig(cfg);
    const job = (state.feed?.jobs || []).find((j) => j.id === state.byokJobId);
    if (!job) return;
    const outEl = document.getElementById('byokOutput');
    outEl.textContent = '正在直连模型生成 1v1 诊断与英文校友内推草稿，请稍候...';
    try {
      const reply = await runByokDiagnosis({
        config: cfg,
        job,
        profile: state.profile,
        resumeSnippet: state.resumeData?.rawSnippet || '',
      });
      outEl.textContent = reply;
    } catch (err) {
      outEl.textContent = `调用失败：${err.message}`;
    }
  });
}

async function init() {
  bindGlobalEvents();
  renderProfilePanel();
  try {
    const resp = await fetch('./data/jobs.json', { cache: 'no-store' });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    state.feed = await resp.json();
    renderDashboard();
    maybeStartTourOnFirstVisit();
  } catch (err) {
    document.getElementById('jobList').innerHTML = `
      <div class="empty-state">
        <h3>无法加载岗位数据文件 (./data/jobs.json)</h3>
        <p>${escapeHtml(err.message)}。请使用 <code>python3 -m http.server 8080 --directory web</code> 本地预览或通过 Cloudflare Pages 访问。</p>
      </div>
    `;
  }
}

init();
