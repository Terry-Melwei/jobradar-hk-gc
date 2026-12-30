/**
 * Bilingual i18n module for JobRadar HK/GC.
 * Supports:
 *  - 'zh': 简中为主，辅以英文
 *  - 'en': English (pure English UI & structured English job cards)
 */

export const LANG_STORAGE_KEY = 'jobradar_lang_v1';

export const LANG_OPTIONS = [
  { key: 'zh', label: '简中为主，辅以英文' },
  { key: 'en', label: 'English' },
];

export const TRACK_EN = {
  管理与战略咨询: 'Management & Strategy Consulting',
  投行与资本市场: 'Investment Banking & Capital Markets',
  买方投研与一级市场: 'Buy-Side, Hedge Funds & PE/VC',
  '科技/AI战略与商分': 'Tech & AI Strategy / BizOps',
  '跨国企业管培/商分/财务': 'MNC Management Trainee & Commercial',
};

export const LEVEL_EN = {
  intern_summer: '2027 Summer Intern',
  intern_daily: 'Off-Cycle / Daily Intern',
  grad: 'Graduate / Entry-Level',
  junior: 'Junior (1–3 Yrs)',
  senior: 'Senior (3+ Yrs)',
};

export const LEVEL_ZH = {
  intern_summer: '暑期实习 (Summer)',
  intern_daily: '日常/Off-cycle 实习',
  grad: '应届全职 (Grad)',
  junior: '社招 Junior (1-3年)',
  senior: '社招 Senior (3年+)',
};

export const LOC_EN = {
  香港: 'Hong Kong',
  深圳: 'Shenzhen',
  上海: 'Shanghai',
  北京: 'Beijing',
  '新加坡/APAC': 'Singapore / APAC',
  新加坡: 'Singapore',
  远程: 'Remote',
  '香港/内地': 'Hong Kong / Mainland China',
  '上海/北京/深圳': 'Shanghai / Beijing / Shenzhen',
  '香港/新加坡/上海': 'Hong Kong / Singapore / Shanghai',
  '香港/内地/新加坡': 'Hong Kong / Mainland / Singapore',
  '北京/上海': 'Beijing / Shanghai',
};

export const WORK_MODE_EN = {
  线下: 'On-site',
  混合: 'Hybrid',
  远程: 'Remote',
};

