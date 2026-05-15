"""Seed the Golden risk library with the 7 PSCEs from the NYC DDC pilot Excel."""
import hashlib, os
import psycopg

DSN = os.environ.get("RISK_PG_DSN", "host=localhost port=5433 dbname=risk_library user=ddc password=ddc")

# These rows match the customer's 'Sample - Class A' worksheet verbatim.
SEED = [
    ("Meeting Minutes", "Delay in receiving approved Schedule A from Queens DOB due to expediter processing time",
     "Delay in addressing FDNY comments and approvals", "Expediter says it will take a few months to process",
     "Pre-Construction"),
    ("Meeting Minutes", "Structural steel unit pricing cannot be finalized until finishes are removed",
     "Possible cost increase for structural steel", "Team noted extras may occur for steel once existing finishes are removed",
     "Demolition"),
    ("Meeting Minutes", "Solution depends on slope confirmation; worst condition may require a pump",
     "Increased fee proposal and scope of work", "Solution for worst condition (pump) to be confirmed during construction",
     "Construction"),
    ("Meeting Minutes", "Delay in HVAC submittals due to price increases from last year",
     "Potential cost increase and delay in HVAC installation", "Push for HVAC submittals noted due to rising prices",
     "Submittals"),
    ("Meeting Minutes", "Superstructure tested positive for ACM (asbestos-containing material)",
     "Additional abatement, schedule and cost impact", "EWH notified DDC of schedule and cost impact upon testing positive for ACM",
     "Abatement"),
    ("Meeting Minutes", "Delay in graphic inner layer sample for glazing",
     "Delay in glazing mockup and installation", "NCC to check status; waiting on response from Checker Glass",
     "Submittals"),
    ("Schedule Narrative", "Delayed approval of Site Safety Plan",
     "Delayed start of mobilization", "Site Safety Plan resubmittal requests, open status in updates; Notices to Proceed issued without approved SSP",
     "Mobilization"),
]


def key(cause, effect, signal):
    return hashlib.sha1(f"{cause.lower()}|{effect.lower()}|{signal.lower()}".encode()).hexdigest()


def main():
    with psycopg.connect(DSN, autocommit=True) as conn, conn.cursor() as cur:
        for doctype, cause, effect, signal, phase in SEED:
            cur.execute(
                """INSERT INTO risk_library_golden
                   (psce_key, project_id, document_type, cause, effect, signal, phase, risk_class, qc_score)
                   VALUES (%s, 'PILOT-CLASS-A', %s, %s, %s, %s, %s, 'A', 1.0)
                   ON CONFLICT (psce_key) DO NOTHING""",
                (key(cause, effect, signal), doctype, cause, effect, signal, phase),
            )
    print(f"Seeded {len(SEED)} Golden PSCEs.")


if __name__ == "__main__":
    main()
