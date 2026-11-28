import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  createUser,
  getUser,
  listUserRoleOptions,
  listUsers,
  updateUser,
} from "../services/users.service";
import {
  useCreateUser,
  useUpdateUser,
  useUser,
  useUserRoleOptions,
  useUsers,
} from "./use-users";

vi.mock("../services/users.service", () => ({
  createUser: vi.fn(),
  getUser: vi.fn(),
  listUserRoleOptions: vi.fn(),
  listUsers: vi.fn(),
  updateUser: vi.fn(),
}));

describe("users hooks", () => {
  beforeEach(() => {
    vi.mocked(createUser).mockReset();
    vi.mocked(getUser).mockReset();
    vi.mocked(listUserRoleOptions).mockReset();
    vi.mocked(listUsers).mockReset();
    vi.mocked(updateUser).mockReset();
  });

  it("does not request role options without users:write permission", () => {
    const { result } = renderHook(() => useUserRoleOptions("tenant-a", false), {
      wrapper: createWrapper(new QueryClient()),
    });

    expect(result.current.fetchStatus).toBe("idle");
    expect(listUserRoleOptions).not.toHaveBeenCalled();
  });

  it("stores user role options under a tenant-scoped roles key", () => {
    vi.mocked(listUserRoleOptions).mockResolvedValue([]);
    const client = new QueryClient();
    renderHook(() => useUserRoleOptions("tenant-a", true), { wrapper: createWrapper(client) });
    expect(client.getQueryCache().find({ queryKey: ["tenant", "tenant-a", "roles", "options"] })).toBeDefined();
  });

  it("does not request users without read permission", () => {
    const { result } = renderHook(
      () => useUsers("tenant-a", { page: 1, pageSize: 10, status: "all", search: "" }, false),
      { wrapper: createWrapper(new QueryClient()) },
    );
    expect(result.current.fetchStatus).toBe("idle");
    expect(listUsers).not.toHaveBeenCalled();
  });

  it("does not request tenant data without a tenant id", () => {
    renderHook(
      () => useUsers(undefined, { page: 1, pageSize: 10, status: "all", search: "" }, true),
      { wrapper: createWrapper(new QueryClient()) },
    );
    renderHook(() => useUserRoleOptions(undefined, true), {
      wrapper: createWrapper(new QueryClient()),
    });

    expect(listUsers).not.toHaveBeenCalled();
    expect(listUserRoleOptions).not.toHaveBeenCalled();
  });

  it("uses distinct cache keys for different tenants", () => {
    const client = new QueryClient();
    const filters = { page: 1, pageSize: 10, status: "all" as const, search: "" };
    renderHook(() => useUsers("tenant-a", filters, false), { wrapper: createWrapper(client) });
    renderHook(() => useUsers("tenant-b", filters, false), { wrapper: createWrapper(client) });

    expect(client.getQueryCache().find({ queryKey: ["tenant", "tenant-a", "users", "list", filters] })).toBeDefined();
    expect(client.getQueryCache().find({ queryKey: ["tenant", "tenant-b", "users", "list", filters] })).toBeDefined();
  });

  it("invalidates all user lists after creation", async () => {
    vi.mocked(createUser).mockResolvedValue({
      id: "user-1",
      email: "new@example.com",
      isActive: true,
      role: { id: "role-1", name: "Operador" },
    });
    const client = new QueryClient();
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useCreateUser("tenant-a"), {
      wrapper: createWrapper(client),
    });

    act(() =>
      result.current.mutate({
        email: "new@example.com",
        password: "very-secret-12",
        roleId: "123e4567-e89b-12d3-a456-426614174000",
      }),
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["tenant", "tenant-a", "users"] });
    expect(invalidate).not.toHaveBeenCalledWith({ queryKey: ["tenant", "tenant-b", "users"] });
  });

  it("invalidates all user lists after an update", async () => {
    vi.mocked(updateUser).mockResolvedValue({
      id: "user-1",
      email: "user@example.com",
      isActive: false,
      role: { id: "role-1", name: "Operador" },
    });
    const client = new QueryClient();
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useUpdateUser("tenant-a"), {
      wrapper: createWrapper(client),
    });

    act(() => result.current.mutate({
      id: "user-1",
      input: { isActive: false },
    }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(updateUser).toHaveBeenCalledWith("user-1", { isActive: false });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["tenant", "tenant-a", "users"] });
  });

  it("fetches a user detail scoped by tenant and disables when unauthorized", async () => {
    const detail = {
      id: "user-1",
      email: "user@example.com",
      isActive: true,
      role: { id: "role-1", name: "Operador" },
    };
    vi.mocked(getUser).mockResolvedValue(detail);
    const client = new QueryClient();

    const disabled = renderHook(() => useUser("tenant-a", "user-1", false), {
      wrapper: createWrapper(client),
    });
    expect(disabled.result.current.fetchStatus).toBe("idle");
    expect(getUser).not.toHaveBeenCalled();

    const enabled = renderHook(() => useUser("tenant-a", "user-1", true), {
      wrapper: createWrapper(client),
    });
    await waitFor(() => expect(enabled.result.current.data).toEqual(detail));
    expect(getUser).toHaveBeenCalledWith("user-1");
    expect(
      client.getQueryCache().find({ queryKey: ["tenant", "tenant-a", "users", "detail", "user-1"] }),
    ).toBeDefined();
  });

  it("hydrates placeholderData from same-tenant cached list pages without cross-tenant leakage", () => {
    const cachedA = {
      id: "user-a",
      email: "a@example.com",
      isActive: true,
      role: { id: "role-1", name: "Admin" },
    };
    const cachedB = {
      id: "user-b",
      email: "b@example.com",
      isActive: true,
      role: { id: "role-2", name: "Viewer" },
    };
    vi.mocked(getUser).mockReturnValue(new Promise(() => {}));
    const client = new QueryClient();
    const filters = { page: 1, pageSize: 10, status: "all" as const, search: "" };
    client.setQueryData(["tenant", "tenant-a", "users", "list", filters], {
      items: [cachedA],
      pagination: { page: 1, pageSize: 10, total: 1, totalPages: 1 },
    });
    client.setQueryData(["tenant", "tenant-b", "users", "list", filters], {
      items: [cachedB],
      pagination: { page: 1, pageSize: 10, total: 1, totalPages: 1 },
    });

    const hit = renderHook(() => useUser("tenant-a", "user-a", true), {
      wrapper: createWrapper(client),
    });
    expect(hit.result.current.data).toEqual(cachedA);

    const isolated = renderHook(() => useUser("tenant-a", "user-b", true), {
      wrapper: createWrapper(client),
    });
    expect(isolated.result.current.data).toBeUndefined();
  });
});

function createWrapper(client: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}
