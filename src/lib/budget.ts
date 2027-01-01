import type { BuildingGeometry, DesignState } from "./types";
import { MATERIAL_CATALOG, FURNITURE_CATALOG } from "./types";
import { geometryStats } from "./geometry";

export type PriceOverrides = Record<string, number>;

export function materialPrice(id: string, overrides?: PriceOverrides) {
  if (overrides && overrides[id] != null) return overrides[id];
  const m = MATERIAL_CATALOG.find((x) => x.id === id);
  return m ? m.pricePerUnit : 3;
}

export function computeBudget(
  design: DesignState,
  opts: {
    priceOverrides?: PriceOverrides;
    laborPct?: number;
    contingencyPct?: number;
    currency?: string;
  } = {}
) {
  const geo = design.geometry;
  if (!geo) {
    return {
      total: 0,
      breakdown: [],
      quantities: {},
      note: "No geometry yet — generate the 3D model first.",
    };
  }
  const stats = geometryStats(geo as BuildingGeometry);
  const po = opts.priceOverrides ?? {};
  const laborPct = opts.laborPct ?? 18;
  const contingencyPct = opts.contingencyPct ?? 8;

  const wallSqft = stats.wallAreaSqm * 10.764;
  const floorSqft = stats.floorAreaSqm * 10.764;
  const ceilSqft = floorSqft;

  // Per-room floor split for room-wise table
  const roomRows = geo.floors.flatMap((f) =>
    f.rooms.map((r) => {
      const sqft = (r.areaSqm ?? 0) * 10.764;
      const floorMat = design.roomOverrides.find((o) => o.roomId === r.id)?.floorMaterial ?? design.floorMaterial;
      const rate = materialPrice(floorMat, po);
      return {
        room: r.name,
        floor: f.floor,
        areaSqft: +sqft.toFixed(1),
        floorMaterial: floorMat,
        floorCost: +(sqft * rate).toFixed(2),
      };
    })
  );

  const wallRate = 2.6; // blended paint $/sqft — editable via overrides key 'wall-paint'
  const wallPaintRate = po["wall-paint"] ?? wallRate;
  const floorRate = materialPrice(design.floorMaterial, po);
  const ceilRate = materialPrice("ceiling-white", po);

  const paintQtyLitres = +((wallSqft / 100) * 3.785 * 0.9).toFixed(1);
  const flooringQty = +floorSqft.toFixed(1);

  const wallCost = +(wallSqft * wallPaintRate).toFixed(2);
  const floorCost = +(floorSqft * floorRate).toFixed(2);
  const ceilCost = +(ceilSqft * ceilRate).toFixed(2);
  const doorCost = +(stats.doors * 320).toFixed(2);
  const windowCost = +(stats.windows * 450).toFixed(2);
  const furnitureCost = +design.furniture.reduce((s, f) => s + (f.price || 0), 0).toFixed(2);

  const subtotal = wallCost + floorCost + ceilCost + doorCost + windowCost + furnitureCost;
  const labor = +(subtotal * (laborPct / 100)).toFixed(2);
  const contingency = +((subtotal + labor) * (contingencyPct / 100)).toFixed(2);
  const total = +(subtotal + labor + contingency).toFixed(2);
  const costPerSqft = floorSqft ? +(total / floorSqft).toFixed(2) : 0;

  const breakdown = [
    { category: "Wall paint & finish", qty: `${wallSqft.toFixed(0)} sqft · ${paintQtyLitres} L`, unitRate: wallPaintRate, amount: wallCost, note: "Estimated — verify with local supplier" },
    { category: `Flooring (${design.floorMaterial})`, qty: `${floorSqft.toFixed(0)} sqft`, unitRate: floorRate, amount: floorCost, note: "Estimated" },
    { category: "Ceiling finish", qty: `${ceilSqft.toFixed(0)} sqft`, unitRate: ceilRate, amount: ceilCost, note: "Estimated" },
    { category: `Doors × ${stats.doors}`, qty: `${stats.doors} nos`, unitRate: 320, amount: doorCost, note: "Estimated incl. hardware" },
    { category: `Windows × ${stats.windows}`, qty: `${stats.windows} nos`, unitRate: 450, amount: windowCost, note: "Estimated incl. glazing" },
    { category: `Furniture × ${design.furniture.length}`, qty: `${design.furniture.length} items`, unitRate: 0, amount: furnitureCost, note: "Catalog prices — editable" },
    { category: `Labor (${laborPct}%)`, qty: "—", unitRate: 0, amount: labor, note: "Estimated" },
    { category: `Contingency (${contingencyPct}%)`, qty: "—", unitRate: 0, amount: contingency, note: "Estimated buffer" },
  ];

  return {
    total,
    subtotal: +subtotal.toFixed(2),
    labor,
    contingency,
    costPerSqft,
    floorAreaSqft: +floorSqft.toFixed(1),
    quantities: {
      wallSqft: +wallSqft.toFixed(1),
      floorSqft: +floorSqft.toFixed(1),
      ceilSqft: +ceilSqft.toFixed(1),
      paintLitres: paintQtyLitres,
      flooringSqft: flooringQty,
      doors: stats.doors,
      windows: stats.windows,
      furniture: design.furniture.length,
    },
    breakdown,
    roomRows,
    stats,
    disclaimer: "All figures are planning estimates computed from actual project geometry and editable catalog prices — not verified market quotes.",
  };
}

export type BudgetResult = ReturnType<typeof computeBudget>;
