import type { Metadata } from "next";
import { ApiForm } from "@/components/api-form";
import { PageHeader } from "@/components/page";
import { toOptions } from "@/lib/page";
import { listCompanyOptions } from "@/modules/companies/service";
import { ContactFields } from "@/modules/contacts/components/contact-fields";
import { requireWorkspace } from "@/modules/organizations/context";

export const metadata: Metadata = { title: "Add contact" };

export default async function NewContactPage({ params, searchParams }: PageProps<"/w/[slug]/contacts/new">) {
  const { slug } = await params;
  const context = await requireWorkspace(slug);
  const { companyId } = await searchParams;
  const companies = await listCompanyOptions(context);
  const path = `/w/${slug}/contacts`;

  return (
    <>
      <PageHeader back={{ href: `/w/${slug}/contacts`, label: "All contacts" }} title="Add contact" />
      <ApiForm method="POST" endpoint={`/api/organizations/${slug}/contacts`} detailPath={path} cancelPath={path} submitLabel="Add contact" successMessage="Contact added">
        <ContactFields companies={toOptions(companies)} values={{ companyId: typeof companyId === "string" ? companyId : null }} />
      </ApiForm>
    </>
  );
}
