import { NextRequest } from "next/server";
import { db } from "@/db";
import { customizations } from "@/db/schema";
import { eq } from "drizzle-orm";
import { ok, fail } from "@/lib/api-helpers";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const rows = await db.select().from(customizations).where(eq(customizations.projectId, id));
    return ok({ customization: rows[0]?.state ?? null });
  } catch (e: unknown) {
    return fail(e instanceof Error ? e.message : "Failed", 500);
  }
}

export async function PUT(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const body = await req.json();
    const state = body.state;
    if (!state) return fail("Missing state", 400);
    const rows = await db.select().from(customizations).where(eq(customizations.projectId, id));
    if (rows[0]) {
      const [updated] = await db.update(customizations).set({ state, updatedAt: new Date() }).where(eq(customizations.projectId, id)).returning();
      return ok({ customization: updated.state });
    }
    const [created] = await db.insert(customizations).values({ projectId: id, state }).returning();
    return ok({ customization: created.state }, 201);
  } catch (e: unknown) {
    return fail(e instanceof Error ? e.message : "Failed", 500);
  }
}
