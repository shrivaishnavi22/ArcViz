import { NextRequest } from "next/server";
import { db } from "@/db";
import { projects } from "@/db/schema";
import { desc, ilike, or, eq } from "drizzle-orm";
import { ok, fail } from "@/lib/api-helpers";
import { z } from "zod";

const CreateProject = z.object({
  name: z.string().min(2).max(120),
  buildingType: z.string().default("residential"),
  floors: z.number().int().min(1).max(5).default(1),
  builtUpArea: z.number().min(100).max(100000).default(1200),
  estimatedBudget: z.number().min(0).max(100000000).default(50000),
  description: z.string().max(2000).default(""),
});

export async function GET(req: NextRequest) {
  try {
    if (!process.env.DATABASE_URL) {
      return fail("DATABASE_URL is not configured. Add it to .env.local and restart the dev server.", 500);
    }
    const q = req.nextUrl.searchParams.get("q") ?? "";
    const type = req.nextUrl.searchParams.get("type") ?? "";
    let rows = await db.select().from(projects).orderBy(desc(projects.createdAt));
    if (q) {
      const lq = q.toLowerCase();
      rows = rows.filter((r) => r.name.toLowerCase().includes(lq) || (r.description ?? "").toLowerCase().includes(lq));
    }
    if (type && type !== "all") rows = rows.filter((r) => r.buildingType === type);
    return ok({ projects: rows, count: rows.length });
  } catch (e: unknown) {
    const err = e as { message?: string; cause?: { message?: string } };
    const msg = err?.cause?.message || err?.message || "Failed to list projects";
    return fail(msg, 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!process.env.DATABASE_URL) {
      return fail("DATABASE_URL is not configured. Add it to .env.local and restart the dev server.", 500);
    }
    const body = await req.json();
    const parsed = CreateProject.safeParse(body);
    if (!parsed.success) return fail("Invalid project data", 400, parsed.error.flatten());
    const [row] = await db.insert(projects).values({
      name: parsed.data.name,
      buildingType: parsed.data.buildingType,
      floors: parsed.data.floors,
      builtUpArea: parsed.data.builtUpArea,
      estimatedBudget: parsed.data.estimatedBudget,
      description: parsed.data.description,
      status: "draft",
    }).returning();
    return ok({ project: row }, 201);
  } catch (e: unknown) {
    const err = e as { message?: string; cause?: { message?: string } };
    const msg = err?.cause?.message || err?.message || "Failed to create project";
    return fail(msg, 500);
  }
}
