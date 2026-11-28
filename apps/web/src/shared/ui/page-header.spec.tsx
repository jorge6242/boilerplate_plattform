import Link from "next/link";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PageHeader } from "./page-header";

describe("PageHeader", () => {
  it("renders horizontal breadcrumbs, heading, and optional action slot", () => {
    render(
      <PageHeader
        titleId="roles-title"
        title="Roles"
        breadcrumbs={[{ label: "Inicio", href: "/dashboard" }, { label: "Roles" }]}
        action={<Link href="/dashboard/roles/new">Nuevo rol</Link>}
      />,
    );

    expect(screen.getByRole("navigation", { name: "Ruta de navegación" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Roles" })).toHaveAttribute("id", "roles-title");
    expect(screen.getByRole("link", { name: "Nuevo rol" })).toHaveAttribute(
      "href",
      "/dashboard/roles/new",
    );
  });
});
