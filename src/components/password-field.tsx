"use client";

import { EyeIcon, EyeOffIcon } from "lucide-react";
import { useState } from "react";
import { TextField } from "@/components/text-field";
import { Button } from "@/components/ui/button";

/** Hidden by default, with a button to check what was typed. */
export function PasswordField(props: Omit<React.ComponentProps<typeof TextField>, "type" | "adornment">) {
  const [visible, setVisible] = useState(false);
  const label = visible ? "Hide password" : "Show password";
  return (
    <TextField
      {...props}
      type={visible ? "text" : "password"}
      autoCapitalize="none"
      spellCheck={false}
      adornment={
        // type="button", because a button in a form submits it by default.
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={label}
          title={label}
          aria-controls={props.name}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOffIcon /> : <EyeIcon />}
        </Button>
      }
    />
  );
}
