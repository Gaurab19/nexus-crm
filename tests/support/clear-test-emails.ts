/** Removes only the messages these tests caused, so your own stay readable in Mailpit. */
export default async function clearTestEmails() {
  await fetch("http://localhost:8025/api/v1/search?query=to:e2e.example.com", { method: "DELETE" });
}
