/**
 * Unified Language Preference + Welcome Positioning Card + Interactive Spotlight Tour.
 * First-time visitors pick between '简中为主，辅以英文' and 'English' right inside the
 * opening Welcome card, which immediately live-switches both the card and the whole site.
 */

import { LANG_OPTIONS, hasSavedLang } from './i18n.js';

const TOUR_STORAGE_KEY = 'jobradar_tour_done_v3';
const ARCHIVE_TOUR_STORAGE_KEY = 'jobradar_archive_tour_done_v1';

const TOUR_COPY = {
  zh: {
    langPrompt: '选择界面语言 / Language Preference',
    welcome: {
      title: '欢迎来到 JobRadar HK/GC',
      subtitle: '把找岗位的时间，留给真正重要的准备。',
      close: '关闭',
      dismiss: '直接开始使用',
      startTour: '花 20 秒看使用引导 →',
      points: [
        {
          heading: '没有推广置顶与无效推荐',
          desc: '在传统求职软件里，排在前面的常常是付费推广位、猎头搬运岗或早已招满的过期信息，真正契合你的岗位反而被埋在后面。',
        },
        {
          heading: '补齐“只在官网发布”的隐藏岗位',
          desc: '许多顶级投行、买方基金、战略咨询与跨国企业只在自家官网（Greenhouse / Workday 等系统）发布实习与校招，并不会同步到求职软件。',
        },
        {
          heading: '一站归整，按背景极速决策',
          desc: '我们每天香港时间 08:00 自动巡检官网并清理失效链接。勾选你的背景或本地拖入简历（纯浏览器解析，不上传），即可按匹配度与截止日一眼锁定最该投的岗位，直达官网申请。',
        },
      ],
    },
    stepLabel: (i, total) => `新手引导 · ${i} / ${total}`,
    skip: '跳过',
    prev: '上一步',
    next: '下一步 →',
    finish: '开始使用',
    steps: [
      {
        selector: '[data-tour="schedule"]',
        title: '每日自动更新机制',
        body: '本雷达每天香港时间 08:00 自动巡检企业官网并下架已关闭岗位。这里实时展示上次更新时间与下次预计更新时间，确保你看到的都是有效网申入口。',
        actionTip: '操作建议：可每周固定来刷一次，优先投递临近截止的岗位。',
      },
      {
        selector: '[data-tour="profile"]',
        title: '第 1 步：勾选画像或本地解析简历',
        body: '你可以直接勾选院校、学历、毕业年份、目标行业和地点，或切换到「本地解析简历」拖入 PDF/Word——系统会自动帮你把识别到的学校、学历、毕业年份与 GPA 勾好，且简历绝不上传服务器。',
        actionTip: '实时联动：每增删一个行业或地点，下方的统计数字与岗位列表都会立刻刷新。',
      },
      {
        selector: '[data-tour="kpis"]',
        title: '第 2 步：聚焦紧急截止与申请进度',
        body: '这里的 6 个统计卡片会随你上方勾选的画像实时更新，帮你一眼看清当前符合条件的有多少「待处理」和「14天内截止」。',
        actionTip: '操作建议：直接点击「14天内截止」卡片，优先处理时间最紧的岗位。',
      },
      {
        selector: '[data-tour="first-card"]',
        title: '第 3 步：雷达看精简 & 投后收录存档',
        body: '岗位雷达只展示客观结构化要素（行业、类型、地点、截止机制与匹配分/门槛提示），帮你极速筛选并直达官网。',
        actionTip: '完整闭环：点「直达官网申请」投完后，顺手点「✅ 已申请」或「🎯 笔面试中」，岗位会自动收录进「已投存档」。',
      },
      {
        selector: '[data-tour="view-switcher"]',
        title: '第 4 步：已投存档（合规边界 · 自贴完整 JD 防下架）',
        body: '请注意：并非每个岗位都自带完整 JD（受部分企业官网数据保护与平台条款限制，本站严格合规不抓取全文）。投递时可顺手把官网 JD 粘贴进对应存档卡片，仅存本机浏览器，面试前一键复制或导出 Markdown / CSV 喂给本地 AI。',
        actionTip: '操作建议：首次点进「已投存档」时会有 3 步专属指引，带你 10 秒上手自贴 JD 与 AI 备面导出。',
      },
      {
        selector: '[data-tour="toolbar"]',
        title: '第 5 步：导出跟踪表与进阶诊断',
        body: '可随时把勾选进度导出为 Excel (CSV) 或 JSON 备份；在任意岗位卡片上点击「AI 诊断」还可填入自己的 API Key 生成 1v1 简历微调建议。',
        actionTip: '随时可在页面右上角切换语言或点击「新手引导」重新查看本指引。',
      },
    ],
  },
  en: {
    langPrompt: 'Choose Language / 选择界面语言',
    welcome: {
      title: 'Welcome to JobRadar HK/GC',
      subtitle: 'Spend less time hunting for open links—and more time preparing to win offers.',
      close: 'Close',
      dismiss: 'Start Browsing',
      startTour: '20-Second Quick Tour →',
      points: [
        {
          heading: 'Zero Promoted Ads or Stale Clutter',
          desc: 'Traditional job boards bury the best roles beneath sponsored listings, agency reposts, and already-closed openings.',
        },
        {
          heading: 'Direct Access to Official "Hidden" Portals',
          desc: 'Top investment banks, hedge funds, consulting firms, and MNCs often publish internships exclusively on their own ATS portals (Greenhouse, Workday, Ashby) without syndicating to job boards.',
        },
        {
          heading: 'All Verified Openings in One Fast Workspace',
          desc: 'We automatically check official portals daily at 08:00 HKT. Select your background or drop a resume locally (parsed strictly in-browser—never uploaded) to rank roles by fit, deadlines, and visa/NOL eligibility.',
        },
      ],
    },
    stepLabel: (i, total) => `Quick Tour · ${i} / ${total}`,
    skip: 'Skip',
    prev: 'Back',
    next: 'Next →',
    finish: 'Get Started',
    steps: [
      {
        selector: '[data-tour="schedule"]',
        title: 'Automated Daily Portal Checks',
        body: 'Official ATS portals are checked daily at 08:00 HKT to surface new openings and remove closed links. Check the last and next scheduled update times right here.',
        actionTip: 'Tip: Check in once or twice a week and prioritize fixed deadlines first.',
      },
      {
        selector: '[data-tour="profile"]',
        title: 'Step 1: Set Profile or Parse Resume Locally',
        body: 'Pick your university tier, degree, graduation year, tracks, and cities—or drop a PDF/DOCX resume locally. Detected fields auto-fill your 6-option profile with zero server upload.',
        actionTip: 'Live Sync: Toggling any track or city immediately refreshes the KPI counters and job list below.',
      },
      {
        selector: '[data-tour="kpis"]',
        title: 'Step 2: Track Deadlines & Application Progress',
        body: 'These 6 metric cards stay synced to your selected profile scope so you immediately see how many matching roles are Due ≤14 Days or To Review.',
        actionTip: 'Tip: Click "Due ≤14 Days" to focus on urgent fixed-deadline applications first.',
      },
      {
        selector: '[data-tour="first-card"]',
        title: 'Step 3: Concise Radar Scan & Auto-Tracking',
        body: 'Job Radar shows objective structured facts (Industry, Type, Location, Deadline, Match Score & eligibility flags) so you can scan quickly and jump straight to official portals.',
        actionTip: 'Workflow: After applying on the official site, click "✅ Applied" or "🎯 Interviewing" to save the role into your Applied Archive.',
      },
      {
        selector: '[data-tour="view-switcher"]',
        title: 'Step 4: Applied Archive (Paste Full JD Locally · AI Prep)',
        body: 'Note: Not every role includes a verbatim JD—we strictly respect employer data protection and website terms by not scraping full text. Paste the official JD into your archived card when applying (stored strictly in your local browser) so closed links never disrupt interview prep or local AI exports.',
        actionTip: 'Tip: Your first visit to "Applied Archive" includes a quick 3-step guide covering local JD paste, retention, and AI export.',
      },
      {
        selector: '[data-tour="toolbar"]',
        title: 'Step 5: Export CSV Tracker & Optional AI Review',
        body: 'Export your progress to Excel (CSV) or JSON anytime, or click "AI Review" on any role to use your own API key (BYOK) for tailored resume and outreach feedback.',
        actionTip: 'You can switch languages or replay this tour anytime from the top bar.',
      },
    ],
  },
};

