"""Register workflow + task definitions with Conductor."""
import json
import os
from pathlib import Path
import requests

CONDUCTOR = os.environ.get("CONDUCTOR_URL", "http://localhost:8080/api").rstrip("/")
ROOT = Path(__file__).resolve().parent.parent

TASK_DEFS = [
    "extract_documents", "index_documents", "build_risks", "qc_agent",
    "publish_golden", "lookup_golden_risks",
    "match_project", "generate_risk_template",
]


def register_task_defs():
    defs = [{
        "name": t,
        "retryCount": 1,
        "timeoutSeconds": 300,
        "responseTimeoutSeconds": 280,
        "ownerEmail": "demo@nyc.gov",
    } for t in TASK_DEFS]
    r = requests.post(f"{CONDUCTOR}/metadata/taskdefs", json=defs)
    print("task defs:", r.status_code, r.text[:200])


def register_workflows():
    for wf_path in (ROOT / "workflows").glob("*.json"):
        wf = json.loads(wf_path.read_text())
        r = requests.post(f"{CONDUCTOR}/metadata/workflow", json=wf)
        print(f"workflow {wf['name']}:", r.status_code, r.text[:200])


if __name__ == "__main__":
    register_task_defs()
    register_workflows()
