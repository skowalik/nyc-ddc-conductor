"""Apply risk_library/schema.sql to Postgres using psycopg (no psql CLI required)."""
import os
import sys
import psycopg

dsn = os.environ.get("RISK_PG_DSN")
if not dsn:
    print("RISK_PG_DSN not set", file=sys.stderr)
    sys.exit(1)

schema_path = os.path.join(os.path.dirname(__file__), "..", "risk_library", "schema.sql")
with open(schema_path, "r", encoding="utf-8") as f:
    sql = f.read()

print(f"==> Applying schema from {schema_path}")
with psycopg.connect(dsn, autocommit=True) as conn:
    with conn.cursor() as cur:
        cur.execute(sql)
print("==> Schema applied")