const ARCHIVE_TOUR_COPY = {
  zh: {
    stepLabel: (i, total) => `已投存档指引 · ${i} / ${total}`,
    skip: '跳过',
    prev: '上一步',
    next: '下一步 →',
    finish: '知道了',
    steps: [
      {
        selector: '[data-archive-tour="banner"]',
        title: '合规边界 · 投递时顺手自贴完整 JD',
        body: '并非每个岗位都自带完整 JD：受企业官网数据保护与平台条款限制，本站只收录客观结构化要素，不抓取和托管雇主原文。网申时顺手展开卡片，将官网 JD 粘贴到「本地完整 JD 备忘」保存即可防下架，数据仅存在你的本机浏览器。',
        actionTip: '卡片状态：未粘贴时显示「仅含结构化要点 · 可自贴原文」，保存后自动变为「已本机保全完整 JD」。',
      },
      {
        selector: '[data-archive-tour="controls"]',
        title: '全文检索 & 按投递日自动清理',
        body: '支持按公司、岗位、自贴 JD 原文关键词或个人备注秒搜；自动清理周期按「投递日期」起算（默认 6 个月，可切 1 年或永久保留），绝不会在网申截止后的面试期误删。',
        actionTip: '随时也可点击卡片右侧「移出存档」手动删除（误删可立即点撤销恢复）。',
      },
      {
        selector: '[data-archive-tour="exports"]',
        title: '一键喂给本地 AI 备面 & 导出优先逻辑',
        body: '点击卡片上的「📋 复制给 AI 备面」或这里的 Markdown / CSV 导出时，系统会优先带出你本机粘贴保存的完整 JD；若未粘贴，则自动优雅回退为结构化要点与要求，直接发给 Claude / Antigravity / Cursor / ChatGPT 即可开练。',
        actionTip: '随时可点击上方「📖 存档操作指引」重新查看本说明。',
      },
    ],
  },
  en: {
    stepLabel: (i, total) => `Archive Guide · ${i} / ${total}`,
    skip: 'Skip',
    prev: 'Back',
    next: 'Next →',
    finish: 'Got it',
    steps: [
      {
        selector: '[data-archive-tour="banner"]',
        title: 'Compliance Boundary · Paste Full JD Locally',
        body: 'Not every listing includes a verbatim JD—to respect employer data protection and website terms, JobRadar indexes objective structured facts only. Expand any card and paste the official JD into "Local Full JD Vault" when applying; it stays strictly in your local browser.',
        actionTip: 'Status badge: Automatically upgrades from "Structured Brief · Paste JD Locally" to "Full JD Saved Locally" once saved.',
      },
      {
        selector: '[data-archive-tour="controls"]',
        title: 'Search Pasted JDs & Application-Date Retention',
        body: 'Search across company names, your locally pasted JDs, and personal notes. Auto-cleanup is measured strictly from your application date (6 months default, or switch to 1 year / manual only) so post-deadline interviews stay protected.',
        actionTip: 'You can also remove any individual entry anytime—with instant Undo.',
      },
      {
        selector: '[data-archive-tour="exports"]',
        title: '1-Click Local AI Prep & Export Priority',
        body: 'Clicking "📋 Copy for AI Prep" or exporting Markdown / CSV automatically prioritizes your locally saved full JD, and gracefully falls back to structured facts if none was pasted—ready for Claude, Antigravity, Cursor, or ChatGPT.',
        actionTip: 'Click "📖 Archive Guide" above anytime to replay this walkthrough.',
      },
    ],
  },
};

