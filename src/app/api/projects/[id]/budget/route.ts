import { NextRequest } from "next/server";
import { db } from "@/db";
import { customizations, budgetEstimates } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { ok, fail } from "@/lib/api-helpers";
import { computeBudget } from "@/lib/budget";
import type { DesignState } from "@/lib/types";

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const body = await req.json().catch(() => ({}));
    const cust = await db.select().from(customizations).where(eq(customizations.projectId, id));
    if (!cust[0]) return fail("No design saved yet", 400);
    const design = cust[0].state as unknown as DesignState;
    const result = computeBudget(design, {
      priceOverrides: body.priceOverrides ?? {},
      laborPct: body.laborPct ?? 18,
      contingencyPct: body.contingencyPct ?? 8,
    });
    const [saved] = await db.insert(budgetEstimates).values({
      projectId: id,
      inputs: { priceOverrides: body.priceOverrides ?? {}, laborPct: body.laborPct ?? 18, contingencyPct: body.contingencyPct ?? 8 },
      breakdown: result,
      total: result.total,
    }).returning();
    return ok({ budget: result, record: saved });
  } catch (e: unknown) {
    return fail(e instanceof Error ? e.message : "Failed", 500);
  }
}

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const rows = await db.select().from(budgetEstimates).where(eq(budgetEstimates.projectId, id)).orderBy(desc(budgetEstimates.createdAt));
    // Live compute too
    const cust = await db.select().from(customizations).where(eq(customizations.projectId, id));
    let live = null;
    if (cust[0]) {
      const { computeBudget: cb } = await import("@/lib/budget");
      live = cb(cust[0].state as unknown as DesignState, {});
    }
    return ok({ history: rows, live });
  } catch (e: unknown) {
    return fail(e instanceof Error ? e.message : "Failed", 500);
  }
}
