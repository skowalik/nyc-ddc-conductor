"""Prompts used by the Risk Building Agent.

The Class A PSCE prompt is taken verbatim from the NYC DDC pilot
'Pilot Class AB Causes and Effects' workbook so the demo behaves the
same way the customer's pilot does.
"""

CLASS_A_PSCE_SYSTEM = (
    "You are an AI assistant that helps determine the causes of events on construction projects."
)

CLASS_A_PSCE_USER = """For each of the following documents, determine the root cause and effect
for any delays or cost increase. When determining root cause, include any signals
that may be observed early on in the project timeline that could be used to predict
the delay, but do not construct a signal where there are none. Return the result as
JSON with fields: project_id, document_type, cause, effect, signal, phase.

Document:
---
{document_text}
---
"""

QC_AGENT_PROMPT = """You are the QC Agent for the NYC DDC Risk Library. For each
candidate PSCE row, decide whether it is:
  - a duplicate of an existing Golden row (return its id)
  - a refinement of an existing Golden row (return its id and a merge note)
  - a brand new PSCE worth promoting
Also assign an overall accuracy score 0.0–1.0 reflecting how confident you are
that the cause/effect/signal triple is correctly extracted and worth promoting.
"""
