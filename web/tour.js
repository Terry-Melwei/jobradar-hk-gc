/**
 * Unified Language Preference + Welcome Positioning Card + Interactive Spotlight Tour.
 * First-time visitors pick between '简中为主，辅以英文' and 'English' right inside the
 * opening Welcome card, which immediately live-switches both the card and the whole site.
 */

import { LANG_OPTIONS, hasSavedLang } from './i18n.js';
import {
  LATEST_RELEASE,
  hasSeenCurrentRelease,
  markCurrentReleaseSeen,
} from './changelog.js';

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
      sec1Label: '一 · 为什么用 JobRadar',
      sec2Label: '二 · 岗位更新与扩容机制',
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
          desc: '勾选你的背景或本地拖入简历（纯浏览器解析，不上传），即可按契合度与截止日一眼锁定最该投的岗位，直达官网申请。',
        },
      ],
      updateRules: [
        {
          badge: '每日',
          heading: '已接入企业官网 · 每日 08:00 (HKT) 自动更新',
          desc: '每天早上自动巡检已直连的企业官方招聘系统，新岗自动上线、已关闭或过期链接自动下架。',
        },
        {
          badge: '每周',
          heading: '新增头部机构与非标官网 · 每周巡检 & 双周扩容',
          desc: '每周检查接口健康度并持续排查新开放的头部公司官网接口；双周人工核验补充 MBB、外资投行、太古、科技大厂等非标准系统新岗。',
        },
      ],
    },
    stepLabel: (i, total) => `新手引导 · ${i} / ${total}`,
    skip: '跳过',
    prev: '上一步',
    next: '下一步 →',
    finish: '开始你的求职之旅 →',
    steps: [
      {
        selector: '[data-tour="schedule"]',
        title: '每日自动更新 + 定期扩容',
        body: '已接入企业官网每天香港时间 08:00 自动巡检并清理失效链接；每周巡检新接口、双周补充非标名企新岗。这里实时展示上次与下次更新时间。',
        actionTip: '操作建议：可每周固定来刷一次，优先投递临近截止的岗位。',
      },
      {
        selector: '[data-tour="profile"]',
        title: '第 1 步：个人画像 & 本地简历解析',
        body: '默认展开方便直接配置院校、学历、毕业年份、粤语、GPA 与签证，或点击右侧「本地解析简历」拖入 PDF/Word 纯浏览器打分（绝不上传服务器）；配好后随时可点「收起画像」腾出更大浏览空间。',
        actionTip: '提示：解析简历后，岗位卡片会自动从「高度符合」升级为「简历匹配 XX%」并标出命中技能。',
      },
      {
        selector: '[data-tour="filters"]',
        title: '第 2 步：统一筛选、排序与新加坡一键展开',
        body: '所有行业、地点、岗位类型、搜索与排序（默认推荐 / 截止最快 / 最新收录 / 匹配最高）都在这一处完成，不再重复筛选。默认聚焦香港 + 内地一线，点「新加坡/APAC (+N)」可随时一键展开。',
        actionTip: '移动端支持横向滑动筛选标签，单手即可极速定位目标岗位。',
      },
      {
        selector: '[data-tour="kpis"]',
        title: '第 3 步：统一进度栏 & 本周新上',
        body: '点击即可切换「待处理 / 本周新上 / 14天内截止 / 重点待投 / 已申请 / 笔面试中」，数字随上方筛选条件实时更新。',
        actionTip: '每周回访时直接点「本周新上」或「14天内截止」，10 秒抓出最该投的新岗。',
      },
      {
        selector: '[data-tour="first-card"]',
        title: '第 4 步：三键速筛 & 投后顺手存档',
        body: '卡片左侧直接提供「✅ 已申请」「⭐ 重点」「❌ 放弃」三大高频操作，其余功能（笔面试中、复制直达分享链接、加入日历 .ics、可选 BYOK 诊断）收在「···」菜单中。',
        actionTip: '贴心联动：点「直达官网申请」投完切回本页后，卡片会轻提示「标记已投 & 顺手贴 JD」，一键收录不遗漏。',
      },
      {
        selector: '[data-tour="view-switcher"]',
        title: '第 5 步：已投存档（合规边界 · 自贴完整 JD 防下架）',
        body: '受部分企业官网数据保护与平台条款限制，本站只收录客观结构化要素不抓取全文。投递时顺手把官网 JD 粘贴到「已投存档」仅存本机浏览器，面试前一键复制或导出 Markdown / CSV 喂给本地 AI。',
        actionTip: '导出备份、导入备份与 AI 诊断设置均已收进右上角「更多 ▾」菜单。',
      },
      {
        selector: '[data-tour="profile"]',
        title: '准备出发：配置画像或本地解析简历',
        body: '指引已完成！现在回到顶部个人画像区——你可以先勾选 6 维背景条件，或者直接切换到「本地解析简历」拖入/粘贴简历，开启你的高效求职之旅。',
        actionTip: '点击下方按钮即可直接在这里开始设置，简历仅在浏览器本地解析，绝不上传。',
        isProfileHandoff: true,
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
      sec1Label: 'Part 1 · Why JobRadar',
      sec2Label: 'Part 2 · Update & Expansion Cadence',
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
          desc: 'Set your background or drop a resume locally (parsed strictly in-browser—never uploaded) to rank roles by eligibility, deadlines, and HK NOL fit.',
        },
      ],
      updateRules: [
        {
          badge: 'Daily',
          heading: 'Connected Employer Portals · Daily 08:00 HKT',
          desc: 'Already-connected official ATS boards are checked automatically every morning to publish new openings and remove closed links.',
        },
        {
          badge: 'Weekly',
          heading: 'New Employers & Curated Portals · Weekly & Biweekly',
          desc: 'Weekly health & new-interface patrols expand our connected company list, alongside biweekly manual verification of non-ATS flagship firms (MBB, BB banks, Swire, major tech).',
        },
      ],
    },
    stepLabel: (i, total) => `Quick Tour · ${i} / ${total}`,
    skip: 'Skip',
    prev: 'Back',
    next: 'Next →',
    finish: 'Start Your Journey →',
    steps: [
      {
        selector: '[data-tour="schedule"]',
        title: 'Daily Portal Checks + Regular Expansion',
        body: 'Connected employer portals update automatically every day at 08:00 HKT; new companies and curated flagship openings are added on weekly/biweekly cycles.',
        actionTip: 'Tip: Check in once or twice a week and prioritize fixed deadlines first.',
      },
      {
        selector: '[data-tour="profile"]',
        title: 'Step 1: Personal Profile & Local Resume Parser',
        body: 'Open by default so you can set your university, degree, grad year, Cantonese, GPA, and visa—or switch to "Local Resume Parser" (100% in-browser, zero upload). Click "Hide Profile" anytime for extra screen room.',
        actionTip: 'Tip: Once a resume is parsed, cards automatically upgrade from "Strong Fit" to "Resume Match XX%" with matched skills.',
      },
      {
        selector: '[data-tour="filters"]',
        title: 'Step 2: Unified Filters, Sort & Opt-In Singapore',
        body: 'Search, sort (Recommended / Soonest Deadline / Newly Added / Best Match), and toggle Industry, Location, and Level in one place. Default view focuses on HK + Mainland Tier-1; click "Singapore / APAC (+N)" anytime to include APAC roles.',
        actionTip: 'Tip: On mobile, filter chips scroll smoothly horizontally for fast one-hand browsing.',
      },
      {
        selector: '[data-tour="kpis"]',
        title: 'Step 3: Unified Status Strip & New This Week',
        body: 'Switch instantly between To Review, New This Week, Due ≤14 Days, Shortlisted, Applied, and Interviewing—counts update live with your filters.',
        actionTip: 'Tip: Returning visitors can click "New This Week" or "Due ≤14 Days" to spot urgent openings in seconds.',
      },
      {
        selector: '[data-tour="first-card"]',
        title: 'Step 4: Core Triage Actions & Return-from-Portal Prompt',
        body: 'Core triage buttons ("✅ Applied", "⭐ Star", "❌ Skip") sit directly on each card, while secondary tools (Interviewing, Direct Share Link, .ics Calendar, optional BYOK) live neatly inside "···".',
        actionTip: 'Smooth workflow: After clicking "Apply Official ↗", a gentle bar appears on the card so you can mark Applied and paste the JD in one step.',
      },
      {
        selector: '[data-tour="view-switcher"]',
        title: 'Step 5: Applied Archive (Paste Full JD Locally · AI Prep)',
        body: 'To respect employer data protection and website terms, JobRadar indexes objective facts only. Paste the official JD locally into your archived card when applying so closed links never disrupt interview prep or local AI exports.',
        actionTip: 'Export CSV, Backup JSON, and BYOK settings live neatly inside the top-right "More ▾" menu.',
      },
      {
        selector: '[data-tour="profile"]',
        title: 'Ready to Start: Set Profile or Parse Local Resume',
        body: 'You are all set! Right here in the Profile Panel, set your 6-field background or switch to Local Resume Parser to personalize matches and start your JobRadar journey.',
        actionTip: 'Click below to start right here—your resume is parsed strictly in-browser and never leaves your device.',
        isProfileHandoff: true,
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
let activeTourMode = 'main'; // 'main' | 'archive' | 'whatsnew'
let activeEl = null;
let overlayEl = null;
let popoverEl = null;
let isOpen = false;
let getLangFn = () => 'zh';
let onLangChangeFn = () => {};
let onTourFinishToProfileFn = null;

function nudgePopover() {
  if (!popoverEl) return;
  popoverEl.classList.remove('tour-popover-nudge');
  void popoverEl.offsetWidth;
  popoverEl.classList.add('tour-popover-nudge');
  setTimeout(() => popoverEl?.classList.remove('tour-popover-nudge'), 320);
}

function ensureElements() {
  if (!overlayEl) {
    overlayEl = document.createElement('div');
    overlayEl.className = 'tour-backdrop hidden';
    // Never dismiss tour on accidental grey backdrop click — gently nudge popover instead
    overlayEl.addEventListener('click', (e) => {
      e.stopPropagation();
      nudgePopover();
    });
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

  const updateRulesHtml = (w.updateRules || [])
    .map(
      (r) => `
      <div class="welcome-point">
        <span class="welcome-num">${r.badge}</span>
        <div>
          <strong>${r.heading}</strong>
          <p>${r.desc}</p>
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

    <div class="welcome-section-label">${w.sec1Label}</div>
    <div class="welcome-points">${pointsHtml}</div>

    <div class="welcome-section-label">${w.sec2Label}</div>
    <div class="welcome-points">${updateRulesHtml}</div>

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

function renderWhatsNewCard() {
  clearHighlight();
  const lang = getLangFn();
  const rel = LATEST_RELEASE[lang] || LATEST_RELEASE.zh;

  popoverEl.classList.add('tour-welcome-card');
  popoverEl.style.width = '';
  popoverEl.style.top = '50%';
  popoverEl.style.left = '50%';
  popoverEl.style.transform = 'translate(-50%, -50%)';

  const itemsHtml = rel.highlights
    .map(
      (h) => `
      <div class="welcome-point">
        <span class="welcome-num">${h.tag}</span>
        <div>
          <strong>${h.heading}</strong>
          <p>${h.desc}</p>
        </div>
      </div>
    `
    )
    .join('');

  popoverEl.innerHTML = `
    <div class="welcome-header">
      <div>
        <div class="welcome-kicker">${rel.badgeLabel}</div>
        <h3 class="welcome-title">${rel.title}</h3>
        <p class="welcome-sub">${rel.subtitle}</p>
      </div>
      <button type="button" class="tour-skip" id="tourSkipBtn" aria-label="${rel.closeBtn}">${rel.closeBtn}</button>
    </div>

    <div class="welcome-points">${itemsHtml}</div>

    <div class="welcome-actions">
      <button type="button" class="btn" id="whatsNewDismissBtn">${rel.closeBtn}</button>
      <button type="button" class="btn btn-primary" id="whatsNewTourBtn">${rel.tourBtn}</button>
    </div>
  `;

  popoverEl.classList.remove('hidden');
  overlayEl.classList.remove('hidden');

  document.getElementById('tourSkipBtn').addEventListener('click', endTour);
  document.getElementById('whatsNewDismissBtn').addEventListener('click', endTour);
  document.getElementById('whatsNewTourBtn').addEventListener('click', () => {
    markCurrentReleaseSeen();
    currentIdx = 1;
    renderStep(1);
  });
}

function renderStep(idx) {
  if (activeTourMode === 'main' && idx === 0) {
    renderWelcome();
    return;
  }
  if (activeTourMode === 'whatsnew' && idx === 0) {
    renderWhatsNewCard();
    return;
  }

  const lang = getLangFn();
  const copy =
    activeTourMode === 'archive'
      ? ARCHIVE_TOUR_COPY[lang] || ARCHIVE_TOUR_COPY.zh
      : activeTourMode === 'whatsnew'
        ? LATEST_RELEASE[lang] || LATEST_RELEASE.zh
        : TOUR_COPY[lang] || TOUR_COPY.zh;
  const steps = activeTourMode === 'whatsnew' ? copy.tourSteps : copy.steps;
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
  const isProfileHandoff = Boolean(step.isProfileHandoff);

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
      if (isProfileHandoff && onTourFinishToProfileFn) {
        onTourFinishToProfileFn();
      }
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

export function configureTour({ getLang, onLanguageChange, onTourFinishToProfile }) {
  if (getLang) getLangFn = getLang;
  if (onLanguageChange) onLangChangeFn = onLanguageChange;
  if (onTourFinishToProfile) onTourFinishToProfileFn = onTourFinishToProfile;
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

export function openWhatsNewModal() {
  ensureElements();
  activeTourMode = 'whatsnew';
  isOpen = true;
  currentIdx = 0;
  renderStep(0);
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
    } else if (finishedMode === 'whatsnew') {
      markCurrentReleaseSeen();
    } else {
      localStorage.setItem(TOUR_STORAGE_KEY, '1');
      markCurrentReleaseSeen();
    }
  } catch (_) {}
}

export function maybeStartTourOnFirstVisit() {
  let doneMain = false;
  try {
    doneMain = hasSavedLang() && localStorage.getItem(TOUR_STORAGE_KEY) === '1';
  } catch (_) {}

  if (!doneMain) {
    setTimeout(() => {
      startTour();
    }, 240);
    return;
  }

  // Returning visitor after a new release -> show What's New floating modal once
  if (!hasSeenCurrentRelease()) {
    setTimeout(() => {
      if (!isOpen) openWhatsNewModal();
    }, 260);
  }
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
