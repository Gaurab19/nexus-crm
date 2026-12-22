"use client";

import { CheckIcon, RotateCcwIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { LostDialog } from "./lost-dialog";
import type { Stage } from "../rules";

/** Where the deal is, and buttons to move it. */
export function StageSteps({ slug, dealId, dealName, stages, stageId, lostReason, disabled }: { slug: string; dealId: string; dealName: string; lostReason: string | null; stages: Stage[]; stageId: string; disabled: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [askingWhy, setAskingWhy] = useState<Stage>();
  const current = stages.find(({ id }) => id === stageId)!;
  const open = stages.filter(({ kind }) => kind === "open");
  const position = open.findIndex(({ id }) => id === stageId);

  async function send(action: "move" | "reopen", toStageId?: string, reason?: string) {
    setPending(true);
    const { error } = await apiRequest("POST", `/api/organizations/${slug}/deals/${dealId}/${action}`, { fromStageId: stageId, toStageId, lostReason: reason });
    setPending(false);
    if (error) toast.error(error.message);
    router.refresh();
  }

  if (current.kind !== "open") {
    return (
      <div className={cn("flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm", current.kind === "won" ? "border-primary/30 bg-primary/5" : "bg-muted")}>
        <p className="font-medium">{current.kind === "won" ? "This deal is won." : `This deal is lost.${lostReason ? ` ${lostReason}.` : ""}`}</p>
        <Button variant="outline" onClick={() => send("reopen")} disabled={pending || disabled}><RotateCcwIcon />Reopen</Button>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <ol className="flex min-w-0 flex-1 basis-80 flex-wrap gap-1.5">
        {open.map((stage, index) => (
          <li key={stage.id} className="flex-1 basis-28">
            <button
              type="button"
              disabled={pending || disabled || index === position}
              aria-current={index === position ? "step" : undefined}
              onClick={() => send("move", stage.id)}
              className={cn(
                "flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border bg-card px-2 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 enabled:hover:border-primary/50",
                index < position && "border-primary/25 bg-primary/10",
                index === position && "border-primary bg-primary font-medium text-primary-foreground",
              )}
            >
              {index < position && <CheckIcon className="size-3.5" aria-hidden />}
              <span className="truncate">{stage.name}</span>
            </button>
          </li>
        ))}
      </ol>
      <div className="flex gap-2">
        {stages.filter(({ kind }) => kind !== "open").map((stage) => (
          <Button key={stage.id} variant={stage.kind === "won" ? "default" : "outline"} size="lg" disabled={pending || disabled} onClick={() => (stage.kind === "lost" ? setAskingWhy(stage) : send("move", stage.id))}>
            Mark as {stage.name.toLowerCase()}
          </Button>
        ))}
      </div>
      {askingWhy && (
        <LostDialog
          dealName={dealName}
          onCancel={() => setAskingWhy(undefined)}
          onConfirm={(reason) => {
            setAskingWhy(undefined);
            void send("move", askingWhy.id, reason);
          }}
        />
      )}
    </div>
  );
}
