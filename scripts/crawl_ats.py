#!/usr/bin/env python3
"""Zero-dependency public ATS crawler for JobRadar HK/GC.

Fetches public job postings from Greenhouse (Global & EU), Lever, Ashby,
SmartRecruiters, and Workday CXS JSON endpoints registered in
data/companies_registry.json, filters for Hong Kong + Greater China
(SZ/SH/BJ) / Singapore-APAC business, finance, consulting, tech/AI strategy,
and MNC MT roles, and outputs standardized records into
data/ats_crawled_jobs.json.
"""

from __future__ import annotations

import argparse
import html
import json
import re
import sys
import time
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
REGISTRY_PATH = ROOT / "data" / "companies_registry.json"
OUT_PATH = ROOT / "data" / "ats_crawled_jobs.json"

USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)

TARGET_LOCATION_PATTERNS = [
    ("香港", re.compile(r"\b(hong\s*kong|hksar|central,\s*hk)\b|香港", re.I)),
    ("深圳", re.compile(r"\b(shenzhen)\b|深圳", re.I)),
    ("上海", re.compile(r"\b(shanghai)\b|上海", re.I)),
    ("北京", re.compile(r"\b(beijing)\b|北京", re.I)),
    ("新加坡/APAC", re.compile(r"\b(singapore|apac|asia\s*pacific|greater\s*china)\b|新加坡|亚太|大中华", re.I)),
]

EXCLUDE_LOCATION_RE = re.compile(
    r"\b(dach|emea|europe|uk|london|germany|france|spain|italy|brazil|latam|"
    r"canada|mexico|japan|tokyo|kansai|osaka|korea|seoul|india|bengaluru|"
    r"mumbai|hyderabad|australia|sydney|melbourne|new\s*york|san\s*francisco|"
    r"seattle|austin|chicago|boston|philippines|manila|vietnam|thailand|bangkok|"
    r"malaysia|kuala\s*lumpur|indonesia|jakarta|dubai|uae|saudi|riyadh)\b",
    re.I,
)

INCLUDE_ROLE_RE = re.compile(
    r"\b("
    r"intern|internship|summer\s+analyst|summer\s+associate|graduate|campus|"
    r"management\s+trainee|strategy|strategic|consulting|consultant|"
    r"investment|banking|capital\s+markets|ecm|dcm|m&a|private\s+equity|venture|"
    r"equity\s+research|asset\s+management|global\s+markets|sales\s+and\s+trading|"
    r"business\s+analyst|bizops|corporate\s+finance|fp&a|deal\s+strategy|"
    r"product\s+strategy|gtm|go-to-market|market\s+intelligence|data\s+research|"
    r"middle\s+office|core\s+operations|quant\s+research|quantitative\s+research|"
    r"trading|portfolio|advisory|valuation|restructuring|transaction"
    r")\b|实习|管培|战略|咨询|投行|投研|商业分析|商分|战投|资本市场|研究",
    re.I,
)

EXCLUDE_ROLE_RE = re.compile(
    r"\b("
    r"engineer(?:ing)?|developer|architect|devops|sre|site\s+reliability|ios|android|"
    r"firmware|hardware|mechanical|electrical|acoustic|geologist|geotechnical|technician|it\s+operations|facilities|"
    r"lawyer|counsel|legal|attorney|paralegal|compliance\s+officer|audit\s+manager|"
    r"sales\s+representative|store\s+manager|boutique|retail\s+store|"
    r"designer|copywriter|human\s+resources|\bhr\b|recruiter|talent\s+acquisition|"
    r"payroll|admin\s+assistant|executive\s+assistant|receptionist|janitor|"
    r"driver|chef|barista|warehouse|clinical|nurse|physician|dentist|security\s+guard|"
    r"customer\s+support|call\s+center|helpdesk|field\s+service"
    r")\b",
    re.I,
)

