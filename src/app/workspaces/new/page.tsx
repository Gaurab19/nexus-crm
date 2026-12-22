import type { Metadata } from "next";
import { FocusedPage } from "@/components/focused-page";
import { requireUser } from "@/modules/auth/session";
import { CreateOrganizationForm } from "@/modules/organizations/components/create-organization-form";

export const metadata: Metadata = { title: "Create a workspace" };

export default async function NewWorkspacePage() {
  const user = await requireUser("/workspaces/new");
  return (
    <FocusedPage
      title="Create a workspace"
      description="A workspace holds your team's customers and deals. Only its members can see it."
      footer={<>Signed in as {user.email}</>}
    >
      <CreateOrganizationForm />
    </FocusedPage>
  );
}
