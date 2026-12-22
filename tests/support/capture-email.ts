import { vi } from "vitest";
import type { Email } from "@/lib/email/send";

/** Every message the code tried to send. Nothing leaves the test process. */
export const outbox: Email[] = [];

vi.mock("@/lib/email/send", () => {
  const send = async (email: Email) => void outbox.push(email);
  return { emailEnabled: true, sendEmail: send, trySendEmail: send };
});
