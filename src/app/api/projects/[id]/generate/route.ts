import { NextRequest } from "next/server";
import { db } from "@/db";
import { projects, generatedModels, customizations } from "@/db/schema";
import { eq } from "drizzle-orm";
import { ok, fail } from "@/lib/api-helpers";
import { z } from "zod";
import { generateFromBrief, parseBriefText, geometryStats } from "@/lib/geometry";
import { emptyDesignState } from "@/lib/types";

const BriefSchema = z.object({
  floors: z.number().int().min(1).max(5).optional(),
  bedrooms: z.number().int().min(0).max(10).optional(),
  bathrooms: z.number().int().min(0).max(6).optional(),
  kitchens: z.number().int().min(0).max(2).optional(),
  livingRooms: z.number().int().min(0).max(3).optional(),
  diningRooms: z.number().int().min(0).max(2).optional(),
  offices: z.number().int().min(0).max(3).optional(),
  builtUpAreaSqft: z.number().min(200).max(50000).optional(),
  briefText: z.string().max(1000).optional(),
});

/** Generate an editable 3D building directly from a text/number brief — no upload. */
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const projRows = await db.select().from(projects).where(eq(projects.id, id));
    const project = projRows[0];
    if (!project) return fail("Project not found", 404);

    const body = await req.json().catch(() => ({}));
    const parsed = BriefSchema.safeParse(body);
    if (!parsed.success) return fail("Invalid brief", 400, parsed.error.flatten());
    const b = parsed.data;

    // Free-text like "2 floor 3 bedroom 2 bath 1 kitchen" fills any missing numbers.
    const fromText = b.briefText ? parseBriefText(b.briefText) : {};
    const brief = {
      floors: b.floors ?? fromText.floors ?? project.floors ?? 1,
      bedrooms: b.bedrooms ?? fromText.bedrooms ?? 2,
      bathrooms: b.bathrooms ?? fromText.bathrooms ?? 1,
      kitchens: b.kitchens ?? fromText.kitchens ?? 1,
      livingRooms: b.livingRooms ?? fromText.livingRooms ?? 1,
      diningRooms: b.diningRooms ?? fromText.diningRooms ?? 0,
      offices: b.offices ?? fromText.offices ?? 0,
      builtUpAreaSqft: b.builtUpAreaSqft ?? fromText.builtUpAreaSqft ?? project.builtUpArea ?? 1200,
    };

    const geometry = generateFromBrief(brief);
    const stats = geometryStats(geometry);

    const existing = await db.select().from(generatedModels).where(eq(generatedModels.projectId, id));
    const [model] = await db.insert(generatedModels).values({
      projectId: id,
      version: existing.length + 1,
      geometry,
      stats,
    }).returning();

    await db.update(projects).set({ currentLayout: geometry, status: "model-ready", updatedAt: new Date() }).where(eq(projects.id, id));

    // Seed/refresh customization: keep lighting + materials, reset stale rooms/furniture.
    const cust = await db.select().from(customizations).where(eq(customizations.projectId, id));
    const prev = (cust[0]?.state as Record<string, unknown> | undefined) ?? {};
    const nextState = {
      ...emptyDesignState(),
      wallColor: (prev.wallColor as string) ?? emptyDesignState().wallColor,
      floorMaterial: (prev.floorMaterial as string) ?? "floor-oak",
      floorColor: (prev.floorColor as string) ?? "#b98d5e",
      ceilingColor: (prev.ceilingColor as string) ?? "#f7f7f5",
      lighting: (prev.lighting as never) ?? emptyDesignState().lighting,
      geometry,
      visibleFloors: geometry.floors.map((f) => f.floor),
      furniture: [],
      roomOverrides: [],
      updatedAt: new Date().toISOString(),
    };
    if (cust[0]) {
      await db.update(customizations).set({ state: nextState as never, updatedAt: new Date() }).where(eq(customizations.projectId, id));
    } else {
      await db.insert(customizations).values({ projectId: id, state: nextState as never });
    }

    return ok({ geometry, stats, modelId: model.id, brief }, 201);
  } catch (e: unknown) {
    return fail(e instanceof Error ? e.message : "Generation failed", 500);
  }
}
