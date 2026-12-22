import "server-only";
import { after } from "next/server";

/**
 * Runs work the response shouldn't wait for. A serverless host may stop the process once the response is sent, and
 * `after` asks it to wait. The task must handle its own errors.
 */
export function inBackground(task: () => Promise<void>) {
  try {
    after(task);
  } catch {
    // Outside a Next.js request, as in tests, there is no response to wait for.
    void task();
  }
}
