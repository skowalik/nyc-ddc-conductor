"""Publish Golden worker.

Promotes V1 rows the SME approved/edited into risk_library_golden,
deduplicating on a key built from cause+effect+signal.
"""
import hashlib
from conductor.client.worker.worker_task import worker_task
from common import pg


def _key(cause: str, effect: str, signal: str) -> str:
    return hashlib.sha1(f"{(cause or '').strip().lower()}|{(effect or '').strip().lower()}|{(signal or '').strip().lower()}".encode()).hexdigest()


@worker_task(task_definition_name="publish_golden")
def publish_golden(workflow_id: str, project_id: str, qc_score: float) -> dict:
    promoted = 0
    bumped = 0
    with pg() as conn, conn.cursor() as cur:
        cur.execute(
            """
            SELECT id, project_id, document_type, cause, effect, signal, phase, risk_class
            FROM risk_library_v1
            WHERE workflow_id=%s AND sme_status IN ('approved','edited')
            """,
            (workflow_id,),
        )
        rows = cur.fetchall()
        for _id, pid, dtype, cause, effect, signal, phase, risk_class in rows:
            k = _key(cause, effect, signal)
            cur.execute("SELECT id FROM risk_library_golden WHERE psce_key=%s", (k,))
            existing = cur.fetchone()
            if existing:
                cur.execute(
                    "UPDATE risk_library_golden SET occurrence_count = occurrence_count + 1, last_seen = now() WHERE id=%s",
                    (existing[0],),
                )
                bumped += 1
            else:
                cur.execute(
                    """
                    INSERT INTO risk_library_golden
                      (psce_key, project_id, document_type, cause, effect, signal, phase, risk_class, qc_score)
                    VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s)
                    """,
                    (k, pid, dtype, cause, effect, signal, phase, risk_class, qc_score),
                )
                promoted += 1
    return {"promoted": promoted, "occurrence_bumped": bumped, "qc_score": qc_score}
