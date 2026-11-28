import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Breadcrumbs } from "./breadcrumbs";

describe("Breadcrumbs", () => {
  it("renders nothing when items are empty", () => {
    const { container } = render(<Breadcrumbs items={[]} />);

    expect(container).toBeEmptyDOMElement();
  });

  it("renders ancestor links and marks the final item as current page without a link", () => {
    render(
      <Breadcrumbs
        items={[
          { label: "Inicio", href: "/dashboard" },
          { label: "Usuarios", href: "/dashboard/users" },
          { label: "Editar usuario" },
        ]}
      />,
    );

    const nav = screen.getByRole("navigation", { name: "Ruta de navegación" });
    expect(within(nav).getByRole("link", { name: "Inicio" })).toHaveAttribute(
      "href",
      "/dashboard",
    );
    expect(within(nav).getByRole("link", { name: "Usuarios" })).toHaveAttribute(
      "href",
      "/dashboard/users",
    );
    expect(within(nav).queryByRole("link", { name: "Editar usuario" })).not.toBeInTheDocument();
    expect(within(nav).getByText("Editar usuario")).toHaveAttribute("aria-current", "page");
  });
});
