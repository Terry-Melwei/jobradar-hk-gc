import {
  ALL_LEVELS,
  ALL_LOCATIONS,
  ALL_TRACKS,
  DEFAULT_PROFILE,
  daysUntil,
  filterAndSortJobs,
  getProfileScopedJobs,
} from './matcher.js';
import { extractResumeProfile, formatAutoFilledLabels, parseResumeFile } from './resume-parser.js';
import { getPresets, loadByokConfig, runByokDiagnosis, saveByokConfig } from './byok.js';
import {
  configureTour,
  maybeStartArchiveTourOnFirstVisit,
  maybeStartTourOnFirstVisit,
  startArchiveTour,
  startTour,
} from './tour.js';
import {
  formatCompany,
  formatJobDetails,
  formatJobType,
  formatLevelChip,
  formatLocation,
  formatMechanism,
  formatRoleTitle,
  formatTrack,
  formatWorkMode,
  getText,
  loadSavedLang,
  saveLang,
} from './i18n.js';
import {
  ARCHIVE_SETTINGS_KEY,
  ARCHIVE_STORAGE_KEY,
  DEFAULT_ARCHIVE_SETTINGS,
  computeArchiveExpiryDate,
  exportArchiveToCsv,
  exportArchiveToMarkdown,
  formatSingleJobForAiPrep,
  getArchivedFullJd,
  pruneExpiredArchive,
  setArchiveUserJd,
  upsertArchiveEntry,
} from './archive.js';

const REPO_SLUG = 'Terry-Melwei/jobradar-hk-gc';

const STORAGE_KEYS = {
  profile: 'jobradar_profile_v3',
  userState: 'jobradar_user_state_v2',
  resume: 'jobradar_resume_v2',
};

const TAB_KEYS = ['pending', 'urgent', 'starred', 'applied', 'in_progress', 'dropped', 'all'];

