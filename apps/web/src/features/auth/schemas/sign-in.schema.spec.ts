import { describe, expect, it } from "vitest";

import { signInSchema } from "./sign-in.schema";

describe("signInSchema", () => {
  it("accepts valid credentials and normalizes the email", () => {
    const result = signInSchema.parse({
      email: " ADMIN@Example.com ",
      password: "secret123",
    });

    expect(result).toEqual({
      email: "admin@example.com",
      password: "secret123",
    });
  });

  it("rejects malformed email and empty password", () => {
    const result = signInSchema.safeParse({ email: "invalid", password: "" });

    expect(result.success).toBe(false);
  });
});
