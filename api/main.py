"""FastAPI backend for the NYC DDC Risk Library UI.

Endpoints match the contract used by the Next.js app:
  GET  /api/v1/health
  GET  /api/v1/risks/v1
  POST /api/v1/risks/v1/{id}/action
  GET  /api/v1/risks/golden
  POST /api/v1/identify
  GET  /api/v1/workflows/recent
  POST /api/v1/pipeline/trigger
  GET  /api/v1/stats
"""
from __future__ import annotations

import os
import re
import hashlib
from datetime import datetime, timezone
from typing import Optional, Literal

import psycopg
import requests
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

DSN = os.environ.get("RISK_PG_DSN", "host=localhost port=5433 dbname=risk_library user=ddc password=ddc")
CONDUCTOR_URL = os.environ.get("CONDUCTOR_URL", "http://localhost:8080/api")
CORS_ORIGINS = os.environ.get("CORS_ORIGINS", "*").split(",")

app = FastAPI(title="NYC DDC Risk Library API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
    allow_credentials=False,
)


def conn():
    return psycopg.connect(DSN, autocommit=True)


# ---------- schemas ----------
class RiskV1(BaseModel):
    id: int
    workflow_id: Optional[str] = None
    project_id: Optional[str] = None
    document_type: str
    source_file: Optional[str] = None
    cause: Optional[str] = None
    effect: Optional[str] = None
    signal: Optional[str] = None
    phase: Optional[str] = None
    confidence: Optional[float] = None
    sme_status: str
    created_at: datetime


class RiskGolden(BaseModel):
    id: int
    project_id: Optional[str] = None
    document_type: str
    cause: Optional[str] = None
    effect: Optional[str] = None
    signal: Optional[str] = None
    phase: Optional[str] = None
    qc_score: Optional[float] = None
    occurrence_count: int
    first_seen: datetime
    last_seen: datetime


class IdentifyRequest(BaseModel):
    project_description: str
    phase: Optional[str] = None


class IdentifyMatch(RiskGolden):
    match_score: int


class TriggerRequest(BaseModel):
    project_id: str = Field(default="DDC-2026-DEMO-001")


class ActionRequest(BaseModel):
    action: Literal["approve", "reject", "edit"]
    cause: Optional[str] = None
    effect: Optional[str] = None
    signal: Optional[str] = None
    phase: Optional[str] = None


# ---------- routes ----------
@app.get("/api/v1/health")
def health():
    try:
        with conn() as c, c.cursor() as cur:
            cur.execute("SELECT 1")
        return {"status": "ok", "db": "up"}
    except Exception as e:
        return {"status": "degraded", "db": str(e)}


@app.get("/api/v1/risks/v1", response_model=list[RiskV1])
def list_v1(status: Optional[str] = None, limit: int = 200):
    q = "SELECT id, workflow_id, project_id, document_type, source_file, cause, effect, signal, phase, confidence, sme_status, created_at FROM risk_library_v1"
    params: tuple = ()
    if status:
        q += " WHERE sme_status=%s"
        params = (status,)
    q += " ORDER BY created_at DESC LIMIT %s"
    params = params + (limit,)
    with conn() as c, c.cursor() as cur:
        cur.execute(q, params)
        cols = [d[0] for d in cur.description]
        rows = [dict(zip(cols, r)) for r in cur.fetchall()]
    return rows


@app.post("/api/v1/risks/v1/{rid}/action")
def action_v1(rid: int, body: ActionRequest):
    with conn() as c, c.cursor() as cur:
        if body.action == "approve":
            cur.execute("UPDATE risk_library_v1 SET sme_status='approved', reviewed_at=now() WHERE id=%s", (rid,))
        elif body.action == "reject":
            cur.execute("UPDATE risk_library_v1 SET sme_status='rejected', reviewed_at=now() WHERE id=%s", (rid,))
        else:  # edit
            cur.execute(
                "UPDATE risk_library_v1 SET cause=COALESCE(%s,cause), effect=COALESCE(%s,effect), signal=COALESCE(%s,signal), phase=COALESCE(%s,phase), sme_status='edited', reviewed_at=now() WHERE id=%s",
                (body.cause, body.effect, body.signal, body.phase, rid),
            )
        if cur.rowcount == 0:
            raise HTTPException(404, "risk not found")
    return {"ok": True, "id": rid, "action": body.action}


