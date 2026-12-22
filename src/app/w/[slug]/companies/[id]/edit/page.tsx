import type { Metadata } from "next";
import { ApiForm } from "@/components/api-form";
import { PageHeader } from "@/components/page";
import { parseId } from "@/lib/http";
import { loadOr404 } from "@/lib/page";
import { CompanyFields } from "@/modules/companies/components/company-fields";
import { getCompany } from "@/modules/companies/service";
import { requireWorkspace } from "@/modules/organizations/context";

export const metadata: Metadata = { title: "Edit company" };

export default async function EditCompanyPage({ params }: PageProps<"/w/[slug]/companies/[id]/edit">) {
  const { slug, id } = await params;
  const context = await requireWorkspace(slug);
  const company = await loadOr404(async () => getCompany(context, parseId(id)));
  const path = `/w/${slug}/companies`;

  return (
    <>
      <PageHeader back={{ href: `/w/${slug}/companies`, label: "All companies" }} title={`Edit ${company.name}`} />
      <ApiForm method="PATCH" endpoint={`/api/organizations/${slug}/companies/${company.id}`} detailPath={path} cancelPath={`${path}/${company.id}`} submitLabel="Save changes" successMessage="Company saved">
        <CompanyFields values={company} />
      </ApiForm>
    </>
  );
}
