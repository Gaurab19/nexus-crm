import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Props = Omit<React.ComponentProps<typeof Input>, "id" | "name"> & {
  name: string;
  label: string;
  description?: string;
  error?: string;
  /** Placed inside the input at its end, such as a button. */
  adornment?: React.ReactNode;
};

/** Input with its label, hint and error connected for screen readers. */
export function TextField({ name, label, description, error, adornment, className, ...inputProps }: Props) {
  const describedBy = [description && `${name}-hint`, error && `${name}-error`].filter(Boolean).join(" ");
  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <div className="relative">
        <Input
          id={name}
          name={name}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={cn("h-9", adornment && "pr-10", className)}
          {...inputProps}
        />
        {adornment && <div className="absolute inset-y-0 right-1 flex items-center">{adornment}</div>}
      </div>
      {description && <FieldDescription id={`${name}-hint`}>{description}</FieldDescription>}
      {error && <FieldError id={`${name}-error`}>{error}</FieldError>}
    </Field>
  );
}
