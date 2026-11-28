import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { UsersFilters } from "./users-filters";

describe("UsersFilters", () => {
  it("keeps search as draft until apply and emits status directly", async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    const onStatusChange = vi.fn();
    render(
      <UsersFilters
        search=""
        status="all"
        onSearch={onSearch}
        onStatusChange={onStatusChange}
      />,
    );

    await user.type(screen.getByRole("searchbox", { name: "Buscar usuarios" }), "ana");
    expect(onSearch).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Aplicar búsqueda" }));
    expect(onSearch).toHaveBeenCalledWith("ana");

    await user.selectOptions(screen.getByLabelText("Estado"), "inactive");
    expect(onStatusChange).toHaveBeenCalledWith("inactive");
  });
});
