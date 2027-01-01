import { NextRequest } from "next/server";
import { db } from "@/db";
import { projects, generatedModels, customizations } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { ok, fail } from "@/lib/api-helpers";
import { geometryStats } from "@/lib/geometry";
import { emptyDesignState } from "@/lib/types";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const rows = await db.select().from(projects).where(eq(projects.id, id));
    if (!rows[0]) return fail("Not found", 404);
    const models = await db.select().from(generatedModels).where(eq(generatedModels.projectId, id)).orderBy(desc(generatedModels.createdAt));
    return ok({ layout: rows[0].currentLayout, project: rows[0], models });
  } catch (e: unknown) {
    return fail(e instanceof Error ? e.message : "Failed", 500);
  }
}

export async function PUT(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const body = await req.json();
    const geometry = body.geometry;
    if (!geometry?.floors?.length) return fail("Invalid geometry: missing floors", 400);
    // Basic structural validation
    for (const f of geometry.floors) {
      if (!Array.isArray(f.walls) || !Array.isArray(f.rooms)) return fail(`Invalid floor ${f.floor}: walls/rooms must be arrays`, 400);
    }
    const stats = geometryStats(geometry);
    await db.update(projects).set({ currentLayout: geometry, status: "layout-reviewed", updatedAt: new Date() }).where(eq(projects.id, id));
    const existing = await db.select().from(generatedModels).where(eq(generatedModels.projectId, id));
    const [model] = await db.insert(generatedModels).values({
      projectId: id,
      version: existing.length + 1,
      geometry,
      stats,
    }).returning();
    // Sync customization geometry
    const cust = await db.select().from(customizations).where(eq(customizations.projectId, id));
    if (cust[0]) {
      const state = cust[0].state as Record<string, unknown>;
      await db.update(customizations).set({ state: { ...state, geometry, updatedAt: new Date().toISOString() } as never, updatedAt: new Date() }).where(eq(customizations.projectId, id));
    } else {
      await db.insert(customizations).values({ projectId: id, state: { ...emptyDesignState(), geometry } as never });
    }
    return ok({ layout: geometry, stats, model });
  } catch (e: unknown) {
    return fail(e instanceof Error ? e.message : "Failed", 500);
  }
}
