#!/usr/bin/env python3
"""Automated test suite & PII leak guard for JobRadar HK/GC."""

from __future__ import annotations

import json
import re
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

try:
    from zoneinfo import ZoneInfo

    HKT = ZoneInfo("Asia/Hong_Kong")
except Exception:
    HKT = timezone(timedelta(hours=8))

ROOT = Path(__file__).resolve().parent.parent
CANONICAL_JSON = ROOT / "data" / "jobs.json"
WEB_JSON = ROOT / "web" / "data" / "jobs.json"
ATS_JSON = ROOT / "data" / "ats_crawled_jobs.json"
CANONICAL_JDS_JSON = ROOT / "data" / "jds.json"
WEB_JDS_JSON = ROOT / "web" / "data" / "jds.json"
README_PATH = ROOT / "README.md"
MAX_PUBLIC_TEXT_FIELD_LEN = 450

REQUIRED_FIELDS = {
    "id",
    "company",
    "company_tier",
    "role_title",
    "track",
    "level",
    "internship_type",
    "location",
    "locations",
    "work_mode",
    "eligible_grad_years",
    "degree_levels",
    "cantonese_requirement",
    "visa_policy",
    "skills_required",
    "deadline",
    "first_seen",
    "last_verified",
    "is_active",
    "summary_what_you_do",
    "company_overview",
    "requirements_detail",
    "referral_process",
    "how_to_apply",
    "apply_url",
}

import os

GENERIC_LEAK_PATTERNS = [
    (r"/Users/[A-Za-z0-9_.-]+/", "macOS local home path"),
    (r"C:\\Users\\[A-Za-z0-9_.-]+\\", "Windows local home path"),
]


def test_feed_schema_and_parity() -> list[str]:
    errors: list[str] = []
    if not CANONICAL_JSON.exists():
        return ["Missing data/jobs.json"]
    if not WEB_JSON.exists():
        return ["Missing web/data/jobs.json"]

    raw_c = CANONICAL_JSON.read_text(encoding="utf-8")
    raw_w = WEB_JSON.read_text(encoding="utf-8")
    if raw_c != raw_w:
        errors.append("data/jobs.json and web/data/jobs.json are out of sync!")

    data = json.loads(raw_c)
    jobs = data.get("jobs", [])
    if len(jobs) < 20:
        errors.append(f"Expected >= 20 active jobs in MVP feed, found {len(jobs)}")

    today = datetime.now(HKT).strftime("%Y-%m-%d")
    seen_ids: set[str] = set()
    for idx, job in enumerate(jobs):
        missing = REQUIRED_FIELDS - set(job.keys())
        if missing:
            errors.append(f"Job #{idx} ({job.get('id')}) missing fields: {sorted(missing)}")
        jid = job.get("id", "")
        if jid in seen_ids:
            errors.append(f"Duplicate job id: {jid}")
        seen_ids.add(jid)
        url = job.get("apply_url", "")
        if not isinstance(url, str) or not url.startswith("https://"):
            errors.append(f"Job {jid} has invalid apply_url: {url}")
        ddl = job.get("deadline_date")
        if ddl and re.match(r"^\d{4}-\d{2}-\d{2}$", ddl) and ddl < today:
            errors.append(f"Job {jid} has expired deadline_date {ddl} < {today} while marked active")

    return errors


def test_readme_parity() -> list[str]:
    errors: list[str] = []
    if not README_PATH.exists():
        return ["Missing README.md"]
    text = README_PATH.read_text(encoding="utf-8")
    m = re.search(r"<!-- JOBS_TABLE_START -->(.*?)<!-- JOBS_TABLE_END -->", text, flags=re.S)
    if not m:
        return ["README.md missing JOBS_TABLE_START/END markers"]
    rows = [ln for ln in m.group(1).splitlines() if ln.startswith("| **")]
    active_count = len(json.loads(CANONICAL_JSON.read_text(encoding="utf-8")).get("jobs", []))
    if len(rows) != active_count:
        errors.append(f"README table has {len(rows)} rows, expected {active_count}")
    return errors


def test_zero_pii_leakage() -> list[str]:
    errors: list[str] = []
    extra_terms = [t.strip() for t in os.environ.get("EXTRA_PII_TERMS", "").split(",") if t.strip()]
    scan_exts = {".json", ".md", ".html", ".css", ".js", ".mjs", ".py", ".yml", ".yaml", ".txt"}
    for path in ROOT.rglob("*"):
        if not path.is_file() or ".git" in path.parts or "__pycache__" in path.parts:
            continue
        if path.suffix.lower() not in scan_exts:
            continue
        content = path.read_text(encoding="utf-8", errors="replace")
        for pat, desc in GENERIC_LEAK_PATTERNS:
            if re.search(pat, content):
                errors.append(f"Leak detected in {path.relative_to(ROOT)}: matched {desc}")
        for term in extra_terms:
            if term.lower() in content.lower():
                errors.append(f"Env PII term detected in {path.relative_to(ROOT)}")
    return errors