SKILL_KEYWORDS = [
    ("Python", re.compile(r"\bpython\b", re.I)),
    ("SQL", re.compile(r"\bsql\b", re.I)),
    ("Excel", re.compile(r"\bexcel\b", re.I)),
    ("VBA", re.compile(r"\bvba\b", re.I)),
    ("Bloomberg", re.compile(r"\bbloomberg\b", re.I)),
    ("Financial Modeling", re.compile(r"financial\s+model|three[- ]statement|财务建模", re.I)),
    ("DCF", re.compile(r"\bdcf\b|discounted\s+cash\s+flow", re.I)),
    ("Valuation", re.compile(r"\bvaluation\b|估值", re.I)),
    ("Accounting", re.compile(r"\baccounting\b|会计", re.I)),
    ("Strategy", re.compile(r"\bstrateg(y|ic)\b|战略", re.I)),
    ("Consulting", re.compile(r"\bconsult(ing|ant)\b|咨询", re.I)),
    ("Market Research", re.compile(r"market\s+research|industry\s+research|行研|行业研究", re.I)),
    ("Go-To-Market", re.compile(r"\bgtm\b|go[\s-]to[\s-]market", re.I)),
    ("AI Workflow", re.compile(r"\b(ai|llm|genai|agent|mcp|rag|chatgpt|claude)\b", re.I)),
    ("Data Analysis", re.compile(r"data\s+analy|pandas|tableau|power\s*bi|数据分析", re.I)),
    ("Equity Research", re.compile(r"equity\s+research|stocks?|equities|股票研究", re.I)),
    ("Fixed Income", re.compile(r"fixed\s+income|bond|credit|dcm|固定收益|债券", re.I)),
    ("M&A", re.compile(r"\bm&a\b|mergers?\s+and\s+acquisitions?|并购", re.I)),
]


def today_hkt() -> str:
    return datetime.now(HKT).strftime("%Y-%m-%d")


def strip_html(raw: str) -> str:
    if not raw:
        return ""
    text = html.unescape(raw)
    if "&lt;" in text or "&amp;" in text:
        text = html.unescape(text)
    text = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", text, flags=re.I | re.S)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def slugify(value: str, max_len: int = 36) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return (s[:max_len].strip("-")) or "item"


def http_get_json(url: str, timeout: int = 15) -> Any:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "application/json, text/plain, */*",
        },
        method="GET",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8", errors="replace"))


def http_post_json(url: str, payload: dict[str, Any], timeout: int = 15) -> Any:
    body = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=body,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "application/json",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8", errors="replace"))


def extract_locations(loc_text: str) -> list[str]:
    found: list[str] = []
    for label, pat in TARGET_LOCATION_PATTERNS:
        if pat.search(loc_text):
            found.append(label)
    return found


def classify_level(title: str, content: str) -> tuple[str, str]:
    t = f"{title} {content[:500]}".lower()
    if re.search(
        r"summer\s+202[678]|202[678]\s+summer|暑期实习|summer\s+intern|summer\s+analyst|summer\s+associate|mid[- ]year\s+intern",
        t,
    ):
        return "intern_summer", "2027暑期"
    if re.search(r"\bintern(ship)?\b|off[- ]cycle|placement|日常实习|实习生", title.lower()):
        return "intern_daily", "日常实习"
    if re.search(r"graduate|campus|management\s+trainee|\bmt\b|new\s+grad|entry[- ]level|应届|校招", title.lower()):
        return "grad", "应届全职"
    if re.search(r"\bsenior\b|\bvp\b|vice\s+president|director|principal|head\s+of|lead\b|manager\b|partner\b", title.lower()):
        return "senior", "社招Senior"
    return "junior", "社招Junior"


