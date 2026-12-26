/**
 * Interactive Spotlight Onboarding Tour for JobRadar HK/GC.
 * Dims the page while highlighting each functional module with a crisp
 * editorial callout explaining what it does and what action to take.
 */

const TOUR_STORAGE_KEY = 'jobradar_tour_done_v1';

const TOUR_STEPS = [
  {
    selector: '[data-tour="schedule"]',
    title: '每日自动更新机制',
    body: '本雷达每天香港时间 08:00 自动巡检企业官网并下架已关闭岗位。这里实时展示上次更新时间与下次预计更新时间，确保你看到的都是有效网申入口。',
    actionTip: '操作建议：可每周四或周一固定来刷一次，优先投递临近截止的岗位。',
  },
  {
    selector: '[data-tour="profile"]',
    title: '第 1 步：设置求职画像或本地解析简历',
    body: '勾选你的院校、学历、毕业年份、目标行业和意向地点，或切换到右侧标签拖入 PDF/Word 简历（仅在浏览器本地解析，绝不上传服务器）。',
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
    title: '第 3 步：两栏速读岗位 & 一键勾选管理',
    body: '第一栏展示客观信息（行业、暑期/日常、地点、滚动或固定截止机制）；第二栏最左侧是你的专属匹配分，紧随其后列出匹配项与不匹配/门槛提示。',
    actionTip: '操作建议：点「直达官网申请」投完后，顺手点「✅ 已申请」或「❌ 放弃」，进度自动保存在本机浏览器。',
  },
  {
    selector: '[data-tour="toolbar"]',
    title: '第 4 步：导出 Excel 跟踪表与进阶诊断',
    body: '可随时把勾选进度导出为 Excel (CSV) 或 JSON 备份；在任意岗位卡片上点击「AI 诊断」还可填入自己的 API Key 生成 1v1 简历微调建议。',
    actionTip: '随时可在页面右上角点击「新手引导」重新查看本指引。',
  },
];

let currentIdx = 0;
let activeEl = null;
let overlayEl = null;
let popoverEl = null;
let isOpen = false;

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
  const rect = target.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const popWidth = Math.min(360, vw - 24);
  popoverEl.style.width = `${popWidth}px`;

  // Measure height after rendering content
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

function renderStep(idx) {
  clearHighlight();
  const step = TOUR_STEPS[idx];
  if (!step) {
    endTour();
    return;
  }
  const target = document.querySelector(step.selector);
  if (!target) {
    if (idx + 1 < TOUR_STEPS.length) {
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

  const isFirst = idx === 0;
  const isLast = idx === TOUR_STEPS.length - 1;

  popoverEl.innerHTML = `
    <div class="tour-step-meta">
      <span>新手引导 · ${idx + 1} / ${TOUR_STEPS.length}</span>
      <button type="button" class="tour-skip" id="tourSkipBtn">跳过</button>
    </div>
    <h4 class="tour-title">${step.title}</h4>
    <p class="tour-body">${step.body}</p>
    <p class="tour-tip">${step.actionTip}</p>
    <div class="tour-actions">
      <button type="button" class="btn btn-sm" id="tourPrevBtn" ${isFirst ? 'disabled' : ''}>上一步</button>
      <button type="button" class="btn btn-sm btn-primary" id="tourNextBtn">${isLast ? '开始使用' : '下一步 →'}</button>
    </div>
  `;

  popoverEl.classList.remove('hidden');
  overlayEl.classList.remove('hidden');

  document.getElementById('tourSkipBtn').addEventListener('click', endTour);
  document.getElementById('tourPrevBtn').addEventListener('click', () => {
    if (currentIdx > 0) {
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

  // Position immediately and again after smooth scroll settles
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

export function startTour() {
  ensureElements();
  isOpen = true;
  currentIdx = 0;
  renderStep(0);
  window.addEventListener('keydown', handleKeydown);
  window.addEventListener('resize', handleResizeOrScroll);
  window.addEventListener('scroll', handleResizeOrScroll, { passive: true });
}

export function endTour() {
  isOpen = false;
  clearHighlight();
  if (overlayEl) overlayEl.classList.add('hidden');
  if (popoverEl) popoverEl.classList.add('hidden');
  window.removeEventListener('keydown', handleKeydown);
  window.removeEventListener('resize', handleResizeOrScroll);
  window.removeEventListener('scroll', handleResizeOrScroll);
  try {
    localStorage.setItem(TOUR_STORAGE_KEY, '1');
  } catch (_) {}
}

export function maybeStartTourOnFirstVisit() {
  try {
    if (localStorage.getItem(TOUR_STORAGE_KEY) === '1') return;
  } catch (_) {}
  // Slight delay so initial job cards finish rendering before spotlighting first card
  setTimeout(() => {
    startTour();
  }, 320);
}