let currentIdx = 0;
let activeTourMode = 'main'; // 'main' | 'archive'
let activeEl = null;
let overlayEl = null;
let popoverEl = null;
let isOpen = false;
let getLangFn = () => 'zh';
let onLangChangeFn = () => {};

function ensureElements() {
  if (!overlayEl) {
    overlayEl = document.createElement('div');
    overlayEl.className = 'tour-backdrop hidden';
    overlayEl.addEventListener('click', endTour);
    document.body.appendChild(overlayEl);
  }
  if (!popoverEl) {
    popoverEl = document.createElement('div');
    popoverEl.className = 'tour-popover hidden';
    popoverEl.setAttribute('role', 'dialog');
    popoverEl.setAttribute('aria-modal', 'true');
    document.body.appendChild(popoverEl);
  }
}

function clearHighlight() {
  if (activeEl) {
    activeEl.classList.remove('tour-spotlight');
    activeEl = null;
  }
}

function positionPopover(target) {
  popoverEl.classList.remove('tour-welcome-card');
  const rect = target.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const popWidth = Math.min(360, vw - 24);
  popoverEl.style.width = `${popWidth}px`;
  popoverEl.style.transform = '';

  const popRect = popoverEl.getBoundingClientRect();
  const popHeight = popRect.height || 210;

  let top = rect.bottom + 12;
  if (top + popHeight > vh - 16) {
    const above = rect.top - popHeight - 12;
    top = above >= 16 ? above : Math.max(16, vh - popHeight - 16);
  }

  let left = rect.left;
  if (left + popWidth > vw - 12) {
    left = vw - popWidth - 12;
  }
  left = Math.max(12, left);

  popoverEl.style.top = `${Math.round(top)}px`;
  popoverEl.style.left = `${Math.round(left)}px`;
}

