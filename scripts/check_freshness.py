#!/usr/bin/env python3
"""Live URL freshness & deadline verifier for JobRadar HK/GC.

Includes Workday CXS JSON verification so Workday SPAs (which return HTTP 200
even for closed postings, and go into weekly Saturday afternoon HKT maintenance
on wd1/wd3 clusters) are verified accurately without false expirations.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

try:
    from zoneinfo import ZoneInfo

    HKT = ZoneInfo("Asia/Hong_Kong")
except Exception:
    HKT = timezone(timedelta(hours=8))

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_INPUT = ROOT / "data" / "jobs.json"

USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)

CLOSED_PATTERNS = re.compile(
    r"no\s+longer\s+accepting\s+applications|"
    r"this\s+job\s+(?:is\s+)?(?:no\s+longer\s+available|has\s+expired|is\s+closed)|"
    r"position\s+has\s+been\s+filled|"
    r"applications?\s+(?:are\s+)?now\s+closed|"
    r"job\s+posting\s+not\s+found|"
    r"该职位已下线|该岗位已停止招聘|网申已截止",
    re.I,
)

MAINTENANCE_PATTERNS = re.compile(
    r"under\s+maintenance|weekly\s+refresh\s+process|temporarily\s+unavailable|"
    r"scheduled\s+maintenance|system\s+maintenance",
    re.I,
)

WORKDAY_URL_RE = re.compile(
    r"^https?://(?P<tenant>[a-z0-9-]+)\.(?P<wd>wd\d+)\.myworkdayjobs\.com/"
    r"(?:(?P<locale>[a-z]{2}-[A-Z]{2})/)?(?P<site>[^/]+)/job/(?P<rest>.+)$",
    re.I,
)


def today_hkt_str() -> str:
    return datetime.now(HKT).strftime("%Y-%m-%d")


def is_deadline_passed(deadline_date: str | None, today_str: str) -> bool:
    if not deadline_date or not re.match(r"^\d{4}-\d{2}-\d{2}$", deadline_date):
        return False
    return deadline_date < today_str


def to_workday_cxs_url(apply_url: str) -> str | None:
    """Convert a public Workday job URL to its true CXS JSON detail endpoint."""
    clean = (apply_url or "").split("?", 1)[0].split("#", 1)[0].rstrip("/")
    m = WORKDAY_URL_RE.match(clean)
    if not m:
        return None
    tenant = m.group("tenant")
    wd = m.group("wd")
    site = m.group("site")
    rest = m.group("rest")
    return f"https://{tenant}.{wd}.myworkdayjobs.com/wday/cxs/{tenant}/{site}/job/{rest}"


def probe_workday(url: str, timeout: int = 10) -> tuple[str, int | None, str]:
    cxs_url = to_workday_cxs_url(url)
    if not cxs_url:
        return probe_url(url, timeout=timeout)

    req = urllib.request.Request(
        cxs_url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "application/json, text/plain, */*",
        },
        method="GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            code = getattr(resp, "status", 200)
            body = resp.read(65536).decode("utf-8", errors="replace")
            if MAINTENANCE_PATTERNS.search(body):
                return "maintenance_skip", code, "Workday maintenance window (kept active)"
            try:
                data = json.loads(body)
            except ValueError:
                return "maintenance_skip", code, "Workday non-JSON/maintenance response (kept active)"
            info = data.get("jobPostingInfo")
            if isinstance(info, dict) and info.get("title"):
                if info.get("canApply") is False:
                    return "closed_detected", code, "Workday canApply=false"
                return "verified_live", code, "Workday CXS active"
            if CLOSED_PATTERNS.search(body):
                return "dead_link", code, "Workday job not found"
            return "maintenance_skip", code, "Workday partial response (kept active)"
    except urllib.error.HTTPError as err:
        if err.code in (404, 410):
            return "dead_link", err.code, f"Workday CXS HTTP {err.code}"
        if err.code in (429, 500, 502, 503, 504):
            return "maintenance_skip", err.code, f"Workday maintenance/rate-limit HTTP {err.code} (kept active)"
        return "protected_skip", err.code, f"Workday HTTP {err.code} (kept active)"
    except Exception as exc:
        return "maintenance_skip", None, f"Workday unreachable ({type(exc).__name__}, kept active)"


def probe_url(url: str, timeout: int = 10) -> tuple[str, int | None, str]:
    """Return (verify_status, http_code, note)."""
    if "myworkdayjobs.com" in (url or "").lower():
        return probe_workday(url, timeout=timeout)

    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.9,zh-CN;q=0.8",
        },
        method="GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            code = getattr(resp, "status", 200)
            body = resp.read(65536).decode("utf-8", errors="replace")
            if MAINTENANCE_PATTERNS.search(body):
                return "maintenance_skip", code, "Site under maintenance (kept active)"
            if CLOSED_PATTERNS.search(body):
                return "closed_detected", code, "Closed marker found in response body"
            return "verified_live", code, "OK"
    except urllib.error.HTTPError as err:
        if err.code in (404, 410):
            return "dead_link", err.code, f"HTTP {err.code}"
        if err.code in (401, 403, 405, 429, 503):
            return "protected_skip", err.code, f"Bot-protected HTTP {err.code} (kept active)"
        return "network_warn", err.code, f"HTTP {err.code}"
    except Exception as exc:
        return "network_warn", None, f"{type(exc).__name__}: {exc}"


def verify_job(job: dict[str, Any], today_str: str, skip_http: bool) -> dict[str, Any]:
    updated = dict(job)
    if is_deadline_passed(updated.get("deadline_date"), today_str):
        updated["is_active"] = False
        updated["verify_status"] = "deadline_passed"
        return updated

    if skip_http:
        updated["verify_status"] = "date_only_ok"
        return updated

    status, code, note = probe_url(updated.get("apply_url", ""))
    updated["verify_status"] = status
    updated["last_http_status"] = code
    if status in ("dead_link", "closed_detected"):
        updated["is_active"] = False
        updated["expired_reason"] = note
    elif status == "verified_live":
        updated["last_verified"] = today_str
        updated["is_active"] = True
    return updated


def main() -> int:
    parser = argparse.ArgumentParser(description="Check URL freshness and deadlines")
    parser.add_argument("--input", default=str(DEFAULT_INPUT))
    parser.add_argument("--output", default="")
    parser.add_argument("--skip-http", action="store_true", help="Only check deadlines (offline mode)")
    args = parser.parse_args()

    in_path = Path(args.input)
    if not in_path.exists():
        print(f"Input file not found: {in_path}", file=sys.stderr)
        return 1

    data = json.loads(in_path.read_text(encoding="utf-8"))
    jobs = data.get("jobs", [])
    today = today_hkt_str()

    checked: list[dict[str, Any]] = []
    with ThreadPoolExecutor(max_workers=8) as pool:
        futs = [pool.submit(verify_job, j, today, args.skip_http) for j in jobs]
        for fut in as_completed(futs):
            checked.append(fut.result())

    order = {j.get("id"): idx for idx, j in enumerate(jobs)}
    checked.sort(key=lambda j: order.get(j.get("id"), 99999))

    active_count = sum(1 for j in checked if j.get("is_active", True))
    expired_count = len(checked) - active_count
    print(f"Freshness check ({today}): {active_count} active, {expired_count} expired/closed")

    data["jobs"] = checked
    out_path = Path(args.output) if args.output else in_path
    out_path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
