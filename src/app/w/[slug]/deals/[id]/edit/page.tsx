import type { Metadata } from "next";
import { ApiForm } from "@/components/api-form";
import { PageHeader } from "@/components/page";
import { parseId } from "@/lib/http";
import { loadOr404 } from "@/lib/page";
import { DealFields } from "@/modules/deals/components/deal-fields";
import { loadDealFormOptions } from "@/modules/deals/form-options";
import { getDeal } from "@/modules/deals/service";
import { requireWorkspace } from "@/modules/organizations/context";

export const metadata: Metadata = { title: "Edit deal" };

export default async function EditDealPage({ params }: PageProps<"/w/[slug]/deals/[id]/edit">) {
  const { slug, id } = await params;
  const context = await requireWorkspace(slug);
  const deal = await loadOr404(async () => getDeal(context, parseId(id)));
  const options = await loadDealFormOptions(context, deal);
  const path = `/w/${slug}/deals`;

  return (
    <>
      <PageHeader back={{ href: `/w/${slug}/deals`, label: "All deals" }} title={`Edit ${deal.name}`} description="To change its stage, move it on the board." />
      <ApiForm method="PATCH" endpoint={`/api/organizations/${slug}/deals/${deal.id}`} detailPath={path} cancelPath={`${path}/${deal.id}`} submitLabel="Save changes" successMessage="Deal saved">
        <DealFields {...options} values={deal} />
      </ApiForm>
    </>
  );
}
