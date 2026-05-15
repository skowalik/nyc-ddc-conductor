"""Lookup worker — backs the `identify_project_risks` workflow.

Given a project description + phase, returns Golden PSCEs whose
signal/cause text overlaps with the description keywords.
"""
import re
from conductor.client.worker.worker_task import worker_task
from common import pg

STOP = {"the","a","an","and","or","of","to","for","with","in","on","at","is","this","that","be","by"}


def _kw(text: str) -> set[str]:
    return {w for w in re.findall(r"[a-zA-Z][a-zA-Z\-]{3,}", (text or "").lower()) if w not in STOP}


@worker_task(task_definition_name="lookup_golden_risks")
def lookup_golden_risks(project_description: str, phase: str | None = None) -> dict:
    kws = _kw(project_description)
    if not kws:
        return {"matches": []}
    with pg() as conn, conn.cursor() as cur:
        cur.execute(
            "SELECT id, project_id, document_type, cause, effect, signal, phase, qc_score, occurrence_count FROM risk_library_golden"
            + (" WHERE phase=%s" if phase else ""),
            (phase,) if phase else (),
        )
        rows = cur.fetchall()
    scored = []
    for r in rows:
        text = " ".join([str(x) for x in r[3:6] if x]).lower()
        overlap = len(kws & _kw(text))
        if overlap:
            scored.append({
                "id": r[0], "project_id": r[1], "document_type": r[2],
                "cause": r[3], "effect": r[4], "signal": r[5],
                "phase": r[6], "qc_score": float(r[7]) if r[7] is not None else None,
                "occurrence_count": r[8], "match_score": overlap,
            })
    scored.sort(key=lambda x: (-x["match_score"], -(x["occurrence_count"] or 0)))
    return {"matches": scored[:10]}
