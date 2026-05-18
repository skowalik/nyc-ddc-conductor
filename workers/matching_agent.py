"""Matching Agent.

Given a new project (description + borough + program + planned phase),
score every Golden PSCE for relevance and write the top-N as
`forecasted_risks` rows. Also generate a Risk Template (versioned JSON
doc) that PMs can review and export.

Scoring (kept transparent for the demo):
  match_score = 60 * keyword_overlap_pct
              + 25 * phase_match            (0 or 1)
              + 15 * program_keyword_hit    (0 or 1)
              +  occurrence_count bonus (capped at +10)
Severity:
  critical  if score >= 75 and occurrence_count >= 3
  high      if score >= 55
  medium    if score >= 30
  low       otherwise
Probability:
  bounded sigmoid of match_score, scaled by occurrence_count.

Swap `_score_one` for an LLM call (Foundry / AOAI) for the final demo.
"""

import json
import math
import re
from datetime import datetime, timezone

from conductor.client.worker.worker_task import worker_task
from common import pg

STOP = {
    "the","a","an","and","or","of","to","for","with","in","on","at","is","this","that","be","by",
    "from","as","are","was","were","will","new","project","nyc","ddc",
}

PROGRAM_KEYWORDS = {
    "Library": {"library","reading","book","stacks"},
    "School":  {"school","classroom","gym","cafeteria","auditorium"},
    "Sewer":   {"sewer","sewage","drain","stormwater","manhole"},
    "Bridge":  {"bridge","span","deck","piers","abutment"},
    "Park":    {"park","playground","greenway","plaza","trail"},
    "Health":  {"hospital","clinic","health","ambulatory"},
    "Cultural":{"museum","theater","cultural","performing"},
    "Public Safety": {"police","fire","ems","precinct","firehouse"},
}


def _tok(s: str) -> set[str]:
    return {w for w in re.findall(r"[a-zA-Z][a-zA-Z\-]{3,}", (s or "").lower()) if w not in STOP}


def _severity(score: float, occ: int) -> str:
    if score >= 75 and occ >= 3:
        return "critical"
    if score >= 55:
        return "high"
    if score >= 30:
        return "medium"
    return "low"


def _probability(score: float, occ: int) -> float:
    # sigmoid centered at 50, bumped by occurrence count
    z = (score - 50.0) / 12.0 + math.log1p(occ) * 0.25
    return round(1.0 / (1.0 + math.exp(-z)), 3)


def _mitigation_for(golden_row: dict) -> str:
    cause = (golden_row.get("cause") or "").lower()
    if "expediter" in cause or "schedule a" in cause:
        return "Engage expediter and DOB liaison at NTP-30; track Schedule A status weekly until issued."
    if "structural steel" in cause or "unit pricing" in cause:
        return "Carry a pricing contingency for steel; lock unit prices post-demolition and re-bid if needed."
    if "pump" in cause or "slope" in cause:
        return "Confirm slope at survey; carry an allowance for worst-case pumping solution and fee delta."
    if "hvac" in cause:
        return "Front-load HVAC submittals; lock equipment vendor early; carry escalation contingency."
    if "asbestos" in cause or "acm" in cause:
        return "Pre-NTP ACM survey of all elements; pre-qualify abatement contractor; carry abatement contingency."
    if "glazing" in cause or "checker glass" in cause:
        return "Approve glazing graphic samples 8 weeks before mockup; identify two qualified glass vendors."
    if "site safety plan" in cause or "ssp" in cause:
        return "Submit Site Safety Plan with NTP package; do not issue NTP without approved SSP."
    return "Track this risk in weekly project controls reporting; assign an owner at kickoff."


def _score_one(project: dict, gold: dict) -> tuple[float, str]:
    p_kw = _tok(f"{project.get('name','')} {project.get('description','')} {project.get('program','')}")
    g_kw = _tok(f"{gold.get('cause','')} {gold.get('effect','')} {gold.get('signal','')}")
    if not p_kw or not g_kw:
        return 0.0, "no keywords to compare"
    overlap_pct = len(p_kw & g_kw) / max(len(g_kw), 1)
    phase_match = 1.0 if (project.get("phase") and gold.get("phase") and project["phase"].lower() == gold["phase"].lower()) else 0.0
    program_hit = 0.0
    if project.get("program") and PROGRAM_KEYWORDS.get(project["program"]):
        if PROGRAM_KEYWORDS[project["program"]] & g_kw:
            program_hit = 1.0
    occ = gold.get("occurrence_count") or 1
    occ_bonus = min(10.0, math.log1p(occ) * 4.0)
    score = 60.0 * overlap_pct + 25.0 * phase_match + 15.0 * program_hit + occ_bonus
    rationale_bits = []
    if overlap_pct: rationale_bits.append(f"{int(overlap_pct*100)}% keyword overlap")
    if phase_match: rationale_bits.append(f"matches phase '{gold['phase']}'")
    if program_hit: rationale_bits.append(f"common in {project['program']} program")
    if occ_bonus > 1: rationale_bits.append(f"seen on {occ} prior project(s)")
    rationale = "; ".join(rationale_bits) or "weak signal"
    return round(min(score, 100.0), 2), rationale


