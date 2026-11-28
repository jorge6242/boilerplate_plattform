import type {
  CreateUserRequest,
  UpdateUserPatch,
  UserRoleOption,
  UsersFilters,
  UsersPage,
} from "@platform/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiFetch } from "@/shared/api/api-fetch";

import {
  createUser,
  getUser,
  listUserRoleOptions,
  listUsers,
  updateUser,
} from "./users.service";

vi.mock("@/shared/api/api-fetch", () => ({ apiFetch: vi.fn() }));

describe("users service", () => {
  beforeEach(() => vi.mocked(apiFetch).mockReset());

  it("serializes filters safely", async () => {
    const emptyPage: UsersPage = {
      items: [],
      pagination: { page: 2, pageSize: 20, total: 0, totalPages: 0 },
    };
    const filters: UsersFilters = {
      page: 2,
      pageSize: 20,
      status: "inactive",
      search: "Ana & Co",
    };
    vi.mocked(apiFetch).mockResolvedValue(emptyPage);

    await listUsers(filters);

    expect(apiFetch).toHaveBeenCalledWith(
      "/users?page=2&pageSize=20&status=inactive&search=Ana+%26+Co",
    );
  });

  it("posts only the create-user contract", async () => {
    const input: CreateUserRequest = {
      email: "new@example.com",
      password: "very-secret-12",
      roleId: "123e4567-e89b-12d3-a456-426614174000",
    };
    vi.mocked(apiFetch).mockResolvedValue({ id: "user-1" });

    await createUser(input);

    expect(apiFetch).toHaveBeenCalledWith("/users", { method: "POST", body: input });
  });

  it("requests the least-privilege role options for user creation", async () => {
    const options: UserRoleOption[] = [];
    vi.mocked(apiFetch).mockResolvedValue(options);

    await listUserRoleOptions();

    expect(apiFetch).toHaveBeenCalledWith("/users/role-options");
  });

  it("patches only the editable user fields", async () => {
    const input: UpdateUserPatch = {
      roleId: "123e4567-e89b-12d3-a456-426614174000",
      isActive: false,
    };
    vi.mocked(apiFetch).mockResolvedValue({ id: "user-1" });

    await updateUser("user-1", input);

    expect(apiFetch).toHaveBeenCalledWith("/users/user-1", {
      method: "PATCH",
      body: input,
    });
  });

  it("fetches a single user by encoded id", async () => {
    vi.mocked(apiFetch).mockResolvedValue({ id: "user-1" });

    await getUser("user-1");

    expect(apiFetch).toHaveBeenCalledWith("/users/user-1");
  });
});
