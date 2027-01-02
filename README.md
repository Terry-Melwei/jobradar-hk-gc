# JobRadar HK/GC · 香港与大中华区开源公益求职雷达 https://jobradar-hk-gc.terry162450.workers.dev

> **100% 免费 · MIT 开源 · 零服务器成本 · 零隐私上传 · 每日死链核验**  
> Open-source, zero-server, non-commercial job radar for **Hong Kong + Mainland Tier-1 (Shenzhen / Shanghai / Beijing)** Business, Finance, Consulting, Tech/AI Strategy & MNC Management Trainee roles.

## 为什么做这个项目？

很多香港和内地商科、金融、咨询及泛商业方向同学在找实习和校招时，长期被三个痛点困扰：
1. **招聘网站充斥过期岗与中介贴**：点进去才发现早在上个月关闭。
2. **信息分散且存在付费信息差**：大量免费公开的企业官网招聘被打包成付费社群表格售卖。
3. **缺少香港/大中华区专属风险提示**：毕业年份、GPA 门槛、粤语要求、以及香港非本地生学生签（NOL）与永居口径常常藏在 JD 角落。

**JobRadar HK/GC** 采用**「共享静态岗位池 + 浏览器纯本地匹配」**架构，把公开索引与死链核验留在开源仓库的每日 GitHub Actions 中统一完成，把匹配、进度跟踪与自贴 JD 存档完全交给用户本地浏览器：
- **首屏直达岗位 + 单行画像栏**：默认聚焦香港 + 内地一线（`新加坡/APAC` 一键展开并提示实时岗位数），单行画像栏随时展开调整 6 维背景或拖入 `.pdf` / `.docx` 本地简历（**简历绝不离开你的设备**）。
- **诚实门槛提示与本周新上**：未上传简历时展示清晰契合等级（`高度符合` / `门槛提示`），上传简历后自动升级为 `简历匹配 XX%` 与命中技能；支持「本周新上」与「距离上次访问新增」提醒。
- **投后顺手存档 + 本地自贴 JD**：点击直达官网申请返回后轻提示「标记已投 & 顺手贴 JD」，支持在「已投存档」本机保存完整 JD、一键 `📋 复制给 AI 备面`、导出 Markdown / Excel CSV，以及固定截止日 `.ics` 日历提醒与 `?job=<id>` 直达分享链接。
- **可选 BYOK 深度诊断（收在「更多 ▾」与卡片「···」菜单）**：进阶用户可填入自己的 DeepSeek / Gemini / OpenAI Key，由浏览器直连模型生成 1v1 简历建议与英文校友 Coffee Chat 私信草稿。
- **配套 AI Agent Skill**：支持一键安装到 Antigravity / Claude Code / Cursor / OpenClaw（见 `skill/job-radar-hk-gc/`）。

---

## 📋 当前已核验在招岗位清单（每日自动更新）

> 💡 想要按毕业年份、粤语/GPA/HK NOL 签证或本地简历智能筛选？打开静态网页看板即可免注册使用。

<!-- JOBS_TABLE_START -->
> 最后自动更新（HKT）：`2027-01-02T13:12:40+08:00` ｜ 当前已核验在招岗位：**64** 个