const state = {
  lang: loadSavedLang(),
  activeView: 'radar',
  feed: null,
  profile: loadJson(STORAGE_KEYS.profile, DEFAULT_PROFILE),
  userState: loadJson(STORAGE_KEYS.userState, {}),
  archive: loadJson(ARCHIVE_STORAGE_KEY, {}),
  archiveSettings: loadJson(ARCHIVE_SETTINGS_KEY, DEFAULT_ARCHIVE_SETTINGS),
  resumeData: loadJson(STORAGE_KEYS.resume, null),
  activeMode: 'wizard',
  activeTab: 'pending',
  expandedIds: new Set(),
  archiveExpandedIds: new Set(),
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

function showToast(text, undoFn = null) {
  const toast = document.getElementById('toast');
  const toastText = document.getElementById('toastText');
  const undoBtn = document.getElementById('toastUndo');
  toastText.textContent = text;
  undoBtn.textContent = getText(state.lang).undo;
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

function setSelectOptions(selectId, mapObj) {
  const sel = document.getElementById(selectId);
  if (!sel) return;
  const cur = sel.value;
  sel.innerHTML = Object.entries(mapObj)
    .map(([val, label]) => `<option value="${escapeHtml(val)}">${escapeHtml(label)}</option>`)
    .join('');
  if (cur && Object.prototype.hasOwnProperty.call(mapObj, cur)) {
    sel.value = cur;
  }
}

function applyStaticTranslations() {
  const lang = state.lang;
  const t = getText(lang);

  document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
  document.title = t.pageTitle;

  document.querySelectorAll('[data-lang-btn]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.langBtn === lang);
  });

  document.getElementById('mastheadSub').textContent = t.mastheadSub;
  document.getElementById('startTourBtn').textContent = t.quickTour;
  document.getElementById('openContributeBtn').textContent = t.contributeBtn;

  document.querySelector('.panel-title').textContent = t.profileTitle;
  document.querySelector('[data-mode="wizard"]').textContent = t.modeWizard;
  document.querySelector('[data-mode="resume"]').textContent = t.modeResume;
  document.getElementById('resetProfileBtn').textContent = t.resetBtn;
  const bodyHidden = document.getElementById('profileBody').classList.contains('hidden');
  document.getElementById('toggleProfileBtn').textContent = bodyHidden ? t.expand : t.collapse;

  // Profile field labels & select options
  document.querySelector('label[for="schoolTier"]').textContent = t.lblSchool;
  document.querySelector('label[for="degreeLevel"]').textContent = t.lblDegree;
  document.querySelector('label[for="gradYear"]').textContent = t.lblGradYear;
  document.querySelector('label[for="cantoneseLevel"]').textContent = t.lblCantonese;
  document.querySelector('label[for="gpaBand"]').textContent = t.lblGpa;
  document.querySelector('label[for="visaStatus"]').textContent = t.lblVisa;

  const chipLabels = document.querySelectorAll('#wizardPane .field.full > label');
  if (chipLabels[0]) chipLabels[0].textContent = t.lblLevels;
  if (chipLabels[1]) chipLabels[1].textContent = t.lblTracks;
  if (chipLabels[2]) chipLabels[2].textContent = t.lblLocations;

  setSelectOptions('schoolTier', t.schoolOpts);
  setSelectOptions('degreeLevel', t.degreeOpts);
  setSelectOptions('gradYear', t.gradOpts);
  setSelectOptions('cantoneseLevel', t.cantoneseOpts);
  setSelectOptions('gpaBand', t.gpaOpts);
  setSelectOptions('visaStatus', t.visaOpts);

  // Resume pane
  document.querySelector('.privacy-banner').textContent = t.privacyBanner;
  document.querySelector('#resumeDropzone strong').textContent = t.dropTitle;
  document.querySelector('#resumeDropzone p').textContent = t.dropSub;
  document.querySelector('label[for="resumePaste"]').textContent = t.pasteLabel;
  document.getElementById('resumePaste').placeholder = t.pastePlaceholder;
  document.getElementById('parsePasteBtn').textContent = t.parsePasteBtn;

  // Secondary filters
  const trackSel = document.getElementById('trackFilter');
  const curTrack = trackSel.value;
  trackSel.innerHTML =
    `<option value="">${escapeHtml(t.allTracksOpt)}</option>` +
    ALL_TRACKS.map((tr) => `<option value="${escapeHtml(tr)}">${escapeHtml(formatTrack(tr, lang))}</option>`).join('');
  trackSel.value = curTrack;

  const locSel = document.getElementById('locationFilter');
  const curLoc = locSel.value;
  locSel.innerHTML =
    `<option value="">${escapeHtml(t.allLocsOpt)}</option>` +
    ALL_LOCATIONS.map((loc) => `<option value="${escapeHtml(loc)}">${escapeHtml(formatLocation(loc, lang))}</option>`).join('');
  locSel.value = curLoc;

  const lvSel = document.getElementById('levelFilter');
  const curLv = lvSel.value;
  lvSel.innerHTML =
    `<option value="">${escapeHtml(t.allLevelsOpt)}</option>` +
    ALL_LEVELS.map((lv) => `<option value="${lv.key}">${escapeHtml(formatLevelChip(lv.key, lang))}</option>`).join('');
  lvSel.value = curLv;

  document.getElementById('searchInput').placeholder = t.searchPlaceholder;
  const highMatchLabel = document.getElementById('onlyMatchToggle').parentElement;
  highMatchLabel.childNodes[highMatchLabel.childNodes.length - 1].textContent = ' ' + t.onlyHighMatch;

  document.getElementById('exportCsvBtn').textContent = t.exportCsv;
  document.getElementById('exportJsonBtn').textContent = t.exportJson;
  document.getElementById('importJsonBtn').textContent = t.importJson;

  // View Switcher & Applied Archive
  document.getElementById('viewRadarBtn').textContent = t.navRadar;
  updateArchiveNavBadge();
  document.getElementById('archiveBannerTitle').textContent = t.archiveBannerTitle;
  document.getElementById('archiveBannerDesc').textContent = t.archiveBannerDesc;
  document.getElementById('startArchiveTourBtn').textContent = t.archiveGuideBtn;
  document.getElementById('archiveSearchInput').placeholder = t.archiveSearchPlaceholder;
  document.getElementById('archiveRetentionLabel').textContent = t.archiveRetentionLabel;
  document.getElementById('archiveRetentionHint').textContent = t.archiveRetentionHint;
  setSelectOptions('archiveRetentionSelect', t.retentionOpts);
  document.getElementById('archiveRetentionSelect').value = state.archiveSettings.retention || '180d';

  const archStatusSel = document.getElementById('archiveStatusFilter');
  const curArchSt = archStatusSel.value || 'all';
  archStatusSel.innerHTML = [
    `<option value="all">${escapeHtml(t.archiveStatusAll)}</option>`,
    `<option value="applied">${escapeHtml(t.activeStatusLabels.applied)}</option>`,
    `<option value="in_progress">${escapeHtml(t.activeStatusLabels.in_progress)}</option>`,
  ].join('');
  archStatusSel.value = curArchSt;

  document.getElementById('archiveExportMdBtn').textContent = t.archiveExportMd;
  document.getElementById('archiveExportCsvBtn').textContent = t.archiveExportCsv;
  document.getElementById('archiveExportJsonBtn').textContent = t.archiveExportJson;

  // Footer
  const footerDivs = document.querySelectorAll('footer > div');
  if (footerDivs[0]) footerDivs[0].innerHTML = t.footer1;
  if (footerDivs[1]) footerDivs[1].textContent = t.footer2;

  // Modals
  document.getElementById('byokModalTitle').textContent = t.byokTitle;
  document.getElementById('closeByokBtn').textContent = t.byokClose;
  document.getElementById('runByokBtn').textContent = t.byokRun;
  const remLbl = document.getElementById('byokRemember').parentElement;
  remLbl.childNodes[remLbl.childNodes.length - 1].textContent = ' ' + t.byokRemember;

  document.getElementById('contributeTitle').textContent = t.contribTitle;
  document.getElementById('closeContributeBtn').textContent = t.byokClose;
  const contribP = document.querySelector('#contributeModal .modal > p');
  if (contribP) contribP.innerHTML = t.contribIntro;
  const cCards = document.querySelectorAll('.contribute-card');
  if (cCards[0]) {
    cCards[0].querySelector('h4').textContent = t.contribOpt1Title;
    cCards[0].querySelector('p').textContent = t.contribOpt1Desc;
    document.getElementById('copyTemplateBtn').textContent = t.contribOpt1Btn;
  }
  if (cCards[1]) {
    cCards[1].querySelector('h4').textContent = t.contribOpt2Title;
    cCards[1].querySelector('p').textContent = t.contribOpt2Desc;
    document.getElementById('submitJobBtn').textContent = t.contribOpt2Btn;
  }
}

function setAppLanguage(newLang, showNotice = false) {
  state.lang = saveLang(newLang);
  applyStaticTranslations();
  renderProfilePanel();
  renderDashboard();
  if (state.activeView === 'archive') renderArchiveView();
  if (showNotice) {
    showToast(getText(state.lang).toastLangSwitched);
  }
}

function updateArchiveNavBadge() {
  const btn = document.getElementById('viewArchiveBtn');
  if (btn) {
    btn.textContent = getText(state.lang).navArchive(Object.keys(state.archive || {}).length);
  }
}

function switchMainView(view) {
  state.activeView = view === 'archive' ? 'archive' : 'radar';
  document.getElementById('viewRadarBtn').classList.toggle('active', state.activeView === 'radar');
  document.getElementById('viewArchiveBtn').classList.toggle('active', state.activeView === 'archive');
  document.getElementById('radarView').classList.toggle('hidden', state.activeView !== 'radar');
  document.getElementById('archiveView').classList.toggle('hidden', state.activeView !== 'archive');
  if (state.activeView === 'archive') {
    renderArchiveView();
    maybeStartArchiveTourOnFirstVisit();
  }
}

function backfillAndPruneArchive() {
  const jobsById = new Map((state.feed?.jobs || []).map((j) => [j.id, j]));
  let changed = false;

  for (const [jobId, u] of Object.entries(state.userState || {})) {
    if ((u.status === 'applied' || u.status === 'in_progress') && !state.archive[jobId]) {
      const job = jobsById.get(jobId);
      if (job) {
        state.archive = upsertArchiveEntry(state.archive, job, u.status, u.notes || '', u.updatedAt || null);
        changed = true;
      }
    }
  }

  const { kept, removedCount } = pruneExpiredArchive(state.archive, state.archiveSettings.retention);
  if (removedCount > 0) {
    state.archive = kept;
    changed = true;
  }
  if (changed) {
    saveJson(ARCHIVE_STORAGE_KEY, state.archive);
  }
  updateArchiveNavBadge();
  if (removedCount > 0) {
    showToast(getText(state.lang).archiveToastPruned(removedCount));
  }
}

function updateJobUserState(jobId, patch, toastLabel, prevStatus = null) {
  const prev = state.userState[jobId] || { status: 'new', notes: '' };
  state.userState[jobId] = {
    ...prev,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  saveJson(STORAGE_KEYS.userState, state.userState);

  const t = getText(state.lang);
  let finalToast = toastLabel;

  // Auto-capture structured snapshot whenever user marks Applied or Interviewing
  if (patch.status === 'applied' || patch.status === 'in_progress') {
    const job = (state.feed?.jobs || []).find((j) => j.id === jobId) || state.archive[jobId];
    if (job) {
      state.archive = upsertArchiveEntry(state.archive, job, patch.status, state.userState[jobId].notes || '');
      saveJson(ARCHIVE_STORAGE_KEY, state.archive);
      finalToast = t.archiveToastAdded(t.activeStatusLabels[patch.status]);
    }
  } else if (patch.notes !== undefined && state.archive[jobId]) {
    state.archive = upsertArchiveEntry(
      state.archive,
      state.archive[jobId],
      state.archive[jobId].status,
      patch.notes
    );
    saveJson(ARCHIVE_STORAGE_KEY, state.archive);
  }

  updateArchiveNavBadge();
  renderDashboard();
  if (state.activeView === 'archive') renderArchiveView();

  const undoFn =
    prevStatus && patch.status && prevStatus !== patch.status
      ? () =>
          updateJobUserState(
            jobId,
            { status: prevStatus },
            t.toastSavedStatus(t.activeStatusLabels[prevStatus] || t.tabLabels.pending)
          )
      : null;
  showToast(finalToast, undoFn);
}

function renderScheduleStrip() {
  const strip = document.getElementById('scheduleStrip');
  const t = getText(state.lang);
  const total = state.feed?.jobs?.length ?? 0;
  const genAt = state.feed?.generated_at ? state.feed.generated_at.replace('T', ' ').slice(0, 16) + ' HKT' : '-';
  const nextAt = computeNextUpdateHktStr();

  strip.innerHTML = `
    <span><span class="schedule-dot"></span>${t.scheduleActive(total)}</span>
    <span>${t.scheduleCadence}</span>
    <span>${t.scheduleLast(escapeHtml(genAt))}</span>
    <span>${t.scheduleNext(escapeHtml(nextAt))}</span>
  `;

  document.getElementById('submitJobBtn').href = githubIssueUrl('new-job.yml', {
    title: '[New Opening] Company - Role Title',
  });
  document.getElementById('githubRepoBtn').href = `https://github.com/${REPO_SLUG}`;
  document.getElementById('skillBtn').href = `https://github.com/${REPO_SLUG}/tree/main/skill/job-radar-hk-gc`;
}

function renderProfilePanel() {
  const p = state.profile;
  const lang = state.lang;
  const t = getText(lang);

  document.getElementById('schoolTier').value = p.schoolTier;
  document.getElementById('degreeLevel').value = p.degree;
  document.getElementById('gradYear').value = String(p.gradYear);
  document.getElementById('cantoneseLevel').value = p.cantonese;
  document.getElementById('gpaBand').value = p.gpaBand;
  document.getElementById('visaStatus').value = p.visaStatus;

  const levelWrap = document.getElementById('levelChips');
  levelWrap.innerHTML = ALL_LEVELS.map((lv) => {
    const sel = p.levels.includes(lv.key) ? 'selected' : '';
    const note = lv.note ? `<span class="chip-note">(${escapeHtml(t.expandingNote)})</span>` : '';
    return `<button type="button" class="chip ${sel}" data-chip-group="levels" data-val="${lv.key}">${escapeHtml(formatLevelChip(lv.key, lang))} ${note}</button>`;
  }).join('');

  const trackWrap = document.getElementById('trackChips');
  trackWrap.innerHTML = ALL_TRACKS.map((tr) => {
    const sel = p.tracks.includes(tr) ? 'selected' : '';
    return `<button type="button" class="chip ${sel}" data-chip-group="tracks" data-val="${escapeHtml(tr)}">${escapeHtml(formatTrack(tr, lang))}</button>`;
  }).join('');

  const locWrap = document.getElementById('locationChips');
  locWrap.innerHTML = ALL_LOCATIONS.map((loc) => {
    const sel = p.locations.includes(loc) ? 'selected' : '';
    return `<button type="button" class="chip ${sel}" data-chip-group="locations" data-val="${escapeHtml(loc)}">${escapeHtml(formatLocation(loc, lang))}</button>`;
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
  const t = getText(state.lang);
  if (!r || !r.charCount) {
    box.classList.add('hidden');
    return;
  }
  box.classList.remove('hidden');
  const skillsHtml = r.skills.length
    ? r.skills.map((s) => `<span class="pill-match">✓ ${escapeHtml(s)}</span>`).join('')
    : `<span class="pill-mismatch">${escapeHtml(t.noPresetSkills)}</span>`;
  const labels = formatAutoFilledLabels(r, state.lang);
  const filledLine = labels.length
    ? `<div style="margin-top:6px;font-size:12.5px;color:var(--navy);">${escapeHtml(t.resumeSyncedPrefix)}<strong>${escapeHtml(labels.join(' · '))}</strong></div>`
    : '';
  box.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
      <strong>${escapeHtml(t.resumeParsedHead(r.charCount, r.skills.length))}</strong>
      <div style="display:flex;gap:6px;">
        <button type="button" class="btn btn-sm btn-primary" id="viewSyncedProfileBtn">${escapeHtml(t.viewSyncedProfile)}</button>
        <button type="button" class="btn btn-sm" id="clearResumeBtn">${escapeHtml(t.clearResume)}</button>
      </div>
    </div>
    ${filledLine}
    <div class="resume-skills">${skillsHtml}</div>
  `;

  document.getElementById('viewSyncedProfileBtn').addEventListener('click', () => {
    switchProfileMode('wizard');
    showToast(t.toastSwitchedWizard);
  });

  document.getElementById('clearResumeBtn').addEventListener('click', () => {
    state.resumeData = null;
    localStorage.removeItem(STORAGE_KEYS.resume);
    document.getElementById('resumePaste').value = '';
    renderResumeSummary();
    renderDashboard(true);
    showToast(t.toastClearedResume);
  });
}

function renderKpis(scopedJobs, today) {
  const t = getText(state.lang);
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
    { key: 'pending', label: t.kpiLabels.pending, value: pending, cls: '' },
    { key: 'urgent', label: t.kpiLabels.urgent, value: urgent, cls: 'kpi-urgent' },
    { key: 'starred', label: t.kpiLabels.starred, value: starred, cls: '' },
    { key: 'applied', label: t.kpiLabels.applied, value: applied, cls: 'kpi-applied' },
    { key: 'in_progress', label: t.kpiLabels.in_progress, value: inProgress, cls: 'kpi-progress' },
    { key: 'dropped', label: t.kpiLabels.dropped, value: dropped, cls: '' },
  ];

  const grid = document.getElementById('kpiGrid');
  grid.innerHTML = items
    .map(
      (it) => `
    <div class="kpi-card ${it.cls} ${state.activeTab === it.key ? 'active' : ''}" data-tab="${it.key}">
      <div class="kpi-label">${escapeHtml(it.label)}</div>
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
  const t = getText(state.lang);
  const wrap = document.getElementById('statusTabs');
  wrap.innerHTML = TAB_KEYS.map(
    (k) =>
      `<button type="button" class="tab ${state.activeTab === k ? 'active' : ''}" data-tab="${k}">${escapeHtml(t.tabLabels[k])}</button>`
  ).join('');
  wrap.querySelectorAll('.tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeTab = btn.dataset.tab;
      renderDashboard();
    });
  });
}

function renderJobs(scopedJobs, today) {
  const list = document.getElementById('jobList');
  const countEl = document.getElementById('resultCount');
  const allJobs = state.feed?.jobs || [];
  const lang = state.lang;
  const t = getText(lang);

  const filters = {
    activeTab: state.activeTab,
    track: document.getElementById('trackFilter').value,
    location: document.getElementById('locationFilter').value,
    level: document.getElementById('levelFilter').value,
    onlyProfileMatch: state.onlyProfileMatch,
    query: document.getElementById('searchInput').value,
  };

  const jobs = filterAndSortJobs(allJobs, filters, state.profile, state.resumeData, state.userState, today, lang);
  countEl.textContent = t.resultCount(jobs.length, scopedJobs.length);

  if (jobs.length === 0) {
    list.innerHTML = `
      <div class="empty-state">
        <h3>${escapeHtml(t.emptyTitle)}</h3>
        <p>${escapeHtml(t.emptySub)}</p>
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
      const days = daysUntil(job.deadline_date, today);
      const mech = formatMechanism(job, days, lang);
      const copy = formatJobDetails(job, lang);

      const companyDisp = formatCompany(job.company, lang);
      const roleDisp = formatRoleTitle(job.role_title, lang);
      const trackDisp = formatTrack(job.track, lang);
      const typeDisp = formatJobType(job, lang);
      const locDisp = formatLocation(job.location, lang);
      const modeDisp = formatWorkMode(job.work_mode, lang);

      const statusBadgeHtml =
        st && st !== 'new' && t.activeStatusLabels[st]
          ? `<span class="active-status-tag st-${escapeHtml(st)}">${escapeHtml(t.activeStatusLabels[st])}</span>`
          : '';

      const expiredIssueUrl = githubIssueUrl('report-expired.yml', {
        title: `[Closed Link] ${companyDisp} - ${roleDisp}`,
        job_id: job.id,
        apply_url: job.apply_url,
      });

      const isWorkday = /myworkdayjobs\.com/i.test(url);
      const fallbackUrl = safeUrl(job.fallback_url);
      const workdayHintHtml = isWorkday
        ? `<p style="margin-top:8px;font-size:12px;color:var(--muted);">${escapeHtml(t.workdayHint)}${
            fallbackUrl
              ? ` <a href="${escapeHtml(fallbackUrl)}" target="_blank" rel="noopener noreferrer" style="color:var(--blue);">${escapeHtml(t.fallbackLink)}</a>`
              : ''
          }</p>`
        : '';

      return `
        <article class="job-card status-${escapeHtml(st)}" data-id="${escapeHtml(job.id)}" ${idx === 0 ? 'data-tour="first-card"' : ''}>
          <div class="job-header">
            <div class="job-title-row">
              <span class="company-name">${escapeHtml(companyDisp)}</span>
              <span class="role-title">${escapeHtml(roleDisp)}</span>
            </div>
            ${statusBadgeHtml}
          </div>

          <div class="facts-row">
            <span class="fact-item"><span class="fact-label">${escapeHtml(t.factIndustry)}</span><span class="fact-val">${escapeHtml(trackDisp)}</span></span>
            <span class="fact-item"><span class="fact-label">${escapeHtml(t.factType)}</span><span class="fact-val">${escapeHtml(typeDisp)}</span></span>
            <span class="fact-item"><span class="fact-label">${escapeHtml(t.factLocation)}</span><span class="fact-val">${escapeHtml(locDisp)}${modeDisp ? ' · ' + escapeHtml(modeDisp) : ''}</span></span>
            <span class="fact-item"><span class="fact-label">${escapeHtml(t.factMechanism)}</span><span class="${mech.urgent ? 'fact-urgent' : 'fact-val'}">${escapeHtml(mech.text)}</span></span>
          </div>

          <div class="match-row">
            <span class="score-badge ${scoreCls}">${escapeHtml(t.scoreLabel(score))}</span>
            ${matchedItems.map((m) => `<span class="pill-match">✓ ${escapeHtml(m)}</span>`).join('')}
            ${mismatchItems.map((g) => `<span class="pill-mismatch">! ${escapeHtml(g)}</span>`).join('')}
          </div>

          <p class="summary-preview">${escapeHtml(copy.summary)}</p>

          <div class="action-bar">
            <div class="status-buttons">
              <button type="button" class="status-btn ${st === 'applied' ? 'active-applied' : ''}" data-action="status" data-status="applied">${escapeHtml(t.btnApplied)}</button>
              <button type="button" class="status-btn ${st === 'dropped' ? 'active-dropped' : ''}" data-action="status" data-status="dropped">${escapeHtml(t.btnDropped)}</button>
              <button type="button" class="status-btn ${st === 'starred' ? 'active-starred' : ''}" data-action="status" data-status="starred">${escapeHtml(t.btnStarred)}</button>
              <button type="button" class="status-btn ${st === 'in_progress' ? 'active-in_progress' : ''}" data-action="status" data-status="in_progress">${escapeHtml(t.btnProgress)}</button>
            </div>
            <div class="utility-buttons">
              ${
                url
                  ? `<a class="btn btn-primary btn-sm" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(t.btnApply)}</a>`
                  : ''
              }
              <button type="button" class="btn btn-sm" data-action="share">${escapeHtml(t.btnShare)}</button>
              <button type="button" class="btn btn-sm" data-action="byok">${escapeHtml(t.btnByok)}</button>
              <button type="button" class="btn btn-sm" data-action="toggle">${escapeHtml(isOpen ? t.btnCollapse : t.btnExpand)}</button>
            </div>
          </div>

          <div class="details-panel ${isOpen ? 'open' : ''}">
            <div class="detail-box">
              <h4>${escapeHtml(t.detailHeaders[0])}</h4>
              <p>${escapeHtml(copy.summary)}</p>
            </div>
            <div class="detail-box">
              <h4>${escapeHtml(t.detailHeaders[1])}</h4>
              <p>${escapeHtml(copy.overview)}</p>
            </div>
            <div class="detail-box full-span">
              <h4>${escapeHtml(t.detailHeaders[2])}</h4>
              <p>${escapeHtml(copy.requirements)}</p>
            </div>
            <div class="detail-box">
              <h4>${escapeHtml(t.detailHeaders[3])}</h4>
              <p>${escapeHtml(copy.referral)}</p>
            </div>
            <div class="detail-box">
              <h4>${escapeHtml(t.detailHeaders[4])}</h4>
              <p>${escapeHtml(copy.howToApply)}</p>
              ${workdayHintHtml}
            </div>
            <div class="detail-box full-span">
              <h4>${escapeHtml(t.detailHeaders[5])}</h4>
              <textarea class="notes-area" data-role="notes" placeholder="${escapeHtml(t.notesPlaceholder)}">${escapeHtml(job._notes || '')}</textarea>
              <div class="notes-footer">
                <span>${escapeHtml(t.metaDates(job.first_seen, job.last_verified))}</span>
                <div style="display:flex;gap:8px;align-items:center;">
                  <a class="btn btn-sm btn-ghost" href="${escapeHtml(expiredIssueUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(t.reportExpired)}</a>
                  <button type="button" class="btn btn-sm" data-action="save-notes">${escapeHtml(t.saveNotes)}</button>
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
  const lang = state.lang;
  const t = getText(lang);

  list.querySelectorAll('.job-card').forEach((card) => {
    const jobId = card.dataset.id;
    const job = byId.get(jobId);

    card.querySelectorAll('[data-action="status"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.status;
        const prev = job._status || 'new';
        const next = prev === target ? 'new' : target;
        updateJobUserState(
          jobId,
          { status: next },
          t.toastSavedStatus(t.activeStatusLabels[next] || t.tabLabels.pending),
          prev
        );
      });
    });

    card.querySelector('[data-action="toggle"]').addEventListener('click', () => {
      if (state.expandedIds.has(jobId)) state.expandedIds.delete(jobId);
      else state.expandedIds.add(jobId);
      renderDashboard();
    });

    card.querySelector('[data-action="share"]').addEventListener('click', async () => {
      const c = formatCompany(job.company, lang);
      const r = formatRoleTitle(job.role_title, lang);
      const shareText =
        lang === 'en'
          ? [
              `[Open Role] ${c} — ${r}`,
              `${formatTrack(job.track, 'en')} | ${formatJobType(job, 'en')} | ${formatLocation(job.location, 'en')}`,
              `Apply Official: ${job.apply_url}`,
              `— via JobRadar HK/GC (Free & Open-Source)`,
            ].join('\n')
          : [
              `【真在招】${job.company} — ${job.role_title}`,
              `行业：${job.track}｜类型：${job.internship_type}｜地点：${job.location} (${job.work_mode})`,
              `截止：${job.deadline_date || job.deadline}`,
              `官方直达：${job.apply_url}`,
              `— 来自开源公益「JobRadar HK/GC 求职雷达」`,
            ].join('\n');
      try {
        await navigator.clipboard.writeText(shareText);
        showToast(t.toastShareCopied);
      } catch (_) {
        window.prompt('Copy:', shareText);
      }
    });

    card.querySelector('[data-action="byok"]').addEventListener('click', () => openByokModal(job));

    const notesArea = card.querySelector('[data-role="notes"]');
    const saveNotes = () => {
      if (notesArea.value !== (job._notes || '')) {
        updateJobUserState(jobId, { notes: notesArea.value }, t.toastNotesSaved);
      }
    };
    notesArea.addEventListener('blur', saveNotes);
    card.querySelector('[data-action="save-notes"]').addEventListener('click', saveNotes);
  });
}

