"use client";

import { FileSpreadsheetIcon, UploadIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { linkButton } from "@/components/link-button";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { apiRequest } from "@/lib/api-client";
import type { ImportResult } from "../schemas";

const contacts = (count: number) => `${count} ${count === 1 ? "contact" : "contacts"}`;

export function ImportForm({ slug }: { slug: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<{ name: string; csv: string; importId: string }>();
  const [result, setResult] = useState<ImportResult>();
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function send(chosen: NonNullable<typeof file>, dryRun: boolean) {
    setPending(true);
    setError(undefined);
    const reply = await apiRequest<ImportResult>("POST", `/api/organizations/${slug}/contacts/import`, { csv: chosen.csv, importId: chosen.importId, dryRun });
    setPending(false);
    if (reply.error) {
      setError(reply.error.fieldErrors?.csv?.[0] ?? reply.error.message);
      return;
    }
    setResult(reply.data);
    setDone(!dryRun);
    if (!dryRun) router.refresh();
  }

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0];
    // Lets the same file be chosen again after correcting it.
    event.target.value = "";
    if (!picked) return;
    setResult(undefined);
    setDone(false);
    setFile(undefined);
    if (picked.size > 1_000_000) return setError("Use a file smaller than 1 MB.");
    const chosen = { name: picked.name, csv: await picked.text(), importId: crypto.randomUUID() };
    setFile(chosen);
    await send(chosen, true);
  }

  return (
    <div className="flex flex-col items-start gap-5 text-sm">
      <input ref={inputRef} type="file" accept=".csv,text/csv" onChange={handleFile} className="sr-only" aria-label="CSV file" tabIndex={-1} />
      {!done && (
        <Button variant={result ? "outline" : "default"} size="lg" onClick={() => inputRef.current?.click()} disabled={pending}>
          <UploadIcon />{file ? "Choose another file" : "Choose a CSV file"}
        </Button>
      )}
      {error && <FieldError>{error}</FieldError>}
      <div role="status" className="flex w-full flex-col gap-4">
        {pending && <p className="text-muted-foreground">{result ? "Importing…" : "Checking the file…"}</p>}
        {result && !pending && (
          <>
            <div className="rounded-xl border bg-brand p-4">
              <p className="flex items-center gap-2 font-semibold"><FileSpreadsheetIcon className="size-4 text-primary" aria-hidden />{file?.name}</p>
              <p className="mt-1">
                {done ? `${contacts(result.added)} added.` : `${contacts(result.added)} ready to add.`}
                {result.newCompanies > 0 && ` ${result.newCompanies} new ${result.newCompanies === 1 ? "company" : "companies"}${done ? " created" : " will be created"}.`}
                {result.duplicates > 0 && ` ${contacts(result.duplicates)} skipped, already saved.`}
              </p>
            </div>
            {result.problems.length > 0 && (
              <div>
                <p className="font-medium">{done ? "These rows were left out:" : "These rows will be left out unless you correct the file:"}</p>
                <ul className="mt-2 flex flex-col gap-1 text-muted-foreground">
                  {result.problems.map(({ row, message }) => <li key={row}>Row {row}: {message}</li>)}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
      {result && !done && result.added > 0 && (
        <Button size="lg" onClick={() => send(file!, false)} disabled={pending}>Import {contacts(result.added)}</Button>
      )}
      {done && <Link href={`/w/${slug}/contacts`} className={linkButton({ size: "lg" })}>See contacts</Link>}
    </div>
  );
}
