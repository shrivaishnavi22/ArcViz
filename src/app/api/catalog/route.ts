import { ok, fail } from "@/lib/api-helpers";
import { MATERIAL_CATALOG, FURNITURE_CATALOG } from "@/lib/types";

export async function GET() {
  try {
    return ok({ materials: MATERIAL_CATALOG, furniture: FURNITURE_CATALOG });
  } catch (e: unknown) {
    return fail(e instanceof Error ? e.message : "Failed", 500);
  }
}
