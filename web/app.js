import {
  ALL_LEVELS,
  ALL_LOCATIONS,
  ALL_TRACKS,
  DEFAULT_PROFILE,
  countLocationCandidates,
  daysUntil,
  filterAndSortJobs,
  getProfileScopedJobs,
  isRecentWeek,
} from './matcher.js';
import { extractResumeProfile, formatAutoFilledLabels, parseResumeFile } from './resume-parser.js';
import { getPresets, loadByokConfig, runByokDiagnosis, saveByokConfig } from './byok.js';
import {
  configureTour,
  maybeStartArchiveTourOnFirstVisit,
  maybeStartTourOnFirstVisit,
  openWhatsNewModal,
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
import { buildDeadlineIcs, buildShareUrl, parseDeepLinkParams } from './ics.js';

const REPO_SLUG = 'Terry-Melwei/jobradar-hk-gc';

const STORAGE_KEYS = {
  profile: 'jobradar_profile_v3',
  userState: 'jobradar_user_state_v2',
  resume: 'jobradar_resume_v2',
  lastVisit: 'jobradar_last_visit_v1',
};

const STATUS_KEYS = ['pending', 'week_new', 'urgent', 'starred', 'applied', 'in_progress', 'dropped', 'all'];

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
  profileDrawerOpen: true,
  activeTab: 'pending',
  sortBy: 'recommended',
  onlyStrongFit: false,
  prevVisitDate: null,
  filterOnlySinceLastVisit: false,
  newSinceDismissed: false,
  expandedIds: new Set(),
  archiveExpandedIds: new Set(),
  openOverflowJobId: null,
  recentlyClickedJobId: null,
  quickArchiveJobId: null,
  deeplinkFocusJobId: null,
  byokJobId: null,
  toastTimer: null,
  undoAction: null,
};

function trackUmami(eventName, props = {}) {
  try {
    if (typeof window !== 'undefined' && window.umami && typeof window.umami.track === 'function') {
      window.umami.track(eventName, props);
    }
  } catch (_) {}
}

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
  if (hkt.getHours() >= 8) next.setDate(next.getDate() + 1);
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

