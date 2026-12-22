import "server-only";
import { z } from "zod";
import { AppError, NotFoundError, ValidationError } from "./errors";

export function ok(data: unknown, status = 200) {
  return Response.json({ data }, { status, headers: { "Cache-Control": "private, no-store" } });
}

/** Wraps a route handler so that every failure has the shape described in docs/05-api.md. */
export function route<Args extends unknown[]>(handler: (...args: Args) => Promise<Response>) {
  return async (...args: Args): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (error) {
      if (error instanceof AppError) {
        const { code, message, fieldErrors, status } = error;
        return Response.json({ error: { code, message, fieldErrors } }, { status });
      }
      console.error("Unhandled error in route handler", error);
      return Response.json(
        { error: { code: "internal_error", message: "Something went wrong. Try again." } },
        { status: 500 },
      );
    }
  };
}

/** Requiring JSON is also part of our CSRF protection: an HTML form can't send this type. */
export function assertJson(request: Request) {
  const mediaType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (mediaType !== "application/json") {
    throw new AppError(415, "unsupported_media_type", "Send the request body as application/json.");
  }
}

export async function parseJson<T extends z.ZodType>(request: Request, schema: T): Promise<z.output<T>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new AppError(400, "bad_request", "The request body isn't valid JSON.");
  }
  const result = schema.safeParse(body);
  if (!result.success) throw new ValidationError(z.flattenError(result.error).fieldErrors);
  return result.data;
}

/** An ID that isn't a UUID can't match anything, so answer 404 before PostgreSQL rejects the cast. */
export function parseId(value: string): string {
  const result = z.uuid().safeParse(value);
  if (!result.success) throw new NotFoundError();
  return result.data;
}

/** Optional. When present, repeating the request returns the record the first one created. */
export function readIdempotencyKey(request: Request): string | undefined {
  const value = request.headers.get("idempotency-key");
  if (value === null) return undefined;
  const result = z.uuid().safeParse(value);
  if (!result.success) throw new AppError(400, "bad_request", "Idempotency-Key must be a UUID.");
  return result.data;
}

export function parseQuery<T extends z.ZodType>(request: Request, schema: T): z.output<T> {
  const result = schema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!result.success) throw new ValidationError(z.flattenError(result.error).fieldErrors);
  return result.data;
}
