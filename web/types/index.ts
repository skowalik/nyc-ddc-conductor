// Core domain types for NYC DDC Risk Management System

export type SMEStatus = 'pending' | 'approved' | 'rejected' | 'edited';
export type WorkflowStatus = 'running' | 'awaiting_sme' | 'qc_running' | 'published' | 'failed';
export type Phase = 'Mobilization' | 'Pre-Construction' | 'Construction' | 'Design' | 'Closeout';
export type DocumentType = 'Meeting Minutes' | 'Change Orders' | 'Schedule Narratives' | 'RFI Log' | 'Site Reports';

export interface RiskV1 {
  id: string;
  workflow_id: string;
  project_id: string;
  document_type: DocumentType;
  source_file: string;
  cause: string;
  effect: string;
  signal: string;
  phase: Phase;
  confidence: number;
  sme_status: SMEStatus;
  created_at: string;
  source_text?: string;
}

export interface RiskGolden {
  id: string;
  project_id: string;
  document_type: DocumentType;
  cause: string;
  effect: string;
  signal: string;
  phase: Phase;
  qc_score: number;
  occurrence_count: number;
  first_seen: string;
  last_seen: string;
}

export interface RiskMatch extends RiskGolden {
  match_score: number;
  matched_keywords?: string[];
}

export interface Workflow {
  workflow_id: string;
  project_id: string;
  status: WorkflowStatus;
  started_at: string;
  completed_at?: string;
  accuracy?: number;
}

export interface PhaseStats {
  phase: Phase;
  count: number;
}

export interface DocTypeStats {
  type: DocumentType;
  count: number;
}

export interface Stats {
  total_v1: number;
  total_golden: number;
  pending_review: number;
  avg_accuracy: number;
  by_phase: PhaseStats[];
  by_doctype: DocTypeStats[];
  total_projects?: number;
  total_forecasted?: number;
  high_severity_forecasts?: number;
  forecast_by_severity?: { severity: string; count: number }[];
}

export interface IdentifyRequest {
  project_description: string;
  phase?: Phase;
}

export interface IdentifyResponse {
  matches: RiskMatch[];
}

export interface ActionRequest {
  action: 'approve' | 'reject' | 'edit';
  cause?: string;
  effect?: string;
  signal?: string;
  phase?: Phase;
}

// New types for Matching Agent + Forecast flow
export type ProjectStatus = 'planning' | 'matched' | 'in_progress';
export type PMStatus = 'pending' | 'accepted' | 'dismissed' | 'watching';
export type Severity = 'low' | 'medium' | 'high';

export interface Project {
  project_id: string;
  name: string;
  description: string;
  borough: string;
  program: string;
  phase: string;
  estimated_cost: number;
  planned_start: string;
  planned_end: string;
  status: ProjectStatus;
}

export interface ForecastedRisk {
  id: string;
  project_id: string;
  golden_id: string;
  match_score: number;
  probability: number;
  severity: Severity;
  rationale: string;
  cause: string;
  effect: string;
  signal: string;
  phase: string;
  mitigation: string;
  pm_status: PMStatus;
}

export interface RiskTemplate {
  id: string;
  project_id: string;
  version: number;
  generated_at: string;
  summary: string;
  total_risks: number;
  high_severity: number;
  payload: { project: Project; risks: ForecastedRisk[]; generated_at: string };
}

export interface ForecastSummaryRow {
  project_id: string;
  project_name: string;
  program: string;
  phase: string;
  budget_usd: number;
  total_forecasted: number;
  high_severity: number;
  medium_severity: number;
  low_severity: number;
  accepted: number;
  dismissed: number;
  watching: number;
  pending: number;
  avg_match_score: number;
  last_matched_at: string;
}