function downloadTextFile(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

function closeAllMenus() {
  const moreMenu = document.getElementById('moreMenuDropdown');
  const moreBtn = document.getElementById('moreMenuBtn');
  if (moreMenu) moreMenu.classList.add('hidden');
  if (moreBtn) moreBtn.setAttribute('aria-expanded', 'false');
  if (state.openOverflowJobId) {
    state.openOverflowJobId = null;
    document.querySelectorAll('.card-overflow-menu').forEach((el) => el.classList.add('hidden'));
  }
}

function setProfileDrawerOpen(open, mode = null) {
  state.profileDrawerOpen = Boolean(open);
  if (mode) switchProfileMode(mode);
  const body = document.getElementById('profileBody');
  const btn = document.getElementById('toggleProfileBtn');
  const t = getText(state.lang);
  if (body) body.classList.toggle('hidden', !state.profileDrawerOpen);
  if (btn) btn.textContent = state.profileDrawerOpen ? t.profileBarClose : t.profileBarEdit;
}

function renderProfileSummaryBar() {
  const el = document.getElementById('profileSummaryText');
  if (!el) return;
  const t = getText(state.lang);
  const hasResume = Boolean(state.resumeData && state.resumeData.skills && state.resumeData.skills.length > 0);
  if (hasResume) {
    el.textContent = `${t.profileBarPrefix}${t.profileBarResumeActive(state.resumeData.skills.length)}`;
    return;
  }
  const p = state.profile;
  const parts = [
    t.schoolOpts[p.schoolTier] || p.schoolTier,
    t.degreeOpts[p.degree] || p.degree,
    t.gradOpts[String(p.gradYear)] || String(p.gradYear),
    t.visaOpts[p.visaStatus] || p.visaStatus,
  ];
  el.textContent = `${t.profileBarPrefix}${parts.join(' · ')}`;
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
  document.getElementById('moreMenuBtn').textContent = t.moreMenuBtn;
  document.getElementById('openWhatsNewBtn').textContent = t.whatsNewMenuEntry;
  document.getElementById('exportCsvBtn').textContent = t.exportCsv;
  document.getElementById('exportJsonBtn').textContent = t.exportJson;
  document.getElementById('importJsonBtn').textContent = t.importJson;
  document.getElementById('openByokSettingsBtn').textContent = t.byokMenuEntry;

  document.getElementById('toggleProfileBtn').textContent = state.profileDrawerOpen
    ? t.profileBarClose
    : t.profileBarEdit;
  document.querySelector('[data-mode="wizard"]').textContent = t.modeWizard;
  document.querySelector('[data-mode="resume"]').textContent = t.modeResume;
  document.getElementById('resetProfileBtn').textContent = t.resetBtn;

  // Profile field labels & options
  document.querySelector('label[for="schoolTier"]').textContent = t.lblSchool;
  document.querySelector('label[for="degreeLevel"]').textContent = t.lblDegree;
  document.querySelector('label[for="gradYear"]').textContent = t.lblGradYear;
  document.querySelector('label[for="cantoneseLevel"]').textContent = t.lblCantonese;
  document.querySelector('label[for="gpaBand"]').textContent = t.lblGpa;
  document.querySelector('label[for="visaStatus"]').textContent = t.lblVisa;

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

  // Unified filter bar
  document.getElementById('searchInput').placeholder = t.searchPlaceholder;
  setSelectOptions('sortSelect', t.sortOpts);
  document.getElementById('sortSelect').value = state.sortBy;
  const hasResume = Boolean(state.resumeData && state.resumeData.skills && state.resumeData.skills.length > 0);
  document.getElementById('onlyMatchLabel').textContent = hasResume ? t.onlyHighMatchResume : t.onlyStrongFit;
  document.getElementById('resetFiltersBtn').textContent = t.resetFiltersBtn;
  document.getElementById('filterLblTrack').textContent = t.filterLblTrack;
  document.getElementById('filterLblLoc').textContent = t.filterLblLoc;
  document.getElementById('filterLblLevel').textContent = t.filterLblLevel;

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

  // Quick Archive modal
  document.getElementById('quickArchiveTitle').textContent = t.quickArchiveTitle;
  document.getElementById('closeQuickArchiveBtn').textContent = t.byokClose;
  document.getElementById('cancelQuickArchiveBtn').textContent = t.byokClose;
  document.getElementById('quickArchiveStatusLabel').textContent = t.quickArchiveStatusLabel;
  document.getElementById('quickArchiveNotice').textContent = t.archiveUserJdNotice;
  document.getElementById('quickArchiveJdInput').placeholder = t.archiveUserJdPlaceholder;
  document.getElementById('saveQuickArchiveBtn').textContent = t.quickArchiveSaveBtn;
  const qaSel = document.getElementById('quickArchiveStatus');
  const curQa = qaSel.value || 'applied';
  qaSel.innerHTML = [
    `<option value="applied">${escapeHtml(t.activeStatusLabels.applied)}</option>`,
    `<option value="in_progress">${escapeHtml(t.activeStatusLabels.in_progress)}</option>`,
  ].join('');
  qaSel.value = curQa;

  // Footer
  const footerDivs = document.querySelectorAll('footer > div');
  if (footerDivs[0]) footerDivs[0].innerHTML = t.footer1;
  if (footerDivs[1]) footerDivs[1].textContent = t.footer2;

  // BYOK & Contribute Modals
  document.getElementById('byokModalTitle').textContent = t.byokTitle;
  document.getElementById('closeByokBtn').textContent = t.byokClose;
  document.getElementById('byokSelectJobLabel').textContent = t.byokSelectJobLabel;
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

  renderProfileSummaryBar();
}

function setAppLanguage(newLang, showNotice = false) {
  state.lang = saveLang(newLang);
  applyStaticTranslations();
  renderProfilePanel();
  renderDashboard();
  if (state.activeView === 'archive') renderArchiveView();
  if (showNotice) showToast(getText(state.lang).toastLangSwitched);
}

function updateArchiveNavBadge() {
  const btn = document.getElementById('viewArchiveBtn');
  if (btn) btn.textContent = getText(state.lang).navArchive(Object.keys(state.archive || {}).length);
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
  if (changed) saveJson(ARCHIVE_STORAGE_KEY, state.archive);
  updateArchiveNavBadge();
  if (removedCount > 0) showToast(getText(state.lang).archiveToastPruned(removedCount));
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

  if (patch.status === 'applied' || patch.status === 'in_progress') {
    const job = (state.feed?.jobs || []).find((j) => j.id === jobId) || state.archive[jobId];
    if (job) {
      state.archive = upsertArchiveEntry(state.archive, job, patch.status, state.userState[jobId].notes || '');
      saveJson(ARCHIVE_STORAGE_KEY, state.archive);
      finalToast = t.archiveToastAdded(t.activeStatusLabels[patch.status]);
    }
    if (state.recentlyClickedJobId === jobId) {
      state.recentlyClickedJobId = null;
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
  document.getElementById('schoolTier').value = p.schoolTier;
  document.getElementById('degreeLevel').value = p.degree;
  document.getElementById('gradYear').value = String(p.gradYear);
  document.getElementById('cantoneseLevel').value = p.cantonese;
  document.getElementById('gpaBand').value = p.gpaBand;
  document.getElementById('visaStatus').value = p.visaStatus;

  renderProfileSummaryBar();
  renderResumeSummary();
  renderUnifiedFilterChips();
}

function renderUnifiedFilterChips() {
  const p = state.profile;
  const lang = state.lang;
  const t = getText(lang);
  const allJobs = state.feed?.jobs || [];

  const trackWrap = document.getElementById('trackChips');
  trackWrap.innerHTML = ALL_TRACKS.map((tr) => {
    const sel = p.tracks.includes(tr) ? 'selected' : '';
    return `<button type="button" class="chip ${sel}" data-chip-group="tracks" data-val="${escapeHtml(tr)}">${escapeHtml(formatTrack(tr, lang))}</button>`;
  }).join('');

  const locWrap = document.getElementById('locationChips');
  locWrap.innerHTML = ALL_LOCATIONS.map((loc) => {
    const sel = p.locations.includes(loc);
    let optInBadge = '';
    if (!sel && loc === '新加坡/APAC' && allJobs.length > 0) {
      const hiddenCount = countLocationCandidates(allJobs, p, '新加坡/APAC');
      if (hiddenCount > 0) {
        optInBadge = `<span class="chip-optin-count">(+${hiddenCount})</span>`;
      }
    }
    return `<button type="button" class="chip ${sel ? 'selected' : ''}" data-chip-group="locations" data-val="${escapeHtml(loc)}">${escapeHtml(formatLocation(loc, lang))} ${optInBadge}</button>`;
  }).join('');

  const levelWrap = document.getElementById('levelChips');
  levelWrap.innerHTML = ALL_LEVELS.map((lv) => {
    const sel = p.levels.includes(lv.key) ? 'selected' : '';
    const note = lv.note ? `<span class="chip-note">(${escapeHtml(t.expandingNote)})</span>` : '';
    return `<button type="button" class="chip ${sel}" data-chip-group="levels" data-val="${lv.key}">${escapeHtml(formatLevelChip(lv.key, lang))} ${note}</button>`;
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
      if (grp === 'locations' && val === '新加坡/APAC' && idx < 0) {
        trackUmami('toggle_singapore_optin');
      }
      saveJson(STORAGE_KEYS.profile, state.profile);
      renderUnifiedFilterChips();
      renderDashboard(true);
    });
  });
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
  const hasResume = Boolean(r && r.skills && r.skills.length > 0);
  document.getElementById('onlyMatchLabel').textContent = hasResume ? t.onlyHighMatchResume : t.onlyStrongFit;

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
    renderProfilePanel();
    renderDashboard(true);
    showToast(t.toastClearedResume);
  });
}

