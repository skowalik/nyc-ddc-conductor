# NYC DDC — Construction Risk Identification Demo (on Conductor)

> **Goal:** Identify and reduce risk on NYC Department of Design and Construction (DDC) capital projects by mining historical project documents (meeting minutes, schedule narratives, change orders) and surfacing **PSCEs** — *Project / Signal / Cause / Effect* — that an incoming project is statistically likely to encounter.
>
> Built on [Conductor OSS](https://github.com/conductor-oss/conductor) so the multi-step pipeline (extract → classify → SME-review → QC → publish) is observable, restartable, and easy to extend.

---

## Why Conductor

NYC DDC's pilot architecture is a multi-stage, **human-in-the-loop** pipeline:

```
Network Drive ─► Doc Intelligence ─► Azure AI Search (vectors) ┐
Azure SQL (delay logs) ────────────────────────────────────────┼─► Risk Building Agent ─► Risk Library V1 ─► SME UI ─► QC Agent ─► Risk Library (Golden) ─► UI
Azure SQL (change orders / MV) ────────────────────────────────┘                                                ▲ 95% accuracy gate
```

That's exactly the shape Conductor was built for:

| Need | How Conductor delivers |
|---|---|
| Long-running, multi-step orchestration across services | Durable workflow execution with retries & state |
| Two AI agents + SME wait state | Native `HUMAN` task type, no custom queue/poller |
| 95% accuracy gate, otherwise loop back to SME | `DO_WHILE` / `SWITCH` task primitives |
| Parallel doc-type processing (meeting minutes, schedule narratives, change orders, RFI) | `FORK_JOIN` |
| Observability of every step, every doc, every project | Conductor UI + execution logs |
| Mix Python, JVM, or HTTP workers | Polyglot SDK / `HTTP` system task |

---

## The pipeline

`workflows/risk_pipeline.json` defines the workflow. Steps:

1. **`extract_documents`** — Doc Intelligence stub: reads files from `data/`, returns structured chunks.
2. **`index_documents`** — Azure AI Search stub: builds an in-memory vector index per document type.
3. **`build_risks`** (fork/join across doc types) — *Risk Building Agent*: applies the **Class A PSCE prompt** (lifted from the customer's pilot Excel — see `workers/prompts.py`) to extract Project / Signal / Cause / Effect rows. Writes to `risk_library_v1` in Postgres.
4. **`sme_review`** — `HUMAN` task. The Streamlit SME UI (`ui/streamlit_app.py`) polls Conductor for pending review tasks and lets an SME confirm, edit, or reject each extracted PSCE. Completing the task signals Conductor.
5. **`qc_agent`** — QC Agent: deduplicates against the Golden library, flags low-confidence rows, computes accuracy %.
6. **`accuracy_gate`** (SWITCH) — If accuracy ≥ **95%** (MVP 1 goal), proceed to `publish_golden`. Otherwise loop back to `sme_review`.
7. **`publish_golden`** — Promotes approved rows to `risk_library_golden` in Postgres.
8. **`notify`** — Logs completion; in production this fans out to Power BI / Teams.

A second "lookup" workflow (`workflows/identify_project_risks.json`) demonstrates the *consumer* side: given a new project description, hit the Golden library and return relevant historical risks (the "inform risk *before* project start" item from the whiteboard).

---

## Repo layout

```
nyc-ddc-conductor/
├── docker-compose.yml          # Conductor standalone + Postgres + Streamlit UI
├── workflows/
│   ├── risk_pipeline.json
│   └── identify_project_risks.json
├── workers/
│   ├── doc_intelligence_worker.py
│   ├── vector_index_worker.py
│   ├── risk_builder_agent.py
│   ├── qc_agent.py
│   ├── publish_golden_worker.py
│   ├── lookup_worker.py
│   └── prompts.py              # Class A PSCE prompt (from pilot Excel)
├── data/
│   ├── meeting_minutes/        # *.txt — sample DDC meeting minutes
│   ├── schedule_narratives/    # *.txt
│   └── change_orders/          # *.txt
├── risk_library/
│   └── schema.sql              # Postgres tables: risk_library_v1, risk_library_golden
├── ui/
│   └── streamlit_app.py        # SME review + Golden browser
├── scripts/
│   ├── start_workers.py        # launches all Python workers
│   ├── register_workflows.py   # registers workflow + task defs with Conductor
│   ├── trigger_pipeline.py     # kicks off a run end-to-end
│   └── seed_golden.py          # seeds golden library with 7 PSCEs from the pilot
└── docs/
    └── architecture.md
```

---

## Quick start

Prereqs: Docker Desktop, Python 3.11+.

```powershell
cd C:\git-local\nyc-ddc-conductor

# 1. Stand up Conductor + Postgres + UI
docker compose up -d

# 2. Wait ~60s for Conductor to come up, then visit http://localhost:5001 (Conductor UI)

# 3. Install Python deps
pip install -r requirements.txt

# 4. Register workflow + task definitions
python scripts/register_workflows.py

# 5. Seed the Golden library with the 7 PSCEs from the pilot
python scripts/seed_golden.py

# 6. Start workers (leave running)
python scripts/start_workers.py

# 7. In another shell, launch the SME UI
streamlit run ui/streamlit_app.py
#    → http://localhost:8501

# 8. In another shell, trigger the pipeline
python scripts/trigger_pipeline.py
```

Watch the workflow execute step-by-step in the **Conductor UI** (http://localhost:5001).
The SME task will pause; complete it in **Streamlit** (http://localhost:8501) → pipeline resumes → QC scores → publishes Golden.

---

## Microsoft Foundry — agent evals

Both agents have eval harnesses backed by ground-truth datasets and Foundry-hosted judge models. See [`evals/README.md`](evals/README.md). Quick start:

```powershell
pip install -r evals/requirements-evals.txt
$env:AZURE_OPENAI_ENDPOINT="..."; $env:AZURE_OPENAI_API_KEY="..."; $env:AZURE_OPENAI_DEPLOYMENT="gpt-4o"
$env:AZURE_AI_PROJECT="subscriptions/.../workspaces/<foundry-project>"   # optional, uploads to Foundry portal
python evals/runners/run_risk_builder_eval.py
python evals/runners/run_qc_agent_eval.py
```

| Agent | Evaluators |
|---|---|
| Risk Building Agent | `PSCEFieldAccuracy` (custom), `SimilarityEvaluator`, `GroundednessEvaluator` |
| QC Agent | `QCDecisionEvaluator` (custom), `RelevanceEvaluator` |

Foundry evals are the **offline** gate ("is this prompt good enough to deploy?"); Conductor's `accuracy_gate` SWITCH is the **online** gate ("did this production batch hit 95%?").

---

## What's grounded in the customer's pilot

| Asset | Used in the demo |
|---|---|
| **PSCE taxonomy** (Project / Signal / Cause / Effect) | Postgres schema columns + every worker payload |
| **Class A prompt** (verbatim from the pilot xlsx) | `workers/prompts.py` |
| **7 PSCE sample rows** (Schedule A delay, structural steel, pump slope, HVAC submittals, ACM/asbestos, glazing graphic layer, Site Safety Plan) | `scripts/seed_golden.py` and `data/*` |
| **Document types** (6–7 types, meeting minutes / schedule narratives / RFI / change orders) | `data/` subfolders + per-type FORK_JOIN branch |
| **Risk Library V1 → SME → QC → Golden** | Workflow stages 3–7 |
| **95% accuracy = MVP 1 goal** | `accuracy_gate` SWITCH threshold |
| **Inform risk *before* project start** | `identify_project_risks` workflow |

Mock services in this demo (real services in production):
- Doc Intelligence stub ↔ Azure AI Document Intelligence
- In-memory vector index ↔ Azure AI Search
- Local Postgres ↔ Azure Database for PostgreSQL
- Streamlit ↔ React / Power BI Government UI

---

## Web UI (`/web`)

Production-quality Next.js dashboard for SME review, Golden library browsing, and risk identification. See **[web/README.md](web/README.md)** for:

- Full feature documentation
- Development setup
- Environment variables
- API contract
- Docker deployment

**Quick start:**

```powershell
cd web
npm install
npm run dev
# Visit http://localhost:3000
```

The UI runs in **mock mode by default** (no backend required) for development and demos.