@app.get("/api/v1/risks/golden", response_model=list[RiskGolden])
def list_golden(limit: int = 500):
    with conn() as c, c.cursor() as cur:
        cur.execute(
            "SELECT id, project_id, document_type, cause, effect, signal, phase, qc_score, occurrence_count, first_seen, last_seen FROM risk_library_golden ORDER BY occurrence_count DESC, last_seen DESC LIMIT %s",
            (limit,),
        )
        cols = [d[0] for d in cur.description]
        return [dict(zip(cols, r)) for r in cur.fetchall()]


STOP = {"the","a","an","and","or","of","to","for","with","in","on","at","is","this","that","be","by"}


def _kw(s: str) -> set[str]:
    return {w for w in re.findall(r"[a-zA-Z][a-zA-Z\-]{3,}", (s or "").lower()) if w not in STOP}


@app.post("/api/v1/identify")
def identify(body: IdentifyRequest):
    kws = _kw(body.project_description)
    if not kws:
        return {"matches": []}
    with conn() as c, c.cursor() as cur:
        q = "SELECT id, project_id, document_type, cause, effect, signal, phase, qc_score, occurrence_count, first_seen, last_seen FROM risk_library_golden"
        params: tuple = ()
        if body.phase:
            q += " WHERE phase=%s"
            params = (body.phase,)
        cur.execute(q, params)
        cols = [d[0] for d in cur.description]
        rows = [dict(zip(cols, r)) for r in cur.fetchall()]
    out = []
    for r in rows:
        text = " ".join([str(r.get(k) or "") for k in ("cause", "effect", "signal")])
        overlap = len(kws & _kw(text))
        if overlap:
            r["match_score"] = overlap
            out.append(r)
    out.sort(key=lambda x: (-x["match_score"], -(x.get("occurrence_count") or 0)))
    return {"matches": out[:25]}


@app.get("/api/v1/workflows/recent")
def workflows_recent(limit: int = 20):
    """Aggregated workflow status from V1 + golden (no Conductor history dependency).
    For richer status, this can be replaced with a Conductor search call.
    """
    with conn() as c, c.cursor() as cur:
        cur.execute(
            """
            SELECT workflow_id, MAX(project_id) as project_id, COUNT(*) as total,
                   SUM(CASE WHEN sme_status='pending' THEN 1 ELSE 0 END) as pending,
                   SUM(CASE WHEN sme_status IN ('approved','edited') THEN 1 ELSE 0 END) as accepted,
                   MIN(created_at) as started_at, MAX(reviewed_at) as completed_at
            FROM risk_library_v1
            WHERE workflow_id IS NOT NULL
            GROUP BY workflow_id
            ORDER BY MIN(created_at) DESC
            LIMIT %s
            """,
            (limit,),
        )
        cols = [d[0] for d in cur.description]
        rows = [dict(zip(cols, r)) for r in cur.fetchall()]
    out = []
    for r in rows:
        total = r["total"] or 1
        accuracy = round((r["accepted"] or 0) / total, 3)
        if r["pending"] and r["pending"] > 0:
            status = "awaiting_sme"
        elif accuracy >= 0.95:
            status = "published"
        else:
            status = "qc_running"
        out.append({
            "workflow_id": r["workflow_id"], "project_id": r["project_id"],
            "status": status, "accuracy": accuracy,
            "started_at": r["started_at"], "completed_at": r["completed_at"],
        })
    return {"workflows": out}


@app.post("/api/v1/pipeline/trigger")
def trigger(body: TriggerRequest):
    try:
        r = requests.post(
            f"{CONDUCTOR_URL}/workflow",
            json={"name": "ddc_risk_pipeline", "version": 1,
                  "input": {"project_id": body.project_id, "doc_root": ""}},
            timeout=10,
        )
        r.raise_for_status()
        return {"workflow_id": r.text.strip('"')}
    except Exception as e:
        raise HTTPException(502, f"conductor unavailable: {e}")


