#!/usr/bin/env python3
"""Optional low-cost LLM batch enricher for JobRadar HK/GC.

Uses an OpenAI-compatible API (e.g., DeepSeek Flash ~$0.15/1M input off-peak
or Gemini Flash) ONLY for newly discovered ATS jobs that lack full Chinese
6-module summaries. When LLM_API_KEY is unset, gracefully exits 0 using the
deterministic rule-based summaries already produced by crawl_ats.py ($0 mode).
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.request
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_INPUT = ROOT / "data" / "ats_crawled_jobs.json"


def call_llm_enrich(job: dict[str, Any], api_base: str, api_key: str, model: str) -> dict[str, Any] | None:
    prompt = (
        "You are a neutral career analyst for Hong Kong & Greater China students. "
        "Rewrite the following job posting into concise, factual Chinese JSON with EXACT keys: "
        "summary_what_you_do, company_overview, requirements_detail, referral_process, how_to_apply. "
        "Do NOT invent deadlines, URLs, or referral codes. Keep each field 1-3 crisp sentences.\n\n"
        f"Company: {job.get('company')}\n"
        f"Role: {job.get('role_title')}\n"
        f"Location: {job.get('location')}\n"
        f"Track: {job.get('track')}\n"
        f"Raw Summary: {job.get('summary_what_you_do', '')[:900]}\n"
    )
    payload = {
        "model": model,
        "temperature": 0.2,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": "Return strict JSON only. No markdown fences."},
            {"role": "user", "content": prompt},
        ],
    }
    req = urllib.request.Request(
        f"{api_base.rstrip('/')}/chat/completions",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    content = data["choices"][0]["message"]["content"]
    parsed = json.loads(content)
    required = {"summary_what_you_do", "company_overview", "requirements_detail", "referral_process", "how_to_apply"}
    if not required.issubset(parsed.keys()):
        return None
    return {k: str(parsed[k]).strip() for k in required}


def main() -> int:
    parser = argparse.ArgumentParser(description="Optional LLM enricher for ATS jobs")
    parser.add_argument("--input", default=str(DEFAULT_INPUT))
    parser.add_argument("--max-jobs", type=int, default=20)
    args = parser.parse_args()

    in_path = Path(args.input)
    if not in_path.exists():
        print(f"No ATS crawl file at {in_path}; skipping enrich.")
        return 0

    api_key = os.environ.get("LLM_API_KEY", "").strip()
    if not api_key:
        print("LLM_API_KEY not set — running in $0 deterministic fallback mode (no LLM calls).")
        return 0

    api_base = os.environ.get("LLM_API_BASE", "https://api.deepseek.com/v1")
    model = os.environ.get("LLM_MODEL", "deepseek-chat")

    data = json.loads(in_path.read_text(encoding="utf-8"))
    enriched = 0
    for job in data.get("jobs", []):
        if enriched >= args.max_jobs:
            break
        if job.get("llm_enriched"):
            continue
        try:
            res = call_llm_enrich(job, api_base, api_key, model)
            if res:
                job.update(res)
                job["llm_enriched"] = True
                enriched += 1
        except Exception as exc:
            print(f"[WARN] Enrich failed for {job.get('id')}: {exc}", file=sys.stderr)

    in_path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Enriched {enriched} ATS jobs via {model}.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
