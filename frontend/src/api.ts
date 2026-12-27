import type {
  AgentRun,
  InsightsData,
  ProblemBrief,
  RuntimeSettings,
  SubmissionSummary,
  TaskItem,
} from './types';

export const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const API_BASE = `${API_ORIGIN}/api`;

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `HTTP ${res.status}`);
  }
  return res.json();
}

export const api = {
  getSettings: () => request<RuntimeSettings>('/settings'),
  updateSettings: (payload: {
    gemini_api_key?: string;
    tavily_api_key?: string;
    github_token?: string;
    github_default_repo?: string;
  }) =>
    request<RuntimeSettings>('/settings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listSubmissions: () => request<SubmissionSummary[]>('/submissions'),

  createSubmission: (payload: {
    title: string;
    description: string;
    affected_users: string;
    location_context: string;
    constraints: string;
    team_skills: string[];
  }) =>
    request<{ submission_id: string; run_id: string; mode: string }>('/submissions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getRun: (runId: string) => request<AgentRun>(`/runs/${runId}`),

  updateBrief: (runId: string, brief: ProblemBrief) =>
    request<{ status: string; problem_brief: ProblemBrief }>(`/runs/${runId}/brief`, {
      method: 'PUT',
      body: JSON.stringify(brief),
    }),

  updateTaskStatus: (runId: string, taskId: string, status: TaskItem['status']) =>
    request<{ status: string }>(`/runs/${runId}/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  approveActions: (
    runId: string,
    payload: {
      task_ids: string[];
      github_repo?: string;
      github_token?: string;
      simulate: boolean;
    }
  ) =>
    request<{
      status: string;
      mode: string;
      created_issues: unknown[];
    }>(`/runs/${runId}/approve-actions`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getInsights: () => request<InsightsData>('/insights'),
};