function openByokModal(job) {
  state.byokJobId = job.id;
  const t = getText(state.lang);
  const modal = document.getElementById('byokModal');
  document.getElementById('byokJobTitle').textContent = `${formatCompany(job.company, state.lang)} — ${formatRoleTitle(job.role_title, state.lang)}`;
  const cfg = loadByokConfig();
  document.getElementById('byokPreset').value = cfg.preset || 'deepseek';
  document.getElementById('byokBaseUrl').value = cfg.baseUrl;
  document.getElementById('byokModel').value = cfg.model;
  document.getElementById('byokApiKey').value = cfg.apiKey;
  document.getElementById('byokRemember').checked = Boolean(cfg.rememberLocal);
  document.getElementById('byokOutput').textContent = t.byokDefaultOut;
  modal.classList.add('open');
}

function exportBackupJson() {
  const payload = {
    exportedAt: new Date().toISOString(),
    lang: state.lang,
    profile: state.profile,
    userState: state.userState,
    archive: state.archive,
    archiveSettings: state.archiveSettings,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `jobradar-backup-${todayHktStr()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  showToast(state.lang === 'en' ? 'Exported local progress & archive JSON backup' : '已导出本地进度与已投存档 JSON 备份');
}

function getSortedArchiveEntries() {
  const q = (document.getElementById('archiveSearchInput')?.value || '').trim().toLowerCase();
  const statusFilter = document.getElementById('archiveStatusFilter')?.value || 'all';
  return Object.values(state.archive || {})
    .filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (q) {
        const hay = [
          item.company,
          item.role_title,
          item.track,
          item.location,
          item.summary_what_you_do,
          item.requirements_detail,
          item.user_jd_text,
          item.full_jd_text,
          item.notes,
          ...(item.skills_required || []),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => String(b.applied_at || '').localeCompare(String(a.applied_at || '')));
}

function renderArchiveView() {
  const list = document.getElementById('archiveList');
  const countEl = document.getElementById('archiveCount');
  if (!list || !countEl) return;

  const lang = state.lang;
  const t = getText(lang);
  const allEntries = Object.values(state.archive || {});
  const entries = getSortedArchiveEntries();
  const liveIdSet = new Set((state.feed?.jobs || []).map((j) => j.id));

  countEl.textContent =
    lang === 'en'
      ? `Showing ${entries.length} archived roles (${allEntries.length} total saved locally)`
      : `当前显示 ${entries.length} 个已投存档（本机共保全 ${allEntries.length} 份完整 JD）`;

  if (entries.length === 0) {
    list.innerHTML = `
      <div class="empty-state">
        <h3>${escapeHtml(t.archiveEmptyTitle)}</h3>
        <p>${escapeHtml(t.archiveEmptySub)}</p>
      </div>
    `;
    return;
  }

  list.innerHTML = entries
    .map((entry) => {
      const isOpen = state.archiveExpandedIds.has(entry.id);
      const isLive = liveIdSet.has(entry.id);
      const url = safeUrl(entry.apply_url);
      const copy = formatJobDetails(entry, lang);
      const jd = getArchivedFullJd(entry, lang);
      const companyDisp = formatCompany(entry.company, lang);
      const roleDisp = formatRoleTitle(entry.role_title, lang);
      const trackDisp = formatTrack(entry.track, lang);
      const typeDisp = formatJobType(entry, lang);
      const locDisp = formatLocation(entry.location, lang);
      const modeDisp = formatWorkMode(entry.work_mode, lang);
      const appliedDate = String(entry.applied_at || '').slice(0, 10);
      const keepUntil = computeArchiveExpiryDate(entry.applied_at, state.archiveSettings.retention);

      const jdSourceBadge = jd.isUserSavedFullJd
        ? `<span class="badge-full-jd">${escapeHtml(t.archiveFullJdBadge)}</span>`
        : `<span class="badge-structured-jd">${escapeHtml(t.archiveStructuredJdBadge)}</span>`;

      const savedUserJd = String(entry.user_jd_text || entry.full_jd_text || '').trim();

      const portalBadge = isLive
        ? `<span class="badge-live">${escapeHtml(t.archiveOpenBadge)}</span>`
        : `<span class="badge-preserved">${escapeHtml(t.archiveClosedBadge)}</span>`;

      const statusBadge = `<span class="active-status-tag st-${escapeHtml(entry.status)}">${escapeHtml(
        t.activeStatusLabels[entry.status] || t.activeStatusLabels.applied
      )}</span>`;

      const skillsPills = (entry.skills_required || [])
        .map((s) => `<span class="pill-match">${escapeHtml(s)}</span>`)
        .join('');

      return `
        <article class="job-card archive-card" data-archive-id="${escapeHtml(entry.id)}">
          <div class="job-header">
            <div class="job-title-row">
              <span class="company-name">${escapeHtml(companyDisp)}</span>
              <span class="role-title">${escapeHtml(roleDisp)}</span>
            </div>
            <div class="archive-badges">
              ${jdSourceBadge}
              ${portalBadge}
              ${statusBadge}
            </div>
          </div>

          <div class="facts-row">
            <span class="fact-item"><span class="fact-label">${escapeHtml(t.factIndustry)}</span><span class="fact-val">${escapeHtml(trackDisp)}</span></span>
            <span class="fact-item"><span class="fact-label">${escapeHtml(t.factType)}</span><span class="fact-val">${escapeHtml(typeDisp)}</span></span>
            <span class="fact-item"><span class="fact-label">${escapeHtml(t.factLocation)}</span><span class="fact-val">${escapeHtml(locDisp)}${modeDisp ? ' · ' + escapeHtml(modeDisp) : ''}</span></span>
            <span class="fact-item"><span class="fact-val">${escapeHtml(t.archiveAppliedOn(appliedDate))}</span></span>
            <span class="fact-item"><span class="fact-label">${escapeHtml(t.archiveKeepUntil(keepUntil))}</span></span>
          </div>

          <p class="summary-preview">${escapeHtml(copy.summary)}</p>

          <div class="action-bar">
            <div class="status-buttons">
              <button type="button" class="status-btn ${entry.status === 'applied' ? 'active-applied' : ''}" data-arch-action="status" data-status="applied">${escapeHtml(t.btnApplied)}</button>
              <button type="button" class="status-btn ${entry.status === 'in_progress' ? 'active-in_progress' : ''}" data-arch-action="status" data-status="in_progress">${escapeHtml(t.btnProgress)}</button>
              <button type="button" class="btn btn-sm btn-outline-blue" data-arch-action="copy-ai">${escapeHtml(t.archiveCopyAi)}</button>
            </div>
            <div class="utility-buttons">
              ${
                url
                  ? `<a class="btn btn-sm" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(t.archivePortalLink)}</a>`
                  : ''
              }
              <button type="button" class="btn btn-sm btn-ghost" data-arch-action="remove">${escapeHtml(t.archiveRemove)}</button>
              <button type="button" class="btn btn-sm" data-arch-action="toggle">${escapeHtml(isOpen ? t.btnCollapse : t.btnExpand)}</button>
            </div>
          </div>

          <div class="details-panel ${isOpen ? 'open' : ''}">
            <div class="detail-box full-span">
              <h4>${escapeHtml(t.archiveDetailStructuredTitle)}</h4>
              ${skillsPills ? `<div class="match-row" style="margin:0 0 8px;">${skillsPills}</div>` : ''}
              <p>${escapeHtml(copy.summary)}\n\n${escapeHtml(copy.requirements)}</p>
            </div>
            <div class="detail-box full-span">
              <h4>${escapeHtml(t.archiveDetailUserJdTitle)}</h4>
              <p class="archive-jd-notice">${escapeHtml(t.archiveUserJdNotice)}</p>
              <textarea class="jd-paste-area" data-arch-role="user-jd" rows="7" placeholder="${escapeHtml(t.archiveUserJdPlaceholder)}">${escapeHtml(savedUserJd)}</textarea>
              <div class="notes-footer">
                <span>${escapeHtml(t.archiveJdSavedCount(savedUserJd.length))}</span>
                <button type="button" class="btn btn-sm btn-primary" data-arch-action="save-jd">${escapeHtml(t.archiveSaveJdBtn)}</button>
              </div>
            </div>
            <div class="detail-box full-span">
              <h4>${escapeHtml(t.archiveDetailNotesTitle)}</h4>
              <textarea class="notes-area" data-arch-role="notes" placeholder="${escapeHtml(t.notesPlaceholder)}">${escapeHtml(entry.notes || '')}</textarea>
              <div class="notes-footer">
                <span>${escapeHtml(t.archiveAppliedOn(appliedDate))}</span>
                <button type="button" class="btn btn-sm" data-arch-action="save-notes">${escapeHtml(t.saveNotes)}</button>
              </div>
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  attachArchiveCardListeners(list);
}

function attachArchiveCardListeners(list) {
  const t = getText(state.lang);

  list.querySelectorAll('.archive-card').forEach((card) => {
    const id = card.dataset.archiveId;
    const entry = state.archive[id];
    if (!entry) return;

    card.querySelectorAll('[data-arch-action="status"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.status;
        if (entry.status === target) return;
        const prevStatus = entry.status;
        updateJobUserState(id, { status: target }, t.toastSavedStatus(t.activeStatusLabels[target]), prevStatus);
      });
    });

    card.querySelector('[data-arch-action="copy-ai"]').addEventListener('click', async () => {
      const promptText = formatSingleJobForAiPrep(entry, state.lang);
      try {
        await navigator.clipboard.writeText(promptText);
        showToast(t.archiveToastCopiedAi);
      } catch (_) {
        window.prompt('Copy:', promptText);
      }
    });

    card.querySelector('[data-arch-action="remove"]').addEventListener('click', () => {
      const backup = structuredClone(entry);
      delete state.archive[id];
      state.archiveExpandedIds.delete(id);
      saveJson(ARCHIVE_STORAGE_KEY, state.archive);
      updateArchiveNavBadge();
      renderArchiveView();
      showToast(t.archiveToastRemoved, () => {
        state.archive[id] = backup;
        saveJson(ARCHIVE_STORAGE_KEY, state.archive);
        updateArchiveNavBadge();
        renderArchiveView();
      });
    });

    card.querySelector('[data-arch-action="toggle"]').addEventListener('click', () => {
      if (state.archiveExpandedIds.has(id)) state.archiveExpandedIds.delete(id);
      else state.archiveExpandedIds.add(id);
      renderArchiveView();
    });

    const jdArea = card.querySelector('[data-arch-role="user-jd"]');
    const saveUserJd = (forceToast = false) => {
      const prevJd = String(entry.user_jd_text || entry.full_jd_text || '').trim();
      const nextJd = String(jdArea.value || '').trim();
      if (!forceToast && nextJd === prevJd) return;
      state.archive = setArchiveUserJd(state.archive, id, nextJd);
      saveJson(ARCHIVE_STORAGE_KEY, state.archive);
      state.archiveExpandedIds.add(id);
      renderArchiveView();
      showToast(nextJd ? t.archiveToastJdSaved : t.archiveToastJdCleared);
    };
    jdArea.addEventListener('blur', () => saveUserJd(false));
    card.querySelector('[data-arch-action="save-jd"]').addEventListener('click', () => saveUserJd(true));

    const notesArea = card.querySelector('[data-arch-role="notes"]');
    const saveNotes = () => {
      if (notesArea.value !== (entry.notes || '')) {
        state.archive[id].notes = notesArea.value;
        state.archive[id].updated_at = new Date().toISOString();
        saveJson(ARCHIVE_STORAGE_KEY, state.archive);
        if (state.userState[id]) {
          state.userState[id].notes = notesArea.value;
          saveJson(STORAGE_KEYS.userState, state.userState);
        }
        showToast(t.toastNotesSaved);
      }
    };
    notesArea.addEventListener('blur', saveNotes);
    card.querySelector('[data-arch-action="save-notes"]').addEventListener('click', saveNotes);
  });
}