function renderWelcome() {
  clearHighlight();
  const lang = getLangFn();
  const copy = TOUR_COPY[lang] || TOUR_COPY.zh;
  const w = copy.welcome;

  popoverEl.classList.add('tour-welcome-card');
  popoverEl.style.width = '';
  popoverEl.style.top = '50%';
  popoverEl.style.left = '50%';
  popoverEl.style.transform = 'translate(-50%, -50%)';

  const langButtonsHtml = LANG_OPTIONS.map(
    (opt) => `
      <button type="button" class="lang-choice-btn ${lang === opt.key ? 'active' : ''}" data-welcome-lang="${opt.key}">
        ${opt.label}
      </button>
    `
  ).join('');

  const pointsHtml = w.points
    .map(
      (pt, i) => `
      <div class="welcome-point">
        <span class="welcome-num">0${i + 1}</span>
        <div>
          <strong>${pt.heading}</strong>
          <p>${pt.desc}</p>
        </div>
      </div>
    `
    )
    .join('');

  popoverEl.innerHTML = `
    <div class="welcome-header">
      <div>
        <div class="welcome-kicker">JOBRADAR HK / GC</div>
        <h3 class="welcome-title">${w.title}</h3>
        <p class="welcome-sub">${w.subtitle}</p>
      </div>
      <button type="button" class="tour-skip" id="tourSkipBtn" aria-label="${w.close}">${w.close}</button>
    </div>

    <div class="welcome-lang-box">
      <span class="welcome-lang-label">${copy.langPrompt}</span>
      <div class="welcome-lang-options">${langButtonsHtml}</div>
    </div>

    <div class="welcome-points">${pointsHtml}</div>

    <div class="welcome-actions">
      <button type="button" class="btn" id="welcomeDismissBtn">${w.dismiss}</button>
      <button type="button" class="btn btn-primary" id="welcomeStartTourBtn">${w.startTour}</button>
    </div>
  `;

  popoverEl.classList.remove('hidden');
  overlayEl.classList.remove('hidden');

  popoverEl.querySelectorAll('[data-welcome-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onLangChangeFn(btn.dataset.welcomeLang);
      renderWelcome();
    });
  });

  document.getElementById('tourSkipBtn').addEventListener('click', endTour);
  document.getElementById('welcomeDismissBtn').addEventListener('click', endTour);
  document.getElementById('welcomeStartTourBtn').addEventListener('click', () => {
    currentIdx = 1;
    renderStep(1);
  });
}

