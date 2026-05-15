"""Microsoft Foundry — agent evals for the Risk Building Agent.

Uses azure-ai-evaluation to run two evaluators:
  1. PSCEFieldAccuracy — custom evaluator that scores per-field
     overlap (cause / effect / signal / phase) between agent output
     and ground truth (or correctly returns 'no_risk').
  2. Built-in `GroundednessEvaluator` — ensures the agent's PSCE is
     grounded in the source document text (not hallucinated).

Runs locally with `python evals/runners/run_risk_builder_eval.py`
and also uploads to your Foundry project so you can compare runs in
the Foundry portal (https://ai.azure.com → Evaluation).

Required env vars (set up in `.env` or the shell):
  AZURE_OPENAI_ENDPOINT   = https://<your-foundry>.openai.azure.com/
  AZURE_OPENAI_API_KEY    = ...
  AZURE_OPENAI_DEPLOYMENT = gpt-4o   (or your deployment name)
  AZURE_AI_PROJECT        = subscriptions/<sub>/resourceGroups/<rg>/providers/Microsoft.MachineLearningServices/workspaces/<project>
"""
from __future__ import annotations

import json
import os
import re
from pathlib import Path

# pip install azure-ai-evaluation azure-identity python-dotenv
from azure.ai.evaluation import (
    evaluate,
    GroundednessEvaluator,
    SimilarityEvaluator,
)

EVAL_FILE = Path(__file__).resolve().parent.parent / "datasets" / "risk_builder_eval.jsonl"

MODEL_CFG = {
    "azure_endpoint": os.environ["AZURE_OPENAI_ENDPOINT"],
    "api_key": os.environ["AZURE_OPENAI_API_KEY"],
    "azure_deployment": os.environ.get("AZURE_OPENAI_DEPLOYMENT", "gpt-4o"),
    "api_version": os.environ.get("AZURE_OPENAI_API_VERSION", "2024-08-01-preview"),
}

PROJECT_SCOPE = os.environ.get("AZURE_AI_PROJECT")


# ---------- target: the Risk Building Agent ----------
# Replace this with a call to your deployed Foundry agent. For the demo
# we re-use the local heuristic so the eval harness runs offline.
from workers.risk_builder_agent import _extract_psces  # type: ignore


def risk_builder_target(input: str, **kwargs):
    rows = _extract_psces(input, project_id="EVAL", doc_type=kwargs.get("document_type", "meeting_minutes"),
                          source_file="eval.txt")
    if not rows:
        return {"response": json.dumps({"psce": None}), "context": input}
    r = rows[0]
    return {
        "response": json.dumps({
            "cause": r["cause"], "effect": r["effect"],
            "signal": r["signal"], "phase": r["phase"],
        }),
        "context": input,
    }


# ---------- custom evaluator ----------
def _tok(s: str) -> set[str]:
    return {w for w in re.findall(r"[a-zA-Z][a-zA-Z\-]{3,}", (s or "").lower())}


class PSCEFieldAccuracy:
    """Per-field token-overlap score 0..1. Penalizes hallucination on negatives."""

    def __call__(self, *, response: str, ground_truth: str | None = None, **kwargs):
        try:
            out = json.loads(response)
        except Exception:
            return {"psce_field_accuracy": 0.0, "reason": "invalid_json"}
        gt = json.loads(ground_truth) if isinstance(ground_truth, str) else ground_truth
        # Negative control: ground truth is None → agent should also return None
        if gt is None:
            return {"psce_field_accuracy": 1.0 if (not out or out.get("psce") is None) else 0.0,
                    "reason": "negative_control"}
        if not out or out.get("psce") is None:
            return {"psce_field_accuracy": 0.0, "reason": "missed_psce"}
        fields = ("cause", "effect", "signal", "phase")
        per = {}
        for f in fields:
            g = _tok(gt.get(f, ""))
            p = _tok(out.get(f, ""))
            per[f] = round(len(g & p) / max(len(g), 1), 3)
        per["psce_field_accuracy"] = round(sum(per.values()) / len(fields), 3)
        return per


def main():
    evaluators = {
        "field_accuracy": PSCEFieldAccuracy(),
        # similarity is built-in and uses the model to grade semantic match
        "similarity": SimilarityEvaluator(model_config=MODEL_CFG),
        # groundedness checks that response is supported by the source text
        "groundedness": GroundednessEvaluator(model_config=MODEL_CFG),
    }

    result = evaluate(
        data=str(EVAL_FILE),
        target=risk_builder_target,
        evaluators=evaluators,
        evaluator_config={
            "similarity": {
                "column_mapping": {
                    "response": "${target.response}",
                    "ground_truth": "${data.ground_truth}",
                    "query": "${data.input}",
                }
            },
            "groundedness": {
                "column_mapping": {
                    "response": "${target.response}",
                    "context": "${target.context}",
                    "query": "${data.input}",
                }
            },
            "field_accuracy": {
                "column_mapping": {
                    "response": "${target.response}",
                    "ground_truth": "${data.ground_truth}",
                }
            },
        },
        azure_ai_project=PROJECT_SCOPE,  # uploads run to Foundry; omit for local-only
        output_path="evals/results/risk_builder_results.json",
    )
    print("Aggregated metrics:")
    print(json.dumps(result.get("metrics", {}), indent=2))
    print("\nFoundry studio URL:", result.get("studio_url", "(local run)"))


if __name__ == "__main__":
    main()
