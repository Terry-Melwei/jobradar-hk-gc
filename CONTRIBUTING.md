# Contributing to JobRadar HK/GC

感谢你参与共建大中华区与香港开源公益求职雷达！无论是补充一个真在招岗位、报错一条已关闭链接，还是帮我们新增一家雇主的公开 ATS 接口，都能直接帮到数千名正在找实习和校招的同学。

## 1. 零门槛贡献（无需写代码）
- **补充新岗位**：点击 GitHub Issues → 选择 `➕ 推荐新岗位`，粘贴官网直达链接、地点和截止日即可。
- **报错已截止**：在网页看板展开岗位详情，点击 `🚩 报错已截止`，自动带出岗位 ID 提交即可。

## 2. 贡献新的雇主 ATS 接口或数据（Pull Request）
1. 在 `data/companies_registry.json` 中新增支持公开 JSON 接口的雇主（Greenhouse / Lever / Ashby / SmartRecruiters / Workday CXS）。
2. 或在 `data/curated_seed_jobs.json` 中补充非标准 ATS 的已核验在招岗位（必须提供真实官网 `https://` 链接，严禁编造或使用带跟踪返佣的链接）。
3. 本地运行构建与测试确保全部通过：
   ```bash
   python3 scripts/build_feed.py
   python3 scripts/test_pipeline.py
   node scripts/test_frontend_logic.mjs
   ```

## 3. 内容铁律
- **真实在招**：提交前请亲自打开链接确认页面未关闭。
- **中立客观**：岗位描述与要求必须面向所有同学保持中立，不含任何个人隐私信息或广告推广链接。
- **零商业化**：拒绝任何付费培训广告、引流二维码或中介虚假岗位。
