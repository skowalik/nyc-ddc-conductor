import type {
  RiskV1,
  RiskGolden,
  RiskMatch,
  Workflow,
  Stats,
  IdentifyRequest,
  IdentifyResponse,
  ActionRequest,
  Project,
  ForecastedRisk,
  RiskTemplate,
  ForecastSummaryRow,
} from '@/types';

// Mock data storage
// eslint-disable-next-line prefer-const
let mockRisksV1: RiskV1[] = [
  {
    id: 'v1-001',
    workflow_id: 'wf-001',
    project_id: 'QN-2024-089',
    document_type: 'Meeting Minutes',
    source_file: 'OAC_Meeting_Week6_Queens_School.pdf',
    cause: 'Contractor submitted Schedule A 47 days after NTP',
    effect: 'Critical path activities cannot begin, project delay of 8-12 weeks projected',
    signal: 'Schedule A not approved as of week 6 OAC meeting',
    phase: 'Mobilization',
    confidence: 0.92,
    sme_status: 'pending',
    created_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    source_text: 'Per CM report dated 3/15: Schedule A submission received 47 days post-NTP. DDC review underway. Critical path work including demolition and sitework cannot proceed until approval. GC estimates 8-12 week impact to substantial completion.',
  },
  {
    id: 'v1-002',
    workflow_id: 'wf-001',
    project_id: 'BK-2024-047',
    document_type: 'Change Orders',
    source_file: 'PCO_047_Structural_Steel_Escalation.pdf',
    cause: 'Structural steel unit prices escalated 23% since bid award due to tariff actions',
    effect: 'Change order request anticipated at $2.1M above contract value',
    signal: 'CM flagged in Cost Control Report dated March 2024',
    phase: 'Construction',
    confidence: 0.89,
    sme_status: 'pending',
    created_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    source_text: 'Steel supplier pricing increased 23% over bid. PCO-047 anticipated for $2.1M. Tariff Section 232 actions cited as cause. Awaiting DDC review.',
  },
  {
    id: 'v1-003',
    workflow_id: 'wf-002',
    project_id: 'MN-2024-112',
    document_type: 'RFI Log',
    source_file: 'RFI_047_Sump_Pump_Slope_Discrepancy.pdf',
    cause: 'As-built drawings show sump pump installed at 0.5% slope vs. 2% required by spec',
    effect: 'Drainage failure, pooling, potential structural moisture damage',
    signal: 'RFI #47 submitted by GC, no response after 21 days',
    phase: 'Construction',
    confidence: 0.94,
    sme_status: 'pending',
    created_at: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
    source_text: 'RFI 047: Field inspection reveals sump pump slope at 0.5%, spec calls for 2% minimum. Standing water observed. GC requests design clarification. 21 days outstanding.',
  },
  {
    id: 'v1-004',
    workflow_id: 'wf-001',
    project_id: 'QN-2024-089',
    document_type: 'Meeting Minutes',
    source_file: 'Submittal_Log_HVAC_Week12.pdf',
    cause: 'HVAC equipment submittals rejected twice for non-conformance with DDC spec Section 15700',
    effect: '14-week procurement lead time restarts, pushing mechanical completion to Q4',
    signal: 'Submittal log shows 2 rejections, re-submittal pending',
    phase: 'Construction',
    confidence: 0.87,
    sme_status: 'pending',
    created_at: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString(),
    source_text: 'Submittal #SS-127 rejected 2nd time. Non-conformance with Spec 15700 energy efficiency requirements. Manufacturer must re-certify. 14-week lead time resets.',
  },
  {
    id: 'v1-005',
    workflow_id: 'wf-005',
    project_id: 'SI-2024-015',
    document_type: 'Site Reports',
    source_file: 'ACM_Survey_Supplemental_Report.pdf',
    cause: 'ACM survey identified asbestos-containing floor tiles in Rooms 201-215 not included in abatement scope',
    effect: 'Stop-work order likely, $450K-$800K remediation cost, 6-10 week schedule impact',
    signal: 'DEP notification filed, abatement contractor mobilizing',
    phase: 'Pre-Construction',
    confidence: 0.96,
    sme_status: 'pending',
    created_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    source_text: 'Supplemental ACM survey (Phase II) identified 9x9 VAT in 15 rooms on 2nd floor. Original scope did not include. DEP notified. Stop-work anticipated. Abatement cost estimate $450K-$800K.',
  },
  {
    id: 'v1-006',
    workflow_id: 'wf-001',
    project_id: 'BK-2024-047',
    document_type: 'Meeting Minutes',
    source_file: 'Design_Review_Glazing_Submittal.pdf',
    cause: 'Glazing manufacturer cannot produce custom graphic interlayer pattern per DDC design intent',
    effect: 'Value-engineering substitution required, design revision through DDC approval process',
    signal: 'Submittal rejected; GC proposing alternate manufacturer',
    phase: 'Design',
    confidence: 0.85,
    sme_status: 'pending',
    created_at: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString(),
    source_text: 'Glazing submittal SS-089 rejected. Manufacturer unable to produce interlayer graphic per design docs. Alternate manufacturer proposed. Requires design team review and DDC approval.',
  },
  {
    id: 'v1-007',
    workflow_id: 'wf-006',
    project_id: 'BK-2024-022',
    document_type: 'Site Reports',
    source_file: 'CM_Weekly_Report_Week3.pdf',
    cause: 'Site Safety Plan not submitted 30 days prior to mobilization per Local Law 196',
    effect: 'DOB stop-work order risk, $25K/day penalties, insurance coverage gap',
    signal: 'SSP checklist incomplete per CM weekly report',
    phase: 'Mobilization',
    confidence: 0.91,
    sme_status: 'pending',
    created_at: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    source_text: 'SSP not submitted as of NTP+3 days. LL196 requires 30-day advance submission. DOB may issue stop-work. Daily penalties $25K. Insurance may not cover work without approved SSP.',
  },
  {
    id: 'v1-008',
    workflow_id: 'wf-005',
    project_id: 'SI-2024-015',
    document_type: 'Change Orders',
    source_file: 'PCO_022_Electrical_Service_Upgrade.pdf',
    cause: 'Existing electrical service rated at 800A, design requires 1200A for HVAC and fire pump',
    effect: 'Con Edison service upgrade required, $380K cost, 16-week utility coordination delay',
    signal: 'Electrical engineer identified deficiency during shop drawing review',
    phase: 'Pre-Construction',
    confidence: 0.93,
    sme_status: 'approved',
    created_at: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'v1-009',
    workflow_id: 'wf-005',
    project_id: 'MN-2024-112',
    document_type: 'Meeting Minutes',
    source_file: 'Coordination_Meeting_MEP_Clash.pdf',
    cause: 'BIM coordination reveals ductwork conflicts with structural beam locations in Grid B-D',
    effect: 'Redesign of HVAC distribution required, 4-week design delay, potential cost impact',
    signal: 'Clash detection report shows 37 hard clashes in mechanical zone',
    phase: 'Design',
    confidence: 0.88,
    sme_status: 'approved',
    created_at: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'v1-010',
    workflow_id: 'wf-001',
    project_id: 'BK-2024-047',
    document_type: 'RFI Log',
    source_file: 'RFI_089_Soil_Contamination_Discovery.pdf',
    cause: 'Phase II ESA identifies petroleum contamination exceeding NYSDEC cleanup objectives',
    effect: 'NYSDEC oversight required, remediation cost $250K-$500K, 8-12 week delay',
    signal: 'Soil vapor readings >1000 ppm during test pit excavation',
    phase: 'Pre-Construction',
    confidence: 0.95,
    sme_status: 'approved',
    created_at: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'v1-011',
    workflow_id: 'wf-002',
    project_id: 'QN-2024-089',
    document_type: 'Schedule Narratives',
    source_file: 'Schedule_Update_Month3.pdf',
    cause: 'Precast concrete supplier bankruptcy filing, only 40% of panels delivered',
    effect: 'Critical path delayed 10-14 weeks pending alternate supplier procurement',
    signal: 'Supplier filed Chapter 11, GC notified DDC via emergency email',
    phase: 'Construction',
    confidence: 0.97,
    sme_status: 'approved',
    created_at: new Date(Date.now() - 9 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'v1-012',
    workflow_id: 'wf-001',
    project_id: 'BX-2024-031',
    document_type: 'Meeting Minutes',
    source_file: 'Fire_Marshal_Inspection_Deficiencies.pdf',
    cause: 'Fire Marshal inspection identifies non-compliant egress door hardware on 8 locations',
    effect: 'Certificate of Occupancy delayed, $45K hardware replacement, 3-week procurement',
    signal: 'Fire Marshal issued deficiency notice requiring correction before CO',
    phase: 'Closeout',
    confidence: 0.86,
    sme_status: 'rejected',
    created_at: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'v1-013',
    workflow_id: 'wf-001',
    project_id: 'MN-2024-112',
    document_type: 'Change Orders',
    source_file: 'CCO_018_Unforeseen_Conditions.pdf',
    cause: 'Abandoned NYC Transit utility tunnel discovered during excavation, not shown on drawings',
    effect: 'MTA coordination required, structural shoring design, $1.2M cost, 12-week delay',
    signal: 'GC stopped excavation per safety protocol, submitted photographic evidence',
    phase: 'Construction',
    confidence: 0.94,
    sme_status: 'rejected',
    created_at: new Date(Date.now() - 11 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'v1-014',
    workflow_id: 'wf-002',
    project_id: 'QN-2024-089',
    document_type: 'Site Reports',
    source_file: 'DOB_Notice_Facade_Safety.pdf',
    cause: 'DOB issued façade safety notice requiring FISP inspection before continuing work above 6 stories',
    effect: 'Work stoppage on floors 7-12, FISP engineer mobilization, 4-6 week delay',
    signal: 'DOB stop-work notice posted, FISP inspection ordered',
    phase: 'Construction',
    confidence: 0.92,
    sme_status: 'pending',
    created_at: new Date(Date.now() - 13 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'v1-015',
    workflow_id: 'wf-005',
    project_id: 'BK-2024-047',
    document_type: 'Meeting Minutes',
    source_file: 'Commissioning_Agent_Report_Week8.pdf',
    cause: 'Commissioning agent identifies BMS programming errors affecting 18 AHU sequences',
    effect: 'Re-programming required, commissioning schedule extended 6 weeks, delayed TCO',
    signal: 'Cx functional testing failure rate 67%, deficiency log issued',
    phase: 'Closeout',
    confidence: 0.84,
    sme_status: 'pending',
    created_at: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString(),
  },
];

const mockGoldenRisks: RiskGolden[] = [
  {
    id: 'golden-001',
    project_id: 'BK-2023-089',
    document_type: 'Meeting Minutes',
    cause: 'Schedule A submission delayed beyond 30-day NTP requirement',
    effect: 'Critical path work cannot begin, project delay 6-12 weeks',
    signal: 'Schedule A not submitted or approved within compliance window',
    phase: 'Mobilization',
    qc_score: 0.94,
    occurrence_count: 12,
    first_seen: '2022-03-15T10:00:00Z',
    last_seen: '2024-11-20T14:30:00Z',
  },
  {
    id: 'golden-002',
    project_id: 'MN-2023-045',
    document_type: 'Change Orders',
    cause: 'Steel pricing escalation due to tariffs or supply chain disruption',
    effect: 'Substantial change order cost increase, budget overrun risk',
    signal: 'Material cost control reports flag steel pricing increases >15%',
    phase: 'Construction',
    qc_score: 0.91,
    occurrence_count: 8,
    first_seen: '2022-06-10T09:15:00Z',
    last_seen: '2024-10-05T11:00:00Z',
  },
  {
    id: 'golden-003',
    project_id: 'QN-2022-134',
    document_type: 'RFI Log',
    cause: 'As-built conditions do not match design drawings for drainage or slope',
    effect: 'Water pooling, drainage failure, potential structural damage',
    signal: 'Field inspection RFI noting slope discrepancies or standing water',
    phase: 'Construction',
    qc_score: 0.89,
    occurrence_count: 15,
    first_seen: '2021-08-22T13:45:00Z',
    last_seen: '2024-09-12T10:20:00Z',
  },
  {
    id: 'golden-004',
    project_id: 'BX-2023-078',
    document_type: 'Meeting Minutes',
    cause: 'HVAC or equipment submittals rejected multiple times for spec non-conformance',
    effect: 'Procurement lead time resets, mechanical substantial completion delayed',
    signal: 'Submittal log shows 2+ rejections, long-lead equipment affected',
    phase: 'Construction',
    qc_score: 0.87,
    occurrence_count: 11,
    first_seen: '2022-01-18T08:00:00Z',
    last_seen: '2024-12-01T15:45:00Z',
  },
  {
    id: 'golden-005',
    project_id: 'SI-2022-091',
    document_type: 'Site Reports',
    cause: 'Asbestos-containing materials discovered not included in original abatement scope',
    effect: 'Stop-work order, remediation cost $300K-$1M, 4-10 week delay',
    signal: 'Supplemental ACM survey identifies materials, DEP notification filed',
    phase: 'Pre-Construction',
    qc_score: 0.96,
    occurrence_count: 9,
    first_seen: '2021-11-05T12:30:00Z',
    last_seen: '2024-08-14T09:00:00Z',
  },
  {
    id: 'golden-006',
    project_id: 'BK-2023-012',
    document_type: 'Meeting Minutes',
    cause: 'Manufacturer unable to meet custom architectural specification requirements',
    effect: 'Value-engineering substitution, design revision, DDC re-approval cycle',
    signal: 'Submittal rejection, alternate product proposed by GC',
    phase: 'Design',
    qc_score: 0.83,
    occurrence_count: 7,
    first_seen: '2022-04-20T14:00:00Z',
    last_seen: '2024-07-19T16:15:00Z',
  },
  {
    id: 'golden-007',
    project_id: 'QN-2023-056',
    document_type: 'Site Reports',
    cause: 'Site Safety Plan not submitted per Local Law 196 timeline requirements',
    effect: 'DOB stop-work order risk, daily penalties, insurance coverage issues',
    signal: 'SSP checklist incomplete, CM flags non-compliance in weekly report',
    phase: 'Mobilization',
    qc_score: 0.92,
    occurrence_count: 14,
    first_seen: '2022-02-11T07:30:00Z',
    last_seen: '2024-11-08T13:00:00Z',
  },
  {
    id: 'golden-008',
    project_id: 'MN-2022-087',
    document_type: 'Change Orders',
    cause: 'Existing electrical service capacity insufficient for design requirements',
    effect: 'Utility service upgrade, cost $200K-$500K, 12-20 week coordination delay',
    signal: 'Engineer identifies deficiency during shop drawing or load calculation review',
    phase: 'Pre-Construction',
    qc_score: 0.90,
    occurrence_count: 6,
    first_seen: '2021-09-14T11:00:00Z',
    last_seen: '2024-06-22T10:45:00Z',
  },
  {
    id: 'golden-009',
    project_id: 'BK-2022-103',
    document_type: 'Meeting Minutes',
    cause: 'BIM coordination clash detection reveals MEP conflicts with structure',
    effect: 'MEP redesign required, design phase extension, cost impact',
    signal: 'Clash detection report shows hard clashes requiring resolution',
    phase: 'Design',
    qc_score: 0.85,
    occurrence_count: 10,
    first_seen: '2021-07-08T09:30:00Z',
    last_seen: '2024-10-30T14:00:00Z',
  },
  {
    id: 'golden-010',
    project_id: 'BX-2023-041',
    document_type: 'RFI Log',
    cause: 'Soil or groundwater contamination discovered exceeding regulatory thresholds',
    effect: 'Environmental remediation required, regulatory oversight, significant cost and delay',
    signal: 'ESA Phase II or test pit results exceed NYSDEC cleanup objectives',
    phase: 'Pre-Construction',
    qc_score: 0.93,
    occurrence_count: 5,
    first_seen: '2022-05-19T10:15:00Z',
    last_seen: '2024-09-27T12:30:00Z',
  },
];

const mockWorkflows: Workflow[] = [
  {
    workflow_id: 'wf-001',
    project_id: 'BK-2024-047',
    status: 'published',
    started_at: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString(),
    completed_at: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString(),
    accuracy: 0.91,
  },
  {
    workflow_id: 'wf-002',
    project_id: 'MN-2024-112',
    status: 'awaiting_sme',
    started_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    accuracy: undefined,
  },
  {
    workflow_id: 'wf-003',
    project_id: 'QN-2024-089',
    status: 'running',
    started_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    accuracy: undefined,
  },
  {
    workflow_id: 'wf-004',
    project_id: 'BX-2024-031',
    status: 'qc_running',
    started_at: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString(),
    accuracy: undefined,
  },
  {
    workflow_id: 'wf-005',
    project_id: 'SI-2024-015',
    status: 'published',
    started_at: new Date(Date.now() - 18 * 24 * 60 * 60 * 1000).toISOString(),
    completed_at: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000).toISOString(),
    accuracy: 0.88,
  },
  {
    workflow_id: 'wf-006',
    project_id: 'BK-2024-022',
    status: 'failed',
    started_at: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
    completed_at: new Date(Date.now() - 9 * 24 * 60 * 60 * 1000).toISOString(),
    accuracy: undefined,
  },
];

const mockStats: Stats = {
  total_v1: 47,
  total_golden: 134,
  pending_review: 12,
  avg_accuracy: 0.847,
  by_phase: [
    { phase: 'Mobilization', count: 23 },
    { phase: 'Construction', count: 58 },
    { phase: 'Pre-Construction', count: 31 },
    { phase: 'Design', count: 22 },
  ],
  by_doctype: [
    { type: 'Meeting Minutes', count: 67 },
    { type: 'Change Orders', count: 34 },
    { type: 'Schedule Narratives', count: 21 },
    { type: 'RFI Log', count: 12 },
  ],
};

// 5 mock projects
const mockProjects: Project[] = [
  {
    project_id: 'PROJ-QN-2024-LIB',
    name: 'Queens Library Renovation',
    description: 'Major renovation of the Queens Central Library including seismic upgrades, MEP systems replacement, and ADA compliance improvements.',
    borough: 'Queens',
    program: 'Libraries',
    phase: 'Construction',
    estimated_cost: 42000000,
    planned_start: '2024-03-01',
    planned_end: '2026-06-30',
    status: 'matched',
  },
  {
    project_id: 'PROJ-QN-2024-PS118',
    name: 'PS-118 School Modernization',
    description: 'Full modernization of PS-118 including new classrooms, gymnasium, cafeteria, and complete MEP infrastructure.',
    borough: 'Queens',
    program: 'Schools',
    phase: 'Pre-Construction',
    estimated_cost: 68500000,
    planned_start: '2025-01-15',
    planned_end: '2027-09-30',
    status: 'planning',
  },
  {
    project_id: 'PROJ-BX-2024-BRIDGE',
    name: 'Bronx Bridge Rehabilitation',
    description: 'Structural rehabilitation of the Bruckner Expressway pedestrian bridge, including deck replacement, railing upgrades, and drainage improvements.',
    borough: 'Bronx',
    program: 'Infrastructure',
    phase: 'Design',
    estimated_cost: 18750000,
    planned_start: '2024-09-01',
    planned_end: '2026-03-31',
    status: 'matched',
  },
  {
    project_id: 'PROJ-BK-2024-E211',
    name: 'Engine 211 Firehouse Reconstruction',
    description: 'Full reconstruction of FDNY Engine 211 firehouse in Williamsburg, Brooklyn. New apparatus bay, living quarters, and training facilities.',
    borough: 'Brooklyn',
    program: 'Public Safety',
    phase: 'Mobilization',
    estimated_cost: 31200000,
    planned_start: '2024-06-01',
    planned_end: '2026-12-31',
    status: 'in_progress',
  },
  {
    project_id: 'PROJ-SI-2024-GREENWAY',
    name: 'Staten Island Greenway Extension',
    description: 'Extension of the Staten Island Greenway from Snug Harbor to Mariners Harbor, including new trail surface, lighting, and stormwater management.',
    borough: 'Staten Island',
    program: 'Parks',
    phase: 'Pre-Construction',
    estimated_cost: 12800000,
    planned_start: '2025-04-01',
    planned_end: '2026-10-31',
    status: 'planning',
  },
];

const mockForecastedRisks: ForecastedRisk[] = [
  { id: 'fr-001', project_id: 'PROJ-QN-2024-LIB', golden_id: 'golden-004', match_score: 0.91, probability: 0.72, severity: 'high', rationale: 'Library project has extensive MEP scope; HVAC submittal rejections are common in renovation projects with strict energy code requirements.', cause: 'HVAC equipment submittals rejected for non-conformance with DDC Spec 15700 energy efficiency requirements', effect: '14-week procurement lead time resets, mechanical substantial completion pushed to Q4', signal: 'Submittal log shows repeated rejections for long-lead HVAC equipment', phase: 'Construction', mitigation: 'Pre-qualify HVAC manufacturer prior to NTP; conduct pre-submittal meeting with spec author', pm_status: 'accepted' },
  { id: 'fr-002', project_id: 'PROJ-QN-2024-LIB', golden_id: 'golden-005', match_score: 0.87, probability: 0.58, severity: 'high', rationale: 'Older library building with suspected ACM in floor tiles and pipe insulation not captured in original environmental survey.', cause: 'Supplemental ACM survey identifies asbestos-containing materials not in original abatement scope', effect: 'Stop-work order, DEP notification, $450K-$800K remediation, 6-10 week schedule impact', signal: 'DEP notification filed; abatement contractor mobilizing for additional scope', phase: 'Pre-Construction', mitigation: 'Commission Phase II environmental assessment prior to construction start; include contingency allowance', pm_status: 'watching' },
  { id: 'fr-003', project_id: 'PROJ-QN-2024-LIB', golden_id: 'golden-009', match_score: 0.83, probability: 0.64, severity: 'medium', rationale: 'Complex MEP renovation scope in occupied building increases BIM coordination complexity.', cause: 'BIM coordination clash detection reveals MEP conflicts with existing structural elements not shown in as-built drawings', effect: 'MEP redesign required, 4-week design delay, coordination cost impact', signal: 'Clash detection report shows hard clashes in mechanical zone requiring resolution', phase: 'Design', mitigation: 'Conduct laser scan of existing conditions before design completion; add BIM coordination meetings to schedule', pm_status: 'pending' },
  { id: 'fr-004', project_id: 'PROJ-QN-2024-LIB', golden_id: 'golden-008', match_score: 0.79, probability: 0.45, severity: 'medium', rationale: 'Library renovation requires significant electrical service upgrade for new HVAC and technology systems.', cause: 'Existing electrical service rated at 1200A, design requires 2000A for new HVAC, data center, and EV charging', effect: 'Con Edison service upgrade required, $380K-$520K cost, 16-week utility coordination delay', signal: 'Electrical engineer identifies service deficiency during load calculation review', phase: 'Pre-Construction', mitigation: 'Initiate Con Edison coordination during design phase; include utility upgrade in project budget', pm_status: 'pending' },
  { id: 'fr-005', project_id: 'PROJ-QN-2024-LIB', golden_id: 'golden-003', match_score: 0.76, probability: 0.38, severity: 'low', rationale: 'As-built conditions in aging library may not match design drawings for drainage.', cause: 'As-built conditions show sump pump and drainage slopes not matching design drawings', effect: 'Water infiltration, drainage failure, potential damage to book collections', signal: 'Field inspection RFI noting slope discrepancies during rough-in', phase: 'Construction', mitigation: 'Survey all drainage slopes during pre-construction walkthroughs; document deviations before construction', pm_status: 'dismissed' },
  { id: 'fr-006', project_id: 'PROJ-QN-2024-PS118', golden_id: 'golden-001', match_score: 0.94, probability: 0.81, severity: 'high', rationale: 'School projects frequently have Schedule A delays due to multiple approval layers.', cause: 'Contractor delays Schedule A submission beyond 30-day NTP requirement due to subcontractor vetting', effect: 'Critical path activities including demolition and sitework cannot begin; 8-12 week delay projected', signal: 'Schedule A not approved as of NTP+35 days per CM compliance report', phase: 'Mobilization', mitigation: 'Include Schedule A submission as NTP+14 milestone in contract; assign DDC compliance officer at mobilization', pm_status: 'pending' },
  { id: 'fr-007', project_id: 'PROJ-QN-2024-PS118', golden_id: 'golden-007', match_score: 0.92, probability: 0.77, severity: 'high', rationale: 'School sites have strict LL196 requirements for Site Safety Plans.', cause: 'Site Safety Plan not submitted 30 days prior to mobilization per Local Law 196 requirements', effect: 'DOB stop-work order risk, $25K/day penalties, insurance coverage gap', signal: 'SSP checklist incomplete per CM weekly safety compliance report', phase: 'Mobilization', mitigation: 'Mandate SSP submission at NTP+7; engage site safety manager during design phase', pm_status: 'pending' },
  { id: 'fr-008', project_id: 'PROJ-QN-2024-PS118', golden_id: 'golden-002', match_score: 0.85, probability: 0.61, severity: 'medium', rationale: 'Large structural steel scope for gymnasium and cafeteria addition exposed to market pricing risk.', cause: 'Structural steel unit prices escalate 18-25% since bid award due to tariff actions and supply disruption', effect: 'Change order request anticipated at $3.5M-$5M above contract value', signal: 'CM cost control report flags steel pricing increases; PCO submitted', phase: 'Construction', mitigation: 'Include steel price escalation allowance in contract; establish monthly price index benchmarks', pm_status: 'watching' },
  { id: 'fr-009', project_id: 'PROJ-QN-2024-PS118', golden_id: 'golden-010', match_score: 0.78, probability: 0.42, severity: 'medium', rationale: 'School site adjacent to former industrial area with potential soil contamination.', cause: 'Phase II ESA identifies petroleum contamination exceeding NYSDEC cleanup objectives', effect: 'NYSDEC oversight required, remediation cost $250K-$500K, 8-12 week schedule delay', signal: 'Soil vapor readings exceed 1000 ppm during test pit excavation', phase: 'Pre-Construction', mitigation: 'Complete Phase II ESA and remediation plan before bid advertisement; include contingency in budget', pm_status: 'pending' },
  { id: 'fr-010', project_id: 'PROJ-BX-2024-BRIDGE', golden_id: 'golden-002', match_score: 0.93, probability: 0.79, severity: 'high', rationale: 'Bridge rehabilitation is heavily steel-dependent; tariff risk is acute for bridge deck and structural members.', cause: 'Structural steel for bridge deck and girder repairs escalates 20%+ since bid due to Section 232 tariff actions', effect: 'Change order request of $1.8M-$2.4M anticipated; budget contingency may be exhausted', signal: 'CM flags steel pricing in cost control report; fabricator advises on surcharges', phase: 'Construction', mitigation: 'Add steel price escalation clause to contract; procure long-lead steel items early', pm_status: 'accepted' },
  { id: 'fr-011', project_id: 'PROJ-BX-2024-BRIDGE', golden_id: 'golden-010', match_score: 0.88, probability: 0.65, severity: 'high', rationale: 'Bridge deck removal often reveals contaminated fill material from historic use.', cause: 'Soil and fill material beneath bridge deck contains lead paint debris and petroleum contamination above NYSDEC thresholds', effect: 'Hazmat disposal required, $180K-$320K cost, 6-8 week delay for regulatory approval', signal: 'Test results from initial core samples show elevated lead and TPH levels', phase: 'Construction', mitigation: 'Test fill materials during design; include hazmat allowance in bid documents', pm_status: 'watching' },
  { id: 'fr-012', project_id: 'PROJ-BX-2024-BRIDGE', golden_id: 'golden-007', match_score: 0.82, probability: 0.55, severity: 'medium', rationale: 'Bridge work over active roadway requires comprehensive site safety plan with DOT coordination.', cause: 'Site Safety Plan lacks required DOT lane closure protocols and OSHA scaffolding standards for bridge work', effect: 'DOB and DOT enforcement action, work stoppage, lane closure permit revocation', signal: 'Inspector flags incomplete SSP sections during pre-construction compliance review', phase: 'Mobilization', mitigation: 'Engage traffic engineering consultant during design; submit SSP 45 days before NTP', pm_status: 'pending' },
  { id: 'fr-013', project_id: 'PROJ-BX-2024-BRIDGE', golden_id: 'golden-006', match_score: 0.74, probability: 0.38, severity: 'low', rationale: 'Custom architectural railing design may face fabricator availability issues.', cause: 'Custom ornamental railing manufacturer cannot produce design per DDC historic preservation specifications', effect: 'Value-engineering substitution required, design revision through DDC and LPC approval', signal: 'Submittal rejection; GC proposes alternate fabricator without historic compliance', phase: 'Design', mitigation: 'Pre-qualify fabricators during design; confirm LPC approval requirements early', pm_status: 'dismissed' },
  { id: 'fr-014', project_id: 'PROJ-BK-2024-E211', golden_id: 'golden-001', match_score: 0.96, probability: 0.84, severity: 'high', rationale: 'FDNY projects have additional Schedule A complexity due to coordinating occupancy with active fire operations.', cause: 'Schedule A submission delayed by 52 days due to FDNY operational coordination requirements and subcontractor procurement delays', effect: 'Demolition and foundation work cannot begin; projected 10-14 week critical path delay', signal: 'Schedule A not approved; NTP+52 days per compliance tracker', phase: 'Mobilization', mitigation: 'Conduct pre-NTP coordination meeting with FDNY Battalion Chief; submit Schedule A within 10 days of NTP', pm_status: 'accepted' },
  { id: 'fr-015', project_id: 'PROJ-BK-2024-E211', golden_id: 'golden-004', match_score: 0.89, probability: 0.71, severity: 'high', rationale: 'Firehouse has complex mechanical systems including apparatus exhaust systems requiring specialized submittals.', cause: 'Apparatus exhaust capture system submittals rejected twice; proprietary system not meeting DDC ventilation specifications', effect: 'Alternate system design required; 10-week procurement lead time; delayed apparatus bay completion', signal: 'Two submittal rejections on record; manufacturer certification pending', phase: 'Construction', mitigation: 'Pre-qualify exhaust system vendors during design; schedule pre-submittal conference', pm_status: 'watching' },
  { id: 'fr-016', project_id: 'PROJ-BK-2024-E211', golden_id: 'golden-005', match_score: 0.84, probability: 0.62, severity: 'medium', rationale: 'Williamsburg firehouse site has historic industrial use with potential ACM in existing structure.', cause: 'Demolition reveals ACM in boiler room pipe insulation and roofing not captured in environmental survey', effect: 'Partial stop-work, DEP filing, $280K-$420K abatement cost, 4-6 week delay', signal: 'Demolition contractor identifies suspect materials; sampling submitted to lab', phase: 'Construction', mitigation: 'Conduct comprehensive pre-demolition ACM survey of all building systems; document all hazmat', pm_status: 'pending' },
  { id: 'fr-017', project_id: 'PROJ-BK-2024-E211', golden_id: 'golden-003', match_score: 0.77, probability: 0.43, severity: 'low', rationale: 'Apparatus bay drainage critical for firehouse operations; slope requirements are strict.', cause: 'Apparatus bay floor drain installed at 0.3% slope vs. required 1.5% per FDNY standard', effect: 'Standing water in apparatus bay; FDNY operational impact; concrete removal and repair required', signal: 'Field inspection RFI submitted for slope verification; ponding observed during hydrostatic test', phase: 'Construction', mitigation: 'Survey floor slopes during framing inspection; mandate pre-pour grade inspection', pm_status: 'pending' },
  { id: 'fr-018', project_id: 'PROJ-SI-2024-GREENWAY', golden_id: 'golden-005', match_score: 0.86, probability: 0.67, severity: 'high', rationale: 'Greenway traverses former industrial waterfront with documented historic contamination.', cause: 'ACM and petroleum-contaminated soil encountered during trail excavation in former industrial areas', effect: 'Stop-work order, NYSDEC and DEP notifications, $350K-$600K remediation, 8-12 week delay', signal: 'Phase II ESA identifies hotspots along trail alignment; excavation contractor stops work', phase: 'Construction', mitigation: 'Complete full Phase II ESA along entire alignment before construction; include remediation contingency', pm_status: 'pending' },
  { id: 'fr-019', project_id: 'PROJ-SI-2024-GREENWAY', golden_id: 'golden-002', match_score: 0.81, probability: 0.52, severity: 'medium', rationale: 'Trail lighting poles use steel structures susceptible to tariff-driven cost escalation.', cause: 'Structural steel for trail lighting poles and bridge railings escalates 15% post-bid', effect: 'Change order of $480K-$720K anticipated; lighting scope may require value-engineering', signal: 'Fabricator notifies GC of steel surcharge; PCO submitted for price escalation', phase: 'Construction', mitigation: 'Lock in material pricing at contract execution; include escalation clause for steel', pm_status: 'watching' },
  { id: 'fr-020', project_id: 'PROJ-SI-2024-GREENWAY', golden_id: 'golden-003', match_score: 0.75, probability: 0.41, severity: 'low', rationale: 'Trail drainage critical along waterfront route with tidal influence.', cause: 'Trail surface drainage designed at 1% cross-slope; field conditions require 2% minimum per DOT standards', effect: 'Ponding on trail surface; ADA non-compliance; pavement remediation required', signal: 'Survey crew identifies slope deficiency during staking; RFI submitted', phase: 'Construction', mitigation: 'Cross-slope survey at 50-foot intervals during construction; require inspector sign-off on slope before paving', pm_status: 'pending' },
];

const mockRiskTemplates: RiskTemplate[] = mockProjects.map((project) => {
  const risks = mockForecastedRisks.filter((r) => r.project_id === project.project_id);
  const highCount = risks.filter((r) => r.severity === 'high').length;
  const genAt = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
  return {
    id: `tpl-${project.project_id}`,
    project_id: project.project_id,
    version: 1,
    generated_at: genAt,
    summary: `AI-generated risk forecast for ${project.name}. ${risks.length} risks identified across ${project.phase} phase with ${highCount} high-severity items requiring immediate attention.`,
    total_risks: risks.length,
    high_severity: highCount,
    payload: { project, risks, generated_at: genAt },
  };
});

const mockForecastSummary: ForecastSummaryRow[] = mockProjects.map((project) => {
  const risks = mockForecastedRisks.filter((r) => r.project_id === project.project_id);
  const avgScore = risks.length > 0 ? risks.reduce((s, r) => s + r.match_score, 0) / risks.length : 0;
  return {
    project_id: project.project_id,
    project_name: project.name,
    program: project.program,
    phase: project.phase,
    budget_usd: project.estimated_cost,
    total_forecasted: risks.length,
    high_severity: risks.filter((r) => r.severity === 'high').length,
    medium_severity: risks.filter((r) => r.severity === 'medium').length,
    low_severity: risks.filter((r) => r.severity === 'low').length,
    accepted: risks.filter((r) => r.pm_status === 'accepted').length,
    dismissed: risks.filter((r) => r.pm_status === 'dismissed').length,
    watching: risks.filter((r) => r.pm_status === 'watching').length,
    pending: risks.filter((r) => r.pm_status === 'pending').length,
    avg_match_score: Math.round(avgScore * 100) / 100,
    last_matched_at: new Date(Date.now() - Math.floor(Math.random() * 5) * 24 * 60 * 60 * 1000).toISOString(),
  };
});

// Mock API functions
export const mockApi = {
  async getHealth() {
    await delay(200);
    return { status: 'ok' };
  },

  async getRisksV1(status?: string) {
    await delay(300);
    if (status) {
      return mockRisksV1.filter((r) => r.sme_status === status);
    }
    return mockRisksV1;
  },

  async performAction(id: string, action: ActionRequest) {
    await delay(400);
    const risk = mockRisksV1.find((r) => r.id === id);
    if (!risk) throw new Error('Risk not found');

    if (action.action === 'approve') {
      risk.sme_status = 'approved';
    } else if (action.action === 'reject') {
      risk.sme_status = 'rejected';
    } else if (action.action === 'edit') {
      risk.sme_status = 'edited';
      if (action.cause) risk.cause = action.cause;
      if (action.effect) risk.effect = action.effect;
      if (action.signal) risk.signal = action.signal;
      if (action.phase) risk.phase = action.phase;
    }

    return risk;
  },

  async getRisksGolden() {
    await delay(300);
    return mockGoldenRisks;
  },

  async identifyRisks(request: IdentifyRequest): Promise<IdentifyResponse> {
    await delay(600);
    
    // Simple keyword matching simulation
    const keywords = request.project_description.toLowerCase().split(/\s+/);
    const matches: RiskMatch[] = mockGoldenRisks
      .map((risk) => {
        const riskText = `${risk.cause} ${risk.effect} ${risk.signal}`.toLowerCase();
        const matchedKeywords = keywords.filter((kw) => kw.length > 3 && riskText.includes(kw));
        const matchScore = matchedKeywords.length > 0 ? 0.5 + (matchedKeywords.length / keywords.length) * 0.5 : 0;

        return {
          ...risk,
          match_score: Math.min(0.95, matchScore),
          matched_keywords: matchedKeywords,
        };
      })
      .filter((m) => m.match_score > 0.3)
      .sort((a, b) => b.match_score - a.match_score)
      .slice(0, 8);

    return { matches };
  },

  async getWorkflows() {
    await delay(250);
    return { workflows: mockWorkflows };
  },

  async triggerPipeline(projectId: string) {
    await delay(500);
    const workflowId = `wf-${Date.now()}`;
    const newWorkflow: Workflow = {
      workflow_id: workflowId,
      project_id: projectId,
      status: 'running',
      started_at: new Date().toISOString(),
    };
    mockWorkflows.unshift(newWorkflow);
    return { workflow_id: workflowId };
  },

  async getStats() {
    await delay(200);
    return {
      ...mockStats,
      total_projects: mockProjects.length,
      total_forecasted: mockForecastedRisks.length,
      high_severity_forecasts: mockForecastedRisks.filter((r) => r.severity === 'high').length,
      forecast_by_severity: [
        { severity: 'high', count: mockForecastedRisks.filter((r) => r.severity === 'high').length },
        { severity: 'medium', count: mockForecastedRisks.filter((r) => r.severity === 'medium').length },
        { severity: 'low', count: mockForecastedRisks.filter((r) => r.severity === 'low').length },
      ],
    };
  },

  async getProjects() {
    await delay(300);
    return mockProjects;
  },

  async matchProject(projectId: string) {
    await delay(800);
    const project = mockProjects.find((p) => p.project_id === projectId);
    if (!project) throw new Error('Project not found');
    project.status = 'matched';
    const risks = mockForecastedRisks.filter((r) => r.project_id === projectId);
    return { matched: risks.length };
  },

  async getForecastedRisks(projectId: string) {
    await delay(300);
    return mockForecastedRisks.filter((r) => r.project_id === projectId);
  },

  async forecastAction(forecastId: string, action: 'accept' | 'dismiss' | 'watching') {
    await delay(300);
    const risk = mockForecastedRisks.find((r) => r.id === forecastId);
    if (!risk) throw new Error('Forecasted risk not found');
    if (action === 'accept') risk.pm_status = 'accepted';
    else if (action === 'dismiss') risk.pm_status = 'dismissed';
    else if (action === 'watching') risk.pm_status = 'watching';
    return { ok: true };
  },

  async getRiskTemplate(projectId: string) {
    await delay(300);
    const template = mockRiskTemplates.find((t) => t.project_id === projectId);
    if (!template) throw new Error('Template not found');
    return template;
  },

  async getForecastSummary() {
    await delay(400);
    return mockForecastSummary;
  },

  async refreshForecastView() {
    await delay(600);
    return { ok: true };
  },
};

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
