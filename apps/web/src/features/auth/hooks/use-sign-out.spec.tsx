import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { signOut } from "../services/auth.service";
import { useSignOut } from "./use-sign-out";

const replace = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
vi.mock("../services/auth.service", () => ({ signOut: vi.fn() }));

describe("useSignOut", () => {
  beforeEach(() => {
    replace.mockReset();
    vi.mocked(signOut).mockReset();
  });

  it("clears cached tenant data and replaces the route after signing out", async () => {
    vi.mocked(signOut).mockResolvedValue({ authenticated: false });
    const client = new QueryClient();
    client.setQueryData(["tenant", "records"], [{ id: "private-record" }]);
    const { result } = renderHook(() => useSignOut(), {
      wrapper: createWrapper(client),
    });

    act(() => result.current.signOut());

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/login"));
    expect(client.getQueryCache().getAll()).toHaveLength(0);
  });
});

function createWrapper(client: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}
