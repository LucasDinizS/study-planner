import type {
  CompleteSessionInput,
  CreateExampleInput,
  CreatePlanInput,
  Credentials,
  PlanSummary,
  PlanView,
  QuestionInput,
  QuestionView,
  QuizQuestion,
  QuizResult,
  SubmitQuizInput,
  UpdatePlanInput,
  UserView,
} from '@study-planner/shared';

/** Carries the API's error code, which the interface translates. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => {
    throw new ApiError(0, 'network');
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new ApiError(response.status, typeof payload?.error === 'string' ? payload.error : 'unknown');
  }
  return response.status === 204 ? (undefined as T) : response.json();
}

const topic = (planId: string, topicId: string) => `/plans/${planId}/topics/${topicId}`;

export const api = {
  me: () => request<UserView | null>('GET', '/auth/me'),
  startGuest: () => request<UserView>('POST', '/auth/guest'),
  register: (input: Credentials) => request<UserView>('POST', '/auth/register', input),
  login: (input: Credentials) => request<UserView>('POST', '/auth/login', input),
  logout: () => request<void>('POST', '/auth/logout'),
  listPlans: () => request<PlanSummary[]>('GET', '/plans'),
  getPlan: (id: string) => request<PlanView>('GET', `/plans/${id}`),
  createPlan: (input: CreatePlanInput) => request<PlanView>('POST', '/plans', input),
  createExample: (input: CreateExampleInput) => request<PlanView>('POST', '/plans/example', input),
  updatePlan: (id: string, input: UpdatePlanInput) => request<PlanView>('PATCH', `/plans/${id}`, input),
  deletePlan: (id: string) => request<void>('DELETE', `/plans/${id}`),
  completeSession: (id: string, sessionId: string, input: CompleteSessionInput) =>
    request<PlanView>('POST', `/plans/${id}/sessions/${sessionId}/complete`, input),

  listQuestions: (planId: string, topicId: string) =>
    request<QuestionView[]>('GET', `${topic(planId, topicId)}/questions`),
  addQuestions: (planId: string, topicId: string, questions: QuestionInput[]) =>
    request<QuestionView[]>('POST', `${topic(planId, topicId)}/questions`, { questions }),
  deleteQuestion: (planId: string, topicId: string, questionId: string) =>
    request<void>('DELETE', `${topic(planId, topicId)}/questions/${questionId}`),
  drawQuiz: (planId: string, topicId: string) => request<QuizQuestion[]>('GET', `${topic(planId, topicId)}/quiz`),
  submitQuiz: (planId: string, topicId: string, input: SubmitQuizInput) =>
    request<QuizResult>('POST', `${topic(planId, topicId)}/quiz`, input),
};
