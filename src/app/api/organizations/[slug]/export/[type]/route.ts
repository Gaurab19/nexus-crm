import { NotFoundError } from "@/lib/errors";
import { route } from "@/lib/http";
import { requireApiWorkspace } from "@/modules/organizations/context";
import { exportCsv } from "@/modules/transfer/export";
import { EXPORTS } from "@/modules/transfer/schemas";

type Context = { params: Promise<{ slug: string; type: string }> };

export const GET = route(async (request: Request, { params }: Context) => {
  const { slug, type: requested } = await params;
  const context = await requireApiWorkspace(request, slug);
  const type = EXPORTS.find((name) => name === requested);
  if (!type) throw new NotFoundError();
  return new Response(await exportCsv(context, type), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${slug}-${type}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
});