function renderNewSinceBanner(scopedJobs) {
  const banner = document.getElementById('newSinceBanner');
  if (!banner) return;
  if (!state.prevVisitDate || state.newSinceDismissed) {
    banner.classList.add('hidden');
    return;
  }
  const newCount = scopedJobs.filter((j) => String(j.first_seen || '') > state.prevVisitDate).length;
  if (newCount <= 0) {
    banner.classList.add('hidden');
    return;
  }
  const t = getText(state.lang);
  document.getElementById('newSinceText').textContent = t.newSinceBanner(newCount);
  document.getElementById('filterNewSinceBtn').textContent = state.filterOnlySinceLastVisit
    ? t.newSinceClearBtn
    : t.newSinceViewBtn;
  document.getElementById('dismissNewSinceBtn').textContent = t.dismissBtn;
  banner.classList.remove('hidden');
}

function renderStatusStrip(scopedJobs, today) {
  const t = getText(state.lang);
  const counts = {
    pending: 0,
    week_new: 0,
    urgent: 0,
    starred: 0,
    applied: 0,
    in_progress: 0,
    dropped: 0,
    all: scopedJobs.length,
  };

  for (const j of scopedJobs) {
    const st = (state.userState[j.id] && state.userState[j.id].status) || 'new';
    const d = daysUntil(j.deadline_date, today);
    if (['new', 'starred'].includes(st)) {
      counts.pending++;
      if (isRecentWeek(j.first_seen, today)) counts.week_new++;
      if (d !== null && d >= 0 && d <= 14) counts.urgent++;
    }
    if (st === 'starred') counts.starred++;
    if (st === 'applied') counts.applied++;
    if (st === 'in_progress') counts.in_progress++;
    if (st === 'dropped') counts.dropped++;
  }

  const clsMap = {
    week_new: 'pill-new',
    urgent: 'pill-urgent',
    applied: 'pill-applied',
  };

  const wrap = document.getElementById('statusStrip');
  wrap.innerHTML = STATUS_KEYS.map(
    (k) => `
      <button type="button" class="status-pill ${clsMap[k] || ''} ${state.activeTab === k ? 'active' : ''}" data-tab="${k}" role="tab">
        <span>${escapeHtml(t.tabLabels[k])}</span>
        <span class="status-pill-count">${counts[k]}</span>
      </button>
    `
  ).join('');

  wrap.querySelectorAll('.status-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeTab = btn.dataset.tab;
      state.filterOnlySinceLastVisit = false;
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
    onlyStrongFit: state.onlyStrongFit,
    sinceDate: state.filterOnlySinceLastVisit && state.prevVisitDate ? state.prevVisitDate : '',
    sortBy: state.sortBy,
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
      const isOverflowOpen = state.openOverflowJobId === job.id;
      const url = safeUrl(job.apply_url);
      const match = job._match;
      const matchedItems = match.matchedItems || [];
      const mismatchItems = match.mismatchItems || [];
      const days = daysUntil(job.deadline_date, today);
      const mech = formatMechanism(job, days, lang);
      const copy = formatJobDetails(job, lang);
      const isNew = isRecentWeek(job.first_seen, today);
      const hasFixedDdl = /^\d{4}-\d{2}-\d{2}$/.test(String(job.deadline_date || ''));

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

      const leadingFitHtml = match.hasResume
        ? `<span class="score-badge ${match.score >= 82 ? 'score-high' : match.score >= 65 ? 'score-mid' : 'score-low'}">${escapeHtml(t.resumeScoreLabel(match.score))}</span>`
        : `<span class="eligibility-badge elig-${escapeHtml(match.eligibilityTier)}">${escapeHtml(match.eligibilityLabel)}</span>`;

      const showReturnBar =
        state.recentlyClickedJobId === job.id && st !== 'applied' && st !== 'in_progress';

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
        <article class="job-card status-${escapeHtml(st)} ${state.deeplinkFocusJobId === job.id ? 'deeplink-focus' : ''}" data-id="${escapeHtml(job.id)}" ${idx === 0 ? 'data-tour="first-card"' : ''}>
          <div class="job-header">
            <div class="job-title-row">
              <span class="company-name">${escapeHtml(companyDisp)}</span>
              <span class="role-title">${escapeHtml(roleDisp)}</span>
              ${isNew ? `<span class="badge-new">${escapeHtml(t.newBadge)}</span>` : ''}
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
            ${leadingFitHtml}
            ${matchedItems.map((m) => `<span class="pill-match">✓ ${escapeHtml(m)}</span>`).join('')}
            ${mismatchItems.map((g) => `<span class="pill-mismatch">! ${escapeHtml(g)}</span>`).join('')}
          </div>

          <p class="summary-preview">${escapeHtml(copy.summary)}</p>

          ${
            showReturnBar
              ? `
                <div class="return-prompt-bar">
                  <span>${escapeHtml(t.returnPromptText)}</span>
                  <div class="return-prompt-actions">
                    <button type="button" class="btn btn-sm btn-primary" data-action="quick-archive">${escapeHtml(t.returnPromptConfirm)}</button>
                    <button type="button" class="btn btn-sm btn-ghost" data-action="dismiss-return">${escapeHtml(t.returnPromptDismiss)}</button>
                  </div>
                </div>
              `
              : ''
          }

          <div class="action-bar">
            <div class="status-buttons">
              <button type="button" class="status-btn ${st === 'applied' ? 'active-applied' : ''}" data-action="status" data-status="applied">${escapeHtml(t.btnApplied)}</button>
              <button type="button" class="status-btn ${st === 'starred' ? 'active-starred' : ''}" data-action="status" data-status="starred">${escapeHtml(t.btnStarred)}</button>
              <button type="button" class="status-btn ${st === 'dropped' ? 'active-dropped' : ''}" data-action="status" data-status="dropped">${escapeHtml(t.btnDropped)}</button>
              <div class="card-overflow-wrap">
                <button type="button" class="btn btn-sm" data-action="overflow-toggle" aria-haspopup="true" aria-expanded="${isOverflowOpen ? 'true' : 'false'}">${escapeHtml(t.cardMoreBtn)}</button>
                <div class="card-overflow-menu ${isOverflowOpen ? '' : 'hidden'}" role="menu">
                  <button type="button" class="more-menu-item" data-action="status" data-status="in_progress" role="menuitem">${escapeHtml(t.btnProgress)}</button>
                  <div class="more-menu-divider"></div>
                  <button type="button" class="more-menu-item" data-action="share" role="menuitem">${escapeHtml(t.menuShareLink)}</button>
                  ${
                    hasFixedDdl
                      ? `<button type="button" class="more-menu-item" data-action="ics" role="menuitem">${escapeHtml(t.menuCalendarIcs)}</button>`
                      : ''
                  }
                  <button type="button" class="more-menu-item" data-action="byok" role="menuitem">${escapeHtml(t.menuByok)}</button>
                </div>
              </div>
            </div>
            <div class="utility-buttons">
              ${
                url
                  ? `<a class="btn btn-primary btn-sm" data-action="apply-official" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(t.btnApply)}</a>`
                  : ''
              }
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
                <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                  ${
                    hasFixedDdl
                      ? `<button type="button" class="btn btn-sm btn-ghost" data-action="ics">${escapeHtml(t.menuCalendarIcs)}</button>`
                      : ''
                  }
                  <button type="button" class="btn btn-sm btn-ghost" data-action="byok">${escapeHtml(t.detailByokLink)}</button>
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
        state.openOverflowJobId = null;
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

    const overflowBtn = card.querySelector('[data-action="overflow-toggle"]');
    if (overflowBtn) {
      overflowBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const nextOpen = state.openOverflowJobId === jobId ? null : jobId;
        closeAllMenus();
        state.openOverflowJobId = nextOpen;
        const menu = card.querySelector('.card-overflow-menu');
        if (menu) menu.classList.toggle('hidden', nextOpen !== jobId);
        overflowBtn.setAttribute('aria-expanded', nextOpen === jobId ? 'true' : 'false');
      });
    }

    const applyLink = card.querySelector('[data-action="apply-official"]');
    if (applyLink) {
      applyLink.addEventListener('click', () => {
        trackUmami('apply_official_click', { company: job.company, track: job.track });
        state.recentlyClickedJobId = jobId;
        setTimeout(() => renderDashboard(), 150);
      });
    }

    const qaBtn = card.querySelector('[data-action="quick-archive"]');
    if (qaBtn) {
      qaBtn.addEventListener('click', () => openQuickArchiveModal(job));
    }

    const dismissRetBtn = card.querySelector('[data-action="dismiss-return"]');
    if (dismissRetBtn) {
      dismissRetBtn.addEventListener('click', () => {
        state.recentlyClickedJobId = null;
        renderDashboard();
      });
    }

    card.querySelector('[data-action="toggle"]').addEventListener('click', () => {
      if (state.expandedIds.has(jobId)) state.expandedIds.delete(jobId);
      else state.expandedIds.add(jobId);
      renderDashboard();
    });

    card.querySelectorAll('[data-action="share"]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        closeAllMenus();
        const c = formatCompany(job.company, lang);
        const r = formatRoleTitle(job.role_title, lang);
        const shareUrl = buildShareUrl(window.location.href, job.id);
        const shareText =
          lang === 'en'
            ? [
                `[Open Role] ${c} — ${r}`,
                `${formatTrack(job.track, 'en')} | ${formatJobType(job, 'en')} | ${formatLocation(job.location, 'en')}`,
                `View in JobRadar: ${shareUrl}`,
                `Official Portal: ${job.apply_url}`,
              ].join('\n')
            : [
                `【真在招】${job.company} — ${job.role_title}`,
                `行业：${job.track}｜类型：${job.internship_type}｜地点：${job.location} (${job.work_mode})`,
                `截止：${job.deadline_date || job.deadline}`,
                `JobRadar 直达定位：${shareUrl}`,
                `官网直达：${job.apply_url}`,
              ].join('\n');
        trackUmami('share_deeplink', { company: job.company });
        try {
          await navigator.clipboard.writeText(shareText);
          showToast(t.toastDeepLinkShared);
        } catch (_) {
          window.prompt('Copy:', shareText);
        }
      });
    });

    card.querySelectorAll('[data-action="ics"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        closeAllMenus();
        const ics = buildDeadlineIcs(job, lang);
        if (!ics) return;
        const safeName = String(job.id || 'deadline').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
        downloadTextFile(ics, `jobradar-deadline-${safeName}.ics`, 'text/calendar;charset=utf-8');
        trackUmami('download_ics', { company: job.company });
        showToast(t.toastIcsDownloaded);
      });
    });

    card.querySelectorAll('[data-action="byok"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        closeAllMenus();
        openByokModal(job);
      });
    });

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