@app.get("/api/v1/stats")
def stats():
    with conn() as c, c.cursor() as cur:
        cur.execute("SELECT COUNT(*) FROM risk_library_v1")
        total_v1 = cur.fetchone()[0]
        cur.execute("SELECT COUNT(*) FROM risk_library_v1 WHERE sme_status='pending'")
        pending = cur.fetchone()[0]
        cur.execute("SELECT COUNT(*) FROM risk_library_golden")
        total_golden = cur.fetchone()[0]
        cur.execute("SELECT AVG(qc_score) FROM risk_library_golden")
        avg_acc = cur.fetchone()[0]
        cur.execute("SELECT phase, COUNT(*) FROM risk_library_golden WHERE phase IS NOT NULL GROUP BY phase ORDER BY 2 DESC")
        by_phase = [{"phase": p, "count": c} for p, c in cur.fetchall()]
        cur.execute("SELECT document_type, COUNT(*) FROM risk_library_golden GROUP BY document_type ORDER BY 2 DESC")
        by_doctype = [{"type": t, "count": c} for t, c in cur.fetchall()]
        cur.execute("SELECT COUNT(*) FROM projects")
        total_projects = cur.fetchone()[0]
        cur.execute("SELECT COUNT(*) FROM forecasted_risks")
        total_forecast = cur.fetchone()[0]
        cur.execute("SELECT severity, COUNT(*) FROM forecasted_risks GROUP BY severity")
        by_severity = [{"severity": s, "count": c} for s, c in cur.fetchall()]
    return {
        "total_v1": total_v1, "total_golden": total_golden, "pending_review": pending,
        "avg_accuracy": float(avg_acc) if avg_acc is not None else None,
        "by_phase": by_phase, "by_doctype": by_doctype,
        "total_projects": total_projects,
        "total_forecast": total_forecast,
        "forecast_by_severity": by_severity,
    }


# ---------- Forecasting: Projects + Matching Agent ----------
class Project(BaseModel):
    project_id: str
    name: str
    description: Optional[str] = None
    borough: Optional[str] = None
    program: Optional[str] = None
    estimated_cost: Optional[float] = None
    planned_start: Optional[str] = None
    planned_end: Optional[str] = None
    phase: Optional[str] = None
    status: Optional[str] = "planning"


class ForecastedRisk(BaseModel):
    id: int
    project_id: str
    golden_id: Optional[int] = None
    match_score: float
    probability: float
    severity: str
    rationale: Optional[str] = None
    cause: Optional[str] = None
    effect: Optional[str] = None
    signal: Optional[str] = None
    phase: Optional[str] = None
    mitigation: Optional[str] = None
    pm_status: str


class RiskTemplate(BaseModel):
    id: int
    project_id: str
    version: int
    generated_at: datetime
    summary: Optional[str] = None
    total_risks: int
    high_severity: int


@app.get("/api/v1/projects", response_model=list[Project])
def list_projects():
    with conn() as c, c.cursor() as cur:
        cur.execute(
            """SELECT project_id, name, description, borough, program, estimated_cost,
                      planned_start, planned_end, phase, status
               FROM projects ORDER BY created_at DESC"""
        )
        cols = [d[0] for d in cur.description]
        rows = [dict(zip(cols, r)) for r in cur.fetchall()]
    for r in rows:
        for k in ("planned_start", "planned_end"):
            if r.get(k):
                r[k] = r[k].isoformat()
        if r.get("estimated_cost") is not None:
            r["estimated_cost"] = float(r["estimated_cost"])
    return rows


@app.post("/api/v1/projects", response_model=Project)
def create_project(body: Project):
    with conn() as c, c.cursor() as cur:
        cur.execute(
            """INSERT INTO projects
                 (project_id, name, description, borough, program, estimated_cost,
                  planned_start, planned_end, phase, status)
               VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,COALESCE(%s,'planning'))
               ON CONFLICT (project_id) DO UPDATE SET
                 name=EXCLUDED.name, description=EXCLUDED.description,
                 borough=EXCLUDED.borough, program=EXCLUDED.program,
                 estimated_cost=EXCLUDED.estimated_cost,
                 planned_start=EXCLUDED.planned_start, planned_end=EXCLUDED.planned_end,
                 phase=EXCLUDED.phase, status=EXCLUDED.status""",
            (body.project_id, body.name, body.description, body.borough, body.program,
             body.estimated_cost, body.planned_start, body.planned_end, body.phase, body.status),
        )
    return body