def classify_track(title: str, content: str, default_track: str) -> str:
    t = title.lower()
    if default_track == "管理与战略咨询" and not re.search(r"software|data\s+center", t):
        return "管理与战略咨询"
    if default_track == "买方投研与一级市场" and re.search(r"invest|trading|quant|research|portfolio|middle\s+office|operations|account\s+analyst|market\s+intelligence|corporate\s+access", t):
        return "买方投研与一级市场"
    if default_track == "跨国企业管培/商分/财务" and re.search(r"graduate|trainee|intern|finance|commercial|retail|horizons|seedz", t):
        return "跨国企业管培/商分/财务"

    text = f"{title} {content[:500]}".lower()
    if re.search(r"consult|advisory|restructuring|management\s+consulting|咨询", text):
        return "管理与战略咨询"
    if re.search(r"investment\s+bank|ecm|dcm|capital\s+markets|m&a|corporate\s+finance|global\s+markets|syndicate|投行|券商", text):
        return "投行与资本市场"
    if re.search(r"hedge\s+fund|private\s+equity|venture\s+capital|equity\s+research|asset\s+management|portfolio|buy[- ]side|investment\s+services|investment\s+and\s+trading|quant\s+research|systematic\s+coo|买方|投研", text):
        return "买方投研与一级市场"
    if re.search(r"management\s+trainee|\bmt\b|fmcg|retail|aviation|hospitality|fp&a|管培", text):
        return "跨国企业管培/商分/财务"
    if re.search(r"\bai\b|llm|tech|cloud|byteplus|gtm|bizops|business\s+analyst|commercial\s+strategy|product\s+strategy|deal\s+strategy|战略|商分", text):
        return "科技/AI战略与商分"
    return default_track


def detect_grad_years(title: str, content: str, level: str) -> list[int]:
    years = sorted({int(y) for y in re.findall(r"\b(202[6-9]|2030)\b", f"{title} {content}")})
    valid = [y for y in years if 2026 <= y <= 2030]
    if valid:
        return valid[:3]
    if level == "intern_summer":
        return [2027, 2028]
    if level == "intern_daily":
        return [2027, 2028, 2029]
    if level == "grad":
        return [2026, 2027]
    return []


def detect_risk_and_meta(title: str, content: str, locations: list[str], level: str) -> dict[str, Any]:
    text = f"{title} {content}"
    low = text.lower()
    risks: list[str] = []

    gpa_threshold = None
    gpa_m = re.search(r"gpa\s*(?:of\s*)?(?:>=|≥|at\s+least|minimum|above)?\s*([34]\.\d{1,2})", low)
    if gpa_m:
        try:
            gpa_threshold = float(gpa_m.group(1))
            if gpa_threshold >= 3.5:
                risks.append(f"⚠️ JD 标明 GPA ≥ {gpa_threshold:.1f}")
        except ValueError:
            pass

    cantonese = "none"
    if re.search(r"(fluent|native|proficient|required|must)[^.\n]{0,40}cantonese|cantonese[^.\n]{0,30}(required|essential|must|fluent)|粤语流利|母语粤语", low):
        cantonese = "required"
        risks.append("⚠️ JD 标明要求粤语流利")
    elif re.search(r"cantonese|粤语|廣東話", low):
        cantonese = "preferred"

    visa_policy = "unknown"
    if re.search(r"permanent\s+resident|right\s+of\s+abode|hong\s+kong\s+permanent|work\s+visa\s+sponsorship:\s*no|without\s+visa\s+sponsorship", low):
        visa_policy = "local_pr_required"
        risks.append("⚠️ JD 标明不提供签证赞助或需本地永久工作权")
    elif re.search(r"\bnol\b|visa\s+sponsorship|we\s+do\s+sponsor|work\s+permit\s+provided", low):
        visa_policy = "open_or_nol_ok"
    elif locations and all(loc in {"上海", "北京", "深圳"} for loc in locations):
        visa_policy = "cn_citizen_or_permit"
    elif "香港" in locations:
        visa_policy = "verify_nol"

    work_mode = "线下"
    if re.search(r"\bhybrid\b|混合办公", low):
        work_mode = "混合"
    elif re.search(r"\bremote\b|远程办公", low):
        work_mode = "远程"

    skills = [name for name, pat in SKILL_KEYWORDS if pat.search(text)][:8]
    if not skills:
        skills = ["Excel", "Business Analysis", "English"]

    degree_levels = ["undergrad", "master"]
    if re.search(r"mba\s+only|master'?s\s+or\s+phd|phd\s+required", low):
        degree_levels = ["master"]
        risks.append("⚠️ 偏好或要求硕士/博士高年级学历")

    return {
        "gpa_threshold": gpa_threshold,
        "cantonese_requirement": cantonese,
        "visa_policy": visa_policy,
        "work_mode": work_mode,
        "skills_required": skills,
        "degree_levels": degree_levels,
        "risk_flags": risks[:3],
    }


