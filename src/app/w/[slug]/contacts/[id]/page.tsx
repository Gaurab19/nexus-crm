import { MailIcon, MessageCircleIcon, PencilIcon, PhoneIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArchiveButton } from "@/components/archive-button";
import { LocalTime } from "@/components/local-time";
import { Avatar, Details, linkClass, PageHeader, Panel } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { linkButton } from "@/components/link-button";
import { capitalize, formatDate } from "@/lib/format";
import { parseId } from "@/lib/http";
import { formatPhone, splitPhone } from "@/lib/phone";
import { loadOr404 } from "@/lib/page";
import { ActivityFeed } from "@/modules/activities/components/activity-feed";
import { listActivities } from "@/modules/activities/service";
import { NoteForm } from "@/modules/contacts/components/note-form";
import { getContact, listNotes } from "@/modules/contacts/service";
import { DealList } from "@/modules/deals/components/deal-list";
import { listRelatedDeals } from "@/modules/deals/service";
import { requireWorkspace } from "@/modules/organizations/context";
import { TaskPanel } from "@/modules/tasks/components/task-panel";
import { TagList } from "@/modules/contacts/components/tag-list";
import { can } from "@/modules/organizations/permissions";

export const metadata: Metadata = { title: "Contact" };

export default async function ContactPage({ params }: PageProps<"/w/[slug]/contacts/[id]">) {
  const { slug, id } = await params;
  const context = await requireWorkspace(slug);
  const contact = await loadOr404(async () => getContact(context, parseId(id)));
  const [notes, deals, activities] = await Promise.all([
    listNotes(context, contact.id),
    listRelatedDeals(context, { contactId: contact.id }),
    listActivities(context, { contactId: contact.id }),
  ]);
  // WhatsApp needs a full international number, which older entries may not be.
  const whatsapp = contact.phone && splitPhone(contact.phone) ? `https://wa.me/${contact.phone.slice(1)}` : undefined;
  const phone = contact.phone ? `tel:${contact.phone.replace(/[^\d+]/g, "")}` : undefined;
  const endpoint = `/api/organizations/${slug}/contacts/${contact.id}`;

  return (
    <>
      <PageHeader
        back={{ href: `/w/${slug}/contacts`, label: "All contacts" }}
        media={<Avatar name={contact.name} className="size-14 text-lg" />}
        title={contact.name}
        description={[contact.jobTitle, contact.companyName].filter(Boolean).join(" at ") || undefined}
        actions={
          <>
            {contact.archivedAt && <Badge variant="outline">Archived</Badge>}
            {contact.email && <a href={`mailto:${contact.email}`} className={linkButton({ variant: "outline" })}><MailIcon />Email</a>}
            {phone && <a href={phone} className={linkButton({ variant: "outline" })}><PhoneIcon />Call</a>}
            {whatsapp && <a href={whatsapp} target="_blank" rel="noreferrer" className={linkButton({ variant: "outline" })}><MessageCircleIcon />WhatsApp</a>}
            {can(context.role, "records:archive") && <ArchiveButton endpoint={endpoint} archived={Boolean(contact.archivedAt)} />}
            <Link href={`/w/${slug}/contacts/${contact.id}/edit`} className={linkButton({ variant: "outline" })}><PencilIcon />Edit</Link>
          </>
        }
      />
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          <Panel title="Notes and calls">
            <div className="flex flex-col gap-5">
              <NoteForm endpoint={`${endpoint}/notes`} />
              {notes.length > 0 && (
                <ul className="flex flex-col gap-4">
                  {notes.map((note) => (
                    <li key={note.id} className="flex gap-3 text-sm">
                      <Avatar name={note.author} className="size-7" />
                      <div className="min-w-0 flex-1 rounded-xl rounded-tl-sm bg-muted px-3.5 py-2.5">
                        <p className="mb-1 text-xs text-muted-foreground"><span className="font-medium text-foreground">{note.author}</span>{note.kind !== "note" && ` logged ${note.kind === "email" ? "an" : "a"} ${note.kind}`}, <LocalTime value={note.createdAt} /></p>
                        <p className="break-words whitespace-pre-wrap">{note.body}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Panel>
          <TaskPanel context={context} link={{ contactId: contact.id }} />
          <Panel title="History"><ActivityFeed slug={slug} activities={activities} /></Panel>
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Panel title="Details">
            <Details
              items={[
                ["Email", contact.email && <a href={`mailto:${contact.email}`} className={linkClass}>{contact.email}</a>],
                ["Phone", contact.phone && <a href={phone} className={linkClass}>{formatPhone(contact.phone)}</a>],
                ["Company", contact.companyId && <Link href={`/w/${slug}/companies/${contact.companyId}`} className={linkClass}>{contact.companyName}</Link>],
                ["Lead source", contact.leadSource && capitalize(contact.leadSource)],
                ["Tags", contact.tags.length > 0 && <span key="tags" className="flex justify-end"><TagList slug={slug} tags={contact.tags} /></span>],
                ["Added", formatDate(contact.createdAt)],
              ]}
            />
          </Panel>
          <Panel
            title="Deals"
            action={<Link href={{ pathname: `/w/${slug}/deals/new`, query: { contactId: contact.id } }} className={linkButton({ variant: "ghost", size: "sm" })}>Add deal</Link>}
          >
            <DealList slug={slug} deals={deals} />
          </Panel>
        </div>
      </div>
    </>
  );
}
