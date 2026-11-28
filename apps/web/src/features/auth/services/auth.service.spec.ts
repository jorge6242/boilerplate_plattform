import type {
  AuthSession,
  SignInCredentials,
  SignInResponse,
  SignOutResponse,
} from "@platform/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiFetch } from "@/shared/api/api-fetch";

import { getSession, signIn, signOut } from "./auth.service";

vi.mock("@/shared/api/api-fetch", () => ({ apiFetch: vi.fn() }));

describe("signIn", () => {
  beforeEach(() => vi.mocked(apiFetch).mockReset());

  it("posts credentials to the sign-in endpoint through apiFetch", async () => {
    const response: SignInResponse = { authenticated: true };
    vi.mocked(apiFetch).mockResolvedValue(response);
    const credentials: SignInCredentials = {
      email: "admin@example.com",
      password: "secret123",
    };

    await expect(signIn(credentials)).resolves.toEqual(response);
    expect(apiFetch).toHaveBeenCalledWith("/auth/sign-in", {
      method: "POST",
      body: credentials,
    });
  });
});

describe("getSession", () => {
  beforeEach(() => vi.mocked(apiFetch).mockReset());

  it("gets the current principal through the cookie-authenticated endpoint", async () => {
    const principal: AuthSession = {
      id: "user-1",
      tenantId: "tenant-1",
      email: "admin@example.com",
      role: "admin",
      permissions: ["roles:read", "users:read"],
    };
    vi.mocked(apiFetch).mockResolvedValue(principal);

    await expect(getSession()).resolves.toEqual(principal);
    expect(apiFetch).toHaveBeenCalledWith("/auth/me");
  });
});

describe("signOut", () => {
  beforeEach(() => vi.mocked(apiFetch).mockReset());

  it("posts to the idempotent sign-out endpoint", async () => {
    const response: SignOutResponse = { authenticated: false };
    vi.mocked(apiFetch).mockResolvedValue(response);

    await expect(signOut()).resolves.toEqual(response);
    expect(apiFetch).toHaveBeenCalledWith("/auth/sign-out", { method: "POST" });
  });
});
