import "server-only";
import { createTransport, type Transporter } from "nodemailer";
import { env } from "@/lib/env";

export type Email = { to: string; subject: string; text: string; html: string };

const url = env.SMTP_URL ?? (env.NODE_ENV === "production" ? undefined : "smtp://localhost:1025");
/** False on a site without an email service. Screens use it to avoid promising a message that never comes. */
export const emailEnabled = url !== undefined;

let transport: Transporter | undefined;

function getTransport() {
  if (!url) throw new Error("SMTP_URL is not set, so email can't be sent.");
  transport ??= createTransport(url, { from: env.MAIL_FROM });
  return transport;
}

export async function sendEmail(email: Email) {
  await getTransport().sendMail(email);
}

/** For messages that must not hold up or fail the request that caused them. */
export async function trySendEmail(email: Email) {
  try {
    await sendEmail(email);
  } catch (error) {
    // The address is personal data and the body holds a secret link, so log neither.
    console.error(`Couldn't send "${email.subject}"`, error instanceof Error ? error.message : error);
  }
}