| 公司 | 岗位 | 赛道 | 职级/类型 | 地点 | 截止时间 | 直达申请 |
|---|---|---|---|---|---|---|
| **Bank of America（美国银行）** | Global Investment Banking Summer Analyst - 2027 - Singapore | 投行与资本市场 | 2027暑期 | 新加坡/APAC | 2027-01-03 | [Apply](https://careers.bankofamerica.com/en-us/students/job-detail/14364/global-investment-banking-summer-analyst-2027-singapore-singapore-singapore) |
| **Morgan Stanley（摩根士丹利）** | 2027 Investment Banking Full Time Analyst Program (Hong Kong) | 投行与资本市场 | 应届全职 | 香港 | 2027-01-10 | [Apply](https://morganstanley.tal.net/vx/lang-en-GB/mobile-0/brand-2/candidate/so/pm/1/pl/1/opp/21286-2027-Investment-Banking-Full-Time-Analyst-Program-Hong-Kong/en-GB) |
| **HSBC（汇丰银行）** | Relationship Management - Commercial Banking - Internship (Hong Kong) | 投行与资本市场 | 2027暑期 | 香港 | 2027-01-18 | [Apply](https://apply.careers.hsbc.com/emergingtalent/job/Central-Relationship-Management-Commercial-Banking-Internship-Hong/1371079357/) |
| **Swire（太古集团）** | Swire Summer Internship Programme 2027（通往太古 MT 核心通道） | 跨国企业管培/商分/财务 | 2027暑期 | 香港/内地 | 2027-01-31 | [Apply](https://careers.swire.com/en/careers/swire-summer-internship-programme) |
| **Google（谷歌香港）** | MBA Intern, 2027 (Hong Kong) | 科技/AI战略与商分 | 2027暑期 | 香港 | 2027-01-31 | [Apply](https://www.google.com/about/careers/applications/jobs/results/139072640168927942-mba-intern) |
| **Standard Chartered（渣打银行）** | Syndicate & Portfolio Management Intern - Hong Kong 2027 | 投行与资本市场 | 2027暑期 | 香港 | 2027-01-31 | [Apply](https://jobs.standardchartered.com/job/Central-Syndicate-&-Portfolio-Management-Intern-Hong-Kong-2027/59124-en_GB) |
| **Standard Chartered（渣打银行）** | Markets Intern (Global Markets Internship Programme 2027) - Hong Kong | 投行与资本市场 | 2027暑期 | 香港 | 2027-01-31 | [Apply](https://jobs.standardchartered.com/job/Markets-Intern-Hong-Kong-2027/61046-en_GB) |
| **FGS Global（战略传播与资本市场咨询）** | 2027 Graduate Programme - Asia | 管理与战略咨询 | 应届全职 | 香港/北京/上海 | 2027-03-19 | [Apply](https://job-boards.greenhouse.io/fgsglobal/jobs/5294142007) |
| **Louis Vuitton (LVMH)** | HORIZONS Program – Retail Management Trainee \| Hong Kong [2027 Intake] | 跨国企业管培/商分/财务 | 应届全职 | 香港 | 2027-03-31 | [Apply](https://www.lvmh.com/en/join-us/our-job-offers/LVM34779) |
| **HSBC（汇丰银行）** | HSBC Student Work Placement 2027 (Hong Kong) | 跨国企业管培/商分/财务 | 日常实习 | 香港 | 2027-04-30 | [Apply](https://apply.careers.hsbc.com/emergingtalent/job/Central-HSBC-Student-Work-Placement-2027-Hong/1380281757/) |
| **Goldman Sachs（高盛）** | 2027 \| APEJ \| Beijing \| Investment Banking \| Off-Cycle Internship | 投行与资本市场 | 日常实习 | 北京 | 滚动招满即止 (Rolling) | [Apply](https://higher.gs.com/roles/188852) |
| **Goldman Sachs（高盛）** | 2027 \| APEJ \| Hong Kong \| Global Investment Research, Consumer \| Seasonal / Off-cycle Internship | 投行与资本市场 | 日常实习 | 香港 | 滚动招满即止 (Rolling) | [Apply](https://higher.gs.com/roles/179947) |
| **ByteDance / BytePlus（字节跳动海外云与 AI）** | Strategy Intern (BytePlus) - 2027 Start | 科技/AI战略与商分 | 2027暑期 | 香港 | 滚动招满即止 (Rolling) | [Apply](https://joinbytedance.com/search/7665661991717800245) |
| **Point72（顶级多策略对冲基金）** | 2027 MI Data Research & AI Intern - APAC | 买方投研与一级市场 | 2027暑期 | 新加坡/APAC | 滚动招满即止 (Rolling) | [Apply](https://job-boards.greenhouse.io/point72/jobs/8899753002) |
| **Accenture（埃森哲香港）** | 2027 Campus Recruitment & Consulting Internship Programs (IIP / Banking Management Consulting Placement) | 管理与战略咨询 | 日常实习 | 香港 | 滚动招满即止 | [Apply](https://www.accenture.com/hk-en/careers/life-at-accenture/internships-careers) |
| **Anthropic** | Finance & Strategy, Deal Strategy - APAC | 科技/AI战略与商分 | 社招Junior | 新加坡/APAC | 滚动招满即止 | [Apply](https://job-boards.greenhouse.io/anthropic/jobs/5448886008) |
| **BNP Paribas（法国巴黎银行）** | 2027 APAC Long Internship Programme – Global Markets, Hong Kong | 投行与资本市场 | 日常实习 | 香港 | 滚动招满即止 | [Apply](https://group.bnpparibas/en/careers/job-offer/2027-apac-long-internship-programme-global-markets-hong-kong) |
| **ByteDance（字节跳动）** | 战略分析实习生 - Global Business Solutions (ByteIntern 2027届) | 科技/AI战略与商分 | 2027暑期 | 北京/上海 | 滚动招满即止 | [Apply](https://jobs.bytedance.com/campus/position/7680565406628710661/detail) |
| **ByteDance（字节跳动）** | Consumer Financing Product Management - Intern (Global Payment) - 2027 Start | 科技/AI战略与商分 | 日常实习 | 新加坡/APAC | 滚动招满即止 | [Apply](https://jobs.bytedance.com/en/position/7668615648356927797/detail) |
| **Deloitte China（德勤中国）** | 2027 Graduate Program (Consulting / Tax / Audit) | 管理与战略咨询 | 应届全职 | 香港/内地 | 滚动招满即止 | [Apply](https://www.deloitte.com/cn/en/careers/explore-your-fit/students/graduate-program.html) |
| **Jane Street** | Strategy and Product Internship, Hong Kong (May–August 2027) | 买方投研与一级市场 | 2027暑期 | 香港 | 滚动招满即止 | [Apply](https://www.janestreet.com/join-jane-street/position/8630713002/) |
| **Jane Street** | Sales and Trading Internship, Hong Kong (May–August 2027) | 买方投研与一级市场 | 2027暑期 | 香港 | 滚动招满即止 | [Apply](https://www.janestreet.com/join-jane-street/position/8630687002/) |
| **Man Group（英仕曼集团）** | Quant Research Analyst Intern | 买方投研与一级市场 | 日常实习 | 上海 | 滚动招满即止 | [Apply](https://job-boards.eu.greenhouse.io/mangroup/jobs/4982410101) |
| **Marshall Wace** | Quant Developer Intern - Hong Kong 2027 | 买方投研与一级市场 | 2027暑期 | 香港 | 滚动招满即止 | [Apply](https://job-boards.greenhouse.io/mwinternshipprogram/jobs/8857614002) |
| **Millennium（千禧年基金）** | 2027 Marketing and Communications Intern, Hong Kong | 买方投研与一级市场 | 2027暑期 | 香港 | 滚动招满即止 | [Apply](https://campusjobs.mlp.com/careers/job/755959495059) |
| **Mizuho Securities Asia（瑞穗证券亚洲）** | 2027 Summer Internship Program, Equity Capital Markets / Corporate Finance - Hong Kong | 投行与资本市场 | 2027暑期 | 香港 | 滚动招满即止 (Rolling) | [Apply](https://mizuhogroup.wd102.myworkdayjobs.com/en-US/External/job/Hong-Kong/XMLNAME-2027-Summer-Internship-Program--Equity-Capital-Markets---Corporate-Finance---Hong-Kong_JR100510) |
| **PIMCO（品浩）** | 2027 Summer Internship – Account Analyst, APAC | 买方投研与一级市场 | 2027暑期 | 香港/新加坡/上海 | 分批滚动审核，招满即止 | [Apply](https://pimco.wd1.myworkdayjobs.com/en-US/pimco-careers/job/Singapore/XMLNAME-2027-Summer-Internship---Account-Analyst--APAC_R106818-1) |
| **PwC Singapore** | Consulting - Finance Transformation Mid Year Internship (May to July 2027) | 管理与战略咨询 | 2027暑期 | 新加坡/APAC | 滚动招满即止 | [Apply](https://pwc.wd3.myworkdayjobs.com/en-US/Global_Campus_Careers/job/Singapore/Consulting---Finance-Transformation-Mid-Year-Internship--May-to-July-2027-_778968WD) |
| **PwC Singapore** | Consulting - Commercial and Service Excellence Off Cycle Internship (July to December 2027) | 管理与战略咨询 | 日常实习 | 新加坡/APAC | 滚动招满即止 | [Apply](https://pwc.wd3.myworkdayjobs.com/en-US/Global_Campus_Careers/job/Consulting---Commercial-and-Service-Excellence-Off-Cycle-Internship--July-to-December-2027-_779254WD) |
| **Schonfeld Strategic Advisors** | 2027 Equity Middle Office Intern | 买方投研与一级市场 | 2027暑期 | 香港 | 滚动招满即止 | [Apply](https://job-boards.greenhouse.io/schonfeld/jobs/8346895) |
| **Shopee** | Business Analyst Intern - Regional SPX Express (Spring 2027) | 科技/AI战略与商分 | 日常实习 | 新加坡/APAC | 滚动招满即止 | [Apply](https://careers.shopee.co.th/job-detail/J02200182/1) |
| **Deloitte China（德勤中国）** | 2027 Winter / Summer / Project Internship Program (Consulting / Audit / Tax) | 管理与战略咨询 | 日常实习 | 香港/内地 | 滚动招满即止（寒假实习开放，暑期预计2-3月启动） | [Apply](https://www.deloitte.com/cn/en/careers/explore-your-fit/students/internship-program.html) |
| **Schonfeld Strategic Advisors（顶级多策略对冲基金）** | 2027 Systematic COO Intern (Data & Business Analyst Intern) - Hong Kong | 买方投研与一级市场 | 2027暑期 | 香港 | 滚动招满即止 (Rolling) | [Apply](https://job-boards.greenhouse.io/schonfeld/jobs/8244307) |
| **Macquarie Group（麦格理集团）** | Equities Data Analytics Intern – Client Strategy | 科技/AI战略与商分 | 日常实习 | 香港 | 滚动招满即止（2027年2月起6个月） | [Apply](https://recruitment.macquarie.com/en_US/careers/JobDetail?jobId=25741) |
| **ByteDance（字节跳动）** | 集团内控业务伙伴 - 内控（2027届校招） | 科技/AI战略与商分 | 应届全职 | 北京/上海/深圳 | 滚动招满即止 (Rolling) | [Apply](https://jobs.bytedance.com/campus/m/position/detail/7667393096102971701) |
| **KPMG China（毕马威中国）** | Advisory Regular Internship & Hong Kong Placement Programme | 管理与战略咨询 | 日常实习 | 香港/内地 | 滚动招满即止 | [Apply](https://kpmg.com/cn/en/careers/campus/basecamp/advisory.html) |
| **IMC Trading** | Quantitative Trader – Equities (Live Trading) | 买方投研与一级市场 | 社招Junior | 香港 | 滚动招满即止 (Rolling) | [Apply](https://job-boards.eu.greenhouse.io/imc/jobs/4787640101) |
| **Jane Street** | Korea Trading Controls Specialist | 买方投研与一级市场 | 社招Junior | 香港 | 滚动招满即止 (Rolling) | [Apply](https://www.janestreet.com/join-jane-street/apply/8549353002?gh_jid=8549353002) |
| **LVMH** | Business Finance Analyst Intern | 跨国企业管培/商分/财务 | 日常实习 | 新加坡/APAC | 滚动招满即止 (Rolling) | [Apply](https://jobs.smartrecruiters.com/LVMH2/744000161421439) |
| **LVMH** | Commercial Intern, Regional | 跨国企业管培/商分/财务 | 日常实习 | 新加坡/APAC | 滚动招满即止 (Rolling) | [Apply](https://jobs.smartrecruiters.com/LVMH2/744000157401419) |
| **LVMH** | Creative & Content Intern | 跨国企业管培/商分/财务 | 日常实习 | 新加坡/APAC | 滚动招满即止 (Rolling) | [Apply](https://jobs.smartrecruiters.com/LVMH2/744000153442141) |
| **LVMH** | Data Analytics & Project Management Intern, Travel Retail | 跨国企业管培/商分/财务 | 日常实习 | 新加坡/APAC | 滚动招满即止 (Rolling) | [Apply](https://jobs.smartrecruiters.com/LVMH2/744000151759079) |
| **Marshall Wace** | Investment and Trading Intern | 买方投研与一级市场 | 日常实习 | 香港 | 滚动招满即止 (Rolling) | [Apply](https://job-boards.greenhouse.io/mwinternshipprogram/jobs/8950313002) |
| **Marshall Wace** | Technology Intern - Hong Kong - 2027 | 科技/AI战略与商分 | 日常实习 | 香港 | 滚动招满即止 (Rolling) | [Apply](https://job-boards.greenhouse.io/mwinternshipprogram/jobs/8608328002) |
| **Marshall Wace** | Technology Intern - 2027 - Singapore | 科技/AI战略与商分 | 日常实习 | 新加坡/APAC | 滚动招满即止 (Rolling) | [Apply](https://job-boards.greenhouse.io/mwinternshipprogram/jobs/8608327002) |
| **Point72** | 2027 Trader Intern (12-week program) | 买方投研与一级市场 | 日常实习 | 香港 | 滚动招满即止 (Rolling) | [Apply](https://boards.greenhouse.io/point72/jobs/8932943002?gh_jid=8932943002) |
| **Point72** | Corporate Access Intern | 买方投研与一级市场 | 日常实习 | 香港 | 滚动招满即止 (Rolling) | [Apply](https://boards.greenhouse.io/point72/jobs/8878966002?gh_jid=8878966002) |
| **Point72（顶级多策略对冲基金）** | 2027 Asia Summer Internship - Investment Services (Hong Kong / Singapore) | 买方投研与一级市场 | 2027暑期 | 香港 | 滚动招满即止 (Rolling) | [Apply](https://job-boards.greenhouse.io/point72/jobs/8931689002) |
| **Qube Research & Technologies (QRT)** | 2027 – Internship, Data Scientist | 买方投研与一级市场 | 日常实习 | 香港 / 新加坡/APAC | 滚动招满即止 (Rolling) | [Apply](https://job-boards.greenhouse.io/quberesearchandtechnologies/jobs/8855363002) |
| **Schonfeld Strategic Advisors** | 2027 Core Operations Intern | 买方投研与一级市场 | 日常实习 | 新加坡/APAC | 滚动招满即止 (Rolling) | [Apply](https://job-boards.greenhouse.io/schonfeld/jobs/8346893) |
| **Schonfeld Strategic Advisors** | 2027 Enterprise Data Intern | 买方投研与一级市场 | 日常实习 | 新加坡/APAC | 滚动招满即止 (Rolling) | [Apply](https://job-boards.greenhouse.io/schonfeld/jobs/8356741) |
| **Stripe** | Financial Data Analyst Intern, Technical Operations | 科技/AI战略与商分 | 日常实习 | 新加坡/APAC | 滚动招满即止 (Rolling) | [Apply](https://stripe.com/jobs/search?gh_jid=8186442) |
| **Virtu Financial** | 2027 Internship - Quantitative Researcher (PhD) | 买方投研与一级市场 | 日常实习 | 新加坡/APAC | 滚动招满即止 (Rolling) | [Apply](https://job-boards.greenhouse.io/virtu/jobs/7617953002) |
| **Virtu Financial** | 2027 Internship - Quantitative Trading | 买方投研与一级市场 | 日常实习 | 新加坡/APAC | 滚动招满即止 (Rolling) | [Apply](https://job-boards.greenhouse.io/virtu/jobs/5208637002) |
| **Virtu Financial** | Virtu Execution Services (“VES”): Electronic Trading Sales, Coverage | 买方投研与一级市场 | 社招Junior | 香港 | 滚动招满即止 (Rolling) | [Apply](https://job-boards.greenhouse.io/virtu/jobs/7098757002) |
| **Virtu Financial** | Electronic Trading Support Specialist | 买方投研与一级市场 | 社招Junior | 新加坡/APAC | 滚动招满即止 (Rolling) | [Apply](https://job-boards.greenhouse.io/virtu/jobs/4929955002) |
| **Mizuho Securities Asia（瑞穗证券亚洲）** | 2027 Summer Internship Program, Debt Capital Markets - Hong Kong | 投行与资本市场 | 2027暑期 | 香港 | 滚动招满即止 | [Apply](https://mizuhogroup.wd102.myworkdayjobs.com/en-US/External/job/Hong-Kong/XMLNAME-2027-Summer-Internship-Program--Debt-Capital-Markets---Hong-Kong_JR100513) |
| **Mizuho Securities Asia（瑞穗证券亚洲）** | 2027 Summer Internship Program, Equities - Hong Kong | 投行与资本市场 | 2027暑期 | 香港 | 滚动招满即止 | [Apply](https://mizuhogroup.wd102.myworkdayjobs.com/en-US/External/job/Hong-Kong/XMLNAME-2027-Summer-Internship-Program--Equities---Hong-Kong_JR100508) |
| **AECOM** | Audiovisual (AV) Intern | 跨国企业管培/商分/财务 | 日常实习 | 新加坡/APAC | 滚动招满即止 (Rolling) | [Apply](https://jobs.smartrecruiters.com/AECOM2/744000169199129) |
| **AECOM** | AECOM 2027 Hong Kong Graduate Program | 跨国企业管培/商分/财务 | 应届全职 | 香港 | 滚动招满即止 (Rolling) | [Apply](https://jobs.smartrecruiters.com/AECOM2/744000167355679) |
| **Kearney（科尔尼）** | 2027 Kearney Summer Analyst | 管理与战略咨询 | 2027暑期 | 新加坡/APAC | 滚动招满即止 (Rolling) | [Apply](https://kearney.wd504.myworkdayjobs.com/en-US/External/job/Singapore/XMLNAME-2027-Kearney-Summer-Analyst_JR100635) |
| **Kearney（科尔尼）** | 2027 Kearney Summer Associate | 管理与战略咨询 | 2027暑期 | 新加坡/APAC | 滚动招满即止 (Rolling) | [Apply](https://kearney.wd504.myworkdayjobs.com/en-US/External/job/Singapore/XMLNAME-2027-Kearney-Summer-Associate_JR100659) |
| **Kearney（科尔尼）** | 2027 Business Analyst (General Practice)_Campus | 管理与战略咨询 | 应届全职 | 上海 | 滚动招满即止 (Rolling) | [Apply](https://kearney.wd504.myworkdayjobs.com/en-US/External/job/Shanghai/XMLNAME-2027-Business-Analyst--General-Practice--Campus_JR100745) |
| **Mizuho Securities Asia（瑞穗证券亚洲）** | 2027 Summer Internship Program, Risk Management (Market Risk) - Hong Kong | 投行与资本市场 | 2027暑期 | 香港 | 滚动招满即止 (Rolling) | [Apply](https://mizuhogroup.wd102.myworkdayjobs.com/en-US/External/job/Hong-Kong/XMLNAME-2027-Summer-Internship-Program--Risk-Management--Market-Risk----Hong-Kong_JR100507) |
<!-- JOBS_TABLE_END -->

---

## 🚀 3 种使用方式

### 1. 直接用网页版（推荐 95% 同学）
- 本地预览：
  ```bash
  python3 -m http.server 8080 --directory web
  # 浏览器打开 http://127.0.0.1:8080/
  ```
- 免费公网部署（\$0/月，无限静态流量）：详见 [docs/DEPLOY_CLOUDFLARE.md](docs/DEPLOY_CLOUDFLARE.md)。

### 2. 作为 AI Agent Skill 安装（适合 Claude Code / Antigravity / Cursor / OpenClaw 用户）
将 `skill/job-radar-hk-gc/` 复制到你的 Agent Skills 目录（例如 `~/.claude/skills/job-radar-hk-gc` 或工作区 skills 目录），即可让本地 AI 直接拉取最新 `data/jobs.json` 并对照本地简历做深度筛选。

### 3. 参与众包共建
- 发现未收录的真在招好岗？提一个 **[➕ 推荐新岗位 Issue](.github/ISSUE_TEMPLATE/new-job.yml)**。
- 发现某个链接已关闭？在网页卡片点击 **「🚩 报错已截止」** 一键提交 Issue。
- 详细协作规范见 [CONTRIBUTING.md](CONTRIBUTING.md)。

---

## 🛡️ 公益合规、版权边界与雇主退出声明 / Compliance & Employer Opt-Out

- **非商业公益性质**：本项目以 MIT 协议完全开源，**永久免费，不设付费墙、不投放广告、不接受商业赞助或打赏、不收集用户简历或个人账号数据**。
- **零版权风险与零限流边界**：
  - 本站仅作为直连企业官方网申页的**公开求职索引**，仅对官方公开 Job Board API（Greenhouse / Lever / Ashby / SmartRecruiters）做轻量礼貌索引，**不抓取 Workday 等站点的单岗详情原文，不在公开仓库或静态网页中托管和分发雇主受版权保护的完整 JD 原文逐字稿**；遇 HTTP 429、维护页或反爬保护立即跳过，绝不重试绕过。
  - 若求职者希望在面试前保留完整 JD 防止日后官网下架，可在网页「已投存档」中手动粘贴并保存——该内容**仅存储在用户自己的本机浏览器（`localStorage`）中**，绝不上传至任何服务器。
- **雇主退出机制（24 小时移除）**：若任何雇主或机构不希望其公开招聘链接被本项目收录，请随时通过 **[GitHub Issue](https://github.com/Terry-Melwei/jobradar-hk-gc/issues/new)** 或联系维护者告知，我们将在 **24 小时内**移除相关链接并加入永久排除名单。
- **信息准确性**：所有岗位均指向企业官方或公开校招入口，具体申请资格、截止时间及签证政策（含香港非本地生 NOL 适用性）请一律以雇主官网最新口径为准。

> **English Notice**: JobRadar HK/GC is a 100% free, MIT-licensed, non-commercial job index linking directly to official employer portals. We do **not** scrape or host copyrighted verbatim employer job descriptions; only objective structured facts are indexed in this public repository. Any employer wishing to opt out may open a GitHub Issue or contact the maintainer for removal and permanent exclusion within **24 hours**.