export const UI_TEXT = {
  zh: {
    pageTitle: 'JobRadar HK/GC · 香港与内地一线商科金融求职雷达',
    mastheadSub:
      '直连企业官网网申 · 聚焦香港与内地一线商科、金融、咨询与科技商业在招岗位，按你的背景实时筛选匹配',
    quickTour: '📖 新手引导',
    contributeBtn: '共建 / 反馈',
    moreMenuBtn: '更多 ▾',
    whatsNewMenuEntry: '✨ 更新日志',
    byokMenuEntry: '🤖 AI 深度诊断 (BYOK)',
    profileTitle: '个人求职画像',
    profileBarEdit: '编辑画像 ▾',
    profileBarClose: '收起画像 ▴',
    profileBarResume: '📄 本地解析简历',
    profileBarPrefix: '当前画像：',
    profileBarResumeActive: (n) => `已解析本地简历（命中 ${n} 项技能）`,
    modeWizard: '背景条件 (6项)',
    modeResume: '本地解析简历',
    resetBtn: '重置画像',
    resetFiltersBtn: '重置筛选',
    collapse: '收起 ▴',
    expand: '展开 ▾',
    liveScope: (n, total) => `已筛选 ${n} / ${total} 岗`,
    newSinceBanner: (n) => `距离上次访问新增 ${n} 个在招岗位`,
    newSinceViewBtn: '只看新增',
    newSinceClearBtn: '显示全部',
    dismissBtn: '关闭',
    sortOpts: {
      recommended: '排序：默认推荐',
      deadline: '排序：截止最快',
      newest: '排序：最新收录',
      match: '排序：匹配最高',
    },
    filterLblTrack: '行业',
    filterLblLoc: '地点',
    filterLblLevel: '类型',
    onlyStrongFit: '仅看高度符合',
    onlyHighMatchResume: '仅看高匹配（≥70%）',
    newBadge: 'NEW',
    resumeScoreLabel: (s) => `简历匹配 ${s}%`,
    cardMoreBtn: '···',
    menuCalendarIcs: '📅 加入日历 (.ics)',
    menuShareLink: '🔗 复制直达分享链接',
    menuByok: '🤖 AI 诊断 (BYOK)',
    detailByokLink: '用自带 Key 做 AI 诊断 (BYOK)',
    returnPromptText: '刚刚打开了官网？投递完成了吗？',
    returnPromptConfirm: '✅ 标记已投 & 顺手贴 JD',
    returnPromptDismiss: '忽略',
    quickArchiveTitle: '完成投递 · 顺手保全完整 JD',
    quickArchiveStatusLabel: '当前投递状态',
    quickArchiveSaveBtn: '保存至已投存档',
    toastIcsDownloaded: '已下载日历提醒 (.ics)，双击即可加入 Apple / Google 日历',
    toastDeepLinkShared: '已复制岗位摘要与直达分享链接，转发给搭子可直接定位该岗',
    byokSelectJobLabel: '选择要诊断的岗位',
    scheduleActive: (n) => `当前在招岗位：<strong>${n}</strong> 个`,
    scheduleCadence: '更新周期：<strong>每日 08:00 (HKT)</strong> 自动巡检官网',
    scheduleLast: (t) => `上次更新：<strong>${t}</strong>`,
    scheduleNext: (t) => `下次预计更新：<strong>${t}</strong>`,
    lblSchool: '1. 院校背景档次',
    lblDegree: '2. 当前学历',
    lblGradYear: '3. 预计毕业年份',
    lblCantonese: '粤语水平',
    lblGpa: 'GPA 区间',
    lblVisa: '香港工作资格 / 签证',
    lblLevels: '4. 目标岗位类型（多选，实时联动下方统计与列表）',
    lblTracks: '5. 目标行业 / 赛道（多选，实时联动下方统计与列表）',
    lblLocations: '6. 意向城市与办公地（多选，实时联动下方统计与列表）',
    expandingNote: '扩展中',
    schoolOpts: {
      hk_top3: '香港前三 / 港五高校',
      overseas_top50: '海外名校 (QS/USNews Top 50)',
      c9_985: '内地 C9 / 985 高校',
      '211_fin': '内地 211 / 财经政法强校',
      other: '其他本科 / 硕士院校',
    },
    degreeOpts: {
      undergrad: '本科在读 (Undergrad)',
      master: '硕士 / MBA 在读',
      phd: '博士在读 (PhD)',
    },
    gradOpts: {
      '2026': '2026 届',
      '2027': '2027 届',
      '2028': '2028 届',
      '2029': '2029 届及以后',
      working: '已毕业 / 在职',
    },
    cantoneseOpts: {
      basic: '基础 / 不会粤语',
      fluent: '粤语流利 / 母语',
    },
    gpaOpts: {
      high: 'GPA ≥ 3.5 / 4.0（或 2:1+）',
      mid: 'GPA 3.2 – 3.5',
      low: 'GPA < 3.2 或暂不填写',
    },
    visaOpts: {
      hk_nol: '非本地生学生签（持 HK NOL）',
      hk_pr: '香港本地生 / 永居 / IANG',
      cn_only: '仅内地 / 需签证赞助',
      hk_local_only: '仅香港本地工作（不考虑内地）',
    },
    privacyBanner: '简历仅在你的浏览器内存中解析提取关键词，绝不上传至任何服务器。',
    dropTitle: '点击选择或拖拽简历文件到此处',
    dropSub: '支持 .pdf / .docx / .txt / .md（首次解析 PDF/DOCX 将按需加载前端解析库）',
    pasteLabel: '或者直接粘贴简历文本（适合扫描版 PDF 或快速体验）：',
    pastePlaceholder: '粘贴你的教育背景、实习经历与技能清单（如 Python, SQL, DCF, Bloomberg, 咨询/投行项目）...',
    parsePasteBtn: '本地解析文本并打分',
    resumeParsedHead: (chars, skills) => `已在本地解析简历（${chars} 字，命中 ${skills} 项核心技能）`,
    resumeSyncedPrefix: '已自动为你勾选并同步至「免简历 · 6 维勾选」：',
    viewSyncedProfile: '查看 / 微调已勾选画像 →',
    clearResume: '清除本地简历',
    noPresetSkills: '暂未命中预设关键词（可继续结合 6 维选项使用）',
    kpiLabels: {
      pending: '待处理',
      urgent: '14天内截止',
      starred: '重点待投',
      applied: '已申请',
      in_progress: '笔面试中',
      dropped: '已放弃',
    },
    tabLabels: {
      pending: '待处理',
      week_new: '本周新上',
      urgent: '14天内截止',
      starred: '重点待投',
      applied: '已申请',
      in_progress: '笔面试中',
      dropped: '已放弃',
      all: '全部',
    },
    activeStatusLabels: {
      starred: '⭐ 重点待投',
      applied: '✅ 已申请',
      in_progress: '🎯 笔面试中',
      dropped: '❌ 已放弃',
    },
    allTracksOpt: '当前范围内全部行业',
    allLocsOpt: '当前范围内全部地点',
    allLevelsOpt: '当前范围内全部类型',
    searchPlaceholder: '搜索公司、岗位、技能或备注...',
    resultCount: (shown, scoped) => `当前显示 ${shown} 个岗位（画像范围内共 ${scoped} 个）`,
    onlyHighMatch: '仅看高匹配（≥70分）',
    exportCsv: '导出 Excel (CSV)',
    exportJson: '导出进度备份',
    importJson: '导入备份',
    emptyTitle: '当前条件下暂无岗位',
    emptySub: '你可以在上方增加行业/地点勾选、切换状态标签，或点击「重置条件」恢复全部范围。',
    factIndustry: '行业',
    factType: '类型',
    factLocation: '地点',
    factMechanism: '机制',
    scoreLabel: (s) => `匹配 ${s}分`,
    btnApplied: '✅ 已申请',
    btnDropped: '❌ 放弃',
    btnStarred: '⭐ 重点',
    btnProgress: '🎯 笔面试中',
    btnApply: '直达官网申请 ↗',
    btnShare: '分享',
    btnByok: 'AI诊断',
    btnExpand: '展开详情 ▾',
    btnCollapse: '收起详情 ▴',
    detailHeaders: [
      '1. 岗位核心内容',
      '2. 公司与团队速览',
      '3. 具体要求与门槛',
      '4. 内推 / Coffee Chat 建议',
      '5. 申请步骤与流程',
      '6. 个人备注（仅保存在本机浏览器）',
    ],
    notesPlaceholder: '记录内推人、OA 截止日、面试进度...',
    metaDates: (first, last) => `首次收录：${first} ｜ 最近核验：${last}`,
    reportExpired: '报错已截止 ↗',
    saveNotes: '保存备注',
    workdayHint:
      '提示：该岗位使用 Workday 系统，每周六下午（香港时间约 13:00–18:00）常有例行维护导致短暂打不开，非链接失效，稍后刷新即可。',
    fallbackLink: '企业官网主入口备用 ↗',
    footer1:
      '<strong>公益与合规声明</strong>：JobRadar HK/GC 为免费、MIT 开源的非商业求职索引工具——无付费墙、无广告、无赞助打赏，不托管雇主受版权保护的完整 JD 文案，不收集个人简历与账号数据，申请进度、自贴 JD 与备注仅保存在你的本机浏览器。',
    footer2:
      '所有岗位直连企业官方或公开校招入口，请以雇主官网最新截止时间及签证/资格口径为准。若任何雇主不希望被收录，请通过 GitHub Issue 或联系维护者，我们将在 24 小时内移除并加入永久排除名单。',
    byokTitle: 'AI 深度诊断 (BYOK · 可选)',
    byokClose: '关闭',
    byokRun: '运行 1v1 诊断',
    byokRemember: '记住在本机浏览器（不勾选则关闭标签页自动清除）',
    byokDefaultOut:
      '点击下方「运行 1v1 诊断」后，浏览器将直接向你选择的模型接口请求针对性诊断（本站不经手你的 API Key 或简历）。',
    byokLoading: '正在直连模型生成 1v1 诊断与英文校友内推草稿，请稍候...',
    contribTitle: '共建补充岗位 / 反馈失效链接',
    contribIntro:
      '由于本站采用<strong>零服务器静态架构</strong>（无后台数据库收集表单），社区补充的岗位与失效反馈通过公开开源仓库或社群通道核验入库。你可以任选以下两种方式：',
    contribOpt1Title: '方式一：复制标准模板（无需 GitHub）',
    contribOpt1Desc: '一键复制岗位提交模板，直接发在小红书帖子评论区或高校求职群里，维护者核验后会合并进每日更新池。',
    contribOpt1Btn: '复制岗位推荐模板',
    contribOpt2Title: '方式二：GitHub Issue 表单（适合有账号者）',
    contribOpt2Desc: '直接打开预填好的公开 Issue 表单提交新岗位或报错已截止，合入后你的 ID 将记录在开源贡献者列表。',
    contribOpt2Btn: '前往 GitHub Issue 提交 ↗',
    undo: '撤销',
    toastSavedStatus: (lbl) => `已保存到本机浏览器：${lbl}`,
    toastNotesSaved: '已保存个人备注',
    toastShareCopied: '已复制岗位分享文案，可直接转发给求职搭子',
    toastReset: '已重置全部画像筛选条件',
    toastClearedResume: '已清除本地浏览器中的简历数据',
    toastSwitchedWizard: '已切换至 6 维画像，简历识别项已为你自动勾好，可随时微调',
    toastResumeSynced: (n) => `解析完成并已自动勾选 6 维画像（命中 ${n} 项技能）`,
    toastLangSwitched: '已切换为：简中为主，辅以英文',
    navRadar: '岗位雷达',
    navArchive: (n) => `已投存档 (${n})`,
    archiveBannerTitle: '已投递岗位本地存档（防下架备忘箱）',
    archiveBannerDesc:
      '合规说明：并非每一个岗位都自带完整官网 JD——受企业官网数据保护与平台条款限制，本站仅收录客观结构化要素与直达链接，不抓取和托管雇主原文。点击「✅ 已申请」或「🎯 笔面试中」后，建议顺手将官网 JD 复制粘贴到对应卡片中（仅保存在你的本机浏览器），日后即便官网下架也能随时回查，并在「复制给 AI 备面」及导出 Markdown / CSV 时自动带出。',
    archiveGuideBtn: '📖 存档操作指引',
    archiveFullJdBadge: '已本机保全完整 JD',
    archiveStructuredJdBadge: '仅含结构化要点 · 可自贴原文',
    archiveDetailStructuredTitle: '1. 结构化客观要素速览',
    archiveDetailUserJdTitle: '2. 本地完整 JD 备忘（可从官网粘贴，仅存本机浏览器）',
    archiveUserJdNotice:
      '受部分企业官网数据保护与访问限制影响，本站不抓取其完整 JD 原文；如需防止日后下架，建议投递时顺手从官网复制粘贴到此处，仅保存在你的本机浏览器。',
    archiveUserJdPlaceholder:
      '网申时可顺手将官网完整 JD 职责与要求粘贴在此处，点击「保存 JD」后将仅保存在本机浏览器，并在「复制给 AI 备面」及导出 Markdown / CSV 时优先带出...',
    archiveSaveJdBtn: '保存 JD',
    archiveJdSavedCount: (n) =>
      n > 0
        ? `已本机保存 ${n} 字（仅存本机浏览器，导出与 AI 备面优先使用）`
        : '尚未粘贴官网原文（当前导出将自动使用上方结构化要点）',
    archiveToastJdSaved: '已在本机浏览器保存完整 JD（导出与 AI 备面将自动优先使用）',
    archiveToastJdCleared: '已清空该岗位的自贴 JD，已切换回结构化要点',
    archiveDetailNotesTitle: '3. 个人备注（仅保存在本机浏览器）',
    archiveRetentionLabel: '自动清理周期',
    retentionOpts: {
      '180d': '投递满 6 个月自动清理（默认）',
      '365d': '投递满 1 年自动清理',
      never: '仅手动清理（永久保留）',
    },
    archiveRetentionHint: '按投递日期起算（非网申截止日），确保截止后数周内的面试期都能查到完整 JD。',
    archiveStatusAll: '全部存档状态',
    archiveSearchPlaceholder: '搜索已投公司、岗位、JD 关键词或备注...',
    archiveExportMd: '📝 导出 Markdown (给本地 AI)',
    archiveExportCsv: '📊 导出 Excel (CSV)',
    archiveExportJson: '💾 备份存档 (JSON)',
    archiveEmptyTitle: '已投存档还是空的',
    archiveEmptySub: '在「岗位雷达」点击任意岗位的「✅ 已申请」后，其结构化要点会自动收录到这里；你也可以顺手粘贴官网完整 JD 仅存于本机浏览器。',
    archiveClosedBadge: '官网已下架 · 存档已保留',
    archiveOpenBadge: '官网仍在招',
    archiveAppliedOn: (d) => `投递于 ${d}`,
    archiveKeepUntil: (d) => (d ? `自动保留至 ${d}` : '永久保留（仅手动删除）'),
    archiveCopyAi: '📋 复制给 AI 备面',
    archiveRemove: '移出存档',
    archivePortalLink: '原官网链接 ↗',
    archiveToastAdded: (lbl) => `已保存为「${lbl}」并收录至已投存档（可在存档中自贴官网完整 JD）`,
    archiveToastCopiedAi: '已复制完整 JD 与备面提示词，可直接粘贴给你的本地 AI',
    archiveToastRemoved: '已从已投存档中移除（可点右侧撤销）',
    archiveToastPruned: (n) => `已按保留周期自动清理 ${n} 条超期旧存档`,
    archiveToastExportMd: '已导出 AI 友好 Markdown 存档（可直接拖给本地 AI 检索）',
  },
  en: {
    pageTitle: 'JobRadar HK/GC · Verified Official Openings for HK & Greater China',
    mastheadSub:
      'Direct official employer portals · Curated business, finance, consulting & tech strategy roles across Hong Kong & Greater China, matched locally to your profile',
    quickTour: '📖 Quick Tour',
    contributeBtn: 'Contribute',
    moreMenuBtn: 'More ▾',
    whatsNewMenuEntry: "✨ What's New",
    byokMenuEntry: '🤖 AI Diagnosis (BYOK)',
    profileTitle: 'My Match Profile',
    profileBarEdit: 'Edit Profile ▾',
    profileBarClose: 'Hide Profile ▴',
    profileBarResume: '📄 Local Resume',
    profileBarPrefix: 'Profile: ',
    profileBarResumeActive: (n) => `Local Resume Active (${n} skills matched)`,
    modeWizard: 'Background (6 Fields)',
    modeResume: 'Local Resume Parser',
    resetBtn: 'Reset Profile',
    resetFiltersBtn: 'Reset Filters',
    collapse: 'Collapse ▴',
    expand: 'Expand ▾',
    liveScope: (n, total) => `${n} / ${total} roles in scope`,
    newSinceBanner: (n) => `${n} new active openings added since your last visit`,
    newSinceViewBtn: 'Show New Only',
    newSinceClearBtn: 'Show All',
    dismissBtn: 'Dismiss',
    sortOpts: {
      recommended: 'Sort: Recommended',
      deadline: 'Sort: Soonest Deadline',
      newest: 'Sort: Newly Added',
      match: 'Sort: Best Match',
    },
    filterLblTrack: 'Industry',
    filterLblLoc: 'Location',
    filterLblLevel: 'Level',
    onlyStrongFit: 'Strong Fit Only',
    onlyHighMatchResume: 'High Match Only (≥70%)',
    newBadge: 'NEW',
    resumeScoreLabel: (s) => `Resume Match ${s}%`,
    cardMoreBtn: '···',
    menuCalendarIcs: '📅 Add to Calendar (.ics)',
    menuShareLink: '🔗 Copy Direct Share Link',
    menuByok: '🤖 AI Review (BYOK)',
    detailByokLink: 'Run 1-on-1 AI Review (BYOK)',
    returnPromptText: 'Back from the official portal? Did you submit?',
    returnPromptConfirm: '✅ Mark Applied & Paste JD',
    returnPromptDismiss: 'Dismiss',
    quickArchiveTitle: 'Mark Applied & Save Official JD Locally',
    quickArchiveStatusLabel: 'Application Status',
    quickArchiveSaveBtn: 'Save to Applied Archive',
    toastIcsDownloaded: 'Downloaded calendar reminder (.ics) — open to add to Apple / Google Calendar',
    toastDeepLinkShared: 'Copied summary + direct JobRadar link — peers jump straight to this role',
    byokSelectJobLabel: 'Select Role to Review',
    scheduleActive: (n) => `Active Verified Roles: <strong>${n}</strong>`,
    scheduleCadence: 'Schedule: <strong>Daily 08:00 HKT</strong> automated portal check',
    scheduleLast: (t) => `Last Updated: <strong>${t}</strong>`,
    scheduleNext: (t) => `Next Update: <strong>${t}</strong>`,
    lblSchool: '1. University Tier',
    lblDegree: '2. Current Degree',
    lblGradYear: '3. Expected Graduation',
    lblCantonese: 'Cantonese Proficiency',
    lblGpa: 'GPA Band',
    lblVisa: 'HK Work Authorization',
    lblLevels: '4. Target Role Level (multi-select, refreshes stats & list live)',
    lblTracks: '5. Target Industries / Tracks (multi-select, refreshes live)',
    lblLocations: '6. Target Locations (multi-select, refreshes live)',
    expandingNote: 'Expanding',
    schoolOpts: {
      hk_top3: 'HK Top 3 / Top 5 Universities',
      overseas_top50: 'Global Top 50 (QS / US News)',
      c9_985: 'Mainland China C9 / 985',
      '211_fin': 'Mainland 211 / Finance Target',
      other: 'Other University',
    },
    degreeOpts: {
      undergrad: 'Undergraduate',
      master: "Master's / MBA",
      phd: 'PhD',
    },
    gradOpts: {
      '2026': 'Class of 2026',
      '2027': 'Class of 2027',
      '2028': 'Class of 2028',
      '2029': 'Class of 2029+',
      working: 'Graduated / Working',
    },
    cantoneseOpts: {
      basic: 'Basic / None',
      fluent: 'Fluent / Native',
    },
    gpaOpts: {
      high: 'GPA ≥ 3.5 / 4.0 (or 2:1+)',
      mid: 'GPA 3.2 – 3.5',
      low: 'GPA < 3.2 or Prefer not to say',
    },
    visaOpts: {
      hk_nol: 'Non-Local Student Visa (HK NOL)',
      hk_pr: 'HK Local / PR / IANG',
      cn_only: 'Mainland Only / Need Sponsorship',
      hk_local_only: 'Hong Kong Only (No Mainland)',
    },
    privacyBanner:
      '100% Client-Side Privacy: Your resume is parsed strictly inside browser memory and is NEVER uploaded to any server.',
    dropTitle: 'Click or drag & drop your resume here',
    dropSub: 'Supports .pdf / .docx / .txt / .md (parsers load on demand in-browser)',
    pasteLabel: 'Or paste resume text directly (ideal for scanned PDFs or quick testing):',
    pastePlaceholder: 'Paste your education, internships, and skills (e.g., Python, SQL, DCF, Bloomberg, Consulting, Strategy)...',
    parsePasteBtn: 'Parse Locally & Score Roles',
    resumeParsedHead: (chars, skills) => `Parsed locally (${chars} chars, ${skills} key skills matched)`,
    resumeSyncedPrefix: 'Auto-synced to your 6-Option Profile: ',
    viewSyncedProfile: 'Review / Tweak Auto-Filled Profile →',
    clearResume: 'Clear Local Resume',
    noPresetSkills: 'No preset skills detected yet (you can still use the 6-option profile)',
    kpiLabels: {
      pending: 'To Review',
      urgent: 'Due ≤14 Days',
      starred: 'Shortlisted',
      applied: 'Applied',
      in_progress: 'Interviewing',
      dropped: 'Skipped',
    },
    tabLabels: {
      pending: 'To Review',
      week_new: 'New This Week',
      urgent: 'Due ≤14 Days',
      starred: 'Shortlisted',
      applied: 'Applied',
      in_progress: 'Interviewing',
      dropped: 'Skipped',
      all: 'All',
    },
    activeStatusLabels: {
      starred: '⭐ Shortlisted',
      applied: '✅ Applied',
      in_progress: '🎯 Interviewing',
      dropped: '❌ Skipped',
    },
    allTracksOpt: 'All Industries in Scope',
    allLocsOpt: 'All Locations in Scope',
    allLevelsOpt: 'All Levels in Scope',
    searchPlaceholder: 'Search company, role, skills, or notes...',
    resultCount: (shown, scoped) => `Showing ${shown} roles (${scoped} within your profile scope)`,
    onlyHighMatch: 'High Match Only (≥70)',
    exportCsv: 'Export CSV',
    exportJson: 'Backup JSON',
    importJson: 'Import Backup',
    emptyTitle: 'No roles match your current filters',
    emptySub: 'Try selecting more tracks/locations above, switching status tabs, or clicking Reset.',
    factIndustry: 'Industry',
    factType: 'Type',
    factLocation: 'Location',
    factMechanism: 'Deadline',
    scoreLabel: (s) => `Match ${s}`,
    btnApplied: '✅ Applied',
    btnDropped: '❌ Skip',
    btnStarred: '⭐ Star',
    btnProgress: '🎯 Interviewing',
    btnApply: 'Apply Official ↗',
    btnShare: 'Share',
    btnByok: 'AI Review',
    btnExpand: 'Details ▾',
    btnCollapse: 'Hide ▴',
    detailHeaders: [
      '1. Role Overview',
      '2. Organization & Track',
      '3. Eligibility & Key Skills',
      '4. Networking & Referral Tips',
      '5. Application Process',
      '6. Personal Notes (Stored Locally Only)',
    ],
    notesPlaceholder: 'Track referral contacts, OA deadlines, or interview notes...',
    metaDates: (first, last) => `First seen: ${first} | Last verified: ${last}`,
    reportExpired: 'Report Closed ↗',
    saveNotes: 'Save Notes',
    workdayHint:
      'Note: Workday portals run weekly maintenance every Saturday afternoon (~13:00–18:00 HKT). If you see a maintenance page, the link is still valid—please retry later.',
    fallbackLink: 'Official Careers Home ↗',
    footer1:
      '<strong>Open-Source, Non-Commercial & Copyright Notice</strong>: JobRadar HK/GC is a 100% free, MIT-licensed non-commercial job index with zero paywalls, zero ads, and zero donations. We do not host copyrighted verbatim employer JDs or collect personal data—your progress, pasted JDs, and notes stay strictly in your local browser.',
    footer2:
      'All links point directly to official employer portals; always verify deadlines and visa/NOL rules on the employer site. Employers wishing to opt out may open a GitHub Issue or contact maintainers for removal and permanent exclusion within 24 hours.',
    byokTitle: 'AI 1-on-1 Diagnosis (BYOK · Optional)',
    byokClose: 'Close',
    byokRun: 'Run 1-on-1 Review',
    byokRemember: 'Remember in local browser (unchecked = clears when tab closes)',
    byokDefaultOut:
      'Click "Run 1-on-1 Review" to call your chosen LLM directly from your browser for tailored gap analysis and a LinkedIn alumni outreach draft.',
    byokLoading: 'Contacting your chosen LLM directly for tailored review & outreach draft...',
    contribTitle: 'Contribute an Opening / Report Closed Link',
    contribIntro:
      'Because JobRadar HK/GC runs on a <strong>zero-server static architecture</strong> (no backend database), community submissions are handled via open-source GitHub Issues or community templates:',
    contribOpt1Title: 'Option 1: Copy Template (No GitHub Needed)',
    contribOpt1Desc:
      'Copy a structured job template and share it in campus groups or community comment threads for maintainers to verify and merge.',
    contribOpt1Btn: 'Copy Job Template',
    contribOpt2Title: 'Option 2: GitHub Issue Form',
    contribOpt2Desc:
      'Open a pre-filled public GitHub Issue to submit a verified opening or flag a closed posting.',
    contribOpt2Btn: 'Open GitHub Issue ↗',
    undo: 'Undo',
    toastSavedStatus: (lbl) => `Saved locally: ${lbl}`,
    toastNotesSaved: 'Personal notes saved locally',
    toastShareCopied: 'Job summary copied — ready to share',
    toastReset: 'Profile filters reset to default',
    toastClearedResume: 'Local resume data cleared',
    toastSwitchedWizard: 'Switched to 6-Option Profile — auto-filled items are ready to review',
    toastResumeSynced: (n) => `Parsed locally & auto-synced profile (${n} skills matched)`,
    toastLangSwitched: 'Switched to English',
    navRadar: 'Job Radar',
    navArchive: (n) => `Applied Archive (${n})`,
    archiveBannerTitle: 'Applied Job Local Archive (Protected Against Closed Links)',
    archiveBannerDesc:
      'Compliance Note: Not every listing comes with a full verbatim JD—to respect employer data protection and website terms, JobRadar indexes objective structured facts and direct official links only. After clicking "✅ Applied" or "🎯 Interviewing", you can paste the official JD into each archived card (stored strictly in your local browser) so closed links never disrupt interview prep, and it will be prioritized in "Copy for AI Prep" and Markdown / CSV exports.',
    archiveGuideBtn: '📖 Archive Guide',
    archiveFullJdBadge: 'Full JD Saved Locally',
    archiveStructuredJdBadge: 'Structured Brief · Paste JD Locally',
    archiveDetailStructuredTitle: '1. Structured Role Snapshot',
    archiveDetailUserJdTitle: '2. Local Full JD Vault (Paste from Official Portal · Stored Locally Only)',
    archiveUserJdNotice:
      'To respect employer data protection and website terms, JobRadar does not scrape verbatim job descriptions. To protect against future link takedowns, paste the official JD here when applying—it stays strictly in your local browser.',
    archiveUserJdPlaceholder:
      'Paste the official job description & requirements here when applying. Click "Save JD" to store it strictly in your local browser—it will be automatically prioritized in "Copy for AI Prep" and Markdown / CSV exports...',
    archiveSaveJdBtn: 'Save JD',
    archiveJdSavedCount: (n) =>
      n > 0
        ? `Saved locally (${n} chars · browser only, prioritized in AI prep & exports)`
        : 'No full JD pasted yet (exports fall back to structured brief above)',
    archiveToastJdSaved: 'Full JD saved locally in your browser (prioritized in AI prep & exports)',
    archiveToastJdCleared: 'Cleared local JD; reverted to structured brief',
    archiveDetailNotesTitle: '3. Personal Notes (Stored Locally Only)',
    archiveRetentionLabel: 'Auto-Clean Policy',
    retentionOpts: {
      '180d': 'Auto-clean 6 months after applying (Default)',
      '365d': 'Auto-clean 1 year after applying',
      never: 'Manual only (Keep forever)',
    },
    archiveRetentionHint: 'Measured from your application date (not posting deadline) so post-deadline interview prep stays intact.',
    archiveStatusAll: 'All Archived Statuses',
    archiveSearchPlaceholder: 'Search archived company, role, JD keywords, or notes...',
    archiveExportMd: '📝 Export Markdown (For Local AI)',
    archiveExportCsv: '📊 Export CSV',
    archiveExportJson: '💾 Backup JSON',
    archiveEmptyTitle: 'Your Applied Archive is empty',
    archiveEmptySub: 'Click "✅ Applied" on any role in Job Radar to record its structured brief here; you can also paste the full official JD strictly into your local browser.',
    archiveClosedBadge: 'Listing Closed · Snapshot Saved',
    archiveOpenBadge: 'Still Open',
    archiveAppliedOn: (d) => `Applied ${d}`,
    archiveKeepUntil: (d) => (d ? `Auto-kept until ${d}` : 'Kept forever (manual delete)'),
    archiveCopyAi: '📋 Copy for AI Prep',
    archiveRemove: 'Remove',
    archivePortalLink: 'Original Link ↗',
    archiveToastAdded: (lbl) => `Saved as "${lbl}" & added to Applied Archive (paste full JD locally anytime)`,
    archiveToastCopiedAi: 'Copied full JD + interview prep prompt for your local AI',
    archiveToastRemoved: 'Removed from Applied Archive (click Undo to restore)',
    archiveToastPruned: (n) => `Auto-cleaned ${n} expired archive entries per retention setting`,
    archiveToastExportMd: 'Exported AI-ready Markdown archive',
  },
};

