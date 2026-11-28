import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/shared/api/api-error";

import { getSession } from "../services/auth.service";
import { shouldRetryAuthSession, useAuthSession } from "./use-auth-session";

vi.mock("../services/auth.service", () => ({ getSession: vi.fn() }));

describe("useAuthSession", () => {
  beforeEach(() => vi.mocked(getSession).mockReset());

  it("returns the authenticated principal", async () => {
    const principal = {
      id: "user-1",
      tenantId: "tenant-1",
      email: "admin@example.com",
      role: "admin",
      permissions: ["users:read"],
    };
    vi.mocked(getSession).mockResolvedValue(principal);
    const { result } = renderHook(() => useAuthSession(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.data).toEqual(principal));
  });

  it("does not retry authentication failures", () => {
    expect(shouldRetryAuthSession(0, new ApiError(401, "Unauthorized"))).toBe(
      false,
    );
    expect(shouldRetryAuthSession(0, new ApiError(403, "Forbidden"))).toBe(
      false,
    );
  });
});

function createWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retryDelay: 0 } },
  });

  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}
