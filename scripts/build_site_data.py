"""Build site/assets/data.js for the project site from the committed data artifacts.

Reads the gold Parquet tables and serving JSON already in data/, so it needs no
API, model or network access:

    python scripts/build_site_data.py

Rerun it after `python -m pipeline.cli serving` to refresh the site's numbers.
"""
from __future__ import annotations

import html
import json
import re
from datetime import date, timedelta
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
OUT = ROOT / "site" / "assets" / "data.js"

# One incident per workspace, each with an analyst summary that cites feedback.
INCIDENTS = [
    "uber_uber-t2_spike_1",
    "spotify_spotify-t15_spike_1",
    "apple_apple-t51_spike_1",
    "xbox_xbox-t54_spike_1",
    "amazon_amazon-t23_spike_5",
    "delta_delta-t22_spike_1",
]
WORKSPACES = {
    "uber": "Uber", "spotify": "Spotify", "apple": "Apple",
    "xbox": "Xbox", "amazon": "Amazon", "delta": "Delta",
}
SOURCES = {"ticket": "Support tweet", "review": "App review", "survey": "Survey (synthetic)"}
WINDOW_DAYS = 60
QUOTE_CHARS = 360
CITE = re.compile(r"\[#([^\]]+)\]")
# The pipeline masks handles, links and contact details; a delivery note can still
# quote a person's full name, so mask "signed by First Last" on the public page.
SIGNED_BY = re.compile(r"\b(signed (?:for )?by) [A-Z][a-z]+(?: [A-Z][a-z]+)+")


def read_json(name: str):
    return json.loads((DATA / "serving" / name).read_text(encoding="utf-8"))


def clip(text: str, limit: int = QUOTE_CHARS) -> str:
    text = " ".join(html.unescape(str(text)).split())
    text = SIGNED_BY.sub(r"\1 <name>", text)
    if len(text) <= limit:
        return text
    return text[: limit].rsplit(" ", 1)[0] + "…"


def build_incidents() -> list[dict]:
    alerts = pd.read_parquet(DATA / "lake/gold/alerts").set_index("alert_id")
    themes = pd.read_parquet(DATA / "lake/themes/themes.parquet").set_index("theme_id")
    series = pd.read_parquet(DATA / "lake/gold/theme_series")
    summaries = read_json("alert_summaries.json")

    cited: dict[str, list[str]] = {}
    for alert_id in INCIDENTS:
        ids = list(dict.fromkeys(CITE.findall(summaries[alert_id])))
        cited[alert_id] = ids
    wanted = {i for ids in cited.values() for i in ids}
    feedback = pd.read_parquet(
        DATA / "lake/gold/feedback", columns=["feedback_id", "text", "source", "date"]
    )
    feedback = feedback[feedback.feedback_id.isin(wanted)].set_index("feedback_id")

    out = []
    for alert_id in INCIDENTS:
        a = alerts.loc[alert_id]
        theme = themes.loc[a.theme_id]
        s = series[series.theme_id == a.theme_id].copy()
        s["date"] = pd.to_datetime(s["date"].astype(str)).dt.date
        s = s.sort_values("date")
        peak = date.fromisoformat(str(a.peak_date))
        first, last = s.date.min(), s.date.max()
        start = max(first, peak - timedelta(days=36))
        end = min(last, start + timedelta(days=WINDOW_DAYS - 1))
        start = max(first, end - timedelta(days=WINDOW_DAYS - 1))
        s = s[(s.date >= start) & (s.date <= end)]

        quotes = []
        for fid in cited[alert_id]:
            if fid not in feedback.index:
                continue
            row = feedback.loc[fid]
            quotes.append({
                "id": fid,
                "text": clip(row.text),
                "source": SOURCES.get(row.source, row.source),
                "date": str(row.date),
            })
        out.append({
            "id": alert_id,
            "workspace": WORKSPACES[a.workspace],
            "theme": theme.theme_name,
            "description": theme.description,
            "themeSize": int(theme["size"]),
            "severity": a.severity,
            "start": str(a.start_date),
            "end": str(a.end_date),
            "peak": str(a.peak_date),
            "baseline": round(float(a.baseline), 2),
            "observed": int(a.observed),
            "z": round(float(a.score), 1),
            "summary": summaries[alert_id],
            "quotes": quotes,
            "series": [
                [str(r.date), int(r["count"]), round(float(r.expected), 2),
                 round(float(r.upper), 2), bool(r.is_anomaly)]
                for _, r in s.iterrows()
            ],
        })
    return out


def build_stats() -> dict:
    stages = {s["id"]: s for s in read_json("pipeline.json")["stages"]}
    ev = read_json("eval.json")
    cost = {c["name"]: c["value"] for c in ev["cost"]}
    by_source = json.loads(stages["ingest"]["metrics"]["by_source"])
    alerts = pd.read_parquet(DATA / "lake/gold/alerts")
    insights = read_json("insights.json")
    return {
        "rawTweets": stages["ingest"]["metrics"]["twcs_raw_tweets"],
        "conversations": stages["ingest"]["metrics"]["twcs_conversations"],
        "unified": stages["ingest"]["rows_out"],
        "bySource": by_source,
        "clean": stages["clean_dedup"]["rows_out"],
        "piiRedactions": stages["clean_dedup"]["metrics"]["pii_redactions"],
        "served": stages["analytics"]["rows_out"],
        "teacherLabels": int(cost["Items labelled by the LLM teacher"]),
        "llmShare": cost["Share of corpus needing an LLM call"],
        "throughput": cost["Student throughput (GPU)"],
        "themes": stages["taxonomy"]["rows_out"],
        "themeDays": stages["analytics"]["metrics"]["theme_days_scored"],
        "alerts": int(len(alerts)),
        "insightCards": sum(len(v) for v in insights.values()),
        "summaries": stages["insights"]["rows_out"],
        "groundedness": stages["insights"]["metrics"]["mean_groundedness"],
        "runId": read_json("pipeline.json")["run_id"],
        "evalGenerated": ev["generated_at"],
    }


def main() -> None:
    payload = {"stats": build_stats(), "incidents": build_incidents()}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    body = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write("// Generated by scripts/build_site_data.py. Do not edit by hand.\n")
        f.write(f"window.ECHOLENS = {body};\n")
    n = sum(len(i["quotes"]) for i in payload["incidents"])
    print(f"wrote {OUT.relative_to(ROOT)}: {len(payload['incidents'])} incidents, {n} cited messages")


if __name__ == "__main__":
    main()
