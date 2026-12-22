import type { FieldErrors } from "./errors";

export type ApiFailure = { code: string; message: string; fieldErrors?: FieldErrors };
export type ApiResult<T> = { data: T; error?: never } | { data?: never; error: ApiFailure };

/** Calls our own API from the browser. Failures are returned, not thrown, so forms must handle them. */
export async function apiRequest<T>(method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE", path: string, body?: unknown, headers?: Record<string, string>): Promise<ApiResult<T>> {
  try {
    const response = await fetch(path, {
      method,
      headers: { "Content-Type": "application/json", ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return (await response.json()) as ApiResult<T>;
  } catch {
    return { error: { code: "network_error", message: "Couldn't reach the server. Check your connection and try again." } };
  }
}
