# Architecture

This demo mirrors the architecture the NYC DDC pilot team sketched (whiteboard, May 15 2026).

## Customer flow → demo mapping

```
Customer architecture                          Demo implementation
──────────────────────                          ───────────────────
Network Drive (15 TB)                      ──►  data/  (txt files) + Azure Files share
Doc Intelligence                           ──►  workers/doc_intelligence_worker.py
Azure AI Search (vector index)             ──►  workers/vector_index_worker.py
Azure SQL — Delay Logs                     ──►  Postgres table delay_logs
Azure SQL — Change Orders                  ──►  Postgres table change_orders
Azure SQL (MV = materialized view)         ──►  Postgres MV mv_forecast_summary
                                                (same DB, refreshed after matching runs)
Risk Building Agent                        ──►  workers/risk_builder_agent.py
Risk Library V1 (Summary + Details)        ──►  Postgres table risk_library_v1
SME UI (ACA)                               ──►  web/ Next.js app — /sme-review route
QC Agent                                   ──►  workers/qc_agent.py
95% accuracy gate                          ──►  workflows/risk_pipeline.json → accuracy_gate SWITCH
Risk Library (Golden)                      ──►  Postgres table risk_library_golden
Matching Agent                             ──►  workers/matching_agent.py
Forecasted Risk Library                    ──►  Postgres table forecasted_risks
Risk Templates (for PMs)                   ──►  Postgres table risk_templates (JSONB, versioned)
Consumer / PM UI (ACA)                     ──►  web/ Next.js app — /projects, /golden, /identify
Conductor server                           ──►  ACA: conductoross/conductor-standalone
API                                        ──►  ACA: api/ FastAPI
Workers                                    ──►  ACA: workers/ Python pollers (scale on queue depth)
```

## Conductor workflow diagram

```mermaid
flowchart LR
    A[extract_documents] --> B[index_documents]
    B --> F{FORK by doc type}
    F --> M[build_risks: meeting_minutes]
    F --> S[build_risks: schedule_narrative]
    F --> C[build_risks: change_order]
    M --> J[JOIN]
    S --> J
    C --> J
    J --> H((HUMAN: SME review))
    H --> Q[qc_agent]
    Q --> G{accuracy ≥ 0.95?}
    G -- publish --> P[publish_golden]
    G -- rework --> H2((HUMAN: re-review))
    H2 --> Q2[qc_agent rerun] --> P2[publish_golden]
```

## Why Conductor for this use case

- **Human-in-the-loop is a first-class primitive** (`HUMAN` task) — no custom queue/poller to keep SMEs in sync with the pipeline.
- **Durable, restartable, observable** — every PSCE has a workflow ID; you can see exactly which document produced it, which SME touched it, what QC scored it.
- **Polyglot workers** — the demo uses Python, but DDC's existing .NET / Java services can plug in via the same Conductor protocol.
- **Versioned workflow definitions** — when the customer changes the SME review SLA from 5 days to 3 days, or adds an RFI doc-type branch, it's a workflow-definition update, not a code deploy.
- **Built-in retries + dead-letter** — important for Doc Intelligence / AI Search calls that occasionally throttle.

## Where the Foundry evals plug in

```
┌────────── Offline (CI / promotion) ──────────┐    ┌──── Online (per-run) ────┐
│ evals/datasets/*.jsonl                       │    │ risk_library_v1.sme_status │
│   │                                          │    │   │                       │
│   ▼                                          │    │   ▼                       │
│ azure-ai-evaluation (Foundry)                │    │ qc_agent → accuracy %     │
│   │                                          │    │   │                       │
│   ▼                                          │    │   ▼                       │
│ Pass/fail gate → deploy new agent prompt     │    │ SWITCH ≥ 0.95 → publish   │
└──────────────────────────────────────────────┘    └───────────────────────────┘
```
