import { redirect } from "next/navigation";
import { requireUser } from "@/modules/auth/session";
import { listOrganizations } from "@/modules/organizations/service";

/** No content of its own: sends each visitor to where they should start. */
export default async function HomePage() {
  const user = await requireUser("/");
  const [first] = await listOrganizations(user.id);
  redirect(first ? `/w/${first.slug}` : "/workspaces/new");
}