export function loadSavedLang() {
  try {
    const v = localStorage.getItem(LANG_STORAGE_KEY);
    if (v === 'en' || v === 'zh') return v;
  } catch (_) {}
  return 'zh';
}

export function hasSavedLang() {
  try {
    const v = localStorage.getItem(LANG_STORAGE_KEY);
    return v === 'en' || v === 'zh';
  } catch (_) {
    return false;
  }
}

export function saveLang(lang) {
  const clean = lang === 'en' ? 'en' : 'zh';
  try {
    localStorage.setItem(LANG_STORAGE_KEY, clean);
  } catch (_) {}
  return clean;
}

export function getText(lang) {
  return UI_TEXT[lang === 'en' ? 'en' : 'zh'];
}

export function formatTrack(track, lang = 'zh') {
  if (lang !== 'en') return track || '';
  return TRACK_EN[track] || track || 'General Business';
}

export function formatLevelChip(levelKey, lang = 'zh') {
  return lang === 'en' ? LEVEL_EN[levelKey] || levelKey : LEVEL_ZH[levelKey] || levelKey;
}

export function formatJobType(job, lang = 'zh') {
  if (lang !== 'en') return job.internship_type || '';
  return LEVEL_EN[job.level] || job.internship_type || 'Internship';
}

export function formatLocation(locStr, lang = 'zh') {
  if (lang !== 'en') return locStr || '';
  if (LOC_EN[locStr]) return LOC_EN[locStr];
  return String(locStr || '')
    .split(/\s*\/\s*/)
    .map((part) => LOC_EN[part.trim()] || part.trim())
    .join(' / ');
}

