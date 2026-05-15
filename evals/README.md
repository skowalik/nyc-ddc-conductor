# Microsoft Foundry — Agent Evals

Two agents in this demo are evaluated against ground-truth datasets and a Foundry-hosted judge model:

| Agent | Eval dataset | Evaluators |
|---|---|---|
| **Risk Building Agent** (`workers/risk_builder_agent.py`) | `datasets/risk_builder_eval.jsonl` — 7 ground-truth PSCEs from the NYC DDC pilot + 1 negative control | `PSCEFieldAccuracy` (custom, per-field token overlap), `SimilarityEvaluator` (model-graded), `GroundednessEvaluator` (no hallucination) |
| **QC Agent** (`workers/qc_agent.py`) | `datasets/qc_agent_eval.jsonl` — duplicate / refinement / new / reject scenarios | `QCDecisionEvaluator` (custom, decision + accuracy-in-range), `RelevanceEvaluator` |

## Setup

```powershell
# from C:\git-local\nyc-ddc-conductor
pip install -r evals/requirements-evals.txt

# Environment (use .env or set in shell)
$env:AZURE_OPENAI_ENDPOINT   = "https://<your-foundry>.openai.azure.com/"
$env:AZURE_OPENAI_API_KEY    = "<key>"
$env:AZURE_OPENAI_DEPLOYMENT = "gpt-4o"
# Optional: upload runs to Foundry portal
$env:AZURE_AI_PROJECT        = "subscriptions/<sub>/resourceGroups/<rg>/providers/Microsoft.MachineLearningServices/workspaces/<project>"
```

## Run

```powershell
python evals/runners/run_risk_builder_eval.py
python evals/runners/run_qc_agent_eval.py
```

Each run writes a local JSON results file to `evals/results/` **and**, if
`AZURE_AI_PROJECT` is set, uploads the run to Foundry → **Evaluation**. The
returned `studio_url` links straight to the run so you can:

- compare runs side-by-side as you iterate prompts
- drill into per-row scores
- set a CI gate on aggregate metrics (e.g. block deploys if `psce_field_accuracy_mean` < 0.85 or `groundedness_score` < 4.0)

## Tying evals to the 95% MVP gate

The pipeline's `accuracy_gate` SWITCH (in `workflows/risk_pipeline.json`) uses **runtime** SME accuracy. The Foundry evals are the **offline** complement:

```
Foundry evals (offline, dataset-based)   → "Is my agent good enough to deploy?"
Conductor accuracy_gate (online, per-run) → "Did this batch hit 95% in production?"
```

A typical promotion flow: improve the prompt → run both Foundry evals → if `psce_field_accuracy_mean ≥ 0.90` and `qc_decision_match_mean ≥ 0.95`, deploy the new agent prompt; otherwise iterate.

## Swap the stub target for a real Foundry agent

The two runners currently call local stubs in `risk_builder_target` / `qc_target` so the harness runs offline. To eval the **real** deployed Foundry agent, replace those functions with a call to the Foundry Agent Service SDK (`azure-ai-projects`'s `agents.create_thread_and_run`) and return the agent's final assistant message in the `response` field. Everything else (evaluators, dataset, gating, portal upload) stays the same.