def make_neutral_summary(
    company: str,
    title: str,
    meta: dict[str, Any],
    track: str,
    location_str: str,
    grad_years: list[int],
) -> dict[str, str]:
    """Synthesize strictly factual, objective metadata summaries (zero verbatim employer copy)."""
    skills_str = " / ".join((meta.get("skills_required") or [])[:5])
    work_mode = meta.get("work_mode") or "线下"
    grad_str = "、".join(f"{y}届" for y in grad_years) if grad_years else "以官网届次口径为准"
    cant_map = {"required": "要求粤语流利", "preferred": "粤语优先", "none": "不强制粤语"}
    cant_str = cant_map.get(meta.get("cantonese_requirement", "none"), "不强制粤语")
    gpa_str = f"GPA ≥ {meta['gpa_threshold']:.1f}" if isinstance(meta.get("gpa_threshold"), (int, float)) else "无显式 GPA 门槛"

    return {
        "summary_what_you_do": (
            f"{company}（{location_str} · {work_mode}）官方在招岗位：{title}，归属「{track}」赛道。"
            + (f" 涉及关键词：{skills_str}。" if skills_str else "")
            + " 完整职责与原文请直达官网查看。"
        ),
        "company_overview": f"{company} 公开招聘入口直连索引，所属行业：{track}（本站仅提取客观结构化要素，不托管原文）。",
        "requirements_detail": (
            f"结构化要素：面向 {grad_str}；{gpa_str}；英文流利、{cant_str}。"
            + (f" 核心技能标签：{skills_str}。" if skills_str else "")
            + " 具体资格与签证口径请以雇主官网最新页为准。"
        ),
        "referral_process": (
            f"建议在 LinkedIn 检索 {company} 在 {location_str} 对应团队的本校校友约简短 Coffee Chat 了解面试风格与内推机会；滚动审核岗位建议尽早投递。"
        ),
        "how_to_apply": (
            f"1) 点击「直达官网申请」进入 {company} 官方招聘页查看完整 JD；2) 完成网申后在看板勾选「✅ 已申请」；3) 如需防下架，可在「已投存档」手动粘贴官网 JD 仅存于本机浏览器。"
        ),
    }


def build_job_record(
    company_cfg: dict[str, Any],
    title: str,
    loc_text: str,
    apply_url: str,
    content_html: str,
    source_type: str,
) -> dict[str, Any] | None:
    if not title or not apply_url or not apply_url.startswith("http"):
        return None
    if EXCLUDE_ROLE_RE.search(title):
        return None
    if not INCLUDE_ROLE_RE.search(title):
        return None

    combined_loc = f"{loc_text} {title}"
    if EXCLUDE_LOCATION_RE.search(combined_loc) and not re.search(
        r"hong\s*kong|shenzhen|shanghai|beijing|singapore|香港|深圳|上海|北京|新加坡",
        combined_loc,
        re.I,
    ):
        return None
    locations = extract_locations(combined_loc)
    if not locations:
        return None

    level, internship_type = classify_level(title, content_html)
    if level == "senior":
        return None
    if level == "junior" and not re.search(
        r"strategy|finance|investment|research|analyst|consulting|capital\s+markets|m&a|deal\s+strategy|trading",
        title,
        re.I,
    ):
        return None

    company = company_cfg["company"]
    track = classify_track(title, content_html, company_cfg.get("default_track", "科技/AI战略与商分"))
    # Inspect text strictly in memory for objective fact extraction; never persist verbatim employer copy
    clean_text = strip_html(content_html)
    meta = detect_risk_and_meta(title, clean_text, locations, level)
    grad_years = detect_grad_years(title, clean_text, level)
    loc_display = " / ".join(locations[:2])
    summaries = make_neutral_summary(company, title, meta, track, loc_display, grad_years)

    resume_dir_map = {
        "管理与战略咨询": "咨询/商业策略",
        "投行与资本市场": "金融/投行/投研",
        "买方投研与一级市场": "金融/投行/投研",
        "科技/AI战略与商分": "数据/AI商业",
        "跨国企业管培/商分/财务": "综合管培",
    }

    today = today_hkt()
    job_id = f"{slugify(company, 20)}__{slugify(title, 34)}__{slugify(locations[0], 10)}__{level}"

    return {
        "id": job_id,
        "company": company,
        "company_tier": company_cfg.get("company_tier", "Tier 2 优质精品"),
        "role_title": title.strip(),
        "track": track,
        "level": level,
        "internship_type": internship_type,
        "location": loc_display,
        "locations": locations,
        "work_mode": meta["work_mode"],
        "eligible_grad_years": grad_years,
        "degree_levels": meta["degree_levels"],
        "school_tier_preference": "target_preferred" if "Tier 1" in company_cfg.get("company_tier", "") else "all",
        "gpa_threshold": meta["gpa_threshold"],
        "cantonese_requirement": meta["cantonese_requirement"],
        "english_requirement": "fluent",
        "visa_policy": meta["visa_policy"],
        "skills_required": meta["skills_required"],
        "resume_direction": resume_dir_map.get(track, "综合管培"),
        "deadline": "滚动招满即止 (Rolling)",
        "deadline_date": None,
        "first_seen": today,
        "last_verified": today,
        "is_active": True,
        "source_type": source_type,
        "base_quality_score": 88 if "Tier 1" in company_cfg.get("company_tier", "") else 82,
        "risk_flags": meta["risk_flags"],
        **summaries,
        "apply_url": apply_url.strip(),
        "source_urls": [apply_url.strip()],
    }


