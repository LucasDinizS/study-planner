import type { CreatePlanInput, UserView } from '@study-planner/shared';
import { useQuery, type QueryClient } from '@tanstack/react-query';
import { api } from './api.ts';

const key = ['me'];

/** undefined while loading, null when signed out. */
export function useUser(): UserView | null | undefined {
  const { data, isError } = useQuery({ queryKey: key, queryFn: api.me, staleTime: Infinity });
  return isError ? null : data;
}

/** Forgets everything cached for the previous user. */
export function switchUser(queryClient: QueryClient, user: UserView | null) {
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== key[0] });
  queryClient.setQueryData(key, user);
}

/** Anyone can create a plan: visitors get a guest session on the first one. */
export async function createPlan(queryClient: QueryClient, input: CreatePlanInput) {
  if (!queryClient.getQueryData(key)) queryClient.setQueryData(key, await api.startGuest());
  const plan = await api.createPlan(input);
  queryClient.setQueryData(['plan', plan.id], plan);
  void queryClient.invalidateQueries({ queryKey: ['plans'] });
  return plan;
}
