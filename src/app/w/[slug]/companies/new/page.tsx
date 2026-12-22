import type { Metadata } from "next";
import { ApiForm } from "@/components/api-form";
import { PageHeader } from "@/components/page";
import { CompanyFields } from "@/modules/companies/components/company-fields";
import { requireWorkspace } from "@/modules/organizations/context";

export const metadata: Metadata = { title: "Add company" };

export default async function NewCompanyPage({ params }: PageProps<"/w/[slug]/companies/new">) {
  const { slug } = await params;
  await requireWorkspace(slug);
  const path = `/w/${slug}/companies`;

  return (
    <>
      <PageHeader back={{ href: `/w/${slug}/companies`, label: "All companies" }} title="Add company" />
      <ApiForm method="POST" endpoint={`/api/organizations/${slug}/companies`} detailPath={path} cancelPath={path} submitLabel="Add company" successMessage="Company added">
        <CompanyFields />
      </ApiForm>
    </>
  );
}
