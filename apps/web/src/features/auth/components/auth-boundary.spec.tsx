import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/shared/api/api-error";
import { authQueryKeys } from "../auth-query-keys";

import { useAuthSession } from "../hooks/use-auth-session";
import { useSignOut } from "../hooks/use-sign-out";
import { AuthBoundary } from "./auth-boundary";

const replace = vi.fn();
const refetch = vi.fn();
const signOut = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  usePathname: () => "/dashboard/users",
}));
vi.mock("../hooks/use-auth-session", () => ({ useAuthSession: vi.fn() }));
vi.mock("../hooks/use-sign-out", () => ({ useSignOut: vi.fn() }));

describe("AuthBoundary", () => {
  beforeEach(() => {
    replace.mockReset();
    refetch.mockReset();
    signOut.mockReset();
    vi.mocked(useSignOut).mockReturnValue({ signOut, isPending: false });
  });

  it("shows an accessible loading status without protected content", () => {
    vi.mocked(useAuthSession).mockReturnValue({
      data: undefined,
      error: null,
      isError: false,
      isPending: true,
      refetch,
    });

    render(<AuthBoundary>Private reports</AuthBoundary>, {
      wrapper: wrapper(new QueryClient()),
    });

    expect(screen.getByRole("status")).toHaveTextContent("Verificando tu sesión");
    expect(screen.queryByText("Private reports")).not.toBeInTheDocument();
  });

  it.each([401, 403])(
    "redirects status %s to login without rendering protected content",
    (status) => {
      vi.mocked(useAuthSession).mockReturnValue({
        data: undefined,
        error: new ApiError(status, "Authentication failed"),
        isError: true,
        isPending: false,
        refetch,
      });

      const client = new QueryClient();
      client.setQueryData(authQueryKeys.session, { stale: true });
      client.setQueryData(["tenant", "tenant-a", "users"], [{ id: "user-a" }]);
      replace.mockImplementationOnce(() => {
        expect(client.getQueryData(["tenant", "tenant-a", "users"])).toBeUndefined();
      });
      render(<AuthBoundary>Private reports</AuthBoundary>, { wrapper: wrapper(client) });

      expect(replace).toHaveBeenCalledWith("/login");
      expect(client.getQueryData(["tenant", "tenant-a", "users"])).toBeUndefined();
      expect(client.getQueryData(authQueryKeys.session)).toEqual({ stale: true });
      expect(screen.queryByText("Private reports")).not.toBeInTheDocument();
    },
  );

  it("renders identity and only the links allowed by exact permissions", () => {
    vi.mocked(useAuthSession).mockReturnValue({
      data: {
        id: "user-1",
        tenantId: "tenant-1",
        email: "reader@example.com",
        role: "operator",
        permissions: ["users:read", "roles:write"],
      },
      error: null,
      isError: false,
      isPending: false,
      refetch,
    });

    render(<AuthBoundary>Private reports</AuthBoundary>, {
      wrapper: wrapper(new QueryClient()),
    });

    expect(screen.getByText("reader@example.com")).toBeInTheDocument();
    expect(screen.getByText("operator")).toBeInTheDocument();
    const navigation = screen.getByRole("navigation", { name: "Administración" });
    expect(navigation).toContainElement(screen.getByRole("link", { name: "Usuarios" }));
    expect(screen.getByRole("link", { name: "Usuarios" })).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("link", { name: "Roles" })).not.toBeInTheDocument();
    expect(screen.getByText("Private reports")).toBeInTheDocument();
  });

  it("delegates logout behavior to the session hook", () => {
    vi.mocked(useAuthSession).mockReturnValue({
      data: {
        id: "user-1",
        tenantId: "tenant-1",
        email: "admin@example.com",
        role: "admin",
        permissions: [],
      },
      error: null,
      isError: false,
      isPending: false,
      refetch,
    });

    render(<AuthBoundary>Private reports</AuthBoundary>, {
      wrapper: wrapper(new QueryClient()),
    });
    fireEvent.click(screen.getByRole("button", { name: /admin@example.com/ }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Cerrar sesión" }));

    expect(signOut).toHaveBeenCalledOnce();
  });

  it("shows a safe retry state for non-authentication failures", () => {
    vi.mocked(useAuthSession).mockReturnValue({
      data: undefined,
      error: new ApiError(500, "database details"),
      isError: true,
      isPending: false,
      refetch,
    });

    render(<AuthBoundary>Private reports</AuthBoundary>, {
      wrapper: wrapper(new QueryClient()),
    });
    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(screen.getByRole("alert")).not.toHaveTextContent("database details");
    expect(refetch).toHaveBeenCalledOnce();
  });
});

function wrapper(client: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}
