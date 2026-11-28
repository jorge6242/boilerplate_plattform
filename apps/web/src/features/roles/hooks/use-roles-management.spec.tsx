import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useRoles } from "./use-roles";
import { useRolesManagement } from "./use-roles-management";

vi.mock("./use-roles", () => ({ useRoles: vi.fn() }));

describe("useRolesManagement", () => {
  beforeEach(() => {
    vi.mocked(useRoles).mockReset();
    vi.mocked(useRoles).mockReturnValue({ data: undefined } as ReturnType<typeof useRoles>);
  });

  it("initializes with all statuses and updates the tenant-scoped query on filter change", () => {
    const { result } = renderHook(() =>
      useRolesManagement({ tenantId: "tenant-1", canRead: true }),
    );

    expect(useRoles).toHaveBeenLastCalledWith("tenant-1", "all", true);

    act(() => result.current.setStatus("active"));
    expect(result.current.status).toBe("active");
    expect(useRoles).toHaveBeenLastCalledWith("tenant-1", "active", true);
  });
});