def fetch_greenhouse(cfg: dict[str, Any], max_per_company: int = 4) -> list[dict[str, Any]]:
    token = cfg["board_token"]
    api_host = cfg.get("api_host", "boards-api.greenhouse.io")
    url = f"https://{api_host}/v1/boards/{urllib.parse.quote(token)}/jobs?content=true"
    data = http_get_json(url)
    results: list[dict[str, Any]] = []
    for item in data.get("jobs", []):
        title = item.get("title", "")
        loc = (item.get("location") or {}).get("name", "")
        apply_url = item.get("absolute_url", "")
        content = item.get("content", "")
        rec = build_job_record(cfg, title, loc, apply_url, content, "ats_greenhouse")
        if rec:
            results.append(rec)
    return results


def fetch_lever(cfg: dict[str, Any], max_per_company: int = 4) -> list[dict[str, Any]]:
    slug = cfg["board_token"]
    url = f"https://api.lever.co/v0/postings/{urllib.parse.quote(slug)}?mode=json"
    data = http_get_json(url)
    results: list[dict[str, Any]] = []
    if not isinstance(data, list):
        return results
    for item in data:
        title = item.get("text", "")
        loc = (item.get("categories") or {}).get("location", "")
        apply_url = item.get("hostedUrl", "")
        content = item.get("descriptionPlain") or item.get("description") or ""
        rec = build_job_record(cfg, title, loc, apply_url, content, "ats_lever")
        if rec:
            results.append(rec)
    return results


def fetch_ashby(cfg: dict[str, Any], max_per_company: int = 4) -> list[dict[str, Any]]:
    slug = cfg["board_token"]
    url = f"https://api.ashbyhq.com/posting-api/job-board/{urllib.parse.quote(slug)}"
    data = http_get_json(url)
    results: list[dict[str, Any]] = []
    for item in data.get("jobs", []):
        title = item.get("title", "")
        sec_locs = [
            s.get("location", "")
            for s in (item.get("secondaryLocations") or [])
            if isinstance(s, dict)
        ]
        loc = " ".join(filter(None, [item.get("location", ""), *sec_locs]))
        apply_url = item.get("jobUrl") or item.get("applyUrl") or ""
        content = item.get("descriptionPlain") or item.get("descriptionHtml") or ""
        rec = build_job_record(cfg, title, loc, apply_url, content, "ats_ashby")
        if rec:
            results.append(rec)
    return results


