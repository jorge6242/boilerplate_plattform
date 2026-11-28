import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { signIn } from "../services/auth.service";
import { authQueryKeys } from "../auth-query-keys";
import { useSignIn } from "./use-sign-in";

const push = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("../services/auth.service", () => ({ signIn: vi.fn() }));

describe("useSignIn", () => {
  beforeEach(() => {
    push.mockReset();
    vi.mocked(signIn).mockReset();
  });

  it("navigates to the dashboard after authentication", async () => {
    vi.mocked(signIn).mockResolvedValue({ authenticated: true });
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    client.setQueryData(authQueryKeys.session, { tenantId: "tenant-a" });
    client.setQueryData(["tenant", "tenant-a", "users"], [{ id: "user-a" }]);
    client.getMutationCache().build(client, {
      mutationKey: ["tenant", "tenant-a", "users", "update"],
      mutationFn: async () => undefined,
    });
    const { result } = renderHook(() => useSignIn(), { wrapper: createWrapper(client) });

    act(() => {
      result.current.submit({ email: "admin@example.com", password: "secret123" });
    });

    await waitFor(() => expect(push).toHaveBeenCalledWith("/dashboard"));
    expect(client.getQueryData(authQueryKeys.session)).toBeUndefined();
    expect(client.getQueryData(["tenant", "tenant-a", "users"])).toBeUndefined();
    expect(
      client.getMutationCache().findAll({
        mutationKey: ["tenant", "tenant-a", "users", "update"],
      }),
    ).toHaveLength(0);
  });

  it("returns a safe generic message when authentication fails", async () => {
    vi.mocked(signIn).mockRejectedValue(new Error("database details"));
    const { result } = renderHook(() => useSignIn(), { wrapper: createWrapper(new QueryClient()) });

    act(() => {
      result.current.submit({ email: "admin@example.com", password: "wrongpass" });
    });

    await waitFor(() => {
      expect(result.current.errorMessage).toBe(
        "No pudimos iniciar sesión. Revisá tus datos e intentá nuevamente.",
      );
    });
    expect(push).not.toHaveBeenCalled();
  });
});

function createWrapper(client: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}
