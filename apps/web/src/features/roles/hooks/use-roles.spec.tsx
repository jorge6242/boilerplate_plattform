import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  createRole,
  getRole,
  listPermissions,
  listRoles,
  updateRole,
} from "../services/roles.service";
import {
  useCreateRole,
  usePermissions,
  useRole,
  useRoles,
  useUpdateRole,
} from "./use-roles";

vi.mock("../services/roles.service", () => ({
  createRole: vi.fn(),
  getRole: vi.fn(),
  listPermissions: vi.fn(),
  listRoles: vi.fn(),
  updateRole: vi.fn(),
}));

describe("roles hooks", () => {
  beforeEach(() => {
    vi.mocked(createRole).mockReset();
    vi.mocked(getRole).mockReset();
    vi.mocked(listPermissions).mockReset();
    vi.mocked(listRoles).mockReset();
    vi.mocked(updateRole).mockReset();
  });

  it("does not query roles or permissions without roles:read", () => {
    const client = new QueryClient();
    const roles = renderHook(() => useRoles("tenant-a", "all", false), { wrapper: wrapper(client) });
    const permissions = renderHook(() => usePermissions("tenant-a", false), { wrapper: wrapper(client) });
    expect(roles.result.current.fetchStatus).toBe("idle");
    expect(permissions.result.current.fetchStatus).toBe("idle");
    expect(listRoles).not.toHaveBeenCalled();
    expect(listPermissions).not.toHaveBeenCalled();
  });

  it("does not query tenant data without a tenant id", () => {
    renderHook(() => useRoles(undefined, "all", true), { wrapper: wrapper(new QueryClient()) });
    renderHook(() => usePermissions(undefined, true), { wrapper: wrapper(new QueryClient()) });
    expect(listRoles).not.toHaveBeenCalled();
    expect(listPermissions).not.toHaveBeenCalled();
  });

  it("uses distinct role keys for different tenants", () => {
    const client = new QueryClient();
    renderHook(() => useRoles("tenant-a", "all", false), { wrapper: wrapper(client) });
    renderHook(() => useRoles("tenant-b", "all", false), { wrapper: wrapper(client) });
    expect(client.getQueryCache().find({ queryKey: ["tenant", "tenant-a", "roles", "list", "all"] })).toBeDefined();
    expect(client.getQueryCache().find({ queryKey: ["tenant", "tenant-b", "roles", "list", "all"] })).toBeDefined();
  });

  it("invalidates role lists and user role options after create", async () => {
    vi.mocked(createRole).mockResolvedValue(role);
    const client = new QueryClient();
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useCreateRole("tenant-a"), { wrapper: wrapper(client) });
    act(() => result.current.mutate({ name: "Admin", permissionIds: [] }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["tenant", "tenant-a", "roles"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["tenant", "tenant-a", "roles", "options"] });
  });

  it("invalidates role lists and user role options after update", async () => {
    vi.mocked(updateRole).mockResolvedValue(role);
    const client = new QueryClient();
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useUpdateRole("tenant-a"), { wrapper: wrapper(client) });
    act(() => result.current.mutate({ id: "role-1", input: { isActive: false } }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(updateRole).toHaveBeenCalledWith("role-1", { isActive: false });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["tenant", "tenant-a", "roles"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["tenant", "tenant-a", "roles", "options"] });
  });

  it("fetches a role detail scoped by tenant and stays idle when disabled", async () => {
    vi.mocked(getRole).mockResolvedValue(role);
    const client = new QueryClient();

    const disabled = renderHook(() => useRole("tenant-a", "role-1", false), {
      wrapper: wrapper(client),
    });
    expect(disabled.result.current.fetchStatus).toBe("idle");
    expect(getRole).not.toHaveBeenCalled();

    const enabled = renderHook(() => useRole("tenant-a", "role-1", true), {
      wrapper: wrapper(client),
    });
    await waitFor(() => expect(enabled.result.current.data).toEqual(role));
    expect(getRole).toHaveBeenCalledWith("role-1");
    expect(
      client.getQueryCache().find({ queryKey: ["tenant", "tenant-a", "roles", "detail", "role-1"] }),
    ).toBeDefined();
  });

  it("hydrates placeholderData from same-tenant cached role lists without cross-tenant leakage", () => {
    const roleB = { id: "role-b", name: "Auditor", isActive: true, permissions: [] };
    vi.mocked(getRole).mockReturnValue(new Promise(() => {}));
    const client = new QueryClient();
    client.setQueryData(["tenant", "tenant-a", "roles", "list", "all"], [role]);
    client.setQueryData(["tenant", "tenant-b", "roles", "list", "all"], [roleB]);

    const hit = renderHook(() => useRole("tenant-a", "role-1", true), {
      wrapper: wrapper(client),
    });
    expect(hit.result.current.data).toEqual(role);

    const isolated = renderHook(() => useRole("tenant-a", "role-b", true), {
      wrapper: wrapper(client),
    });
    expect(isolated.result.current.data).toBeUndefined();
  });
});

const role = { id: "role-1", name: "Admin", isActive: true, permissions: [] };

function wrapper(client: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}
