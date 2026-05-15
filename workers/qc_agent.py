"""QC Agent.

Reads all V1 rows for this workflow that the SME has actioned, computes
an accuracy score (approved + edited) / total, and emits a decision:
  - 'publish' if accuracy >= 0.95
  - 'rework' otherwise
"""
from conductor.client.worker.worker_task import worker_task
from common import pg

ACCURACY_GATE = 0.95


@worker_task(task_definition_name="qc_agent")
def qc_agent(workflow_id: str, project_id: str) -> dict:
    with pg() as conn, conn.cursor() as cur:
        cur.execute(
            "SELECT sme_status, COUNT(*) FROM risk_library_v1 WHERE workflow_id=%s GROUP BY sme_status",
            (workflow_id,),
        )
        counts = dict(cur.fetchall())
    total = sum(counts.values()) or 1
    good = counts.get("approved", 0) + counts.get("edited", 0)
    accuracy = round(good / total, 3)
    decision = "publish" if accuracy >= ACCURACY_GATE else "rework"
    return {
        "accuracy": accuracy,
        "decision": decision,
        "total": total,
        "approved": counts.get("approved", 0),
        "edited": counts.get("edited", 0),
        "rejected": counts.get("rejected", 0),
        "pending": counts.get("pending", 0),
        "gate": ACCURACY_GATE,
    }
