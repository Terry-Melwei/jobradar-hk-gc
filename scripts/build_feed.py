#!/usr/bin/env python3
"""Merge curated + ATS jobs into canonical data/jobs.json, sync web/data/jobs.json,
and regenerate the SimplifyJobs-style live Markdown table in README.md.
"""

from __future__ import annotations

import json
import re
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

try:
    from zoneinfo import ZoneInfo

    HKT = ZoneInfo("Asia/Hong_Kong")
except Exception:
    HKT = timezone(timedelta(hours=8))

ROOT = Path(__file__).resolve().parent.parent
CURATED_PATH = ROOT / "data" / "curated_seed_jobs.json"
ATS_PATH = ROOT / "data" / "ats_crawled_jobs.json"
CANONICAL_OUT = ROOT / "data" / "jobs.json"
WEB_OUT = ROOT / "web" / "data" / "jobs.json"
README_PATH = ROOT / "README.md"

TABLE_START = "<!-- JOBS_TABLE_START -->"
TABLE_END = "<!-- JOBS_TABLE_END -->"


def norm_url(url: str) -> str:
    u = re.sub(r"[?#].*$", "", (url or "").strip().rstrip("/")).lower()
    u = u.replace("://job-boards.greenhouse.io/", "://boards.greenhouse.io/")
    u = u.replace("://job-boards.eu.greenhouse.io/", "://boards.greenhouse.io/")
    u = re.sub(r"/en-us/external/job/", "/external/job/", u)
    return u


def extract_req_key(job: dict[str, Any]) -> str | None:
    url = (job.get("apply_url") or "").lower()
    base_company = re.sub(r"[（(].*?[）)]", "", job.get("company") or "").strip().lower()
    base_company = re.sub(r"[^a-z0-9]+", "", base_company)[:12]
    m_gh = re.search(r"/(?:jobs|position|apply)/(\d{7,11})", url)
    if m_gh:
        return f"{base_company}::id::{m_gh.group(1)}"
    m_wd = re.search(r"_(jr\d{4,10}|r\d{5,10})(?:$|[/?])", url)
    if m_wd:
        return f"{base_company}::wd::{m_wd.group(1)}"
    return None


def norm_key(job: dict[str, Any]) -> str:
    company_clean = re.sub(r"[（(].*?[）)]", "", job.get("company") or "")
    c = re.sub(r"[^a-z0-9\u4e00-\u9fff]+", "", company_clean.lower())
    r = re.sub(r"[^a-z0-9\u4e00-\u9fff]+", "", (job.get("role_title") or "").lower())
    return f"{c}::{r}"


def load_jobs(path: Path) -> list[dict[str, Any]]:
    if not path.exists():
        return []
    data = json.loads(path.read_text(encoding="utf-8"))
    return data.get("jobs", []) if isinstance(data, dict) else []


def is_expired(job: dict[str, Any], today_str: str) -> bool:
    if job.get("is_active") is False:
        return True
    ddl = job.get("deadline_date")
    if ddl and re.match(r"^\d{4}-\d{2}-\d{2}$", ddl) and ddl < today_str:
        return True
    return False


def escape_md(val: str) -> str:
    return str(val or "").replace("|", "\\|").replace("\n", " ").strip()


def render_readme_table(jobs: list[dict[str, Any]], generated_at: str) -> str:
    lines = [
        f"> 最后自动更新（HKT）：`{generated_at}` ｜ 当前已核验在招岗位：**{len(jobs)}** 个",
        "",
        "| 公司 | 岗位 | 赛道 | 职级/类型 | 地点 | 截止时间 | 直达申请 |",
        "|---|---|---|---|---|---|---|",
    ]
    for j in jobs:
        company = escape_md(j.get("company", ""))
        role = escape_md(j.get("role_title", ""))
        track = escape_md(j.get("track", ""))
        jtype = escape_md(j.get("internship_type", ""))
        loc = escape_md(j.get("location", ""))
        ddl = escape_md(j.get("deadline_date") or j.get("deadline") or "Rolling")
        url = j.get("apply_url", "")
        link = f"[Apply]({url})" if url else "-"
        lines.append(f"| **{company}** | {role} | {track} | {jtype} | {loc} | {ddl} | {link} |")
    return "\n".join(lines)


def update_readme(jobs: list[dict[str, Any]], generated_at: str) -> None:
    if not README_PATH.exists():
        return
    text = README_PATH.read_text(encoding="utf-8")
    if TABLE_START not in text or TABLE_END not in text:
        return
    table_md = render_readme_table(jobs, generated_at)
    new_block = f"{TABLE_START}\n{table_md}\n{TABLE_END}"
    updated = re.sub(
        re.escape(TABLE_START) + r".*?" + re.escape(TABLE_END),
        lambda _: new_block,
        text,
        flags=re.S,
    )
    README_PATH.write_text(updated, encoding="utf-8")


def main() -> int:
    now = datetime.now(HKT)
    today_str = now.strftime("%Y-%m-%d")
    generated_at = now.isoformat(timespec="seconds")

    curated = load_jobs(CURATED_PATH)
    ats = load_jobs(ATS_PATH)

    merged: list[dict[str, Any]] = []
    expired_archive: list[dict[str, Any]] = []
    seen_urls: set[str] = set()
    seen_keys: set[str] = set()
    seen_reqs: set[str] = set()

    # Curated takes priority over raw ATS for richer structured metadata.
    # Defensively strip any verbatim JD fields so public JSON contains objective facts only.
    for job in curated + ats:
        u = norm_url(job.get("apply_url", ""))
        k = norm_key(job)
        rq = extract_req_key(job)
        if not u or u in seen_urls or k in seen_keys or (rq and rq in seen_reqs):
            continue
        seen_urls.add(u)
        seen_keys.add(k)
        if rq:
            seen_reqs.add(rq)

        clean_job = {key: val for key, val in job.items() if key not in ("full_jd_text", "has_full_jd")}
        if is_expired(clean_job, today_str):
            expired_archive.append(clean_job)
        else:
            clean_job["is_active"] = True
            merged.append(clean_job)

    # Sort: upcoming fixed deadline first, then base_quality_score desc, then company
    def sort_key(j: dict[str, Any]) -> tuple[int, str, int, str]:
        ddl = j.get("deadline_date") or ""
        has_ddl = 0 if (ddl and ddl >= today_str) else 1
        return (has_ddl, ddl or "9999-12-31", -int(j.get("base_quality_score", 80)), j.get("company", ""))

    merged.sort(key=sort_key)

    tracks_counter = Counter(j.get("track", "其他") for j in merged)
    companies_count = len({j.get("company", "") for j in merged})

    payload = {
        "schema_version": 2,
        "generated_at": generated_at,
        "timezone": "Asia/Hong_Kong",
        "coverage_scope": "HK + Greater China (SZ/SH/BJ) | Business, Finance, Consulting, Tech/AI Strategy & MNC MT",
        "stats": {
            "total_active": len(merged),
            "total_expired_archived": len(expired_archive),
            "companies_count": companies_count,
            "tracks": dict(tracks_counter),
        },
        "jobs": merged,
    }

    for out_path in (CANONICAL_OUT, WEB_OUT):
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    update_readme(merged, generated_at)
    print(
        f"Built canonical feed: {len(merged)} active jobs across {companies_count} companies "
        f"(objective structured facts only, {len(expired_archive)} expired archived)."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
