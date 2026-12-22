import type { Metadata } from "next";
import { PageHeader, Panel } from "@/components/page";
import { linkButton } from "@/components/link-button";
import { requireWorkspace } from "@/modules/organizations/context";
import { ImportForm } from "@/modules/transfer/components/import-form";
import { MAX_ROWS } from "@/modules/transfer/schemas";

export const metadata: Metadata = { title: "Import contacts" };

const TEMPLATE = "Name,Email,Phone,Job title,Company,Lead source,Tags\r\nSample Person,sample@example.com,9812345678,Manager,Sample Company,referral,\"vip, partner\"\r\n";

const COLUMNS = [
  ["Name", "Required"],
  ["Email", "Contacts whose email you already have are skipped"],
  ["Phone", "10 digits. +977 is added when there is no country code"],
  ["Company", "Created if you don't have it yet"],
  ["Job title, Lead source, Tags", "Optional. Separate tags with commas"],
];

export default async function ImportPage({ params }: PageProps<"/w/[slug]/contacts/import">) {
  const { slug } = await params;
  await requireWorkspace(slug);
  return (
    <>
      <PageHeader
        back={{ href: `/w/${slug}/contacts`, label: "All contacts" }}
        title="Import contacts"
        description="Bring your list from Excel, Google Sheets or another CRM. Nothing is saved until you confirm."
      />
      <div className="grid items-start gap-5 lg:grid-cols-3">
        <Panel title="Your file" className="lg:col-span-2"><ImportForm slug={slug} /></Panel>
        <Panel title="How the file should look">
          <div className="flex flex-col items-start gap-4 text-sm">
            <p className="text-muted-foreground">Save your spreadsheet as CSV, with these titles in the first row. Up to {MAX_ROWS} contacts at a time.</p>
            <dl className="flex flex-col gap-3">
              {COLUMNS.map(([name, detail]) => (
                <div key={name}><dt className="font-medium">{name}</dt><dd className="text-muted-foreground">{detail}</dd></div>
              ))}
            </dl>
            <a href={`data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE)}`} download="contacts-template.csv" className={linkButton({ variant: "outline" })}>Download a template</a>
          </div>
        </Panel>
      </div>
    </>
  );
}
