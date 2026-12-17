import type {
  CompleteSessionInput,
  CreatePlanInput,
  PlanSummary,
  PlanView,
  UpdatePlanInput,
} from '@study-planner/shared';

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new Error(payload?.issues?.[0]?.message ?? payload?.error ?? 'Could not reach the server');
  }
  return response.status === 204 ? (undefined as T) : response.json();
}

export const api = {
  listPlans: () => request<PlanSummary[]>('GET', '/plans'),
  getPlan: (id: string) => request<PlanView>('GET', `/plans/${id}`),
  createPlan: (input: CreatePlanInput) => request<PlanView>('POST', '/plans', input),
  updatePlan: (id: string, input: UpdatePlanInput) => request<PlanView>('PATCH', `/plans/${id}`, input),
  deletePlan: (id: string) => request<void>('DELETE', `/plans/${id}`),
  completeSession: (id: string, sessionId: string, input: CompleteSessionInput) =>
    request<PlanView>('POST', `/plans/${id}/sessions/${sessionId}/complete`, input),
};
