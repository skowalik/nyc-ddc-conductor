"""Start every Python worker in one process."""
import os, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "workers"))

from conductor.client.automator.task_handler import TaskHandler
from conductor.client.configuration.configuration import Configuration

# Importing the modules registers @worker_task functions
import doc_intelligence_worker  # noqa
import vector_index_worker      # noqa
import risk_builder_agent       # noqa
import qc_agent                 # noqa
import publish_golden_worker    # noqa
import lookup_worker            # noqa
import matching_agent           # noqa

if __name__ == "__main__":
    conductor_url = os.environ.get("CONDUCTOR_URL", "http://localhost:8080/api").rstrip("/")
    print(f"Starting workers against Conductor: {conductor_url}", flush=True)
    cfg = Configuration(server_api_url=conductor_url)
    TaskHandler(configuration=cfg, scan_for_annotated_workers=True).start_processes()
    print("Workers running.", flush=True)
    try:
        import time
        while True:
            time.sleep(60)
    except KeyboardInterrupt:
        pass
