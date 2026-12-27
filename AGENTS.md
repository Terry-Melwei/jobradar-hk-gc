# JobRadar HK/GC · 仓库协作与合规底线规范

本文件为 **JobRadar HK/GC** 公开开源仓库的强制协作规范，适用于所有人工维护、AI Agent 对话与定时 Automation 任务。

---

## 1. 动工前先同步（Git Sync Before Editing）
- 任何代码、数据或文档修改前，必须先在仓库根目录执行：
  ```bash
  git status
  git pull --rebase origin main
  ```
- 确认当前处于干净的 `main` 分支，**无残留的 rebase / merge 状态或未解决冲突**；若发现异常或冲突，先暂停并排查，禁止在脏状态上叠加新改动。
- 云端 GitHub Actions 每天 **08:00 (HKT)** 自动更新岗位池，动工前先拉取最新提交可最大限度避免冲突。

---

## 2. 减少自动生成文件冲突（Avoid Auto-Generated File Collisions）
- **纯前端（`web/`）或纯文档（`README.md` 非岗位表区域、`docs/`、`AGENTS.md`）改动**：
  - **禁止**重跑 `scripts/crawl_ats.py` 或无故改写 `data/jobs.json`、`web/data/jobs.json`、`data/ats_crawled_jobs.json` 以及 `README.md` 中的自动岗位表（`<!-- JOBS_TABLE_START -->` 至 `<!-- JOBS_TABLE_END -->`）。
- **数据结构或构建链路改动**：
  - 若与远端每日自动提交发生冲突，**严禁**提交任何 `<<<<<<<` / `=======` / `>>>>>>>` 冲突标记；
  - 应先以安全合并/rebase 策略对齐最新代码并保留新版脚本逻辑，随后运行 `python3 scripts/build_feed.py` 重新生成干净的 `data/jobs.json`、`web/data/jobs.json` 与 `README.md` 表格。

---

## 3. 零版权 / 零限流 / 零隐私红线（Hard Compliance Boundaries）
- **完全隔离与零隐私（Zero PII）**：
  - 严禁触碰本仓库之外的任何私人目录或上级工作区中的私有求职项目；
  - 严禁向本公开仓库写入个人姓名、GPA、个人实习履历或本机绝对路径（macOS / Windows 用户家目录路径）；
  - 始终保持 **100% 免费、MIT 开源、非商业公益**定位——零付费墙、零广告、零商业赞助或打赏。
- **零版权原文托管（Zero Verbatim JD Hosting）**：
  - 严禁在公开 GitHub 仓库或静态站点中托管和分发雇主 JD 原文逐字稿；
  - 禁止存在 `data/jds.json` / `web/data/jds.json`，禁止公开 JSON 中出现 `full_jd_text`、`has_full_jd` 或 `官网摘要：` 原文摘录；
  - 所有公开岗位文本字段仅记录客观结构化要素，且单字段严格 `≤ 450` 字；完整 JD 仅允许用户自行粘贴并保存在其本机浏览器（`localStorage`）中。
- **零限流与平台边界（Respect Platform Terms）**：
  - 仅对官方公开 Job Board API（Greenhouse / Lever / Ashby / SmartRecruiters）做轻量礼貌索引，保持单公司上限与请求间隔；
  - **严禁抓取 Workday 或 SmartRecruiters 的单岗详情接口（不请求 `jobDescription`）**；
  - 遇 HTTP 429 / 403 / 503、维护页或反爬保护一律立即跳过，绝不重试绕过。

---

## 4. 交付前双门禁（Pre-Delivery Quality Gates）
- 任何改动在提交或交付前，必须执行并全绿通过：
  ```bash
  python3 scripts/test_pipeline.py && node scripts/test_frontend_logic.mjs
  ```
- 若涉及前端界面、交互或双语文案改动，还需启动本地预览完成浏览器实机 QA：
  - 桌面端（`1280px`）与移动端（`390px` 零横向溢出）；
  - `简中为主，辅以英文` 与纯 `English`（零中文字符泄漏）双语切换；
  - 控制台与本地网络请求零报错。

---

## 5. 推送纪律（Push Discipline）
- **绝不自动执行 `git push`**。
- 仅在确认当前处于干净 `main` 分支、无冲突标记且双门禁全部通过后，向用户提供可直接复制的手动推送命令：
  ```bash
  git add . && git commit -m "<type>: <summary>" && git pull --rebase origin main && git push
  ```
