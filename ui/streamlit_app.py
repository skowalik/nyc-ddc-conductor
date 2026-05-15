"""SME review + Golden library browser."""
import os
import pandas as pd
import psycopg
import streamlit as st

DSN = os.environ.get("RISK_PG_DSN", "host=localhost port=5433 dbname=risk_library user=ddc password=ddc")
st.set_page_config(page_title="NYC DDC Risk Library", layout="wide")
st.title("NYC DDC — Risk Library")

tab1, tab2, tab3 = st.tabs(["SME Review (V1)", "Golden Library", "Identify Project Risks"])


def get_conn():
    return psycopg.connect(DSN, autocommit=True)


with tab1:
    st.caption("Pending PSCE rows extracted by the Risk Building Agent. Approve, edit, or reject; QC Agent will score and the pipeline will publish to Golden when accuracy ≥ 95%.")
    with get_conn() as conn:
        df = pd.read_sql(
            "SELECT id, workflow_id, project_id, document_type, cause, effect, signal, phase, confidence, sme_status FROM risk_library_v1 ORDER BY created_at DESC LIMIT 100",
            conn,
        )
    if df.empty:
        st.info("No V1 rows yet. Trigger a pipeline run with `python scripts/trigger_pipeline.py`.")
    else:
        for _, row in df.iterrows():
            with st.expander(f"[{row.document_type}] {row.signal} — *{row.sme_status}*"):
                c1, c2, c3 = st.columns(3)
                cause = c1.text_area("Cause", row.cause, key=f"c{row.id}")
                effect = c2.text_area("Effect", row.effect, key=f"e{row.id}")
                signal = c3.text_area("Signal", row.signal, key=f"s{row.id}")
                phase = st.text_input("Phase", row.phase or "", key=f"p{row.id}")
                b1, b2, b3 = st.columns(3)
                if b1.button("Approve", key=f"a{row.id}"):
                    with get_conn() as c, c.cursor() as cur:
                        cur.execute("UPDATE risk_library_v1 SET sme_status='approved', reviewed_at=now() WHERE id=%s", (row.id,))
                    st.rerun()
                if b2.button("Save edits", key=f"ed{row.id}"):
                    with get_conn() as c, c.cursor() as cur:
                        cur.execute(
                            "UPDATE risk_library_v1 SET cause=%s, effect=%s, signal=%s, phase=%s, sme_status='edited', reviewed_at=now() WHERE id=%s",
                            (cause, effect, signal, phase, row.id),
                        )
                    st.rerun()
                if b3.button("Reject", key=f"r{row.id}"):
                    with get_conn() as c, c.cursor() as cur:
                        cur.execute("UPDATE risk_library_v1 SET sme_status='rejected', reviewed_at=now() WHERE id=%s", (row.id,))
                    st.rerun()
        st.caption("When you're done reviewing, complete the HUMAN task in the Conductor UI (http://localhost:5001) to let QC run.")

with tab2:
    st.caption("Golden risks — promoted after QC accuracy ≥ 95% gate.")
    with get_conn() as conn:
        gdf = pd.read_sql(
            "SELECT project_id, document_type, phase, cause, effect, signal, qc_score, occurrence_count, last_seen FROM risk_library_golden ORDER BY occurrence_count DESC, last_seen DESC",
            conn,
        )
    st.dataframe(gdf, use_container_width=True, hide_index=True)

with tab3:
    st.caption("Inform risk *before* project start — match a new project description against Golden PSCEs.")
    desc = st.text_area("Describe the new project", "Reconstruction of a Queens public library, structural steel superstructure, replacement glazing, HVAC modernization, asbestos abatement in basement.")
    phase = st.selectbox("Phase filter (optional)", ["", "Pre-Construction", "Mobilization", "Demolition", "Abatement", "Submittals", "Construction"])
    if st.button("Find relevant risks"):
        import re
        STOP = {"the","a","an","and","or","of","to","for","with","in","on","at","is","this","that","be","by"}
        kws = {w for w in re.findall(r"[a-zA-Z][a-zA-Z\-]{3,}", desc.lower()) if w not in STOP}
        with get_conn() as conn:
            q = "SELECT project_id, document_type, cause, effect, signal, phase, qc_score, occurrence_count FROM risk_library_golden"
            if phase:
                q += " WHERE phase=%s"
                df2 = pd.read_sql(q, conn, params=(phase,))
            else:
                df2 = pd.read_sql(q, conn)
        if df2.empty:
            st.info("Golden library is empty. Run `python scripts/seed_golden.py` first.")
        else:
            def score(r):
                t = f"{r.cause} {r.effect} {r.signal}".lower()
                t_kws = {w for w in re.findall(r"[a-zA-Z][a-zA-Z\-]{3,}", t) if w not in STOP}
                return len(kws & t_kws)
            df2["match_score"] = df2.apply(score, axis=1)
            df2 = df2[df2.match_score > 0].sort_values(["match_score", "occurrence_count"], ascending=False)
            st.dataframe(df2, use_container_width=True, hide_index=True)
