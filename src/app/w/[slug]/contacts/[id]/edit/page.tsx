import type { Metadata } from "next";
import { ApiForm } from "@/components/api-form";
import { PageHeader } from "@/components/page";
import { parseId } from "@/lib/http";
import { loadOr404, toOptions } from "@/lib/page";
import { listCompanyOptions } from "@/modules/companies/service";
import { ContactFields } from "@/modules/contacts/components/contact-fields";
import { getContact } from "@/modules/contacts/service";
import { requireWorkspace } from "@/modules/organizations/context";

export const metadata: Metadata = { title: "Edit contact" };

export default async function EditContactPage({ params }: PageProps<"/w/[slug]/contacts/[id]/edit">) {
  const { slug, id } = await params;
  const context = await requireWorkspace(slug);
  const contact = await loadOr404(async () => getContact(context, parseId(id)));
  const companies = await listCompanyOptions(context);
  const path = `/w/${slug}/contacts`;

  return (
    <>
      <PageHeader back={{ href: `/w/${slug}/contacts`, label: "All contacts" }} title={`Edit ${contact.name}`} />
      <ApiForm method="PATCH" endpoint={`/api/organizations/${slug}/contacts/${contact.id}`} detailPath={path} cancelPath={`${path}/${contact.id}`} submitLabel="Save changes" successMessage="Contact saved">
        <ContactFields companies={toOptions(companies, { id: contact.companyId, name: contact.companyName })} values={contact} />
      </ApiForm>
    </>
  );
}
