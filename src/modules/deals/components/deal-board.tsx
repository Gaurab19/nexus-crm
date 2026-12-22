"use client";

import { ArrowRightIcon, RotateCcwIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useOptimistic, useState } from "react";
import { toast } from "sonner";
import { Avatar, linkClass } from "@/components/page";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { apiRequest } from "@/lib/api-client";
import { formatDate } from "@/lib/format";
import { formatMoney, formatTotals, totalsByCurrency } from "@/lib/money";
import { cn } from "@/lib/utils";
import { LostDialog } from "./lost-dialog";
import type { Stage } from "../rules";

type BoardDeal = {
  id: string;
  name: string;
  valueMinor: number;
  currency: string;
  stageId: string;
  companyName: string | null;
  contactName: string | null;
  ownerName: string | null;
  expectedCloseOn: string | null;
};

export function DealBoard({ slug, stages, deals, today }: { slug: string; today: string; stages: Stage[]; deals: BoardDeal[] }) {
  const router = useRouter();
  const [losing, setLosing] = useState<{ deal: BoardDeal; to: Stage }>();
  const [draggedId, setDraggedId] = useState<string>();
  const [overStageId, setOverStageId] = useState<string>();
  // Shows the move at once. When the request ends, React goes back to what the server says, so a refused move undoes itself.
  const [shown, showMove] = useOptimistic(deals, (current, move: { id: string; stageId: string }) =>
    current.map((deal) => (deal.id === move.id ? { ...deal, stageId: move.stageId } : deal)),
  );
  const firstOpen = stages.find((stage) => stage.kind === "open")!;

  function requestMove(deal: BoardDeal, to: Stage) {
    if (to.kind === "lost") setLosing({ deal, to });
    else send(deal, to, "move");
  }

  function send(deal: BoardDeal, to: Stage, action: "move" | "reopen", lostReason?: string) {
    startTransition(async () => {
      showMove({ id: deal.id, stageId: to.id });
      const { error } = await apiRequest("POST", `/api/organizations/${slug}/deals/${deal.id}/${action}`, {
        fromStageId: deal.stageId,
        toStageId: to.id,
        lostReason,
      });
      if (error) toast.error(error.message);
      else toast.success(`Moved to ${to.name}`);
      startTransition(() => router.refresh());
    });
  }

  function handleDrop(stage: Stage) {
    const deal = shown.find(({ id }) => id === draggedId);
    setDraggedId(undefined);
    setOverStageId(undefined);
    if (deal && deal.stageId !== stage.id) requestMove(deal, stage);
  }

  function renderColumn(stage: Stage) {
    const column = shown.filter((deal) => deal.stageId === stage.id);
    return (
      <section
        key={stage.id}
        aria-label={stage.name}
        onDragOver={(event) => {
          event.preventDefault();
          setOverStageId(stage.id);
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOverStageId(undefined);
        }}
        onDrop={(event) => {
          event.preventDefault();
          handleDrop(stage);
        }}
        className={cn(
          "flex min-w-56 flex-1 flex-col gap-3 rounded-2xl bg-primary/5 p-2.5 transition-colors lg:min-w-48",
          draggedId && overStageId === stage.id && "bg-primary/10 ring-2 ring-primary/50",
        )}
      >
        <div className="flex flex-col gap-0.5 px-1 pt-1">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <span aria-hidden className={cn("size-2 shrink-0 rounded-full", stage.kind === "open" ? "bg-primary/50" : stage.kind === "won" ? "bg-primary" : "bg-muted-foreground/60")} />
            <span className="truncate">{stage.name}</span>
            <span className="ml-auto rounded-full bg-foreground/6 px-1.5 text-xs font-medium text-muted-foreground tabular-nums">{column.length}</span>
          </h2>
          <p className="pl-4 text-xs text-muted-foreground tabular-nums">{column.length ? formatTotals(totalsByCurrency(column)) : "No deals"}</p>
        </div>
        <ul className="flex min-h-24 flex-1 flex-col gap-2">
          {column.map((deal) => (
            <li
              key={deal.id}
              draggable={stage.kind === "open"}
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("text/plain", deal.name);
                setDraggedId(deal.id);
              }}
              onDragEnd={() => {
                setDraggedId(undefined);
                setOverStageId(undefined);
              }}
              className={cn(
                "flex flex-col gap-2 rounded-xl border bg-card p-3 text-sm shadow-xs transition hover:border-primary/40 hover:shadow-md",
                stage.kind === "open" && "cursor-grab active:cursor-grabbing",
                draggedId === deal.id && "opacity-50",
              )}
            >
              <div className="min-w-0">
                <Link href={`/w/${slug}/deals/${deal.id}`} draggable={false} className={cn(linkClass, "break-words")}>
                  {deal.name}
                </Link>
                <p className="truncate text-muted-foreground">{deal.companyName ?? deal.contactName ?? "No company"}</p>
              </div>
              <p className="text-base font-semibold tabular-nums">{formatMoney(deal.valueMinor, deal.currency)}</p>
              {stage.kind === "open" && deal.expectedCloseOn && (
                <p className={cn("-mt-1 text-xs text-muted-foreground", deal.expectedCloseOn < today && "font-medium text-destructive")}>
                  {deal.expectedCloseOn < today ? "Late, due" : "Closes"} {formatDate(deal.expectedCloseOn)}
                </p>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                  {deal.ownerName && (
                    <>
                      <Avatar name={deal.ownerName} className="size-5 text-[0.6rem]" />
                      <span className="sr-only">Owner: {deal.ownerName}</span>
                    </>
                  )}
                </span>
                {stage.kind === "open" ? (
                  // Dragging needs a mouse. This does the same by keyboard, touch and screen reader.
                  <DropdownMenu>
                    <DropdownMenuTrigger render={<Button variant="ghost" size="xs" />} aria-label={`Move ${deal.name}`}>
                      Move
                      <ArrowRightIcon />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-44">
                      <DropdownMenuGroup>
                        <DropdownMenuLabel>Move to</DropdownMenuLabel>
                        {stages.filter(({ id }) => id !== stage.id).map((target) => (
                          <DropdownMenuItem key={target.id} onClick={() => requestMove(deal, target)}>
                            {target.name}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuGroup>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : (
                  <Button variant="ghost" size="xs" aria-label={`Reopen ${deal.name}`} onClick={() => send(deal, firstOpen, "reopen")}>
                    <RotateCcwIcon />
                    Reopen
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  const isOpen = (stage: Stage) => stage.kind === "open";
  // Won and Lost share a column, which leaves more room for the deals still in play.
  return (
    <div className="relative -mx-4 flex gap-3 overflow-x-auto px-4 pb-4 md:-mx-8 md:min-h-[calc(100dvh-11rem)] md:px-8">
      {stages.filter(isOpen).map(renderColumn)}
      <div className="flex min-w-56 flex-1 flex-col gap-3 lg:min-w-48">{stages.filter((stage) => !isOpen(stage)).map(renderColumn)}</div>
      {losing && (
        <LostDialog
          dealName={losing.deal.name}
          onCancel={() => setLosing(undefined)}
          onConfirm={(reason) => {
            setLosing(undefined);
            send(losing.deal, losing.to, "move", reason);
          }}
        />
      )}
    </div>
  );
}