@worker_task(task_definition_name="match_project")
def match_project(project_id: str, top_n=None, min_score=None, **_kwargs) -> dict:
    # Conductor passes a sentinel for missing inputs; coerce to defaults
    try:
        top_n = int(top_n) if top_n not in (None, "") else 15
    except (TypeError, ValueError):
        top_n = 15
    try:
        min_score = float(min_score) if min_score not in (None, "") else 20.0
    except (TypeError, ValueError):
        min_score = 20.0
    project_id = str(project_id)
    with pg() as conn, conn.cursor() as cur:
        cur.execute(
            "SELECT project_id, name, description, borough, program, phase FROM projects WHERE project_id=%s",
            (project_id,),
        )
        row = cur.fetchone()
        if not row:
            return {"error": f"project {project_id} not found", "inserted": 0}
        cols = [d[0] for d in cur.description]
        project = dict(zip(cols, row))

        cur.execute(
            "SELECT id, project_id, document_type, cause, effect, signal, phase, qc_score, occurrence_count FROM risk_library_golden"
        )
        gcols = [d[0] for d in cur.description]
        golden = [dict(zip(gcols, r)) for r in cur.fetchall()]

        # Clear prior forecasts for re-runs
        cur.execute("DELETE FROM forecasted_risks WHERE project_id=%s", (project_id,))

        scored = []
        for g in golden:
            score, rationale = _score_one(project, g)
            if score < min_score:
                continue
            scored.append((g, score, rationale))
        scored.sort(key=lambda x: -x[1])
        scored = scored[:top_n]

        for g, score, rationale in scored:
            occ = g.get("occurrence_count") or 1
            sev = _severity(score, occ)
            prob = _probability(score, occ)
            cur.execute(
                """
                INSERT INTO forecasted_risks
                  (project_id, golden_id, match_score, probability, severity, rationale,
                   cause, effect, signal, phase, mitigation)
                VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
                ON CONFLICT (project_id, golden_id) DO UPDATE SET
                  match_score=EXCLUDED.match_score, probability=EXCLUDED.probability,
                  severity=EXCLUDED.severity, rationale=EXCLUDED.rationale,
                  mitigation=EXCLUDED.mitigation
                """,
                (project_id, g["id"], score, prob, sev, rationale,
                 g.get("cause"), g.get("effect"), g.get("signal"), g.get("phase"),
                 _mitigation_for(g)),
            )

        cur.execute("UPDATE projects SET status='matched' WHERE project_id=%s", (project_id,))

    # Refresh consumer/PM dashboard materialized view
    try:
        with pg() as conn2, conn2.cursor() as cur2:
            cur2.execute("REFRESH MATERIALIZED VIEW CONCURRENTLY mv_forecast_summary")
    except Exception:
        # Fall back to non-concurrent refresh (e.g., first run)
        try:
            with pg() as conn3, conn3.cursor() as cur3:
                cur3.execute("REFRESH MATERIALIZED VIEW mv_forecast_summary")
        except Exception:
            pass

    return {"project_id": project_id, "matched": len(scored)}


@worker_task(task_definition_name="generate_risk_template")
def generate_risk_template(project_id: str, **_kwargs) -> dict:
    project_id = str(project_id)
    with pg() as conn, conn.cursor() as cur:
        cur.execute("SELECT project_id, name, description, borough, program, phase, planned_start, planned_end FROM projects WHERE project_id=%s", (project_id,))
        prow = cur.fetchone()
        if not prow:
            return {"error": "project not found"}
        pcols = [d[0] for d in cur.description]
        project = dict(zip(pcols, prow))

        cur.execute(
            """SELECT id, golden_id, match_score, probability, severity, rationale,
                     cause, effect, signal, phase, mitigation
               FROM forecasted_risks WHERE project_id=%s
               ORDER BY match_score DESC""",
            (project_id,),
        )
        fcols = [d[0] for d in cur.description]
        risks = [dict(zip(fcols, r)) for r in cur.fetchall()]

        high = sum(1 for r in risks if r["severity"] in ("high", "critical"))
        summary = (
            f"Forecast for {project['name']} ({project_id}): {len(risks)} historical risks "
            f"with {high} high/critical severity. Recommended pre-NTP review with PM, "
            f"design lead, and CM."
        )
        payload = {
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "project": {k: (v.isoformat() if hasattr(v, 'isoformat') else v) for k, v in project.items()},
            "summary": summary,
            "risks": [
                {**r, "match_score": float(r["match_score"]) if r["match_score"] is not None else None,
                 "probability": float(r["probability"]) if r["probability"] is not None else None}
                for r in risks
            ],
        }

        cur.execute("SELECT COALESCE(MAX(version),0)+1 FROM risk_templates WHERE project_id=%s", (project_id,))
        next_ver = cur.fetchone()[0]
        cur.execute(
            """INSERT INTO risk_templates (project_id, version, summary, total_risks, high_severity, payload)
               VALUES (%s,%s,%s,%s,%s,%s::jsonb) RETURNING id""",
            (project_id, next_ver, summary, len(risks), high, json.dumps(payload)),
        )
        tpl_id = cur.fetchone()[0]
    return {"template_id": tpl_id, "version": next_ver, "total_risks": len(risks), "high_severity": high}
