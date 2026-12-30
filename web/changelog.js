/**
 * Versioned "What's New" Release Notes & Optional New-Features Mini-Tour.
 * Bump CURRENT_APP_VERSION and update LATEST_RELEASE on each major UI upgrade
 * so returning visitors see a crisp floating summary once per release.
 */

export const CURRENT_APP_VERSION = '2026.12.30-v2';
export const WHATS_NEW_STORAGE_KEY = 'jobradar_seen_version_v1';

export const LATEST_RELEASE = {
  version: CURRENT_APP_VERSION,
  date: '2026-12-30',
  zh: {
    badgeLabel: '功能更新 · 2026.12.30',
    title: 'JobRadar HK/GC 全新体验升级',
    subtitle: '为了让求职筛选更清晰、投后留档更顺手，我们在本次更新中上线了以下改进：',
    closeBtn: '知道了',
    tourBtn: '带我逛逛新功能 →',
    stepLabel: (i, total) => `新功能导览 · ${i} / ${total}`,
    skip: '关闭',
    prev: '上一步',
    next: '下一步 →',
    finish: '完成导览',
    highlights: [
      {
        tag: '01',
        heading: '统一筛选排序 + 新加坡一键展开',
        desc: '合并重复筛选栏并新增 4 种排序；默认聚焦香港与内地一线，点「新加坡/APAC (+N)」可随时一键展开全部亚太岗位。',
      },
      {
        tag: '02',
        heading: '诚实契合标签 & 本周新上进度栏',
        desc: '未传简历时直接展示「高度符合 / 门槛提示」，上传本地简历后升级为精准匹配百分比；合并重复进度栏并新增「本周新上」。',
      },
      {
        tag: '03',
        heading: '三键速筛、投后轻提示 & 日历/分享',
        desc: '「已申请 / 重点 / 放弃」全部直接展示；点官网申请返回后轻提示顺手贴 JD，支持 `?job=` 直达分享链接与 `.ics` 截止日历提醒。',
      },
      {
        tag: '04',
        heading: '合规已投存档（本机自贴完整 JD）',
        desc: '严格遵守版权与平台边界不托管雇主原文，支持在本地浏览器自贴完整 JD 并一键「复制给 AI 备面」或导出 Markdown / CSV。',
      },
    ],
    tourSteps: [
      {
        selector: '[data-tour="filters"]',
        title: '新功能 1：统一筛选排序 & 新加坡一键展开',
        body: '所有行业、地点、类型筛选与排序已收口到这里，不再有重复下拉框。默认聚焦香港 + 内地一线，点「新加坡/APAC (+N)」可一键展开。',
        actionTip: '试着切换排序为「截止最快」或「最新收录」，秒找高优先级岗位。',
      },
      {
        selector: '[data-tour="kpis"]',
        title: '新功能 2：统一进度栏 & 本周新上',
        body: '原本重复的统计卡与状态标签已合二为一，并新增「本周新上」视图，每周回访一眼看出哪些岗位刚刚开放。',
        actionTip: '每次回访还可自动提示距离上次访问新增了多少在招岗位。',
      },
      {
        selector: '[data-tour="first-card"]',
        title: '新功能 3：三键速筛 & 投后顺手贴 JD',
        body: '「✅ 已申请」「⭐ 重点」「❌ 放弃」直接并排展示；点「直达官网申请」返回后，卡片会出现轻提示让你一步标记已投并顺手粘贴官网 JD。',
        actionTip: '点「···」还可一键复制直达分享链接或下载 `.ics` 截止日历提醒。',
      },
      {
        selector: '[data-tour="view-switcher"]',
        title: '新功能 4：已投存档本机自贴 JD 备面',
        body: '在「已投存档」中可随时本机保存官网完整 JD（仅存浏览器不上传），面试前一键复制提示词或导出 Markdown 喂给自己的本地 AI。',
        actionTip: '随时可在右上角「更多 ▾ → ✨ 更新日志」重新查看本次更新。',
      },
    ],
  },
  en: {
    badgeLabel: "WHAT'S NEW · 2026.12.30",
    title: 'JobRadar HK/GC Experience Upgrade',
    subtitle: 'We streamlined filtering, eligibility signals, and post-apply workflows in this release:',
    closeBtn: 'Got it',
    tourBtn: 'Tour New Features →',
    stepLabel: (i, total) => `New Features · ${i} / ${total}`,
    skip: 'Close',
    prev: 'Back',
    next: 'Next →',
    finish: 'Done',
    highlights: [
      {
        tag: '01',
        heading: 'Unified Filters, Sorting & Opt-In Singapore',
        desc: 'Merged duplicate dropdowns and added 4 sort modes. Default view focuses on HK + Mainland Tier-1, with a 1-click "Singapore / APAC (+N)" opt-in chip.',
      },
      {
        tag: '02',
        heading: 'Honest Eligibility Badges & New This Week',
        desc: 'Shows clear fit badges ("Strong Fit" / "Eligibility Flag") before resume upload, upgrading to "Resume Match XX%" once parsed. Added a unified status strip with "New This Week".',
      },
      {
        tag: '03',
        heading: '3-Button Triage, Return Prompt & .ics / Deep-Links',
        desc: 'Applied, Star, and Skip sit directly on every card. Returning from an official portal triggers a gentle prompt to archive & paste the JD, plus direct share links and .ics calendar reminders.',
      },
      {
        tag: '04',
        heading: 'Compliance-First Local JD Archive',
        desc: 'Respects employer copyright by storing objective facts publicly while letting you paste & save official JDs strictly in your local browser for 1-click AI interview prep.',
      },
    ],
    tourSteps: [
      {
        selector: '[data-tour="filters"]',
        title: 'New 1: Unified Filters, Sort & Opt-In Singapore',
        body: 'All Industry, Location, Level chips, Search, and Sort live in one clean bar. Default scope focuses on HK + Mainland Tier-1; click "Singapore / APAC (+N)" anytime.',
        actionTip: 'Try sorting by "Soonest Deadline" or "Newly Added" for faster triage.',
      },
      {
        selector: '[data-tour="kpis"]',
        title: 'New 2: Unified Status Strip & New This Week',
        body: 'Merged duplicate KPI cards and status tabs into one scannable strip, adding "New This Week" so returning visitors immediately spot fresh openings.',
        actionTip: 'Returning visitors also see a slim banner whenever new roles arrived since their last visit.',
      },
      {
        selector: '[data-tour="first-card"]',
        title: 'New 3: Direct 3-Button Triage & Return Prompt',
        body: '"✅ Applied", "⭐ Star", and "❌ Skip" are all 1-click on each card. Clicking "Apply Official ↗" reveals a gentle inline bar to archive & paste the JD right when you return.',
        actionTip: 'Open "···" for direct job share links, .ics calendar reminders, and optional BYOK AI review.',
      },
      {
        selector: '[data-tour="view-switcher"]',
        title: 'New 4: Applied Archive Local JD Vault',
        body: 'Save official JDs strictly inside your local browser so closed links weeks later never break interview prep—and copy or export Markdown/CSV straight to your local AI.',
        actionTip: 'Replay this release summary anytime via "More ▾ → ✨ What\'s New".',
      },
    ],
  },
};

export function hasSeenCurrentRelease() {
  try {
    return localStorage.getItem(WHATS_NEW_STORAGE_KEY) === CURRENT_APP_VERSION;
  } catch (_) {
    return false;
  }
}

export function markCurrentReleaseSeen() {
  try {
    localStorage.setItem(WHATS_NEW_STORAGE_KEY, CURRENT_APP_VERSION);
  } catch (_) {}
}
