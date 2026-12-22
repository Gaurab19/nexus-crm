import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { UnauthenticatedError } from "@/lib/errors";
import { auth } from "./auth";

export type CurrentUser = { id: string; name: string; email: string; emailVerified: boolean };

async function findUser(requestHeaders: Headers): Promise<CurrentUser | null> {
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) return null;
  const { id, name, email, emailVerified } = session.user;
  return { id, name, email, emailVerified };
}

/** For server components. `cache` means a layout and its page share one lookup per request. */
export const getCurrentUser = cache(async () => findUser(await headers()));

/** For pages: sends signed-out visitors to sign in, then back to `returnTo`. */
export async function requireUser(returnTo: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(returnTo)}`);
  return user;
}

/** For route handlers: answers 401 instead of redirecting. */
export async function requireApiUser(request: Request): Promise<CurrentUser> {
  const user = await findUser(request.headers);
  if (!user) throw new UnauthenticatedError();
  return user;
}
