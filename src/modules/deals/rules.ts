export type StageKind = "open" | "won" | "lost";
export type Stage = { id: string; name: string; kind: StageKind };

export type MoveDecision = { allowed: true; closes: boolean } | { allowed: false; reason: string };

/**
 * Open deals can go to any stage, forwards or backwards, because real sales do. A closed deal can't be moved at all:
 * it has to be reopened first, so that a stray drag never rewrites won revenue.
 */
export function decideMove(from: Stage, to: Stage): MoveDecision {
  if (from.kind !== "open") {
    return { allowed: false, reason: `This deal is already ${from.kind}. Reopen it before moving it.` };
  }
  return { allowed: true, closes: to.kind !== "open" };
}
