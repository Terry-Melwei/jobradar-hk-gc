#!/usr/bin/env python3
"""Live URL freshness & deadline verifier for JobRadar HK/GC.

Includes:
- Workday CXS JSON status verification (minimal status/canApply check; never stores jobDescription)
- Greenhouse public Job Board JSON API verification
- Soft-404 / redirect-to-index detection
- JSON-LD schema.org/JobPosting validThrough expiry detection
- Expanded closed-page phrase matching (up to 512 KB HTML)
- Polite 1-hop brochure-to-Apply-CTA verification & brochure_no_cta flagging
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
MAX_HTML_BYTES = 524288  # 512 KB

USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)

CLOSED_PATTERNS = re.compile(
    r"no\s+longer\s+accepting\s+applications|"
    r"this\s+job\s+(?:is\s+)?(?:no\s+longer\s+available|has\s+expired|is\s+closed)|"
    r"position\s+has\s+been\s+filled|"
    r"applications?\s+(?:for\s+this\s+\w+\s+)?(?:window\s+)?(?:are|is|have|has)\s+(?:now\s+)?closed|"
    r"vacancy\s+(?:is\s+|has\s+)?(?:now\s+)?closed|"
    r"opportunity\s+(?:is\s+|has\s+)?(?:now\s+)?closed|"
    r"no\s+longer\s+open|"
    r"currently\s+closed|"
    r"not\s+currently\s+accepting|"
    r"sorry,?\s+this\s+(?:job|position|vacancy|role|opportunity)\s+(?:is|has)|"
    r"job\s+posting\s+not\s+found|"
    r"该职位已下线|该岗位已停止招聘|网申已截止|已结束|已关闭|停止接受|停止申请|暂停招聘",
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

GREENHOUSE_URL_RE = re.compile(
    r"^https?://(?:job-boards(?:\.eu)?|boards)\.greenhouse\.io/"
    r"(?P<board>[a-z0-9_-]+)/jobs/(?P<jid>\d+)(?:[/?#].*)?$",
    re.I,
)

JSONLD_SCRIPT_RE = re.compile(
    r"<script[^>]+type=[\"']application/ld\+json[\"'][^>]*>(.*?)</script>",
    re.I | re.S,
)

ANCHOR_TAG_RE = re.compile(
    r"<a\b(?P<attrs>[^>]*?)href=[\"'](?P<href>[^\"']+)[\"'](?P<attrs2>[^>]*)>(?P<text>.*?)</a>",
    re.I | re.S,
)

APPLY_TEXT_RE = re.compile(
    r"\bapply(?:\s+now|\s+here|\s+for\s+this|\s+online)?\b|submit\s+application|立即申请|立即投递|网申",
    re.I,
)

KNOWN_ATS_HOSTS = (
    "oleeo",
    "tal.net",
    "avature",
    "taleo",
    "icims",
    "successfactors",
    "greenhouse.io",
    "lever.co",
    "ashbyhq.com",
    "bamboohr",
    "mokahr.com",
    "hotjob.cn",
)

DISALLOWED_CTA_HOSTS = (
    "myworkdayjobs.com",
    "smartrecruiters.com",
)

BROCHURE_PATH_RE = re.compile(
    r"/(?:opportunities|internship-program|graduate-program|internships-careers|basecamp)(?:/|\.html|$)",
    re.I,
)

SPA_MARKER_RE = re.compile(
    r"__NEXT_DATA__|id=[\"'](?:root|app)[\"']|window\.__INITIAL_STATE__|__NUXT__",
    re.I,
)

GENERIC_LIST_PATH_RE = re.compile(
    r"/(?:results|search|searchjobs|all-job-offers|jobs|careers|opportunities)/?$",
    re.I,
)

NUMERIC_JOB_ID_RE = re.compile(
    r"(?:/(?:jobs|results|position|detail|roles|opp|job-detail)/[^/?#]*?(\d{4,})|[?&]jobid=(\d{4,}))",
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


def to_greenhouse_api_url(apply_url: str) -> str | None:
    """Convert a Greenhouse public job URL to its official public JSON Board API endpoint."""
    m = GREENHOUSE_URL_RE.match((apply_url or "").strip())
    if not m:
        return None
    return f"https://boards-api.greenhouse.io/v1/boards/{m.group('board')}/jobs/{m.group('jid')}"


def detect_soft_404_redirect(orig_url: str, final_url: str) -> str | None:
    """Detect HTTP 200 soft-404 redirects (error flags or stripped job ID to generic listing)."""
    if not orig_url or not final_url:
        return None
    fl = final_url.lower()
    if any(tok in fl for tok in ("error=true", "notfound", "jobnotfound", "errorcode=", "/404", "expired=true")):
        return f"Soft-404 error redirect: {final_url}"

    m_orig = NUMERIC_JOB_ID_RE.search(orig_url)
    if m_orig:
        jid = m_orig.group(1) or m_orig.group(2)
        parsed_final = urllib.parse.urlparse(final_url)
        if jid and jid not in final_url and GENERIC_LIST_PATH_RE.search(parsed_final.path or ""):
            return f"Redirected to generic listing without job ID {jid}: {final_url}"
    return None


def _iter_jsonld_objects(node: Any) -> list[dict[str, Any]]:
    found: list[dict[str, Any]] = []
    if isinstance(node, dict):
        found.append(node)
        graph = node.get("@graph")
        if isinstance(graph, list):
            for item in graph:
                found.extend(_iter_jsonld_objects(item))
    elif isinstance(node, list):
        for item in node:
            found.extend(_iter_jsonld_objects(item))
    return found


def extract_jsonld_valid_through(html: str) -> str | None:
    """Extract YYYY-MM-DD validThrough from embedded schema.org JobPosting JSON-LD."""
    if not html:
        return None
    for raw in JSONLD_SCRIPT_RE.findall(html):
        raw_clean = raw.strip()
        if not raw_clean:
            continue
        try:
            parsed = json.loads(raw_clean)
        except ValueError:
            continue
        for obj in _iter_jsonld_objects(parsed):
            jtype = obj.get("@type")
            is_jp = jtype == "JobPosting" or (isinstance(jtype, list) and "JobPosting" in jtype)
            if not is_jp:
                continue
            vt = obj.get("validThrough")
            if isinstance(vt, str):
                m = re.match(r"^\s*(\d{4}-\d{2}-\d{2})", vt)
                if m:
                    return m.group(1)
    return None


def is_brochure_page(url: str) -> bool:
    parsed = urllib.parse.urlparse(url or "")
    return bool(BROCHURE_PATH_RE.search(parsed.path or ""))


def has_spa_markers(html: str) -> bool:
    return bool(SPA_MARKER_RE.search(html or ""))


def extract_apply_cta_urls(html: str, base_url: str) -> list[str]:
    """Extract candidate Apply CTA URLs from raw HTML, excluding non-HTTP and disallowed hosts."""
    if not html:
        return []
    base_host = (urllib.parse.urlparse(base_url).hostname or "").lower()
    seen: set[str] = set()
    external_ats: list[str] = []
    same_or_other_apply: list[str] = []

    for m in ANCHOR_TAG_RE.finditer(html):
        href = (m.group("href") or "").strip()
        if not href or href.startswith(("#", "mailto:", "tel:", "javascript:")):
            continue
        resolved = urllib.parse.urljoin(base_url, href)
        parsed = urllib.parse.urlparse(resolved)
        if parsed.scheme not in ("http", "https"):
            continue
        host = (parsed.hostname or "").lower()
        if any(bad in host for bad in DISALLOWED_CTA_HOSTS):
            continue
        if resolved in seen:
            continue

        attrs_blob = f"{m.group('attrs')} {m.group('attrs2')}"
        plain_text = re.sub(r"<[^>]+>", " ", m.group("text") or "").strip()
        is_ats = any(ats in host for ats in KNOWN_ATS_HOSTS)
        is_apply_cta = bool(APPLY_TEXT_RE.search(plain_text) or APPLY_TEXT_RE.search(attrs_blob))

        if is_ats:
            seen.add(resolved)
            external_ats.append(resolved)
        elif is_apply_cta and resolved.rstrip("/") != (base_url or "").rstrip("/"):
            seen.add(resolved)
            if host and host != base_host:
                external_ats.append(resolved)
            else:
                same_or_other_apply.append(resolved)

    return external_ats + same_or_other_apply


def probe_greenhouse(url: str, timeout: int = 10) -> tuple[str, int | None, str]:
    api_url = to_greenhouse_api_url(url)
    if not api_url:
        return "network_warn", None, "Invalid Greenhouse URL"
    req = urllib.request.Request(
        api_url,
        headers={"User-Agent": USER_AGENT, "Accept": "application/json"},
        method="GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            code = getattr(resp, "status", 200)
            body = resp.read(65536).decode("utf-8", errors="replace")
            try:
                data = json.loads(body)
            except ValueError:
                return "maintenance_skip", code, "Greenhouse non-JSON response (kept active)"
            if isinstance(data, dict) and data.get("id"):
                return "verified_live", code, "Greenhouse API active"
            return "dead_link", code, "Greenhouse API missing job id"
    except urllib.error.HTTPError as err:
        if err.code in (404, 410):
            return "dead_link", err.code, f"Greenhouse API HTTP {err.code}"
        if err.code in (429, 500, 502, 503, 504):
            return "maintenance_skip", err.code, f"Greenhouse rate-limit/5xx HTTP {err.code} (kept active)"
        return "protected_skip", err.code, f"Greenhouse HTTP {err.code} (kept active)"
    except Exception as exc:
        return "maintenance_skip", None, f"Greenhouse unreachable ({type(exc).__name__}, kept active)"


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


def probe_url(
    url: str,
    timeout: int = 10,
    today_str: str | None = None,
    has_future_deadline: bool = False,
    depth: int = 0,
) -> tuple[str, int | None, str]:
    """Return (verify_status, http_code, note)."""
    low = (url or "").lower()
    if "myworkdayjobs.com" in low:
        return probe_workday(url, timeout=timeout)
    if to_greenhouse_api_url(url):
        return probe_greenhouse(url, timeout=timeout)

    today = today_str or today_hkt_str()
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
            final_url = resp.geturl() or url
            soft_404 = detect_soft_404_redirect(url, final_url)
            if soft_404:
                return "dead_link", code, soft_404

            body = resp.read(MAX_HTML_BYTES).decode("utf-8", errors="replace")
            if MAINTENANCE_PATTERNS.search(body):
                return "maintenance_skip", code, "Site under maintenance (kept active)"
            if CLOSED_PATTERNS.search(body):
                return "closed_detected", code, "Closed marker found in response body"

            valid_through = extract_jsonld_valid_through(body)
            if valid_through and valid_through < today:
                return "closed_detected", code, f"JSON-LD validThrough expired ({valid_through})"

            if depth == 0:
                cta_urls = extract_apply_cta_urls(body, final_url)
                if cta_urls:
                    first_cta = cta_urls[0]
                    cta_host = (urllib.parse.urlparse(first_cta).hostname or "").lower()
                    if any(ats in cta_host for ats in KNOWN_ATS_HOSTS):
                        cta_status, cta_code, cta_note = probe_url(
                            first_cta,
                            timeout=timeout,
                            today_str=today,
                            has_future_deadline=has_future_deadline,
                            depth=1,
                        )
                        if cta_status in ("dead_link", "closed_detected"):
                            return "closed_detected", cta_code, f"Apply CTA closed/dead ({cta_note})"
                elif is_brochure_page(final_url) and not has_spa_markers(body) and not has_future_deadline:
                    return "brochure_no_cta", code, "Static brochure page with no Apply CTA (manual review)"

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
    ddl = updated.get("deadline_date")
    if is_deadline_passed(ddl, today_str):
        updated["is_active"] = False
        updated["verify_status"] = "deadline_passed"
        return updated

    if skip_http:
        updated["verify_status"] = "date_only_ok"
        return updated

    has_future_ddl = bool(ddl and re.match(r"^\d{4}-\d{2}-\d{2}$", ddl) and ddl >= today_str)
    target_url = updated.get("verify_url") or updated.get("apply_url", "")
    status, code, note = probe_url(
        target_url,
        today_str=today_str,
        has_future_deadline=has_future_ddl,
    )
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
    brochure_flags = [j for j in checked if j.get("verify_status") == "brochure_no_cta"]
    print(
        f"Freshness check ({today}): {active_count} active, {expired_count} expired/closed"
        + (f", {len(brochure_flags)} brochure_no_cta (manual review)" if brochure_flags else "")
    )
    for j in brochure_flags:
        print(f"  [WARN brochure_no_cta] {j.get('id')} -> {j.get('apply_url')}")

    data["jobs"] = checked
    out_path = Path(args.output) if args.output else in_path
    out_path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
