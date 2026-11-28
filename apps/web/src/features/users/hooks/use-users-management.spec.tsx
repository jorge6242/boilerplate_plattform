import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useUsers } from "./use-users";
import { useUsersManagement } from "./use-users-management";

vi.mock("./use-users", () => ({ useUsers: vi.fn() }));

describe("useUsersManagement", () => {
  beforeEach(() => {
    vi.mocked(useUsers).mockReset();
    vi.mocked(useUsers).mockReturnValue({ data: undefined } as ReturnType<typeof useUsers>);
  });

  it("manages list filters and resets pagination to page 1 on search or status changes", () => {
    const { result } = renderHook(() =>
      useUsersManagement({ tenantId: "tenant-1", canRead: true }),
    );

    expect(useUsers).toHaveBeenLastCalledWith(
      "tenant-1",
      { page: 1, pageSize: 10, status: "all", search: "" },
      true,
    );

    act(() => result.current.setPage(3));
    expect(result.current.filters.page).toBe(3);

    act(() => result.current.setSearch("ana"));
    expect(result.current.filters).toEqual({
      page: 1,
      pageSize: 10,
      status: "all",
      search: "ana",
    });

    act(() => result.current.setPage(2));
    act(() => result.current.setStatus("inactive"));
    expect(result.current.filters).toEqual({
      page: 1,
      pageSize: 10,
      status: "inactive",
      search: "ana",
    });
  });
});
