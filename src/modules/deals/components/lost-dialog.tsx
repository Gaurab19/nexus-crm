"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { LOST_REASONS } from "../schemas";

/** Asked at the moment of losing, because nobody remembers why a month later. Skipping it is allowed. */
export function LostDialog({ dealName, onConfirm, onCancel }: { dealName: string; onConfirm: (reason?: string) => void; onCancel: () => void }) {
  const [reason, setReason] = useState<string>();
  return (
    <Dialog open onOpenChange={(open) => !open && onCancel()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Why was this deal lost?</DialogTitle>
          <DialogDescription>{dealName}. Your reports add these up, so you can see what to change.</DialogDescription>
        </DialogHeader>
        <fieldset className="grid gap-2 sm:grid-cols-2">
          <legend className="sr-only">Reason</legend>
          {LOST_REASONS.map((option) => (
            <label key={option} className="cursor-pointer rounded-lg border px-3 py-2 text-sm transition-colors hover:bg-muted has-checked:border-primary has-checked:bg-primary/10 has-checked:font-medium has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
              <input type="radio" name="reason" checked={reason === option} onChange={() => setReason(option)} className="sr-only" />
              {option}
            </label>
          ))}
        </fieldset>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>Cancel</Button>
          <Button onClick={() => onConfirm(reason)}>{reason ? "Mark as lost" : "Mark as lost without a reason"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
