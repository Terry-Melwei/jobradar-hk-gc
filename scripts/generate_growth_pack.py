#!/usr/bin/env python3
"""Agent 6 — Weekly Growth Content Generator for JobRadar HK/GC.

Reads canonical data/jobs.json and generates ready-to-publish, non-commercial
public-good distribution assets under dist/growth/:
  1) xiaohongshu_weekly.md   - High-clarity Xiaohongshu carousel & caption draft
  2) campus_group_digest.txt - Clean plain-text digest for HK/Mainland student groups
  3) weekly_report.md        - Public Markdown weekly bulletin
"""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

try:
    from zoneinfo import ZoneInfo

    HKT = ZoneInfo("Asia/Hong_Kong")
except Exception:
    HKT = timezone(timedelta(hours=8))

ROOT = Path(__file__).resolve().parent.parent
JOBS_PATH = ROOT / "data" / "jobs.json"
OUT_DIR = ROOT / "dist" / "growth"


def days_left(deadline_date: str | None, today: datetime) -> int | None:
    if not deadline_date:
        return None
    try:
        dt = datetime.strptime(deadline_date, "%Y-%m-%d").replace(tzinfo=HKT)
        return (dt.date() - today.date()).days
    except ValueError:
        return None


def main() -> int:
    data = json.loads(JOBS_PATH.read_text(encoding="utf-8"))
    jobs: list[dict[str, Any]] = data.get("jobs", [])
    now = datetime.now(HKT)
    date_str = now.strftime("%Y-%m-%d")

    urgent = [j for j in jobs if (d := days_left(j.get("deadline_date"), now)) is not None and 0 <= d <= 14]
    top_pick = jobs[:12]

    OUT_DIR.mkdir(parents=True, exist_ok=True)

    # 1. Xiaohongshu weekly draft
    xhs_lines = [
        f"# 小红书每周真在招实习红榜（{date_str} 自动生成）",
        "",
        "## 建议封面大字",
        f"**{date_str} 实测全活链｜香港+大厂 {len(jobs)} 个真在招商科/金融/咨询岗（附免费筛选工具）**",
        "副标题：纯开源公益｜免注册不传简历｜自动剔除已关闭死链",
        "",
        "## 正文文案",
        f"受够了招聘平台过期岗位和收费实习表格？我们把本周（{date_str}）**人工+自动化实测还在招**的香港 & 内地一线商科/金融/咨询/AI战略岗位整理好了，全部直连企业官方网申入口：",
        "",
    ]
    if urgent:
        xhs_lines.append("### 🔥 14 天内紧急截止（手慢无）")
        for j in urgent[:5]:
            d = days_left(j.get("deadline_date"), now)
            xhs_lines.append(f"- **{j['company']}** — {j['role_title']}（{j['location']}｜剩余 {d} 天，截止 {j['deadline_date']}）")
        xhs_lines.append("")

    xhs_lines.append("### ⭐ 本周精选高热度岗位（部分）")
    for idx, j in enumerate(top_pick[:8], 1):
        ddl = j.get("deadline_date") or "滚动招满即止"
        xhs_lines.append(f"{idx}. **{j['company']}**｜{j['role_title']}（{j['location']}｜{j['track']}｜{ddl}）")

    xhs_lines += [
        "",
        "### 🛠️ 免费开源工具怎么用？",
        "- 100% 免费开源公益项目，不收费、不引流加群、不收集隐私",
        "- 打开网页勾选【院校档次/学历/毕业年份/目标赛道/粤语与NOL签证条件】，3 秒筛出最适合你的真在招岗位",
        "- 也支持浏览器本地解析 PDF/Word 简历（**简历完全不上传服务器**）并一键勾选「✅已申请 / ❌放弃」",
        "- 发现已关闭链接或想补充公司，欢迎直接提 GitHub Issue 共建！",
        "",
        "#香港实习 #2027暑期实习 #商科实习 #金融实习 #咨询实习 #港校求职 #开源工具 #求职避坑",
    ]
    (OUT_DIR / "xiaohongshu_weekly.md").write_text("\n".join(xhs_lines) + "\n", encoding="utf-8")

    # 2. Campus group plain-text digest
    campus_lines = [
        f"【JobRadar 开源公益周报｜{date_str}】香港 & 内地一线商科/金融/咨询/AI商业岗",
        f"本期共收录 {len(jobs)} 个已核验在招岗位（全部官网直链，已剔除过期岗）：",
        "",
    ]
    if urgent:
        campus_lines.append("🔥 紧急截止（14天内）：")
        for j in urgent[:5]:
            campus_lines.append(f"- {j['company']} | {j['role_title']} ({j['location']}, 截止 {j['deadline_date']})")
        campus_lines.append("")
    campus_lines.append("📌 精选在招（节选）：")
    for j in top_pick[:8]:
        campus_lines.append(f"- {j['company']} | {j['role_title']} ({j['location']} / {j['internship_type']})")
    campus_lines += [
        "",
        "🔗 免费开源网页看板（免注册、支持勾选毕业年份/GPA/粤语/NOL 签证与本地简历匹配）：<部署后填入你的 Cloudflare Pages 链接>",
        "💡 纯公益开源项目，零收费零广告，欢迎在网页内提 Issue 补充新岗位或报错已截止！",
    ]
    (OUT_DIR / "campus_group_digest.txt").write_text("\n".join(campus_lines) + "\n", encoding="utf-8")

    # 3. Public weekly Markdown bulletin
    rep_lines = [
        f"# JobRadar HK/GC Weekly Verified Bulletin ({date_str})",
        "",
        f"- **Active Verified Roles**: {len(jobs)}",
        f"- **Urgent Deadlines (≤14 days)**: {len(urgent)}",
        f"- **Companies Covered**: {data.get('stats', {}).get('companies_count', 0)}",
        "",
        "## All Active Roles",
        "",
    ]
    for idx, j in enumerate(jobs, 1):
        rep_lines.append(f"### {idx}. {j['company']} — {j['role_title']}")
        rep_lines.append(f"- **Track / Type**: {j['track']} | {j['internship_type']} | {j['location']} ({j['work_mode']})")
        rep_lines.append(f"- **Deadline**: {j.get('deadline') or 'Rolling'}")
        rep_lines.append(f"- **Apply URL**: {j['apply_url']}")
        rep_lines.append(f"- **Summary**: {j.get('summary_what_you_do', '')}")
        rep_lines.append("")
    (OUT_DIR / "weekly_report.md").write_text("\n".join(rep_lines) + "\n", encoding="utf-8")

    print(f"Generated growth assets in {OUT_DIR}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
