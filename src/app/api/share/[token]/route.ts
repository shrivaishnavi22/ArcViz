import { NextRequest } from "next/server";
import { db } from "@/db";
import { sharedProjects, projects, customizations } from "@/db/schema";
import { eq } from "drizzle-orm";
import { ok, fail } from "@/lib/api-helpers";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await ctx.params;
    const shares = await db.select().from(sharedProjects).where(eq(sharedProjects.shareToken, token));
    if (!shares[0]) return fail("Share link invalid", 404);
    const proj = await db.select().from(projects).where(eq(projects.id, shares[0].projectId));
    const cust = await db.select().from(customizations).where(eq(customizations.projectId, shares[0].projectId));
    return ok({ share: shares[0], project: proj[0] ?? null, design: cust[0]?.state ?? null });
  } catch (e: unknown) {
    return fail(e instanceof Error ? e.message : "Failed", 500);
  }
}