function renderStep(idx) {
  if (activeTourMode === 'main' && idx === 0) {
    renderWelcome();
    return;
  }

  const lang = getLangFn();
  const copy = activeTourMode === 'archive' ? ARCHIVE_TOUR_COPY[lang] || ARCHIVE_TOUR_COPY.zh : TOUR_COPY[lang] || TOUR_COPY.zh;
  const steps = copy.steps;
  const step = steps[idx - 1];
  if (!step) {
    endTour();
    return;
  }

  clearHighlight();
  const target = document.querySelector(step.selector);
  if (!target) {
    if (idx < steps.length) {
      currentIdx = idx + 1;
      renderStep(currentIdx);
    } else {
      endTour();
    }
    return;
  }

  activeEl = target;
  target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  target.classList.add('tour-spotlight');

  const isLast = idx === steps.length;
  const disablePrev = activeTourMode === 'archive' && idx === 1;

  popoverEl.innerHTML = `
    <div class="tour-step-meta">
      <span>${copy.stepLabel(idx, steps.length)}</span>
      <button type="button" class="tour-skip" id="tourSkipBtn">${copy.skip}</button>
    </div>
    <h4 class="tour-title">${step.title}</h4>
    <p class="tour-body">${step.body}</p>
    <p class="tour-tip">${step.actionTip}</p>
    <div class="tour-actions">
      <button type="button" class="btn btn-sm" id="tourPrevBtn" ${disablePrev ? 'disabled' : ''}>${copy.prev}</button>
      <button type="button" class="btn btn-sm btn-primary" id="tourNextBtn">${isLast ? copy.finish : copy.next}</button>
    </div>
  `;

  popoverEl.classList.remove('hidden');
  overlayEl.classList.remove('hidden');

  document.getElementById('tourSkipBtn').addEventListener('click', endTour);
  document.getElementById('tourPrevBtn').addEventListener('click', () => {
    const minIdx = activeTourMode === 'archive' ? 1 : 0;
    if (currentIdx > minIdx) {
      currentIdx -= 1;
      renderStep(currentIdx);
    }
  });
  document.getElementById('tourNextBtn').addEventListener('click', () => {
    if (isLast) {
      endTour();
    } else {
      currentIdx += 1;
      renderStep(currentIdx);
    }
  });

  positionPopover(target);
  setTimeout(() => {
    if (isOpen && activeEl === target) positionPopover(target);
  }, 260);
}

function handleKeydown(e) {
  if (!isOpen) return;
  if (e.key === 'Escape') endTour();
}

function handleResizeOrScroll() {
  if (!isOpen || !activeEl) return;
  positionPopover(activeEl);
}

export function configureTour({ getLang, onLanguageChange }) {
  if (getLang) getLangFn = getLang;
  if (onLanguageChange) onLangChangeFn = onLanguageChange;
}

export function startTour() {
  ensureElements();
  activeTourMode = 'main';
  isOpen = true;
  currentIdx = 0;
  renderStep(0);
  window.addEventListener('keydown', handleKeydown);
  window.addEventListener('resize', handleResizeOrScroll);
  window.addEventListener('scroll', handleResizeOrScroll, { passive: true });
}

export function startArchiveTour() {
  ensureElements();
  activeTourMode = 'archive';
  isOpen = true;
  currentIdx = 1;
  renderStep(1);
  window.addEventListener('keydown', handleKeydown);
  window.addEventListener('resize', handleResizeOrScroll);
  window.addEventListener('scroll', handleResizeOrScroll, { passive: true });
}

export function endTour() {
  const finishedMode = activeTourMode;
  isOpen = false;
  clearHighlight();
  if (overlayEl) overlayEl.classList.add('hidden');
  if (popoverEl) {
    popoverEl.classList.add('hidden');
    popoverEl.classList.remove('tour-welcome-card');
  }
  window.removeEventListener('keydown', handleKeydown);
  window.removeEventListener('resize', handleResizeOrScroll);
  window.removeEventListener('scroll', handleResizeOrScroll);
  try {
    if (finishedMode === 'archive') {
      localStorage.setItem(ARCHIVE_TOUR_STORAGE_KEY, '1');
    } else {
      localStorage.setItem(TOUR_STORAGE_KEY, '1');
    }
  } catch (_) {}
}

export function maybeStartTourOnFirstVisit() {
  try {
    if (hasSavedLang() && localStorage.getItem(TOUR_STORAGE_KEY) === '1') return;
  } catch (_) {}
  setTimeout(() => {
    startTour();
  }, 240);
}

export function maybeStartArchiveTourOnFirstVisit() {
  if (isOpen) return;
  try {
    if (localStorage.getItem(ARCHIVE_TOUR_STORAGE_KEY) === '1') return;
  } catch (_) {}
  setTimeout(() => {
    if (!isOpen) startArchiveTour();
  }, 200);
}
