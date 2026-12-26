# Candidate Profile & Matching Rubric Schema

Use this schema when storing a user's local `profile.json` or running 6-option intake without a resume:

```json
{
  "schoolTier": "hk_top3 | overseas_top50 | c9_985 | 211_fin | other",
  "degree": "undergrad | master | phd",
  "gradYear": 2028,
  "levels": ["intern_summer", "intern_daily", "grad"],
  "tracks": [
    "管理与战略咨询",
    "投行与资本市场",
    "买方投研与一级市场",
    "科技/AI战略与商分",
    "跨国企业管培/商分/财务"
  ],
  "locations": ["香港", "深圳", "上海", "北京"],
  "cantonese": "basic | fluent",
  "gpaBand": "high | mid | low",
  "visaStatus": "hk_nol | hk_pr | cn_only | hk_local_only"
}
```

## Matching Rubric (0–100)
- **Track Alignment (30 pts)**: Full match = 30, outside selected tracks = 6.
- **Level & Graduation Year (25 pts)**: Both match = 25, level only = 13, grad year only = 10, neither = 4.
- **Location / Work Mode (15 pts)**: Match = 15, mismatch = 3.
- **Resume Skill Overlap (20 pts)**: `8 + 12 * (matched_skills / required_skills)` when resume is provided; school-tier baseline (13–16) when no resume is provided.
- **Friction Deductions (10 pts base)**:
  - `-5` if job requires fluent Cantonese and user is `basic`
  - `-4` if job specifies GPA ≥ 3.5 and user is `low`
  - `-3` if job requires HK PR and user holds `hk_nol`
