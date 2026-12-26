# 5 分钟零成本公网部署指南（Cloudflare Pages + GitHub Actions）

整套 JobRadar HK/GC 架构**无需租借云服务器、无需数据库、无需绑定信用卡**，即可承载数万至数十万月访问量。

---

## 第 1 步：推送到公开 GitHub 仓库（免费无限 Actions 时长）

1. 在 GitHub 新建一个 **Public（公开）** 仓库，例如 `jobradar-hk-gc`。
2. 打开 `web/app.js`，将第 14 行的 `REPO_SLUG` 替换为你自己的用户名与仓库名：
   ```js
   const REPO_SLUG = '你的GitHub用户名/jobradar-hk-gc';
   ```
3. 在项目目录初始化并推送：
   ```bash
   cd JobRadar_HK_GC
   git init
   git branch -M main
   git add .
   git commit -m "feat: initial JobRadar HK/GC MVP"
   git remote add origin https://github.com/你的GitHub用户名/jobradar-hk-gc.git
   git push -u origin main
   ```

## 第 2 步：连接 Cloudflare Pages（\$0/月，无限静态流量）

1. 登录 [Cloudflare Dashboard](https://dash.cloudflare.com/) → 左侧 **Workers & Pages** → **Create** → **Pages** → **Connect to Git**。
2. 选择刚刚创建的 `jobradar-hk-gc` 仓库。
3. 构建配置（因为是零构建静态站，直接留空构建命令）：
   - **Production branch**: `main`
   - **Build command**: *(留空)*
   - **Build output directory**: `web`
4. 点击 **Save and Deploy**，约 30 秒即可获得永久免费的 `https://jobradar-hk-gc.pages.dev` 公网网址（也可绑定 \$10/年自定义域名）。

> 每次 GitHub Actions 每日自动更新 `web/data/jobs.json` 并推送到 `main` 分支后，Cloudflare Pages 会在 20 秒内自动重新部署最新数据！

## 第 3 步：启用 GitHub Actions 每日自动巡检

1. 进入仓库 **Settings → Actions → General → Workflow permissions**，勾选 **Read and write permissions** 并保存。
2. 进入 **Actions** 标签页，启用 `Daily JobRadar Crawl & Feed Update`（默认每天香港时间 08:00 自动运行，也可随时点 **Run workflow** 手动触发）。
3. **（可选）开启极低成本 LLM 批处理润色**：
   - 不配置任何 Secret 时，流水线自动以 **\$0 规则模式**稳定运行。
   - 如希望每日新抓到的英文 ATS 岗位自动生成更精致的中文 6 模块总结，可在 **Settings → Secrets and variables → Actions** 中添加：
     - `LLM_API_KEY`（如 DeepSeek API Key）
     - `LLM_API_BASE`（默认 `https://api.deepseek.com/v1`）
     - `LLM_MODEL`（默认 `deepseek-chat`）
   - 按每天新增 30–100 个岗位估算，月总算力费约 **\$1–\$3**（与用户访问量完全无关）。

## 第 4 步（可选）：同时开启 GitHub Pages 镜像
进入仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**，`.github/workflows/deploy-pages.yml` 会自动维护一份免费镜像站。
