import type {
  CompleteSessionInput,
  CreatePlanInput,
  Credentials,
  PlanSummary,
  PlanView,
  UpdatePlanInput,
  UserView,
} from '@study-planner/shared';

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new ApiError(response.status, payload?.issues?.[0]?.message ?? payload?.error ?? 'Could not reach the server');
  }
  return response.status === 204 ? (undefined as T) : response.json();
}

export const api = {
  me: () => request<UserView | null>('GET', '/auth/me'),
  startGuest: () => request<UserView>('POST', '/auth/guest'),
  register: (input: Credentials) => request<UserView>('POST', '/auth/register', input),
  login: (input: Credentials) => request<UserView>('POST', '/auth/login', input),
  logout: () => request<void>('POST', '/auth/logout'),
  listPlans: () => request<PlanSummary[]>('GET', '/plans'),
  getPlan: (id: string) => request<PlanView>('GET', `/plans/${id}`),
  createPlan: (input: CreatePlanInput) => request<PlanView>('POST', '/plans', input),
  updatePlan: (id: string, input: UpdatePlanInput) => request<PlanView>('PATCH', `/plans/${id}`, input),
  deletePlan: (id: string) => request<void>('DELETE', `/plans/${id}`),
  completeSession: (id: string, sessionId: string, input: CompleteSessionInput) =>
    request<PlanView>('POST', `/plans/${id}/sessions/${sessionId}/complete`, input),
};
