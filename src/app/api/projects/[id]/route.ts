import { NextRequest } from "next/server";
import { db } from "@/db";
import { projects } from "@/db/schema";
import { eq } from "drizzle-orm";
import { ok, fail } from "@/lib/api-helpers";
import { z } from "zod";

const UpdateProject = z.object({
  name: z.string().min(2).max(120).optional(),
  buildingType: z.string().optional(),
  floors: z.number().int().min(1).max(5).optional(),
  builtUpArea: z.number().min(100).max(100000).optional(),
  estimatedBudget: z.number().min(0).max(100000000).optional(),
  description: z.string().max(2000).optional(),
  status: z.string().optional(),
}).partial();

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const rows = await db.select().from(projects).where(eq(projects.id, id));
    if (!rows[0]) return fail("Project not found", 404);
    return ok({ project: rows[0] });
  } catch (e: unknown) {
    return fail(e instanceof Error ? e.message : "Failed", 500);
  }
}

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const body = await req.json();
    const parsed = UpdateProject.safeParse(body);
    if (!parsed.success) return fail("Invalid update", 400, parsed.error.flatten());
    const [row] = await db.update(projects).set({ ...parsed.data, updatedAt: new Date() }).where(eq(projects.id, id)).returning();
    if (!row) return fail("Project not found", 404);
    return ok({ project: row });
  } catch (e: unknown) {
    return fail(e instanceof Error ? e.message : "Failed", 500);
  }
}

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    await db.delete(projects).where(eq(projects.id, id));
    return ok({ deleted: true });
  } catch (e: unknown) {
    return fail(e instanceof Error ? e.message : "Failed", 500);
  }
}
