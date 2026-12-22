import { FormSelect, FormText } from "@/components/api-form";
import { COMPANY_SIZES } from "../schemas";

type Values = Partial<Record<"name" | "industry" | "website" | "size" | "address", string | null>>;

export function CompanyFields({ values = {} }: { values?: Values }) {
  return (
    <>
      <FormText name="name" label="Name" defaultValue={values.name ?? ""} />
      <FormText name="website" label="Website" placeholder="example.com" inputMode="url" defaultValue={values.website ?? ""} />
      <FormText name="industry" label="Industry" defaultValue={values.industry ?? ""} />
      <FormSelect
        name="size"
        label="Employees"
        emptyLabel="Not set"
        options={COMPANY_SIZES.map((value) => ({ value, label: value.replace("-", "–") }))}
        defaultValue={values.size}
      />
      <FormText name="address" label="Address" defaultValue={values.address ?? ""} />
    </>
  );
}