export function formatWorkMode(mode, lang = 'zh') {
  if (lang !== 'en') return mode || '';
  return WORK_MODE_EN[mode] || mode || '';
}

export function formatCompany(company, lang = 'zh') {
  if (lang !== 'en') return company || '';
  const cleaned = String(company || '')
    .replace(/[（(][^）)]*[\u4e00-\u9fff][^）)]*[）)]/g, '')
    .trim();
  return cleaned || company || '';
}

export function formatRoleTitle(title, lang = 'zh') {
  if (lang !== 'en') return title || '';
  let out = String(title || '')
    .replace(/[（(][^）)]*[\u4e00-\u9fff][^）)]*[）)]/g, '')
    .replace(/战略分析实习生\s*-\s*Global Business Solutions/i, 'Strategy Analyst Intern - Global Business Solutions')
    .replace(/2027届/g, 'Class of 2027')
    .replace(/[\u4e00-\u9fff]+/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return out || title || '';
}

export function formatMechanism(job, days, lang = 'zh') {
  if (days !== null) {
    if (days < 0) {
      return {
        text: lang === 'en' ? `Closed (${job.deadline_date})` : `固定截止 · 已过期 (${job.deadline_date})`,
        urgent: true,
      };
    }
    if (days <= 14) {
      const rem =
        lang === 'en'
          ? days === 0
            ? 'Due Today'
            : `${days}d left`
          : days === 0
            ? '今日截止'
            : `剩 ${days} 天`;
      return {
        text:
          lang === 'en'
            ? `Fixed · ${job.deadline_date} (${rem})`
            : `固定截止 · ${job.deadline_date}（${rem}）`,
        urgent: true,
      };
    }
    return {
      text: lang === 'en' ? `Fixed · ${job.deadline_date}` : `固定截止 · ${job.deadline_date}`,
      urgent: false,
    };
  }
  return {
    text: lang === 'en' ? 'Rolling Applications' : '滚动招聘 (Rolling)',
    urgent: false,
  };
}