@app.get("/api/v1/projects/{pid}/forecast", response_model=list[ForecastedRisk])
def project_forecast(pid: str):
    with conn() as c, c.cursor() as cur:
        cur.execute(
            """SELECT id, project_id, golden_id, match_score, probability, severity,
                      rationale, cause, effect, signal, phase, mitigation, pm_status
               FROM forecasted_risks WHERE project_id=%s
               ORDER BY match_score DESC""",
            (pid,),
        )
        cols = [d[0] for d in cur.description]
        rows = [dict(zip(cols, r)) for r in cur.fetchall()]
    for r in rows:
        for f in ("match_score", "probability"):
            if r.get(f) is not None:
                r[f] = float(r[f])
    return rows


@app.post("/api/v1/projects/{pid}/match")
def match_project_api(pid: str, top_n: int = 15):
    """Trigger the match_and_forecast workflow for one project."""
    try:
        r = requests.post(
            f"{CONDUCTOR_URL}/workflow",
            json={"name": "ddc_match_and_forecast", "version": 1,
                  "input": {"project_id": pid, "top_n": top_n}},
            timeout=10,
        )
        r.raise_for_status()
        return {"workflow_id": r.text.strip('"')}
    except Exception as e:
        # Fallback: run matching inline so the demo works even without Conductor reachable
        import sys, pathlib
        sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "workers"))
        from matching_agent import match_project, generate_risk_template  # type: ignore
        m = match_project(project_id=pid, top_n=top_n)
        t = generate_risk_template(project_id=pid)
        return {"workflow_id": None, "inline": True, "match": m, "template": t}


class ForecastAction(BaseModel):
    action: Literal["accept", "dismiss", "watching"]


@app.post("/api/v1/forecast/{fid}/action")
def forecast_action(fid: int, body: ForecastAction):
    mapping = {"accept": "accepted", "dismiss": "dismissed", "watching": "watching"}
    with conn() as c, c.cursor() as cur:
        cur.execute("UPDATE forecasted_risks SET pm_status=%s WHERE id=%s", (mapping[body.action], fid))
        if cur.rowcount == 0:
            raise HTTPException(404, "forecasted risk not found")
    return {"ok": True, "id": fid, "pm_status": mapping[body.action]}


@app.get("/api/v1/projects/{pid}/template")
def latest_template(pid: str):
    with conn() as c, c.cursor() as cur:
        cur.execute(
            """SELECT id, project_id, version, generated_at, summary, total_risks, high_severity, payload
               FROM risk_templates WHERE project_id=%s ORDER BY version DESC LIMIT 1""",
            (pid,),
        )
        row = cur.fetchone()
    if not row:
        raise HTTPException(404, "no template yet — run /match first")
    cols = ["id", "project_id", "version", "generated_at", "summary", "total_risks", "high_severity", "payload"]
    out = dict(zip(cols, row))
    out["generated_at"] = out["generated_at"].isoformat()
    return out


# ---------- Consumer / PM dashboard (backed by materialized view) ----------
@app.get("/api/v1/forecast/summary")
def forecast_summary():
    """Reads mv_forecast_summary — the 'Azure SQL DB (MV)' from the customer architecture."""
    with conn() as c, c.cursor() as cur:
        try:
            cur.execute(
                """SELECT project_id, project_name, program, phase, budget_usd,
                          total_forecasted, high_severity, medium_severity, low_severity,
                          accepted, dismissed, watching, pending,
                          avg_match_score, last_matched_at
                   FROM mv_forecast_summary
                   ORDER BY high_severity DESC, total_forecasted DESC"""
            )
        except Exception:
            # MV may not be refreshed yet
            return {"rows": [], "note": "materialized view not refreshed yet — run matching on a project"}
        cols = [d[0] for d in cur.description]
        rows = []
        for r in cur.fetchall():
            d = dict(zip(cols, r))
            if d.get("last_matched_at"):
                d["last_matched_at"] = d["last_matched_at"].isoformat()
            if d.get("avg_match_score") is not None:
                d["avg_match_score"] = float(d["avg_match_score"])
            if d.get("budget_usd") is not None:
                d["budget_usd"] = float(d["budget_usd"])
            rows.append(d)
    return {"rows": rows, "source": "mv_forecast_summary"}


@app.post("/api/v1/forecast/refresh")
def refresh_forecast_mv():
    with conn() as c, c.cursor() as cur:
        try:
            cur.execute("REFRESH MATERIALIZED VIEW CONCURRENTLY mv_forecast_summary")
        except Exception:
            cur.execute("REFRESH MATERIALIZED VIEW mv_forecast_summary")
    return {"ok": True, "refreshed": "mv_forecast_summary"}