function openQuickArchiveModal(job) {
  state.quickArchiveJobId = job.id;
  document.getElementById('quickArchiveJobTitle').textContent = `${formatCompany(job.company, state.lang)} — ${formatRoleTitle(job.role_title, state.lang)}`;
  const existing = state.archive[job.id];
  document.getElementById('quickArchiveStatus').value = existing?.status === 'in_progress' ? 'in_progress' : 'applied';
  document.getElementById('quickArchiveJdInput').value = String(existing?.user_jd_text || existing?.full_jd_text || '');
  document.getElementById('quickArchiveModal').classList.add('open');
}

function openByokModal(job = null) {
  const allJobs = state.feed?.jobs || [];
  const t = getText(state.lang);
  const sel = document.getElementById('byokJobSelect');
  sel.innerHTML = allJobs
    .map(
      (j) =>
        `<option value="${escapeHtml(j.id)}">${escapeHtml(formatCompany(j.company, state.lang))} — ${escapeHtml(formatRoleTitle(j.role_title, state.lang))}</option>`
    )
    .join('');

  const targetId = job?.id || state.byokJobId || allJobs[0]?.id || '';
  state.byokJobId = targetId;
  if (targetId) sel.value = targetId;

  const cfg = loadByokConfig();
  document.getElementById('byokPreset').value = cfg.preset || 'deepseek';
  document.getElementById('byokBaseUrl').value = cfg.baseUrl;
  document.getElementById('byokModel').value = cfg.model;
  document.getElementById('byokApiKey').value = cfg.apiKey;
  document.getElementById('byokRemember').checked = Boolean(cfg.rememberLocal);
  document.getElementById('byokOutput').textContent = t.byokDefaultOut;
  document.getElementById('byokModal').classList.add('open');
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
  downloadTextFile(JSON.stringify(payload, null, 2), `jobradar-backup-${todayHktStr()}.json`, 'application/json');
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
      : `当前显示 ${entries.length} 个已投存档（本机共收录 ${allEntries.length} 条记录）`;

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
              <button type="button" class="btn btn-sm btn-primary" data-arch-action="copy-ai">${escapeHtml(t.archiveCopyAi)}</button>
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
      trackUmami('copy_ai_prep', { company: entry.company });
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
      if (nextJd) trackUmami('save_local_jd', { company: entry.company });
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
  downloadTextFile('\ufeff' + [header.map(csvEsc).join(','), ...rows].join('\n'), `jobradar-tracker-${todayHktStr()}.csv`, 'text/csv;charset=utf-8');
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

  renderProfileSummaryBar();
  renderScheduleStrip();
  renderNewSinceBanner(scopedJobs);
  renderStatusStrip(scopedJobs, today);
  renderJobs(scopedJobs, today);
}

