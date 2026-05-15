"""Risk Building Agent.

Applies the Class A PSCE prompt (see prompts.py) and writes candidate
PSCE rows into risk_library_v1 with sme_status='pending'.

This stub uses keyword heuristics in place of an LLM call so the demo
runs without an OpenAI key. Swap `_extract_psces` for a real model
call (Azure OpenAI / Foundry deployment) to make it agentic.
"""
import re
from conductor.client.worker.worker_task import worker_task
from common import pg

# Heuristic signal phrases observed in the pilot Excel
SIGNAL_PATTERNS = [
    (r"expediter|schedule a|queens dob", "Expediter / agency approval lag", "Permit / approvals delay", "Cost / schedule slip"),
    (r"structural steel|unit pricing|finishes are removed", "Unit pricing unresolved post-demo", "Pricing not finalized", "Possible cost increase for structural steel"),
    (r"pump|slope", "Slope confirmation pending", "Worst-condition pump may be required", "Increased fee proposal + scope of work"),
    (r"hvac|submittals", "HVAC submittal push due to price hikes", "Price increases vs prior year", "Cost increase + HVAC install delay"),
    (r"asbestos|acm|abatement", "Positive ACM test on existing element", "Additional abatement scope", "Schedule + cost impact"),
    (r"glazing|checker glass", "Awaiting Checker Glass response", "Graphic inner-layer sample late", "Glazing mockup + install delay"),
    (r"site safety plan|notice to proceed", "Site Safety Plan resubmittal / open status", "NTP issued without approved SSP", "Delayed mobilization"),
    (r"change order", "Change order issued mid-construction", "Scope change", "Cost increase + schedule impact"),
]


def _extract_psces(text: str, project_id: str, doc_type: str, source_file: str) -> list[dict]:
    rows = []
    low = text.lower()
    for pattern, signal, cause, effect in SIGNAL_PATTERNS:
        if re.search(pattern, low):
            rows.append({
                "project_id": project_id,
                "document_type": doc_type,
                "source_file": source_file,
                "signal": signal,
                "cause": cause,
                "effect": effect,
                "phase": "Construction" if "construction" in low or doc_type == "change_order" else "Pre-Construction",
                "confidence": 0.82,
            })
    return rows


@worker_task(task_definition_name="build_risks")
def build_risks(workflow_id: str, project_id: str, doc_type: str, documents: list[dict] | None) -> dict:
    documents = documents or []
    inserted = 0
    with pg() as conn, conn.cursor() as cur:
        for doc in documents:
            for row in _extract_psces(doc["text"], project_id, doc_type, doc["source_file"]):
                cur.execute(
                    """
                    INSERT INTO risk_library_v1
                      (workflow_id, project_id, document_type, source_file,
                       cause, effect, signal, phase, risk_class, confidence)
                    VALUES (%s,%s,%s,%s,%s,%s,%s,%s,'A',%s)
                    """,
                    (workflow_id, project_id, doc_type, row["source_file"],
                     row["cause"], row["effect"], row["signal"], row["phase"], row["confidence"]),
                )
                inserted += 1
    return {"doc_type": doc_type, "inserted": inserted}
