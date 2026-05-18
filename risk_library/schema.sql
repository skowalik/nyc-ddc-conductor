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

-- ---------------------------------------------------------------------------
-- Forecasting side: new (incoming) projects, matched against the Golden library
-- to produce a Forecasted Risk Library and downloadable Risk Templates for PMs.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS projects (
    project_id       TEXT PRIMARY KEY,
    name             TEXT NOT NULL,
    description      TEXT,
    borough          TEXT,
    program          TEXT,          -- Library / School / Sewer / Bridge / Park / etc.
    estimated_cost   NUMERIC(14,2),
    planned_start    DATE,
    planned_end      DATE,
    phase            TEXT,          -- current/expected phase
    status           TEXT DEFAULT 'planning',  -- planning | matched | active | closed
    created_at       TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS forecasted_risks (
    id               SERIAL PRIMARY KEY,
    project_id       TEXT NOT NULL REFERENCES projects(project_id) ON DELETE CASCADE,
    golden_id        INT  REFERENCES risk_library_golden(id) ON DELETE SET NULL,
    match_score      NUMERIC(5,2),       -- 0..100
    probability      NUMERIC(4,3),       -- 0..1, derived likelihood for this project
    severity         TEXT,                -- low | medium | high | critical
    rationale        TEXT,                -- why the matching agent picked this
    cause            TEXT,
    effect           TEXT,
    signal           TEXT,
    phase            TEXT,
    mitigation       TEXT,
    pm_status        TEXT DEFAULT 'pending',  -- pending | accepted | dismissed | watching
    created_at       TIMESTAMPTZ DEFAULT now(),
    UNIQUE (project_id, golden_id)
);

CREATE TABLE IF NOT EXISTS risk_templates (
    id               SERIAL PRIMARY KEY,
    project_id       TEXT NOT NULL REFERENCES projects(project_id) ON DELETE CASCADE,
    version          INT  NOT NULL DEFAULT 1,
    generated_at     TIMESTAMPTZ DEFAULT now(),
    summary          TEXT,
    total_risks      INT,
    high_severity    INT,
    payload          JSONB,            -- full template doc for export
    UNIQUE (project_id, version)
);

CREATE INDEX IF NOT EXISTS idx_forecast_project ON forecasted_risks(project_id);
CREATE INDEX IF NOT EXISTS idx_forecast_severity ON forecasted_risks(severity);

-- Materialized view: consumer/PM dashboard aggregate
-- (maps to "Azure SQL DB (MV)" in customer architecture)
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_forecast_summary AS
SELECT
    p.project_id,
    p.name AS project_name,
    p.program,
    p.phase,
    p.estimated_cost AS budget_usd,
    COUNT(f.id)                                              AS total_forecasted,
    COUNT(*) FILTER (WHERE f.severity = 'high')              AS high_severity,
    COUNT(*) FILTER (WHERE f.severity = 'medium')            AS medium_severity,
    COUNT(*) FILTER (WHERE f.severity = 'low')               AS low_severity,
    COUNT(*) FILTER (WHERE f.pm_status = 'accepted')         AS accepted,
    COUNT(*) FILTER (WHERE f.pm_status = 'dismissed')        AS dismissed,
    COUNT(*) FILTER (WHERE f.pm_status = 'watching')         AS watching,
    COUNT(*) FILTER (WHERE f.pm_status = 'pending')          AS pending,
    AVG(f.match_score)                                       AS avg_match_score,
    MAX(f.created_at)                                        AS last_matched_at
FROM projects p
LEFT JOIN forecasted_risks f ON f.project_id = p.project_id
GROUP BY p.project_id, p.name, p.program, p.phase, p.estimated_cost;

CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_forecast_summary_pid
    ON mv_forecast_summary(project_id);
