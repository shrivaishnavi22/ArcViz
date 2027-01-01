import { NextRequest } from "next/server";
import { db } from "@/db";
import { projectVersions, customizationVersions, customizations } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { ok, fail } from "@/lib/api-helpers";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const pv = await db.select().from(projectVersions).where(eq(projectVersions.projectId, id)).orderBy(desc(projectVersions.createdAt));
    const cv = await db.select().from(customizationVersions).where(eq(customizationVersions.projectId, id)).orderBy(desc(customizationVersions.createdAt));
    return ok({ versions: pv, customizationVersions: cv });
  } catch (e: unknown) {
    return fail(e instanceof Error ? e.message : "Failed", 500);
  }
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const body = await req.json().catch(() => ({}));
    const name = (body.name as string) || `Version ${new Date().toLocaleString()}`;
    // Snapshot current customization state
    const cust = await db.select().from(customizations).where(eq(customizations.projectId, id));
    const snapshot = cust[0]?.state ?? body.snapshot ?? null;
    if (!snapshot) return fail("Nothing to snapshot — design is empty", 400);
    const [pv] = await db.insert(projectVersions).values({ projectId: id, name, snapshot }).returning();
    await db.insert(customizationVersions).values({ projectId: id, name, snapshot });
    return ok({ version: pv }, 201);
  } catch (e: unknown) {
    return fail(e instanceof Error ? e.message : "Failed", 500);
  }
}
