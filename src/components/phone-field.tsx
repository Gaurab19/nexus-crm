"use client";

import { useState } from "react";
import { useFieldError } from "@/components/api-form";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { COUNTRY_CODES, DEFAULT_CODE, normalizePhone, PHONE_DIGITS, phoneProblem, splitPhone } from "@/lib/phone";
import { useTypedBeforeLoad } from "@/lib/typed-before-load";

/** A country code and ten digits, sent as one `phone` value. */
export function PhoneField({ defaultValue }: { defaultValue?: string | null }) {
  const saved = defaultValue ? splitPhone(defaultValue) : null;
  // A number saved before the ten-digit rule is shown as it is, and sent only if someone changes it. Otherwise nobody
  // could correct a job title without fixing the phone number first.
  const isOld = Boolean(defaultValue && !saved);
  const [code, setCode] = useState<string>(saved?.code ?? DEFAULT_CODE);
  const [digits, setDigits] = useState(saved?.digits ?? defaultValue ?? "");
  const [changed, setChanged] = useState(false);
  const [left, setLeft] = useState(false);
  const inputRef = useTypedBeforeLoad(setDigits);

  const serverError = useFieldError("phone");
  const untouchedOld = isOld && !changed;
  const problem = left && digits && !untouchedOld ? phoneProblem(digits) : undefined;
  const error = problem ?? (untouchedOld || (digits && !phoneProblem(digits)) ? undefined : serverError);

  function handleChange(value: string) {
    setChanged(true);
    // Pasting a whole number, code included, fills in both parts.
    const pasted = /^\s*(\+|977\d{10})/.test(value) ? normalizePhone(value) : null;
    const parts = pasted && splitPhone(pasted);
    if (parts) setCode(parts.code);
    setDigits(parts ? parts.digits : value.replace(/\D/g, ""));
  }

  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor="phone">Phone</FieldLabel>
      <div className="flex gap-2">
        <NativeSelect
          className="w-36 shrink-0 [&_select]:h-9"
          aria-label="Country code"
          value={code}
          onChange={(event) => {
            setCode(event.target.value);
            setChanged(true);
          }}
        >
          {COUNTRY_CODES.map((option) => <NativeSelectOption key={option.code} value={option.code}>{option.code} {option.country}</NativeSelectOption>)}
        </NativeSelect>
        <Input
          ref={inputRef}
          id="phone"
          type="tel"
          inputMode="numeric"
          autoComplete="off"
          placeholder="9812345678"
          className="h-9 tabular-nums"
          value={digits}
          onChange={(event) => handleChange(event.target.value)}
          onBlur={() => setLeft(true)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "phone-hint phone-error" : "phone-hint"}
        />
      </div>
      {!untouchedOld && <input type="hidden" name="phone" value={digits && code + digits} />}
      <FieldDescription id="phone-hint">
        {untouchedOld ? "This older number doesn't have the new format. It stays as it is until you change it." : `${PHONE_DIGITS} digits, without the country code.`}
      </FieldDescription>
      {error && <FieldError id="phone-error">{error}</FieldError>}
    </Field>
  );
}
