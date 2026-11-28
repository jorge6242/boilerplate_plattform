import { ApiError } from "./api-error";

type JsonPrimitive = boolean | number | string | null;
type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };

export type ApiFetchOptions = Omit<RequestInit, "body" | "credentials"> & {
  body?: JsonValue;
};

export async function apiFetch<T>(
  path: string,
  options: ApiFetchOptions = {},
): Promise<T> {
  const response = await fetch(buildUrl(path), buildRequest(options));

  if (!response.ok) {
    throw await createApiError(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

function buildUrl(path: string): string {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ?? "";
  const normalizedPath = path.replace(/^\/+/, "");

  return baseUrl ? `${baseUrl}/${normalizedPath}` : `/${normalizedPath}`;
}

function buildRequest(options: ApiFetchOptions): RequestInit {
  const { body, headers: callerHeaders, ...requestOptions } = options;
  const headers = new Headers(callerHeaders);

  if (body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  return {
    ...requestOptions,
    credentials: "include",
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  };
}

async function createApiError(response: Response): Promise<ApiError> {
  const payload: unknown = await response.json().catch(() => undefined);
  const message = getErrorMessage(payload, response);
  const details = isRecord(payload) ? payload.details : undefined;

  return new ApiError(response.status, message, details);
}

function getErrorMessage(payload: unknown, response: Response): string {
  if (isRecord(payload) && typeof payload.message === "string") {
    return payload.message;
  }

  if (isRecord(payload) && isStringArray(payload.message)) {
    return payload.message.join(", ");
  }

  return response.statusText || `Request failed with status ${response.status}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}
