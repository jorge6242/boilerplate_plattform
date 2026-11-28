import type {
  AuthSession,
  SignInCredentials,
  SignInResponse,
  SignOutResponse,
} from "@platform/shared";

import { apiFetch } from "@/shared/api/api-fetch";

export type {
  AuthSession,
  SignInCredentials,
  SignInResponse,
  SignOutResponse,
} from "@platform/shared";

export function signIn(credentials: SignInCredentials): Promise<SignInResponse> {
  return apiFetch<SignInResponse>("/auth/sign-in", {
    method: "POST",
    body: credentials,
  });
}

export function getSession(): Promise<AuthSession> {
  return apiFetch<AuthSession>("/auth/me");
}

export function signOut(): Promise<SignOutResponse> {
  return apiFetch<SignOutResponse>("/auth/sign-out", { method: "POST" });
}
