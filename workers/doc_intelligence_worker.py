"""Doc Intelligence worker (stub).

Reads documents from the local data/ tree and emits a structured payload.
In production this calls Azure AI Document Intelligence.
"""
from pathlib import Path
from conductor.client.automator.task_handler import TaskHandler
from conductor.client.configuration.configuration import Configuration
from conductor.client.worker.worker_task import worker_task

from common import CONDUCTOR_URL

DATA_ROOT = Path(__file__).resolve().parent.parent / "data"
DOC_TYPES = ("meeting_minutes", "schedule_narrative", "change_order", "rfi")


@worker_task(task_definition_name="extract_documents")
def extract_documents(project_id: str, doc_root: str = "") -> dict:
    root = Path(doc_root) if doc_root else DATA_ROOT
    by_type: dict[str, list[dict]] = {dt: [] for dt in DOC_TYPES}
    all_docs: list[dict] = []
    for dt in DOC_TYPES:
        folder = root / dt + "s" if (root / (dt + "s")).exists() else root / dt
        folder = root / (dt + "s") if (root / (dt + "s")).exists() else root / dt
        if not folder.exists():
            continue
        for f in sorted(folder.glob("*.txt")):
            payload = {
                "project_id": project_id,
                "source_file": f.name,
                "doc_type": dt,
                "text": f.read_text(encoding="utf-8", errors="ignore"),
            }
            by_type[dt].append(payload)
            all_docs.append(payload)
    return {"documents": all_docs, "by_type": by_type, "count": len(all_docs)}


if __name__ == "__main__":
    cfg = Configuration(server_api_url=CONDUCTOR_URL)
    TaskHandler(configuration=cfg, scan_for_annotated_workers=True).start_processes()
