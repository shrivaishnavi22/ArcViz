import { NextRequest } from "next/server";
import { db } from "@/db";
import { projectVersions, customizations } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { ok, fail } from "@/lib/api-helpers";

export async function POST(_req: NextRequest, ctx: { params: Promise<{ id: string; versionId: string }> }) {
  try {
    const { id, versionId } = await ctx.params;
    const rows = await db.select().from(projectVersions).where(and(eq(projectVersions.id, versionId), eq(projectVersions.projectId, id)));
    if (!rows[0]) return fail("Version not found", 404);
    const snapshot = rows[0].snapshot;
    const cust = await db.select().from(customizations).where(eq(customizations.projectId, id));
    if (cust[0]) {
      await db.update(customizations).set({ state: snapshot as never, updatedAt: new Date() }).where(eq(customizations.projectId, id));
    } else {
      await db.insert(customizations).values({ projectId: id, state: snapshot as never });
    }
    return ok({ restored: true, state: snapshot });
  } catch (e: unknown) {
    return fail(e instanceof Error ? e.message : "Failed", 500);
  }
}
