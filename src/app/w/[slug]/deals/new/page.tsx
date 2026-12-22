import type { Metadata } from "next";
import { ApiForm } from "@/components/api-form";
import { PageHeader } from "@/components/page";
import { DealFields } from "@/modules/deals/components/deal-fields";
import { loadDealFormOptions } from "@/modules/deals/form-options";
import { requireWorkspace } from "@/modules/organizations/context";

export const metadata: Metadata = { title: "Add deal" };

export default async function NewDealPage({ params, searchParams }: PageProps<"/w/[slug]/deals/new">) {
  const { slug } = await params;
  const context = await requireWorkspace(slug);
  const { contactId, companyId } = await searchParams;
  const options = await loadDealFormOptions(context);
  const path = `/w/${slug}/deals`;

  return (
    <>
      <PageHeader back={{ href: `/w/${slug}/deals`, label: "All deals" }} title="Add deal" description="It starts in the first stage of your pipeline." />
      <ApiForm method="POST" endpoint={`/api/organizations/${slug}/deals`} detailPath={path} cancelPath={path} submitLabel="Add deal" successMessage="Deal added">
        <DealFields
          {...options}
          values={{
            currency: context.organization.currency,
            contactId: typeof contactId === "string" ? contactId : null,
            companyId: typeof companyId === "string" ? companyId : null,
            ownerUserId: context.userId,
          }}
        />
      </ApiForm>
    </>
  );
}
