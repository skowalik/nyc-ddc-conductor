"""Microsoft Foundry — agent evals for the QC Agent.

Evaluates the QC Agent's ability to:
  - correctly classify a candidate PSCE as duplicate / refinement / new / reject
  - produce an accuracy score consistent with the ground-truth range

Uses azure-ai-evaluation with a custom `QCDecisionEvaluator` plus the
built-in `RelevanceEvaluator` (does the candidate match the golden neighbors?).
"""
from __future__ import annotations

import json
import os
from pathlib import Path

from azure.ai.evaluation import evaluate, RelevanceEvaluator

EVAL_FILE = Path(__file__).resolve().parent.parent / "datasets" / "qc_agent_eval.jsonl"

MODEL_CFG = {
    "azure_endpoint": os.environ["AZURE_OPENAI_ENDPOINT"],
    "api_key": os.environ["AZURE_OPENAI_API_KEY"],
    "azure_deployment": os.environ.get("AZURE_OPENAI_DEPLOYMENT", "gpt-4o"),
    "api_version": os.environ.get("AZURE_OPENAI_API_VERSION", "2024-08-01-preview"),
}

PROJECT_SCOPE = os.environ.get("AZURE_AI_PROJECT")


# ---------- target: the QC Agent ----------
def qc_target(candidate: dict, golden_neighbors: list[dict] | None = None, **kwargs):
    """In production this calls the QC Agent in Foundry. Stub for offline runs."""
    golden_neighbors = golden_neighbors or []
    cause = (candidate.get("cause") or "").lower()
    if not cause or len(cause) < 10:
        decision, accuracy = "reject", 0.2
    elif not golden_neighbors:
        decision, accuracy = "new", 0.88
    else:
        gn = golden_neighbors[0]
        if cause.strip() == gn["cause"].lower().strip():
            decision, accuracy = "duplicate", 0.98
        else:
            decision, accuracy = "refinement", 0.92
    return {
        "response": json.dumps({"decision": decision, "accuracy": accuracy}),
        "query": json.dumps({"candidate": candidate, "neighbors": golden_neighbors}),
        "context": json.dumps(golden_neighbors),
    }


# ---------- custom evaluator ----------
class QCDecisionEvaluator:
    def __call__(self, *, response: str, ground_truth: str | None = None, **kwargs):
        try:
            out = json.loads(response)
        except Exception:
            return {"qc_decision_match": 0.0, "qc_accuracy_in_range": 0.0}
        gt = json.loads(ground_truth) if isinstance(ground_truth, str) else ground_truth
        decision_match = 1.0 if out.get("decision") == gt.get("decision") else 0.0
        acc = out.get("accuracy", 0.0)
        in_range = 1.0
        if "min_accuracy" in gt and acc < gt["min_accuracy"]:
            in_range = 0.0
        if "max_accuracy" in gt and acc > gt["max_accuracy"]:
            in_range = 0.0
        return {
            "qc_decision_match": decision_match,
            "qc_accuracy_in_range": in_range,
            "qc_composite": round(0.7 * decision_match + 0.3 * in_range, 3),
        }


def main():
    evaluators = {
        "qc": QCDecisionEvaluator(),
        "relevance": RelevanceEvaluator(model_config=MODEL_CFG),
    }
    result = evaluate(
        data=str(EVAL_FILE),
        target=qc_target,
        evaluators=evaluators,
        evaluator_config={
            "qc": {"column_mapping": {
                "response": "${target.response}",
                "ground_truth": "${data.ground_truth}",
            }},
            "relevance": {"column_mapping": {
                "response": "${target.response}",
                "query": "${target.query}",
                "context": "${target.context}",
            }},
        },
        azure_ai_project=PROJECT_SCOPE,
        output_path="evals/results/qc_agent_results.json",
    )
    print(json.dumps(result.get("metrics", {}), indent=2))
    print("\nFoundry studio URL:", result.get("studio_url", "(local run)"))


if __name__ == "__main__":
    main()
