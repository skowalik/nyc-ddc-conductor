"""Vector index worker (stub).

In production this would push chunks into Azure AI Search. For the
demo we keep a JSON file index so the SME UI can show source snippets.
"""
import json
from pathlib import Path
from conductor.client.worker.worker_task import worker_task

INDEX_PATH = Path(__file__).resolve().parent.parent / "data" / "_vector_index.json"


@worker_task(task_definition_name="index_documents")
def index_documents(documents: list[dict]) -> dict:
    index = {
        f"{d['doc_type']}::{d['source_file']}": {
            "doc_type": d["doc_type"],
            "source_file": d["source_file"],
            "preview": d["text"][:300],
        }
        for d in documents
    }
    INDEX_PATH.write_text(json.dumps(index, indent=2))
    return {"indexed": len(index), "index_path": str(INDEX_PATH)}
