---
name: job-radar-hk-gc
description: >-
  Open-source AI job search & matching skill for Hong Kong & Greater China
  (Shenzhen/Shanghai/Beijing) Business, Finance, Consulting, Tech/AI Strategy,
  and MNC Management Trainee roles. Pulls the verified daily jobs.json feed,
  matches against the user's local resume or 6-dimension profile, flags visa/NOL,
  Cantonese, GPA, and graduation-year risks, and maintains a persistent local ledger.
---

# JobRadar HK/GC Agent Skill

Compatible with **Antigravity**, **Claude Code**, **Cursor**, **Codex**, and **OpenClaw** (any agent supporting the open `SKILL.md` convention).

## When to Trigger

Trigger when the user asks to:
- Find verified open internships or graduate jobs in Hong Kong, Shenzhen, Shanghai, or Beijing across Consulting, Investment Banking, Buy-Side/PE-VC/HF, Tech/AI Strategy & BA, or MNC Management Trainee tracks.
- Match their local resume (PDF/DOCX/Markdown) against currently open roles and identify gaps, deadlines, and referral paths.
- Run a weekly automated job watch with persistent status tracking (`new` / `starred` / `applied` / `in_progress` / `dropped`).

## Workflow (4 Steps)

### Step 1: Capture Candidate Profile (Resume OR 6-Option Quick Intake)
- If the user provides a local resume path, read it locally (never upload it to external servers) and extract: school tier, degree, expected graduation year, core skills, target tracks, languages (Cantonese/English/Mandarin), GPA (if stated), and HK work authorization (HK Local/PR/IANG vs. Non-local student NOL vs. Mainland/Sponsor needed).
- If no resume is provided, ask the 6 structured profile questions defined in `references/profile-schema.md`.
- Save or update the user's local `profile.json` in their workspace.

### Step 2: Pull the Shared Verified Feed (`jobs.json`)
- First try reading the local clone's `data/jobs.json` if present; otherwise fetch the latest public `jobs.json` from the JobRadar HK/GC repository raw URL (or Cloudflare Pages `/data/jobs.json`).
- **Zero-cost advantage**: Pulling the shared pre-verified feed avoids burning 20+ web searches per user on common employers.
- If the user also specifies custom "dream companies" not yet in `jobs.json`, run targeted live web verification ONLY for those extra companies and verify every URL is currently OPEN before recommending.

### Step 3: Score, Flag Risks & Deduplicate Against Local Ledger
- Read the user's local `job_ledger.json` (create if missing).
- **Never overwrite user statuses**: skip any job already marked `applied`, `in_progress`, or `dropped`.
- Score each active candidate job on 5 dimensions (Track 30%, Level & Grad Year 25%, Location 15%, Resume Skill Overlap 20%, Language/GPA/Visa Friction 10%).
- Explicitly surface dynamic risk flags:
  - `🔥 Urgent`: deadline within 14 days
  - `⚠️ Grad Year`: edge match on target graduation year
  - `⚠️ Cantonese`: role requires fluent Cantonese
  - `⚠️ GPA`: role specifies GPA ≥ 3.5
  - `⚠️ Visa / NOL`: role states Hong Kong Permanent Right to Work while candidate holds Non-local Student Visa (NOL)

### Step 4: Deliver Actionable 6-Module Cards & Update Ledger
For the Top 5–10 highest-matching new roles, present:
1. **What you actually do** (daily deliverables & team role)
2. **Company & team snapshot**
3. **Requirements & honest fit assessment** (strengths + gaps + risk flags)
4. **Referral & Coffee Chat playbook** (LinkedIn alumni search query + university career portal check)
5. **How to apply & timeline** (verified official `apply_url`, materials, OA/Case/Superday stages, exact deadline)
6. **Resume tailoring tip** (2 concrete bullet emphasis suggestions without inventing experience)

Save newly surfaced jobs into `job_ledger.json` and remind the user they can also open the static web dashboard (`web/index.html`) for 1-click status tracking.

## Guardrails
- **Truthfulness**: Never fabricate apply URLs, deadlines, or referral codes. Mark undisclosed items as `"Not disclosed on official page"`.
- **Privacy**: Keep the user's resume and `job_ledger.json` strictly local.
- **Non-Commercial**: This skill is MIT-licensed and 100% free.
