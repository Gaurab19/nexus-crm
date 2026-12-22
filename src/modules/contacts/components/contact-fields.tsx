import { FormSelect, FormText } from "@/components/api-form";
import { PhoneField } from "@/components/phone-field";
import { capitalize } from "@/lib/format";
import { LEAD_SOURCES } from "../schemas";

type Values = Partial<Record<"name" | "email" | "phone" | "jobTitle" | "leadSource" | "companyId", string | null>> & { tags?: string[] };

export function ContactFields({ values = {}, companies }: { values?: Values; companies: { value: string; label: string }[] }) {
  return (
    <>
      <FormText name="name" label="Name" defaultValue={values.name ?? ""} />
      <FormText name="email" label="Email" type="email" defaultValue={values.email ?? ""} />
      <PhoneField defaultValue={values.phone} />
      <FormText name="jobTitle" label="Job title" defaultValue={values.jobTitle ?? ""} />
      <FormSelect name="companyId" label="Company" emptyLabel="No company" options={companies} defaultValue={values.companyId} />
      <FormSelect
        name="leadSource"
        label="Lead source"
        emptyLabel="Not set"
        options={LEAD_SOURCES.map((value) => ({ value, label: capitalize(value) }))}
        defaultValue={values.leadSource}
      />
      <FormText name="tags" label="Tags" description="Separate tags with commas." defaultValue={values.tags?.join(", ") ?? ""} />
    </>
  );
}
