import { NextRequest } from "next/server";
import { db } from "@/db";
import { sharedProjects } from "@/db/schema";
import { eq } from "drizzle-orm";
import { ok, fail } from "@/lib/api-helpers";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const rows = await db.select().from(sharedProjects).where(eq(sharedProjects.projectId, id));
    return ok({ shares: rows });
  } catch (e: unknown) {
    return fail(e instanceof Error ? e.message : "Failed", 500);
  }
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const body = await req.json().catch(() => ({}));
    const token = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    const [row] = await db.insert(sharedProjects).values({
      projectId: id,
      shareToken: token,
      permissions: body.permissions ?? "view",
    }).returning();
    return ok({ share: row, url: `/share/${token}` }, 201);
  } catch (e: unknown) {
    return fail(e instanceof Error ? e.message : "Failed", 500);
  }
}
