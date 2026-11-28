import { describe, expect, it } from "vitest";

import { dashboardNavigation, filterNavigation } from "./navigation";

describe("filterNavigation", () => {
  it("keeps public items and only those matching exact permissions", () => {
    const labels = filterNavigation(dashboardNavigation, ["users:read", "roles:write"]).map(
      ({ label }) => label,
    );

    expect(labels).toEqual(["Inicio", "Usuarios"]);
  });
});
