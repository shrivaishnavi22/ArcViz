import { z } from "zod";
import type { AIAction, AIActionPlan, DesignState } from "./types";
import { MATERIAL_CATALOG, FURNITURE_CATALOG } from "./types";

export const AIActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("set_wall_color"), room: z.string().min(1), color: z.string().regex(/^#[0-9a-fA-F]{6}$/) }),
  z.object({ type: z.literal("set_floor_material"), room: z.string().min(1), material: z.string().min(1), color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional() }),
  z.object({ type: z.literal("set_lighting"), mode: z.enum(["day", "evening", "night"]), brightness: z.number().min(0.2).max(2).optional() }),
  z.object({ type: z.literal("add_furniture"), asset: z.string().min(1), room: z.string().min(1), count: z.number().int().min(1).max(6).optional() }),
  z.object({ type: z.literal("move_furniture"), furnitureName: z.string().min(1), dx: z.number().min(-10).max(10).optional(), dz: z.number().min(-10).max(10).optional(), toRoom: z.string().optional() }),
  z.object({ type: z.literal("remove_furniture"), furnitureName: z.string().min(1) }),
  z.object({ type: z.literal("set_style_preset"), preset: z.string().min(1) }),
  z.object({ type: z.literal("set_visible_floors"), floors: z.array(z.number().int().min(1).max(5)).min(1) }),
]);

export const AIPlanSchema = z.object({
  summary: z.string().min(1).max(1000),
  actions: z.array(AIActionSchema).max(12),
  warnings: z.array(z.string()).default([]),
});

export function validatePlan(plan: unknown) {
  return AIPlanSchema.safeParse(plan);
}

const COLOR_WORDS: Record<string, string> = {
  "warm white": "#f2ede3", white: "#f2ede3", cream: "#f5eedd", beige: "#d9c9a8",
  sage: "#9caf88", green: "#9caf88", charcoal: "#3a3a3c", grey: "#6b6f72", gray: "#6b6f72",
  terracotta: "#c97b5a", navy: "#2c3e63", blue: "#4a6a8a", black: "#232326",
  gold: "#c9a227", oak: "#b98d5e", walnut: "#6f4f33", marble: "#e9e9e7",
};

const STYLE_PRESETS: Record<string, { wall: string; floor: string; floorColor: string; light: "day" | "evening" | "night" }> = {
  "modern luxury villa": { wall: "#efe9dc", floor: "floor-marble", floorColor: "#e9e9e7", light: "evening" },
  luxury: { wall: "#efe9dc", floor: "floor-marble", floorColor: "#e9e9e7", light: "evening" },
  modern: { wall: "#ece7dc", floor: "floor-oak", floorColor: "#b98d5e", light: "day" },
  scandinavian: { wall: "#f2ede3", floor: "floor-oak", floorColor: "#c9a876", light: "day" },
  industrial: { wall: "#6b6f72", floor: "floor-concrete", floorColor: "#9a9a9a", light: "evening" },
  cozy: { wall: "#d9c9a8", floor: "floor-walnut", floorColor: "#6f4f33", light: "evening" },
};

