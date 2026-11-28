import { render, screen } from "@testing-library/react";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { describe, expect, it } from "vitest";

import { QueryProvider } from "./query-provider";

describe("QueryProvider", () => {
  it("keeps the same QueryClient across provider rerenders", () => {
    const clients: unknown[] = [];

    function Probe() {
      const client = useQueryClient();
      useEffect(() => {
        clients.push(client);
      }, [client]);
      return <span>ready</span>;
    }

    const view = render(
      <QueryProvider>
        <Probe />
      </QueryProvider>,
    );
    const firstClient = clients[0];

    view.rerender(
      <QueryProvider>
        <Probe />
      </QueryProvider>,
    );

    expect(screen.getByText("ready")).toBeVisible();
    expect(clients).toEqual([firstClient]);
    expect(firstClient).toBeDefined();
  });
});
