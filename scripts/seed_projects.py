"""Seed a handful of sample NYC DDC capital projects so the Matching Agent has something to forecast against."""
import os
import psycopg

DSN = os.environ.get("RISK_PG_DSN", "host=localhost port=5433 dbname=risk_library user=ddc password=ddc")

PROJECTS = [
    ("DDC-2026-LIB-014", "Queens Public Library - Elmhurst Renovation",
     "Full interior renovation of a 1980s Queens library branch. Replacement glazing storefront, HVAC modernization, asbestos abatement in basement mechanical room, new structural steel mezzanine, Site Safety Plan and FDNY coordination.",
     "Queens", "Library", 38_500_000, "2026-07-01", "2028-04-30", "Pre-Construction"),
    ("DDC-2026-SCH-022", "PS-118 Brooklyn School Modernization",
     "K-5 school modernization in Brooklyn. New HVAC, fire-rated glazing, structural steel reinforcement, exterior facade repairs, partial roof replacement.",
     "Brooklyn", "School", 52_000_000, "2026-09-01", "2028-12-15", "Submittals"),
    ("DDC-2026-BR-007", "Bronx Pedestrian Bridge Rehabilitation",
     "Rehabilitation of a 1960s pedestrian bridge over the Bronx River. Structural steel deck replacement, painting, lighting, and ADA-compliant ramps.",
     "Bronx", "Bridge", 14_750_000, "2026-08-15", "2027-11-30", "Construction"),
    ("DDC-2026-FIRE-003", "Engine 211 Firehouse Replacement",
     "Replacement firehouse in Manhattan. New construction with apparatus bay, FDNY coordination, Site Safety Plan, structural steel superstructure, HVAC and life-safety systems.",
     "Manhattan", "Public Safety", 47_200_000, "2026-10-01", "2029-03-31", "Pre-Construction"),
    ("DDC-2026-PARK-019", "Staten Island Greenway Plaza",
     "New plaza and greenway segment with site furnishings, lighting, drainage, planting, and minor structures. No abatement expected.",
     "Staten Island", "Park", 8_900_000, "2026-06-01", "2027-08-31", "Mobilization"),
]


def main():
    with psycopg.connect(DSN, autocommit=True) as conn, conn.cursor() as cur:
        for pid, name, desc, boro, prog, cost, start, end, phase in PROJECTS:
            cur.execute(
                """INSERT INTO projects
                     (project_id, name, description, borough, program, estimated_cost,
                      planned_start, planned_end, phase, status)
                   VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,'planning')
                   ON CONFLICT (project_id) DO NOTHING""",
                (pid, name, desc, boro, prog, cost, start, end, phase),
            )
    print(f"Seeded {len(PROJECTS)} sample DDC projects.")


if __name__ == "__main__":
    main()
