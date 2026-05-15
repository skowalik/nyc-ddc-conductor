-- NYC DDC Risk Library
-- Two tables matching the customer's V1 → Golden flow.

CREATE TABLE IF NOT EXISTS risk_library_v1 (
    id              SERIAL PRIMARY KEY,
    workflow_id     TEXT,
    project_id      TEXT,
    document_type   TEXT,        -- meeting_minutes | schedule_narrative | change_order | rfi
    source_file     TEXT,
    cause           TEXT,
    effect          TEXT,
    signal          TEXT,
    phase           TEXT,
    risk_class      CHAR(1),     -- 'A' = AI extracted, 'B' = SME extracted
    confidence      NUMERIC(4,3),
    sme_status      TEXT DEFAULT 'pending',  -- pending | approved | edited | rejected
    sme_notes       TEXT,
    created_at      TIMESTAMPTZ DEFAULT now(),
    reviewed_at     TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS risk_library_golden (
    id              SERIAL PRIMARY KEY,
    psce_key        TEXT UNIQUE,    -- dedupe key cause+effect+signal hash
    project_id      TEXT,
    document_type   TEXT,
    cause           TEXT,
    effect          TEXT,
    signal          TEXT,
    phase           TEXT,
    risk_class      CHAR(1),
    qc_score        NUMERIC(4,3),
    occurrence_count INT DEFAULT 1, -- bumped when a similar risk recurs
    first_seen      TIMESTAMPTZ DEFAULT now(),
    last_seen       TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_v1_status ON risk_library_v1(sme_status);
CREATE INDEX IF NOT EXISTS idx_v1_workflow ON risk_library_v1(workflow_id);
CREATE INDEX IF NOT EXISTS idx_golden_phase ON risk_library_golden(phase);
