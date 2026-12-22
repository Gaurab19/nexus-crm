import { FormSelect, FormText } from "@/components/api-form";
import { CURRENCIES, moneyInput } from "@/lib/money";

type Option = { value: string; label: string };
type Values = Partial<Record<"name" | "currency" | "contactId" | "companyId" | "ownerUserId" | "expectedCloseOn", string | null>> & {
  valueMinor?: number;
};

export function DealFields({ values = {}, contacts, companies, members }: {
  values?: Values;
  contacts: Option[];
  companies: Option[];
  members: Option[];
}) {
  return (
    <>
      <FormText name="name" label="Deal name" defaultValue={values.name ?? ""} />
      <FormText
        name="value"
        label="Value"
        inputMode="decimal"
        defaultValue={values.valueMinor === undefined ? "" : moneyInput(values.valueMinor)}
      />
      <FormSelect name="currency" label="Currency" options={CURRENCIES.map((value) => ({ value, label: value }))} defaultValue={values.currency ?? "NPR"} />
      <FormSelect name="companyId" label="Company" emptyLabel="No company" options={companies} defaultValue={values.companyId} />
      <FormSelect name="contactId" label="Contact" emptyLabel="No contact" options={contacts} defaultValue={values.contactId} />
      <FormSelect name="ownerUserId" label="Owner" emptyLabel="No owner" options={members} defaultValue={values.ownerUserId} />
      <FormText name="expectedCloseOn" label="Expected to close" type="date" defaultValue={values.expectedCloseOn ?? ""} />
    </>
  );
}
