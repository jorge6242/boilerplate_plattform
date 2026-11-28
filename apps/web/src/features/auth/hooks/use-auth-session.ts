"use client";

import { useQuery } from "@tanstack/react-query";

import { ApiError } from "@/shared/api/api-error";

import { authQueryKeys } from "../auth-query-keys";
import { getSession, type AuthSession } from "../services/auth.service";

type AuthSessionState = {
  data: AuthSession | undefined;
  error: Error | null;
  isError: boolean;
  isPending: boolean;
  refetch: () => void;
};

export function useAuthSession(): AuthSessionState {
  const query = useQuery({
    queryKey: authQueryKeys.session,
    queryFn: getSession,
    retry: shouldRetryAuthSession,
    throwOnError: false,
  });

  return {
    data: query.data,
    error: query.error,
    isError: query.isError,
    isPending: query.isPending,
    refetch: () => void query.refetch(),
  };
}

export function shouldRetryAuthSession(
  failureCount: number,
  error: Error,
): boolean {
  if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
    return false;
  }

  return failureCount < 1;
}