def test_zero_verbatim_jd_hosting() -> list[str]:
    """Ensure public repository & web/ never host verbatim employer JD prose."""
    errors: list[str] = []
    if CANONICAL_JDS_JSON.exists():
        errors.append("data/jds.json must not exist (zero public verbatim JD hosting)")
    if WEB_JDS_JSON.exists():
        errors.append("web/data/jds.json must not exist (zero public verbatim JD hosting)")

    text_fields = (
        "summary_what_you_do",
        "company_overview",
        "requirements_detail",
        "referral_process",
        "how_to_apply",
    )
    for label, path in (("data/jobs.json", CANONICAL_JSON), ("data/ats_crawled_jobs.json", ATS_JSON)):
        if not path.exists():
            continue
        jobs = json.loads(path.read_text(encoding="utf-8")).get("jobs", [])
        for job in jobs:
            jid = job.get("id", "unknown")
            if "full_jd_text" in job:
                errors.append(f"{label} job {jid} must not contain 'full_jd_text'")
            if "has_full_jd" in job:
                errors.append(f"{label} job {jid} must not contain legacy 'has_full_jd'")
            for fld in text_fields:
                val = str(job.get(fld) or "")
                if "官网摘要：" in val:
                    errors.append(f"{label} job {jid}.{fld} contains copied verbatim snippet ('官网摘要：')")
                if len(val) > MAX_PUBLIC_TEXT_FIELD_LEN:
                    errors.append(
                        f"{label} job {jid}.{fld} length {len(val)} exceeds {MAX_PUBLIC_TEXT_FIELD_LEN}-char concise objective cap"
                    )
    return errors


def test_freshness_detectors() -> list[str]:
    """Offline unit tests for check_freshness anti-false-positive detectors."""
    errors: list[str] = []
    sys.path.insert(0, str(ROOT / "scripts"))
    import check_freshness as cf

    # 1. Soft-404 redirect detector
    if not cf.detect_soft_404_redirect(
        "https://job-boards.greenhouse.io/qrt/jobs/8581570002",
        "https://job-boards.greenhouse.io/qrt?error=true",
    ):
        errors.append("detect_soft_404_redirect failed to catch Greenhouse ?error=true")
    if not cf.detect_soft_404_redirect(
        "https://www.google.com/about/careers/applications/jobs/results/132296786214560454-business-intern",
        "https://www.google.com/about/careers/applications/jobs/results",
    ):
        errors.append("detect_soft_404_redirect failed to catch Google stripped-ID redirect")
    if cf.detect_soft_404_redirect(
        "https://www.janestreet.com/join-jane-street/position/8630713002",
        "https://www.janestreet.com/join-jane-street/position/8630713002/",
    ):
        errors.append("detect_soft_404_redirect falsely flagged canonical trailing-slash redirect")

    # 2. Greenhouse public JSON API URL mapping
    gh1 = cf.to_greenhouse_api_url("https://job-boards.greenhouse.io/point72/jobs/8899753002")
    gh2 = cf.to_greenhouse_api_url("https://job-boards.eu.greenhouse.io/mangroup/jobs/4982410101")
    if gh1 != "https://boards-api.greenhouse.io/v1/boards/point72/jobs/8899753002":
        errors.append(f"Unexpected Greenhouse API URL: {gh1}")
    if gh2 != "https://boards-api.greenhouse.io/v1/boards/mangroup/jobs/4982410101":
        errors.append(f"Unexpected EU Greenhouse API URL: {gh2}")

    # 3. JSON-LD validThrough parsing (including nested @graph)
    sample_ld = (
        '<script type="application/ld+json">'
        '{"@graph":[{"@type":"Organization","name":"Test"},{"@type":"JobPosting","validThrough":"2026-12-31T23:59:59Z"}]}'
        "</script>"
    )
    vt = cf.extract_jsonld_valid_through(sample_ld)
    if vt != "2026-12-31":
        errors.append(f"extract_jsonld_valid_through expected 2026-12-31, got {vt}")

    # 4. Expanded closed phrasing
    for phrase in (
        "Sorry, this vacancy has closed.",
        "Applications for this programme are now closed.",
        "This opportunity is currently closed",
        "该岗位已关闭，感谢关注",
    ):
        if not cf.CLOSED_PATTERNS.search(phrase):
            errors.append(f"CLOSED_PATTERNS missed closed phrase: {phrase}")

    # 5. Apply CTA extraction (external ATS vs Rothschild-style static brochure)
    ats_html = '<a class="btn" href="https://rothschild.oleeo.com/apply/12345">Apply now</a>'
    ctas = cf.extract_apply_cta_urls(
        ats_html,
        "https://www.rothschildandco.com/en/careers/students-and-graduates/opportunities/sample/",
    )
    if not ctas or "rothschild.oleeo.com/apply/12345" not in ctas[0]:
        errors.append(f"extract_apply_cta_urls failed to find external Oleeo CTA: {ctas}")

    brochure_html = "<h1>2027 Global Advisory Summer Internship</h1><p>10-week programme.</p>"
    brochure_ctas = cf.extract_apply_cta_urls(
        brochure_html,
        "https://www.rothschildandco.com/en/careers/students-and-graduates/opportunities/sample/",
    )
    if brochure_ctas:
        errors.append(f"extract_apply_cta_urls falsely found CTAs on static brochure: {brochure_ctas}")

    return errors


def main() -> int:
    all_errors: list[str] = []
    all_errors.extend(test_feed_schema_and_parity())
    all_errors.extend(test_zero_verbatim_jd_hosting())
    all_errors.extend(test_readme_parity())
    all_errors.extend(test_zero_pii_leakage())
    all_errors.extend(test_freshness_detectors())

    if all_errors:
        print("PIPELINE TESTS FAILED:")
        for e in all_errors:
            print(f"  - {e}")
        return 1

    jobs_count = len(json.loads(CANONICAL_JSON.read_text(encoding="utf-8")).get("jobs", []))
    print(f"ALL PIPELINE TESTS PASSED ({jobs_count} verified active jobs, 0 verbatim JDs hosted, README synced, 0 PII leaks).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