def fetch_smartrecruiters(cfg: dict[str, Any], max_per_company: int = 4) -> list[dict[str, Any]]:
    """Lightweight public SmartRecruiters listing index only (no per-job detail scraping)."""
    slug = cfg["board_token"]
    queries = cfg.get("search_queries") or ["Hong Kong", "Shanghai", "Singapore"]
    seen_ids: set[str] = set()
    results: list[dict[str, Any]] = []
    for idx, q in enumerate(queries):
        if idx > 0:
            time.sleep(0.25)
        qs = urllib.parse.urlencode({"q": q, "limit": 40})
        url = f"https://api.smartrecruiters.com/v1/companies/{urllib.parse.quote(slug)}/postings?{qs}"
        data = http_get_json(url)
        for item in data.get("content", []):
            jid = item.get("id", "")
            if not jid or jid in seen_ids:
                continue
            seen_ids.add(jid)
            title = item.get("name", "")
            loc_obj = item.get("location") or {}
            loc = f"{loc_obj.get('city', '')} {loc_obj.get('region', '')} {loc_obj.get('country', '')}".strip()
            apply_url = f"https://jobs.smartrecruiters.com/{slug}/{jid}"
            rec = build_job_record(cfg, title, loc, apply_url, f"{title} {loc}", "ats_smartrecruiters")
            if rec:
                results.append(rec)
    return sort_company_jobs(results)[:max_per_company]


def fetch_workday(cfg: dict[str, Any], max_per_company: int = 4) -> list[dict[str, Any]]:
    """Public Workday index listing ONLY (zero single-job detail/jobDescription requests).
    Immediately aborts on HTTP 429 / 403 / 503 or maintenance pages with zero retries.
    """
    host = cfg["workday_host"]
    tenant = cfg["workday_tenant"]
    site = cfg["workday_site"]
    queries = cfg.get("search_queries") or [cfg.get("search_text", "Hong Kong")]
    endpoint = f"https://{host}/wday/cxs/{tenant}/{site}/jobs"
    seen_paths: set[str] = set()
    results: list[dict[str, Any]] = []
    for idx, q in enumerate(queries):
        if idx > 0:
            time.sleep(0.45)
        payload = {
            "appliedFacets": {},
            "limit": 20,
            "offset": 0,
            "searchText": q,
        }
        data = http_post_json(endpoint, payload)
        if not isinstance(data, dict) or "jobPostings" not in data:
            raise RuntimeError("Workday maintenance or non-listing response — skipped politely")
        for item in data.get("jobPostings", []):
            ext_path = item.get("externalPath", "")
            if not ext_path or ext_path in seen_paths:
                continue
            seen_paths.add(ext_path)
            title = item.get("title", "")
            loc = item.get("locationsText", "") or q
            apply_url = f"https://{host}/en-US/{site}{ext_path}"
            rec = build_job_record(cfg, title, loc, apply_url, f"{title} {loc}", "ats_workday")
            if rec:
                results.append(rec)
    return sort_company_jobs(results)[:max_per_company]


FETCHERS = {
    "greenhouse": fetch_greenhouse,
    "lever": fetch_lever,
    "ashby": fetch_ashby,
    "smartrecruiters": fetch_smartrecruiters,
    "workday": fetch_workday,
}


def crawl_company(cfg: dict[str, Any], max_per_company: int = 4) -> tuple[str, list[dict[str, Any]], str | None]:
    ats = cfg.get("ats", "curated")
    fn = FETCHERS.get(ats)
    if not fn:
        return cfg["company"], [], None
    try:
        jobs = fn(cfg, max_per_company=max_per_company)
        return cfg["company"], jobs, None
    except Exception as exc:
        return cfg["company"], [], f"{type(exc).__name__}: {exc}"


def sort_company_jobs(jobs: list[dict[str, Any]]) -> list[dict[str, Any]]:
    level_prio = {"intern_summer": 0, "intern_daily": 1, "grad": 2, "junior": 3}

    def loc_prio(j: dict[str, Any]) -> int:
        locs = j.get("locations") or []
        if "香港" in locs:
            return 0
        if any(c in locs for c in ("上海", "北京", "深圳")):
            return 1
        return 2

    return sorted(jobs, key=lambda j: (level_prio.get(j["level"], 9), loc_prio(j), j["role_title"]))


