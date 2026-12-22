import type { Email } from "./send";

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

/** Names come from users, so everything placed in the HTML is escaped. */
function compose(to: string, subject: string, message: string, action: string, url: string, note: string): Email {
  return {
    to,
    subject,
    text: `${message}\n\n${action}: ${url}\n\n${note}\n`,
    html: `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;padding:32px 16px;color:#17211e;line-height:1.5">
<p style="font-weight:600;color:#005c46">Nexus CRM</p>
<p>${escapeHtml(message)}</p>
<p style="margin:24px 0"><a href="${escapeHtml(url)}" style="background:#005c46;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">${escapeHtml(action)}</a></p>
<p style="font-size:13px;color:#5b6663">${escapeHtml(note)}</p>
</div>`,
  };
}

export const verifyEmail = (to: string, url: string) =>
  compose(to, "Confirm your email address", "Confirm that this address belongs to you.", "Confirm email", url, "If you didn't create a Nexus CRM account, ignore this message.");

export const resetPasswordEmail = (to: string, url: string) =>
  compose(to, "Reset your password", "Someone asked to reset the password for this account.", "Choose a new password", url, "The link works for one hour. If this wasn't you, ignore this message and your password stays the same.");

export const invitationEmail = (to: string, url: string, inviter: string, workspace: string) =>
  compose(to, `Join ${workspace} on Nexus CRM`, `${inviter} invited you to work with them in ${workspace}.`, "See the invitation", url, "The link works for 7 days, once, and only for this email address.");
