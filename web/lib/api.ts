import type {
  RiskV1,
  RiskGolden,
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
import { mockApi } from './mock-api';

const USE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS !== '0';
const API_BASE = process.env.NEXT_PUBLIC_API_BASE || 'http://localhost:8000';

async function fetchApi<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const url = `${API_BASE}${endpoint}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });

  if (!response.ok) {
    throw new Error(`API Error: ${response.statusText}`);
  }

  return response.json();
}

export const api = {
  async getHealth() {
    if (USE_MOCKS) return mockApi.getHealth();
    return fetchApi<{ status: string }>('/api/v1/health');
  },

  async getRisksV1(status?: string) {
    if (USE_MOCKS) return mockApi.getRisksV1(status);
    const query = status ? `?status=${status}` : '';
    return fetchApi<RiskV1[]>(`/api/v1/risks/v1${query}`);
  },

  async performAction(id: string, action: ActionRequest) {
    if (USE_MOCKS) return mockApi.performAction(id, action);
    return fetchApi<RiskV1>(`/api/v1/risks/v1/${id}/action`, {
      method: 'POST',
      body: JSON.stringify(action),
    });
  },

  async getRisksGolden() {
    if (USE_MOCKS) return mockApi.getRisksGolden();
    return fetchApi<RiskGolden[]>('/api/v1/risks/golden');
  },

  async identifyRisks(request: IdentifyRequest) {
    if (USE_MOCKS) return mockApi.identifyRisks(request);
    return fetchApi<IdentifyResponse>('/api/v1/identify', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  },

  async getWorkflows() {
    if (USE_MOCKS) return mockApi.getWorkflows();
    return fetchApi<{ workflows: Workflow[] }>('/api/v1/workflows/recent');
  },

  async triggerPipeline(projectId: string) {
    if (USE_MOCKS) return mockApi.triggerPipeline(projectId);
    return fetchApi<{ workflow_id: string }>('/api/v1/pipeline/trigger', {
      method: 'POST',
      body: JSON.stringify({ project_id: projectId }),
    });
  },

  async getStats() {
    if (USE_MOCKS) return mockApi.getStats();
    return fetchApi<Stats>('/api/v1/stats');
  },

  async getProjects() {
    if (USE_MOCKS) return mockApi.getProjects();
    return fetchApi<Project[]>('/api/v1/projects');
  },

  async matchProject(projectId: string) {
    if (USE_MOCKS) return mockApi.matchProject(projectId);
    return fetchApi<{ matched: number }>(`/api/v1/projects/${projectId}/match`, { method: 'POST' });
  },

  async getForecastedRisks(projectId: string) {
    if (USE_MOCKS) return mockApi.getForecastedRisks(projectId);
    return fetchApi<ForecastedRisk[]>(`/api/v1/projects/${projectId}/forecast`);
  },

  async forecastAction(forecastId: string, action: 'accept' | 'dismiss' | 'watching') {
    if (USE_MOCKS) return mockApi.forecastAction(forecastId, action);
    return fetchApi<{ ok: boolean }>(`/api/v1/forecast/${forecastId}/action`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    });
  },

  async getRiskTemplate(projectId: string) {
    if (USE_MOCKS) return mockApi.getRiskTemplate(projectId);
    return fetchApi<RiskTemplate>(`/api/v1/projects/${projectId}/template`);
  },

  async getForecastSummary() {
    if (USE_MOCKS) return mockApi.getForecastSummary();
    return fetchApi<ForecastSummaryRow[]>('/api/v1/forecast/summary');
  },

  async refreshForecastView() {
    if (USE_MOCKS) return mockApi.refreshForecastView();
    return fetchApi<{ ok: boolean }>('/api/v1/forecast/refresh', { method: 'POST' });
  },
};
