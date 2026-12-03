import { describe, expect, it } from "vitest";

import { DEFAULT_APP_NAME, getAppName, resolveAppName } from "./app-config";

describe("app-config", () => {
  it("falls back to DEFAULT_APP_NAME when unset or blank", () => {
    expect(resolveAppName(undefined)).toBe(DEFAULT_APP_NAME);
    expect(resolveAppName("   ")).toBe(DEFAULT_APP_NAME);
  });

  it("returns the trimmed custom application name when configured", () => {
    expect(resolveAppName("  Clínica Norte  ")).toBe("Clínica Norte");
  });

  it("reads NEXT_PUBLIC_APP_NAME from the runtime environment", () => {
    const previous = process.env.NEXT_PUBLIC_APP_NAME;
    process.env.NEXT_PUBLIC_APP_NAME = "  Mi SaaS  ";

    expect(getAppName()).toBe("Mi SaaS");

    process.env.NEXT_PUBLIC_APP_NAME = previous;
  });
});
