"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { apiRequest } from "@/lib/api-client";

/** For actions that can't be undone: asks first, then sends a DELETE. */
export function ConfirmButton({ endpoint, title, description, label, successMessage, leaveTo, trigger }: {
  endpoint: string;
  title: string;
  description: string;
  label: string;
  successMessage: string;
  /** Where to go afterwards, if this page will no longer be available. */
  leaveTo?: string;
  trigger: React.ReactElement;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  async function confirm() {
    setPending(true);
    const { error } = await apiRequest("DELETE", endpoint);
    setPending(false);
    setOpen(false);
    if (error) return void toast.error(error.message);
    if (leaveTo) return window.location.assign(leaveTo);
    toast.success(successMessage);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
          <Button variant="destructive" onClick={confirm} disabled={pending}>{label}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