function findColor(text: string): string | null {
  const lower = text.toLowerCase();
  const hex = lower.match(/#[0-9a-f]{6}/);
  if (hex) return hex[0];
  for (const [k, v] of Object.entries(COLOR_WORDS)) {
    if (lower.includes(k)) return v;
  }
  return null;
}

function findRoom(text: string, design: DesignState): string {
  const lower = text.toLowerCase();
  const rooms = design.geometry?.floors.flatMap((f) => f.rooms) ?? [];
  for (const r of rooms) {
    if (lower.includes(r.name.toLowerCase())) return r.name;
    const base = r.name.toLowerCase().split("—")[0].split("-")[0].trim().split(" ")[0];
    if (base.length > 3 && lower.includes(base)) return r.name;
  }
  if (lower.includes("living")) return rooms.find((r) => r.type === "living")?.name ?? "Living Room";
  if (lower.includes("bedroom") || lower.includes("bed room")) return rooms.find((r) => r.type === "bedroom")?.name ?? "Bedroom";
  if (lower.includes("kitchen")) return rooms.find((r) => r.type === "kitchen")?.name ?? "Kitchen";
  if (lower.includes("dining")) return rooms.find((r) => r.type === "dining")?.name ?? "Dining";
  if (lower.includes("bath")) return rooms.find((r) => r.type === "bath")?.name ?? "Bath";
  if (lower.includes("all bedroom")) return "all bedrooms";
  if (lower.includes("all ")) return "all rooms";
  return rooms[0]?.name ?? "Living Room";
}

function findFurnitureAsset(text: string) {
  const lower = text.toLowerCase();
  for (const f of FURNITURE_CATALOG) {
    if (lower.includes(f.name.toLowerCase())) return f;
    const key = f.name.toLowerCase().split(" ")[0];
    if (lower.includes(key) && key.length > 3) return f;
  }
  if (lower.includes("sofa") || lower.includes("couch")) return FURNITURE_CATALOG.find((f) => f.id === "sofa-modern");
  if (lower.includes("table") && lower.includes("dining")) return FURNITURE_CATALOG.find((f) => f.id === "dining-table");
  if (lower.includes("chair")) return FURNITURE_CATALOG.find((f) => f.id === "chair");
  if (lower.includes("bed")) return FURNITURE_CATALOG.find((f) => f.id === "bed-king");
  if (lower.includes("wardrobe") || lower.includes("closet")) return FURNITURE_CATALOG.find((f) => f.id === "wardrobe");
  if (lower.includes("tv")) return FURNITURE_CATALOG.find((f) => f.id === "tv-unit");
  if (lower.includes("cabinet")) return FURNITURE_CATALOG.find((f) => f.id === "kitchen-cabinet");
  return null;
}

/** Local rule-based planner (used when Gemini key absent; same validation path). */
export function localPlan(text: string, design: DesignState): AIActionPlan {
  const lower = text.toLowerCase();
  const actions: AIAction[] = [];
  const warnings: string[] = [];

  // Style presets
  for (const [key, preset] of Object.entries(STYLE_PRESETS)) {
    if (lower.includes(key)) {
      actions.push({ type: "set_wall_color", room: "all rooms", color: preset.wall });
      actions.push({ type: "set_floor_material", room: "all rooms", material: preset.floor, color: preset.floorColor });
      actions.push({ type: "set_lighting", mode: preset.light });
      return { summary: `Apply "${key}" preset: ${preset.wall} walls, ${preset.floor} floors, ${preset.light} lighting.`, actions, warnings };
    }
  }

  // Lighting
  if (lower.includes("evening")) actions.push({ type: "set_lighting", mode: "evening", brightness: 0.85 });
  else if (lower.includes("night")) actions.push({ type: "set_lighting", mode: "night", brightness: 0.6 });
  else if (lower.includes("day mode") || (lower.includes("day") && lower.includes("light"))) actions.push({ type: "set_lighting", mode: "day", brightness: 1 });

  // Wall color
  if (lower.includes("wall") && (lower.includes("chang") || lower.includes("paint") || lower.includes("make") || lower.includes("color"))) {
    const color = findColor(text);
    if (color) {
      const room = findRoom(text, design);
      actions.push({ type: "set_wall_color", room, color });
    } else {
      return { summary: "", actions: [], warnings: [], needsClarification: "Which wall color would you like? For example: warm white (#f2ede3), sage green, charcoal, or terracotta." };
    }
  }

  // Floor material
  if (lower.includes("floor") && (lower.includes("wood") || lower.includes("marble") || lower.includes("tile") || lower.includes("concrete") || lower.includes("chang"))) {
    const room = findRoom(text, design);
    let mat = "floor-oak";
    let color = "#b98d5e";
    if (lower.includes("marble")) { mat = "floor-marble"; color = "#e9e9e7"; }
    else if (lower.includes("walnut")) { mat = "floor-walnut"; color = "#6f4f33"; }
    else if (lower.includes("tile")) { mat = "floor-tile"; color = "#cfd4d6"; }
    else if (lower.includes("concrete")) { mat = "floor-concrete"; color = "#9a9a9a"; }
    else if (lower.includes("oak") || lower.includes("wood")) { mat = "floor-oak"; color = "#b98d5e"; }
    const c = findColor(text);
    if (c && !lower.includes("wood") && !lower.includes("marble")) color = c;
    actions.push({ type: "set_floor_material", room, material: mat, color });
  }

  // Add furniture
  if (lower.includes("add") || lower.includes("place") || lower.includes("put")) {
    const asset = findFurnitureAsset(text);
    if (asset) {
      const room = findRoom(text, design);
      let count = 1;
      const m = lower.match(/(two|2|three|3|four|4)\s+(chairs?|sofas?|tables?)/);
      if (m) count = m[1] === "two" || m[1] === "2" ? 2 : m[1] === "three" || m[1] === "3" ? 3 : 4;
      else if (lower.includes("two chairs")) count = 2;
      actions.push({ type: "add_furniture", asset: asset.id, room, count });
    } else if (actions.length === 0) {
      return { summary: "", actions: [], warnings, needsClarification: "Which furniture should I add? Available: Modern Sofa, Dining Table, Chairs, Coffee Table, King Bed, Wardrobe, TV Unit, Study Table, Office Chair, Kitchen Cabinet." };
    }
  }

  // Move
  if (lower.includes("move") && (lower.includes("sofa") || lower.includes("table") || lower.includes("chair") || lower.includes("bed"))) {
    const asset = findFurnitureAsset(text);
    const dx = lower.includes("left") ? -1 : lower.includes("right") ? 1 : lower.includes("closer") ? 0.8 : 0.5;
    actions.push({ type: "move_furniture", furnitureName: asset?.name ?? "furniture", dx, dz: lower.includes("closer") ? 0.5 : 0 });
  }

  // Remove
  if (lower.includes("remove") || lower.includes("delete")) {
    const asset = findFurnitureAsset(text);
    if (asset) actions.push({ type: "remove_furniture", furnitureName: asset.name });
  }

  if (actions.length === 0) {
    return {
      summary: "",
      actions: [],
      warnings,
      needsClarification: "I can change wall colors, floor materials, lighting (day/evening/night), and add/move/remove furniture. Could you rephrase — e.g. 'Change the living room walls to warm white' or 'Add a modern sofa in the living room'?",
    };
  }

  const summary = `Plan: ${actions.map((a) => describeAction(a)).join("; ")}.`;
  return { summary, actions, warnings };
}

function describeAction(a: AIAction): string {
  switch (a.type) {
    case "set_wall_color": return `set ${a.room} walls to ${a.color}`;
    case "set_floor_material": return `set ${a.room} floor to ${a.material}`;
    case "set_lighting": return `switch lighting to ${a.mode}`;
    case "add_furniture": return `add ${a.count ?? 1}× ${a.asset} in ${a.room}`;
    case "move_furniture": return `move ${a.furnitureName}`;
    case "remove_furniture": return `remove ${a.furnitureName}`;
    case "set_style_preset": return `apply ${a.preset} preset`;
    case "set_visible_floors": return `show floors ${a.floors.join(", ")}`;
  }
}

export async function geminiPlan(text: string, design: DesignState): Promise<AIActionPlan | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  try {
    const rooms = design.geometry?.floors.flatMap((f) => f.rooms.map((r) => `${r.name} (floor ${r.floor})`)) ?? [];
    const furniture = FURNITURE_CATALOG.map((f) => f.id).join(", ");
    const materials = MATERIAL_CATALOG.map((f) => f.id).join(", ");
    const prompt = `You are an architectural design assistant. Current rooms: ${rooms.join("; ")}. Furniture catalog ids: ${furniture}. Material ids: ${materials}. User request: "${text}". Respond with ONLY valid JSON matching {"summary": string, "actions": [{"type": one of set_wall_color|set_floor_material|set_lighting|add_furniture|move_furniture|remove_furniture|set_style_preset|set_visible_floors, plus fields}], "warnings": []}. Colors must be #hex. Keep max 6 actions.`;
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${key}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.2, maxOutputTokens: 800 } }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    const jsonStr = raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1);
    if (!jsonStr) return null;
    const parsed = JSON.parse(jsonStr);
    const v = validatePlan(parsed);
    if (!v.success) return null;
    return v.data as AIActionPlan;
  } catch {
    return null;
  }
}
