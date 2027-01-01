import { NextRequest } from "next/server";
import { db } from "@/db";
import { floorPlans, projects } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { ok, fail } from "@/lib/api-helpers";
import { writeFile, mkdir } from "fs/promises";
import path from "path";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const rows = await db.select().from(floorPlans).where(eq(floorPlans.projectId, id)).orderBy(desc(floorPlans.createdAt));
    return ok({ floorPlans: rows });
  } catch (e: unknown) {
    return fail(e instanceof Error ? e.message : "Failed", 500);
  }
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const proj = await db.select().from(projects).where(eq(projects.id, id));
    if (!proj[0]) return fail("Project not found", 404);

    const form = await req.formData();
    const file = form.get("file") as File | null;
    if (!file) return fail("No file uploaded", 400);
    const allowed = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    const okType = allowed.includes(file.type) || ["jpg", "jpeg", "png", "pdf", "webp"].includes(ext);
    if (!okType) return fail("Only JPG, PNG, WEBP or PDF allowed", 400);
    if (file.size > 15 * 1024 * 1024) return fail("File too large (max 15MB)", 400);

    const buf = Buffer.from(await file.arrayBuffer());
    const dir = path.join(process.cwd(), "public", "uploads");
    await mkdir(dir, { recursive: true });
    const safe = `${id}_${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    await writeFile(path.join(dir, safe), buf);
    const fileUrl = `/uploads/${safe}`;

    const [row] = await db.insert(floorPlans).values({
      projectId: id,
      fileName: file.name,
      fileUrl,
      fileType: file.type || `image/${ext}`,
      fileSize: file.size,
      width: 0,
      height: 0,
      status: "uploaded",
    }).returning();

    await db.update(projects).set({ status: "plan-uploaded", updatedAt: new Date() }).where(eq(projects.id, id));

    return ok({ floorPlan: row }, 201);
  } catch (e: unknown) {
    return fail(e instanceof Error ? e.message : "Upload failed", 500);
  }
}