def main() -> int:
    parser = argparse.ArgumentParser(description="Crawl public ATS boards for JobRadar HK/GC")
    parser.add_argument("--registry", default=str(REGISTRY_PATH))
    parser.add_argument("--out", default=str(OUT_PATH))
    parser.add_argument("--dry-run", action="store_true", help="Do not write output file")
    parser.add_argument("--limit", type=int, default=0, help="Limit number of ATS companies to crawl")
    parser.add_argument("--max-per-company", type=int, default=4, help="Cap jobs per company to keep feed balanced")
    args = parser.parse_args()

    registry = json.loads(Path(args.registry).read_text(encoding="utf-8"))
    ats_companies = [c for c in registry.get("companies", []) if c.get("ats") in FETCHERS]
    if args.limit > 0:
        ats_companies = ats_companies[: args.limit]

    # Run Workday tenants politely (max 2 workers) and other JSON APIs concurrently
    workday_cfgs = [c for c in ats_companies if c.get("ats") == "workday"]
    other_cfgs = [c for c in ats_companies if c.get("ats") != "workday"]

    def _norm_url(u: str) -> str:
        return re.sub(r"[?#].*$", "", (u or "").strip().rstrip("/")).lower()

    out_path = Path(args.out)
    prev_by_company: dict[str, list[dict[str, Any]]] = {}
    prev_first_seen_by_id: dict[str, str] = {}
    prev_first_seen_by_url: dict[str, str] = {}
    if out_path.exists():
        try:
            prev_data = json.loads(out_path.read_text(encoding="utf-8"))
            for pj in prev_data.get("jobs", []):
                prev_by_company.setdefault(pj.get("company", ""), []).append(pj)
                fs = pj.get("first_seen")
                if fs:
                    if pj.get("id"):
                        prev_first_seen_by_id[pj["id"]] = fs
                    nu = _norm_url(pj.get("apply_url", ""))
                    if nu:
                        prev_first_seen_by_url[nu] = fs
        except Exception:
            pass

    all_jobs: list[dict[str, Any]] = []
    errors: list[dict[str, str]] = []

    def record_result(company: str, jobs: list[dict[str, Any]], err: str | None) -> None:
        if err:
            errors.append({"company": company, "error": err})
            carried = prev_by_company.get(company, [])
            if carried:
                for cj in carried:
                    cj_copy = {k: v for k, v in cj.items() if k not in ("full_jd_text", "has_full_jd")}
                    if "官网摘要：" in str(cj_copy.get("summary_what_you_do", "")):
                        cj_copy["summary_what_you_do"] = str(cj_copy["summary_what_you_do"]).split("官网摘要：", 1)[0].strip()
                    cj_copy["stale_carryover"] = True
                    all_jobs.append(cj_copy)
                print(f"[SKIP] {company}: {err} (carried over {len(carried)} prior active jobs)", file=sys.stderr)
            else:
                print(f"[SKIP] {company}: {err}", file=sys.stderr)
        else:
            kept = sort_company_jobs(jobs)[: args.max_per_company]
            for j in kept:
                prior_fs = prev_first_seen_by_id.get(j.get("id", "")) or prev_first_seen_by_url.get(
                    _norm_url(j.get("apply_url", ""))
                )
                if prior_fs:
                    j["first_seen"] = prior_fs
            all_jobs.extend(kept)
            print(f"[OK] {company}: {len(kept)} matched (of {len(jobs)} filtered)")

    with ThreadPoolExecutor(max_workers=6) as pool:
        futs = [pool.submit(crawl_company, cfg, args.max_per_company) for cfg in other_cfgs]
        for fut in as_completed(futs):
            record_result(*fut.result())

    for cfg in workday_cfgs:
        record_result(*crawl_company(cfg, args.max_per_company))
        time.sleep(0.3)

    output = {
        "schema_version": 2,
        "crawled_at": datetime.now(HKT).isoformat(timespec="seconds"),
        "companies_attempted": len(ats_companies),
        "companies_failed": len(errors),
        "errors": errors,
        "jobs": all_jobs,
    }

    if not args.dry_run:
        out_path = Path(args.out)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"Wrote {len(all_jobs)} ATS jobs to {out_path}")
    else:
        print(f"Dry-run complete: {len(all_jobs)} ATS jobs matched.")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
