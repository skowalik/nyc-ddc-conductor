"""Trigger a pipeline run."""
import requests, sys

CONDUCTOR = "http://localhost:8080/api"

payload = {
    "name": "ddc_risk_pipeline",
    "version": 1,
    "input": {
        "project_id": sys.argv[1] if len(sys.argv) > 1 else "DDC-2026-DEMO-001",
        "doc_root": "",
    },
}
r = requests.post(f"{CONDUCTOR}/workflow", json=payload)
print("started workflowId:", r.text)
print("Watch it run: http://localhost:5001/execution/" + r.text.strip('"'))
print("SME UI:        http://localhost:8501")
