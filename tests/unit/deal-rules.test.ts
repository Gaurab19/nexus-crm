import { expect, test } from "vitest";
import { decideMove, type StageKind } from "@/modules/deals/rules";

const stage = (kind: StageKind) => ({ id: kind, name: kind, kind });

test.each([
  ["open", "open", { allowed: true, closes: false }],
  ["open", "won", { allowed: true, closes: true }],
  ["open", "lost", { allowed: true, closes: true }],
] as const)("%s to %s is allowed", (from, to, expected) => {
  expect(decideMove(stage(from), stage(to))).toEqual(expected);
});

test.each([["won", "open"], ["won", "lost"], ["lost", "won"], ["lost", "open"]] as const)("%s to %s is refused", (from, to) => {
  expect(decideMove(stage(from), stage(to)).allowed).toBe(false);
});