function downloadTextFile(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

function exportCsv() {
  const lang = state.lang;
  const t = getText(lang);
  const jobs = getProfileScopedJobs(state.feed?.jobs || [], state.profile);
  const header =
    lang === 'en'
      ? ['Status', 'Company', 'Role', 'Industry', 'Type', 'Location', 'Deadline', 'Apply URL', 'Notes']
      : ['状态', '公司', '岗位', '行业', '类型', '地点', '截止/机制', '直达链接', '个人备注'];
  const csvEsc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = jobs.map((j) => {
    const u = state.userState[j.id] || {};
    return [
      t.activeStatusLabels[u.status] || t.tabLabels.pending,
      formatCompany(j.company, lang),
      formatRoleTitle(j.role_title, lang),
      formatTrack(j.track, lang),
      formatJobType(j, lang),
      formatLocation(j.location, lang),
      j.deadline_date || (lang === 'en' ? 'Rolling' : j.deadline),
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
  showToast(lang === 'en' ? 'Exported CSV tracker' : '已导出 Excel 兼容 CSV 跟踪表');
}

function renderDashboard(animatePulse = false) {
  if (!state.feed) return;
  const today = todayHktStr();
  const t = getText(state.lang);
  const allJobs = state.feed.jobs || [];
  const scopedJobs = getProfileScopedJobs(allJobs, state.profile);

  const pill = document.getElementById('liveScopePill');
  pill.textContent = t.liveScope(scopedJobs.length, allJobs.length);
  if (animatePulse) pulseLiveScope();

  renderScheduleStrip();
  renderKpis(scopedJobs, today);
  renderTabs();
  renderJobs(scopedJobs, today);
}

function bindGlobalEvents() {
  // Masthead language switcher
  document.querySelectorAll('[data-lang-btn]').forEach((btn) => {
    btn.addEventListener('click', () => setAppLanguage(btn.dataset.langBtn, true));
  });

  // Primary 2-view switcher (Job Radar | Applied Archive)
  document.getElementById('viewRadarBtn').addEventListener('click', () => switchMainView('radar'));
  document.getElementById('viewArchiveBtn').addEventListener('click', () => switchMainView('archive'));

  // Applied Archive controls & Export Triad
  document.getElementById('archiveSearchInput').addEventListener('input', () => renderArchiveView());
  document.getElementById('archiveStatusFilter').addEventListener('change', () => renderArchiveView());
  document.getElementById('archiveRetentionSelect').addEventListener('change', (e) => {
    state.archiveSettings.retention = e.target.value;
    saveJson(ARCHIVE_SETTINGS_KEY, state.archiveSettings);
    const { kept, removedCount } = pruneExpiredArchive(state.archive, state.archiveSettings.retention);
    if (removedCount > 0) {
      state.archive = kept;
      saveJson(ARCHIVE_STORAGE_KEY, state.archive);
      updateArchiveNavBadge();
      showToast(getText(state.lang).archiveToastPruned(removedCount));
    }
    renderArchiveView();
  });

  document.getElementById('archiveExportMdBtn').addEventListener('click', () => {
    const entries = getSortedArchiveEntries();
    const liveIdSet = new Set((state.feed?.jobs || []).map((j) => j.id));
    const md = exportArchiveToMarkdown(entries, liveIdSet, state.lang);
    downloadTextFile(md, `jobradar-applied-archive-${todayHktStr()}.md`, 'text/markdown;charset=utf-8');
    showToast(getText(state.lang).archiveToastExportMd);
  });

  document.getElementById('archiveExportCsvBtn').addEventListener('click', () => {
    const entries = getSortedArchiveEntries();
    const liveIdSet = new Set((state.feed?.jobs || []).map((j) => j.id));
    const csv = exportArchiveToCsv(entries, liveIdSet, state.lang);
    downloadTextFile(csv, `jobradar-applied-archive-${todayHktStr()}.csv`, 'text/csv;charset=utf-8');
    showToast(state.lang === 'en' ? 'Exported Applied Archive CSV' : '已导出已投存档 Excel (CSV)');
  });

  document.getElementById('archiveExportJsonBtn').addEventListener('click', () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      archiveSettings: state.archiveSettings,
      archive: state.archive,
    };
    downloadTextFile(
      JSON.stringify(payload, null, 2),
      `jobradar-applied-archive-${todayHktStr()}.json`,
      'application/json'
    );
    showToast(state.lang === 'en' ? 'Exported Applied Archive JSON backup' : '已导出已投存档 JSON 备份');
  });

  // Onboarding Tour
  configureTour({
    getLang: () => state.lang,
    onLanguageChange: (lang) => setAppLanguage(lang, false),
  });
  document.getElementById('startTourBtn').addEventListener('click', () => {
    if (state.activeView !== 'radar') switchMainView('radar');
    startTour();
  });
  document.getElementById('startArchiveTourBtn').addEventListener('click', () => {
    if (state.activeView !== 'archive') switchMainView('archive');
    startArchiveTour();
  });

  // In-page Contribute Modal
  const contribModal = document.getElementById('contributeModal');
  document.getElementById('openContributeBtn').addEventListener('click', () => contribModal.classList.add('open'));
  document.getElementById('closeContributeBtn').addEventListener('click', () => contribModal.classList.remove('open'));
  contribModal.addEventListener('click', (e) => {
    if (e.target === contribModal) contribModal.classList.remove('open');
  });
  document.getElementById('copyTemplateBtn').addEventListener('click', async () => {
    const tpl =
      state.lang === 'en'
        ? [
            '[JobRadar Opening Submission]',
            'Company:',
            'Role Title:',
            'Industry: Consulting / IB / Buy-Side / Tech-AI Strategy / MNC MT',
            'Type: 2027 Summer / Off-Cycle / Graduate',
            'Location: Hong Kong / Shenzhen / Shanghai / Beijing / Singapore',
            'Official Apply URL: https://',
            'Deadline or Rolling:',
          ].join('\n')
        : [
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
      showToast(state.lang === 'en' ? 'Template copied!' : '已复制岗位补充模板，可直接发送给维护者或评论区');
      contribModal.classList.remove('open');
    } catch (_) {
      window.prompt('Copy:', tpl);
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
    showToast(getText(state.lang).toastReset);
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
    const t = getText(state.lang);
    collapseBtn.textContent = hidden ? t.expand : t.collapse;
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
    showToast(state.lang === 'en' ? `Parsing ${file.name} locally...` : `正在本地解析 ${file.name}...`);
    try {
      const parsed = await parseResumeFile(file);
      state.resumeData = parsed;
      saveJson(STORAGE_KEYS.resume, parsed);
      applyResumeToProfile(parsed);
      renderProfilePanel();
      renderDashboard(true);
      showToast(getText(state.lang).toastResumeSynced(parsed.skills.length));
    } catch (err) {
      showToast(err.message);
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
      showToast(state.lang === 'en' ? 'Please paste resume text first' : '请先粘贴一段简历文本');
      return;
    }
    const parsed = extractResumeProfile(text, state.lang);
    state.resumeData = parsed;
    saveJson(STORAGE_KEYS.resume, parsed);
    applyResumeToProfile(parsed);
    renderProfilePanel();
    renderDashboard(true);
    showToast(getText(state.lang).toastResumeSynced(parsed.skills.length));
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
      if (data.archive && typeof data.archive === 'object') {
        state.archive = { ...state.archive, ...data.archive };
        saveJson(ARCHIVE_STORAGE_KEY, state.archive);
      }
      if (data.archiveSettings && typeof data.archiveSettings === 'object') {
        state.archiveSettings = { ...DEFAULT_ARCHIVE_SETTINGS, ...data.archiveSettings };
        saveJson(ARCHIVE_SETTINGS_KEY, state.archiveSettings);
      }
      updateArchiveNavBadge();
      renderProfilePanel();
      renderDashboard(true);
      if (state.activeView === 'archive') renderArchiveView();
      showToast(state.lang === 'en' ? 'Restored local backup' : '已成功恢复本地进度与存档备份');
    } catch (_) {
      showToast(state.lang === 'en' ? 'Invalid backup file' : '备份文件格式无效');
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
    outEl.textContent = getText(state.lang).byokLoading;
    try {
      const reply = await runByokDiagnosis({
        config: cfg,
        job,
        profile: state.profile,
        resumeSnippet: state.resumeData?.rawSnippet || '',
        lang: state.lang,
      });
      outEl.textContent = reply;
    } catch (err) {
      outEl.textContent = err.message;
    }
  });
}

async function init() {
  bindGlobalEvents();
  applyStaticTranslations();
  renderProfilePanel();
  try {
    const resp = await fetch('./data/jobs.json', { cache: 'no-store' });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    state.feed = await resp.json();
    backfillAndPruneArchive();
    renderDashboard();
    maybeStartTourOnFirstVisit();
  } catch (err) {
    document.getElementById('jobList').innerHTML = `
      <div class="empty-state">
        <h3>Unable to load ./data/jobs.json</h3>
        <p>${escapeHtml(err.message)}</p>
      </div>
    `;
  }
}

init();
