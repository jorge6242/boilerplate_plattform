import { describe, expect, it } from "vitest";

import { mergeUserRoleOptions } from "./role-options";

const activeRoles = [
  { id: "role-1", name: "Admin" },
  { id: "role-2", name: "Operador" },
];

describe("mergeUserRoleOptions", () => {
  it("returns active roles without duplicates when currentRole is undefined or already active", () => {
    expect(mergeUserRoleOptions(activeRoles)).toEqual(activeRoles);
    expect(mergeUserRoleOptions(activeRoles, activeRoles[1])).toEqual(activeRoles);
  });

  it("prepends an inactive currentRole when absent from active options", () => {
    const inactiveRole = { id: "role-legacy", name: "Histórico" };

    expect(mergeUserRoleOptions(activeRoles, inactiveRole)).toEqual([
      inactiveRole,
      ...activeRoles,
    ]);
  });
});
