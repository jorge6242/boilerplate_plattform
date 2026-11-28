import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "./api-error";
import { apiFetch } from "./api-fetch";

describe("apiFetch", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    process.env.NEXT_PUBLIC_API_URL = "http://localhost:3001/";
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("uses the configured base URL without duplicate slashes", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ id: "user-1" }));

    await apiFetch<{ id: string }>("/users");

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3001/users",
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("serializes JSON bodies and preserves caller headers", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ created: true }));

    await apiFetch<{ created: boolean }>("users", {
      method: "POST",
      headers: { "X-Request-Id": "request-1" },
      body: { email: "admin@example.com" },
    });

    const request = fetchMock.mock.calls[0]?.[1];
    const headers = new Headers(request?.headers);
    expect(request?.body).toBe('{"email":"admin@example.com"}');
    expect(headers.get("Content-Type")).toBe("application/json");
    expect(headers.get("X-Request-Id")).toBe("request-1");
  });

  it("does not add a content type when there is no body", async () => {
    fetchMock.mockResolvedValue(jsonResponse([]));

    await apiFetch<unknown[]>("/users", {
      headers: { Accept: "application/json" },
    });

    const headers = new Headers(fetchMock.mock.calls[0]?.[1]?.headers);
    expect(headers.has("Content-Type")).toBe(false);
    expect(headers.get("Accept")).toBe("application/json");
  });

  it("returns typed JSON responses", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ name: "ERP Demo" }));

    const tenant = await apiFetch<{ name: string }>("/tenant");

    expect(tenant.name).toBe("ERP Demo");
  });

  it("returns undefined for 204 responses", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    const result = await apiFetch<void>("/auth/sign-out", { method: "POST" });

    expect(result).toBeUndefined();
  });

  it("throws a normalized ApiError for JSON error responses", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        { message: "Email already exists", details: { field: "email" } },
        409,
      ),
    );

    const request = apiFetch("/users", { method: "POST", body: {} });

    await expect(request).rejects.toEqual(
      expect.objectContaining<ApiError>({
        name: "ApiError",
        status: 409,
        message: "Email already exists",
        details: { field: "email" },
      }),
    );
  });

  it("falls back safely when an error response is not JSON", async () => {
    fetchMock.mockResolvedValue(
      new Response("Service unavailable", {
        status: 503,
        statusText: "Service Unavailable",
      }),
    );

    await expect(apiFetch("/health")).rejects.toEqual(
      expect.objectContaining<ApiError>({
        name: "ApiError",
        status: 503,
        message: "Service Unavailable",
      }),
    );
  });

  it("preserves AbortSignal and prevents credential overrides", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true }));
    const controller = new AbortController();

    await apiFetch("/health", { signal: controller.signal });

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3001/health",
      expect.objectContaining({
        credentials: "include",
        signal: controller.signal,
      }),
    );
  });
});

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
