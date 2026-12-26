# JobRadar Weekly Health & ATS Check (2026-12-26 试跑报告)

- **巡检日期（HKT）**：2026-12-26
- **自动化测试**：
  - `scripts/test_pipeline.py`：**PASS**（59 个已核验活跃岗位、README 表格同步、0 隐私泄露）
  - `scripts/test_frontend_logic.mjs`：**PASS**（59 岗打分、咨询单赛道精准过滤 9 岗、15 项简历技能提取）
- **ATS 抓取健康度**：
  - 注册机构总数：54 家（含 **27 个**在线公开 ATS JSON 接口）
  - 最近一次全量抓取：26/26 成功，**0 失败**，**0 条 stale_carryover**
- **赛道分布**：
  - 买方投研与一级市场：22
  - 科技/AI战略与商分：10
  - 跨国企业管培/商分/财务：10
  - 管理与战略咨询：9
  - 投行与资本市场：8
- **新发现可接入的香港 2027 公开 ATS 接口（下一轮可直接评估纳入 `companies_registry.json`）**：
  1. **Alpha Financial Markets Consulting**（Greenhouse: `alphafmcrolesearlycareers`）— Hong Kong 2027 Summer Graduate Internship
  2. **AlphaSights**（Greenhouse: `alphasights`）— Hong Kong 2027 Summer Client Service（明确注明接受 HK NOL / TTPS / HKPR）
  3. **DV Trading**（Greenhouse: `dvtrading`）— Hong Kong 2027 Quantitative Research Intern
  4. **Ekimetrics**（Lever: `ekimetrics`）— Hong Kong AI & Data Consulting Intern（2027.01 起的 6 个月全职）