/**
 * Returns clean, pure-English 6-module copy when lang === 'en', or native Chinese copy when lang === 'zh'.
 */
export function formatJobDetails(job, lang = 'zh') {
  if (lang !== 'en') {
    return {
      summary: job.summary_what_you_do || '暂无说明',
      overview: job.company_overview || '暂无说明',
      requirements: job.requirements_detail || '请以官网 JD 为准',
      referral: job.referral_process || '建议通过 LinkedIn 联系校友了解团队风格。',
      howToApply: job.how_to_apply || '点击上方直达官网入口申请。',
    };
  }

  const company = formatCompany(job.company, 'en');
  const role = formatRoleTitle(job.role_title, 'en');
  const track = formatTrack(job.track, 'en');
  const loc = formatLocation(job.location, 'en');
  const mode = formatWorkMode(job.work_mode, 'en');
  const skills = (job.skills_required || []).join(', ') || 'Analytical & communication skills';
  const gradYears =
    Array.isArray(job.eligible_grad_years) && job.eligible_grad_years.length
      ? `Class of ${job.eligible_grad_years.join(' / ')}`
      : 'Open to eligible students/graduates';
  const degrees = (job.degree_levels || ['undergrad', 'master'])
    .map((d) => (d === 'undergrad' ? 'Undergraduate' : d === 'master' ? "Master's / MBA" : 'PhD'))
    .join(' / ');

  const summary = `${company} is hiring for ${role} in ${loc} (${mode}) within ${track}. Key focus skills: ${skills}. View full official details on the employer portal.`;

  const overview = `${company} — Direct official opening index in ${track} (${loc}). Objective structured metadata only; full text lives on the employer portal.`;

  const visaMap = {
    open_or_nol_ok: 'Open to eligible candidates / HK NOL supported (confirm on portal)',
    verify_nol: 'Non-local HK students: verify NOL / work authorization on the application form',
    local_pr_required: 'Employer states local work rights required / no visa sponsorship',
    cn_citizen_or_permit: 'Requires Mainland China work authorization',
    unknown: 'Check employer portal for work authorization details',
  };
  const cantMap = {
    required: 'Fluent Cantonese required',
    preferred: 'Cantonese preferred / plus',
    none: 'Cantonese not required',
  };
  const gpaText =
    typeof job.gpa_threshold === 'number' ? `GPA ≥ ${job.gpa_threshold.toFixed(1)}` : 'No explicit GPA cutoff listed';

  const requirements = [
    `• Target Cohort: ${gradYears} (${degrees})`,
    `• Key Skills: ${skills}`,
    `• Academic & Language: ${gpaText}; Fluent English; ${cantMap[job.cantonese_requirement] || 'Cantonese not required'}`,
    `• Work Authorization: ${visaMap[job.visa_policy] || visaMap.unknown}`,
  ].join('\n');

  const referral = `Search LinkedIn for university alumni currently in ${company}'s ${loc} ${track} team for a brief 15-minute coffee chat and referral guidance. For rolling roles, submit early rather than waiting indefinitely for a referral.`;

  const ddlLine = job.deadline_date
    ? `Apply before ${job.deadline_date} via the official portal.`
    : 'Applications are reviewed on a rolling basis — apply early.';
  const howToApply = `1) Click "Apply Official ↗" to open ${company}'s official posting.\n2) ${ddlLine}\n3) Mark "✅ Applied" above to track your status locally in your browser.`;

  return { summary, overview, requirements, referral, howToApply };
}
