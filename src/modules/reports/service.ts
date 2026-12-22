import "server-only";
import { and, count, eq, gte, isNull, ne, sql, sum } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { deals, notes, pipelineStages } from "@/db/schema";
import { CURRENCIES } from "@/lib/money";
import { optionalFilter } from "@/lib/validation";
import { assertCan, type WorkspaceContext } from "@/modules/organizations/context";
import { listMembers } from "@/modules/organizations/service";

export const PERIODS = ["3", "6", "12"] as const;
export const reportSchema = z.object({ months: optionalFilter(PERIODS), currency: optionalFilter(CURRENCIES) });

/** The last `months` calendar months in UTC, oldest first, as "2026-12". */
export function monthsUntil(now: Date, months: number): string[] {
  return Array.from({ length: months }, (_, i) =>
    new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1 - i), 1)).toISOString().slice(0, 7),
  );
}

/** Covers deals in one currency, because amounts in different ones can't be added. Archived deals are left out. */
export async function getReport(context: WorkspaceContext, filters: z.output<typeof reportSchema>, now = new Date()) {
  assertCan(context, "records:read");
  const organizationId = context.organization.id;
  const currency = filters.currency ?? context.organization.currency;
  const months = monthsUntil(now, Number(filters.months ?? "6"));
  const since = new Date(`${months[0]}-01T00:00:00Z`);

  const stageJoin = and(eq(pipelineStages.organizationId, deals.organizationId), eq(pipelineStages.id, deals.stageId));
  const live = and(eq(deals.organizationId, organizationId), isNull(deals.archivedAt));
  const counted = and(live, eq(deals.currency, currency));
  const month = sql<string>`to_char(${deals.closedAt} at time zone 'UTC', 'YYYY-MM')`;
  const value = sum(deals.valueMinor).mapWith(Number);

  const [closed, open, reasons, logged, used, members] = await Promise.all([
    db
      .select({
        kind: pipelineStages.kind,
        month,
        ownerUserId: deals.ownerUserId,
        deals: count(),
        minor: value,
        days: sql<number>`sum(extract(epoch from ${deals.closedAt} - ${deals.createdAt}) / 86400)`.mapWith(Number),
      })
      .from(deals)
      .innerJoin(pipelineStages, stageJoin)
      .where(and(counted, ne(pipelineStages.kind, "open"), gte(deals.closedAt, since)))
      .groupBy(pipelineStages.kind, month, deals.ownerUserId),
    db
      .select({ ownerUserId: deals.ownerUserId, minor: value })
      .from(deals)
      .innerJoin(pipelineStages, stageJoin)
      .where(and(counted, eq(pipelineStages.kind, "open")))
      .groupBy(deals.ownerUserId),
    db
      .select({ reason: deals.lostReason, deals: count() })
      .from(deals)
      .innerJoin(pipelineStages, stageJoin)
      .where(and(counted, eq(pipelineStages.kind, "lost"), gte(deals.closedAt, since)))
      .groupBy(deals.lostReason)
      .orderBy(sql`count(*) desc`),
    db
      .select({ userId: notes.authorUserId, total: count() })
      .from(notes)
      .where(and(eq(notes.organizationId, organizationId), ne(notes.kind, "note"), gte(notes.createdAt, since)))
      .groupBy(notes.authorUserId),
    db.selectDistinct({ currency: deals.currency }).from(deals).where(live),
    listMembers(context),
  ]);

  const total = (rows: typeof closed) => rows.reduce((sums, row) => ({ deals: sums.deals + row.deals, minor: sums.minor + row.minor, days: sums.days + row.days }), { deals: 0, minor: 0, days: 0 });
  const won = closed.filter(({ kind }) => kind === "won");
  const lost = closed.filter(({ kind }) => kind === "lost");
  const wonTotal = total(won);
  const lostTotal = total(lost);
  const person = (userId: string | null, name: string) => {
    const mine = <T extends { ownerUserId: string | null }>(rows: T[]) => rows.filter(({ ownerUserId }) => ownerUserId === userId);
    return {
      userId,
      name,
      won: total(mine(won)),
      lost: total(mine(lost)).deals,
      openMinor: mine(open).reduce((sums, { minor }) => sums + minor, 0),
      logged: logged.find((row) => row.userId === userId)?.total ?? 0,
    };
  };
  const nobody = person(null, "No owner");

  return {
    currency,
    currencies: [...new Set([context.organization.currency, currency, ...used.map((row) => row.currency)])].sort(),
    wonMinor: wonTotal.minor,
    wonDeals: wonTotal.deals,
    lostDeals: lostTotal.deals,
    winRate: wonTotal.deals + lostTotal.deals ? wonTotal.deals / (wonTotal.deals + lostTotal.deals) : null,
    averageMinor: wonTotal.deals ? Math.round(wonTotal.minor / wonTotal.deals) : null,
    averageDays: wonTotal.deals ? wonTotal.days / wonTotal.deals : null,
    months: months.map((name) => {
      const { deals, minor } = total(won.filter((row) => row.month === name));
      return { month: name, deals, minor };
    }),
    people: [...members.map(({ userId, name }) => person(userId, name)), ...(nobody.won.deals || nobody.lost || nobody.openMinor ? [nobody] : [])].sort((a, b) => b.won.minor - a.won.minor),
    reasons: reasons.map(({ reason, deals }) => ({ reason: reason ?? "No reason given", deals })),
  };
}
export type Report = Awaited<ReturnType<typeof getReport>>;
