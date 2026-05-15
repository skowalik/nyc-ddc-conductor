"""Shared helpers: Postgres connection + Conductor client config."""
import os
import psycopg

CONDUCTOR_URL = os.environ.get("CONDUCTOR_URL", "http://localhost:8080/api")
PG_DSN = os.environ.get(
    "RISK_PG_DSN",
    "host=localhost port=5433 dbname=risk_library user=ddc password=ddc",
)

def pg():
    return psycopg.connect(PG_DSN, autocommit=True)