function applyDeepLinkIfPresent() {
  const { jobId, track, loc, level } = parseDeepLinkParams(window.location.search);
  const allJobs = state.feed?.jobs || [];
  if (track && ALL_TRACKS.includes(track)) {
    state.profile.tracks = [track];
  }
  if (loc && ALL_LOCATIONS.includes(loc)) {
    state.profile.locations = [loc];
  }
  if (level && ALL_LEVELS.some((l) => l.key === level)) {
    state.profile.levels = [level];
  }
  if (jobId) {
    const target = allJobs.find((j) => j.id === jobId);
    if (target) {
      if (!state.profile.tracks.includes(target.track)) state.profile.tracks.push(target.track);
      if (!state.profile.levels.includes(target.level)) state.profile.levels.push(target.level);
      const tLocs = Array.isArray(target.locations) && target.locations.length ? target.locations : [target.location];
      if (!tLocs.some((l) => state.profile.locations.includes(l))) {
        state.profile.locations.push(tLocs[0]);
      }
      state.activeTab = 'all';
      state.expandedIds.add(target.id);
      state.deeplinkFocusJobId = target.id;
      setTimeout(() => {
        const el = document.querySelector(`.job-card[data-id="${CSS.escape(target.id)}"]`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 280);
    }
  }
}

function bindGlobalEvents() {
  // Close menus on outside click or Escape
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#moreMenuWrap') && !e.target.closest('.card-overflow-wrap')) {
      closeAllMenus();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAllMenus();
  });

  // Refresh return-from-portal inline prompt when returning from external portal tab
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && state.recentlyClickedJobId && state.activeView === 'radar') {
      renderDashboard();
    }
  });

  // Masthead language switcher
  document.querySelectorAll('[data-lang-btn]').forEach((btn) => {
    btn.addEventListener('click', () => setAppLanguage(btn.dataset.langBtn, true));
  });

  // Header "More" dropdown menu
  const moreBtn = document.getElementById('moreMenuBtn');
  const moreDrop = document.getElementById('moreMenuDropdown');
  moreBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const willOpen = moreDrop.classList.contains('hidden');
    closeAllMenus();
    moreDrop.classList.toggle('hidden', !willOpen);
    moreBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
  });

  document.getElementById('openWhatsNewBtn').addEventListener('click', () => {
    closeAllMenus();
    if (state.activeView !== 'radar') switchMainView('radar');
    openWhatsNewModal();
  });

  document.getElementById('openByokSettingsBtn').addEventListener('click', () => {
    closeAllMenus();
    openByokModal();
  });

  // Primary 2-view switcher
  document.getElementById('viewRadarBtn').addEventListener('click', () => switchMainView('radar'));
  document.getElementById('viewArchiveBtn').addEventListener('click', () => switchMainView('archive'));

  // Profile panel collapse/expand toggle (unfolded by default)
  document.getElementById('toggleProfileBtn').addEventListener('click', () => {
    setProfileDrawerOpen(!state.profileDrawerOpen);
  });

  // Returning-user "New Since Last Visit" banner
  document.getElementById('filterNewSinceBtn').addEventListener('click', () => {
    state.filterOnlySinceLastVisit = !state.filterOnlySinceLastVisit;
    if (state.filterOnlySinceLastVisit) state.activeTab = 'pending';
    renderDashboard();
  });
  document.getElementById('dismissNewSinceBtn').addEventListener('click', () => {
    state.newSinceDismissed = true;
    state.filterOnlySinceLastVisit = false;
    renderDashboard();
  });

  // Quick Archive & Paste-JD Modal
  const qaModal = document.getElementById('quickArchiveModal');
  const closeQa = () => qaModal.classList.remove('open');
  document.getElementById('closeQuickArchiveBtn').addEventListener('click', closeQa);
  document.getElementById('cancelQuickArchiveBtn').addEventListener('click', closeQa);
  qaModal.addEventListener('click', (e) => {
    if (e.target === qaModal) closeQa();
  });
  document.getElementById('saveQuickArchiveBtn').addEventListener('click', () => {
    const jobId = state.quickArchiveJobId;
    if (!jobId) return;
    const status = document.getElementById('quickArchiveStatus').value || 'applied';
    const pastedJd = document.getElementById('quickArchiveJdInput').value.trim();
    const prev = state.userState[jobId]?.status || 'new';
    updateJobUserState(jobId, { status }, getText(state.lang).archiveToastAdded(getText(state.lang).activeStatusLabels[status]), prev);
    if (pastedJd) {
      state.archive = setArchiveUserJd(state.archive, jobId, pastedJd);
      saveJson(ARCHIVE_STORAGE_KEY, state.archive);
      trackUmami('save_local_jd', { source: 'quick_archive' });
    }
    trackUmami('quick_archive_confirm', { has_jd: Boolean(pastedJd) });
    state.recentlyClickedJobId = null;
    closeQa();
    renderDashboard();
    if (state.activeView === 'archive') renderArchiveView();
    if (pastedJd) showToast(getText(state.lang).archiveToastJdSaved);
  });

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
    downloadTextFile(JSON.stringify(payload, null, 2), `jobradar-applied-archive-${todayHktStr()}.json`, 'application/json');
    showToast(state.lang === 'en' ? 'Exported Applied Archive JSON backup' : '已导出已投存档 JSON 备份');
  });

  // Onboarding Tours
  configureTour({
    getLang: () => state.lang,
    onLanguageChange: (lang) => setAppLanguage(lang, false),
    onTourFinishToProfile: () => {
      if (state.activeView !== 'radar') switchMainView('radar');
      setProfileDrawerOpen(true);
      const panel = document.querySelector('[data-tour="profile"]');
      if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
  });
  document.getElementById('startTourBtn').addEventListener('click', () => {
    if (state.activeView !== 'radar') switchMainView('radar');
    startTour();
  });
  document.getElementById('startArchiveTourBtn').addEventListener('click', () => {
    if (state.activeView !== 'archive') switchMainView('archive');
    startArchiveTour();
  });

  // Contribute Modal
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

  // Reset Profile / Reset Filters
  const resetAll = () => {
    state.profile = structuredClone(DEFAULT_PROFILE);
    saveJson(STORAGE_KEYS.profile, state.profile);
    state.sortBy = 'recommended';
    state.onlyStrongFit = false;
    state.filterOnlySinceLastVisit = false;
    document.getElementById('searchInput').value = '';
    document.getElementById('sortSelect').value = 'recommended';
    document.getElementById('onlyMatchToggle').checked = false;
    renderProfilePanel();
    renderDashboard(true);
    showToast(getText(state.lang).toastReset);
  };
  document.getElementById('resetProfileBtn').addEventListener('click', resetAll);
  document.getElementById('resetFiltersBtn').addEventListener('click', resetAll);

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

  // Profile dropdowns
  const bindSelect = (id, key, isNum = false) => {
    document.getElementById(id).addEventListener('change', (e) => {
      state.profile[key] = isNum && e.target.value !== 'working' ? Number(e.target.value) : e.target.value;
      saveJson(STORAGE_KEYS.profile, state.profile);
      renderProfileSummaryBar();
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
      trackUmami('resume_parse', { mode: 'file', skills: parsed.skills.length });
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
    trackUmami('resume_parse', { mode: 'paste', skills: parsed.skills.length });
    renderProfilePanel();
    renderDashboard(true);
    showToast(getText(state.lang).toastResumeSynced(parsed.skills.length));
  });

  // Unified filters & sort
  document.getElementById('searchInput').addEventListener('input', () => renderDashboard());
  document.getElementById('sortSelect').addEventListener('change', (e) => {
    state.sortBy = e.target.value;
    renderDashboard();
  });
  document.getElementById('onlyMatchToggle').addEventListener('change', (e) => {
    state.onlyStrongFit = e.target.checked;
    renderDashboard();
  });

  // Backup / Export inside "More" menu
  document.getElementById('exportJsonBtn').addEventListener('click', () => {
    closeAllMenus();
    exportBackupJson();
  });
  document.getElementById('exportCsvBtn').addEventListener('click', () => {
    closeAllMenus();
    exportCsv();
  });
  const importInput = document.getElementById('importJsonInput');
  document.getElementById('importJsonBtn').addEventListener('click', () => {
    closeAllMenus();
    importInput.click();
  });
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
  document.getElementById('byokJobSelect').addEventListener('change', (e) => {
    state.byokJobId = e.target.value;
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
    const selectedId = document.getElementById('byokJobSelect').value || state.byokJobId;
    const job = (state.feed?.jobs || []).find((j) => j.id === selectedId);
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
  // Record returning-user previous visit date before updating to today
  try {
    const prev = localStorage.getItem(STORAGE_KEYS.lastVisit);
    if (prev && /^\d{4}-\d{2}-\d{2}$/.test(prev) && prev < todayHktStr()) {
      state.prevVisitDate = prev;
    }
    localStorage.setItem(STORAGE_KEYS.lastVisit, todayHktStr());
  } catch (_) {}

  bindGlobalEvents();
  applyStaticTranslations();
  renderProfilePanel();
  try {
    const resp = await fetch('./data/jobs.json', { cache: 'no-store' });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    state.feed = await resp.json();
    applyDeepLinkIfPresent();
    backfillAndPruneArchive();
    renderUnifiedFilterChips();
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
