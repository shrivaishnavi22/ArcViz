"use client";

import { create } from "zustand";
import type { DesignState, AIActionPlan, AIAction, Room } from "@/lib/types";
import { emptyDesignState, MATERIAL_CATALOG, FURNITURE_CATALOG } from "@/lib/types";

type HistoryEntry = DesignState;

type DesignStore = {
  design: DesignState;
  past: HistoryEntry[];
  future: HistoryEntry[];
  projectId: string | null;
  dirty: boolean;
  lastSaved: string | null;
  pendingPlan: AIActionPlan | null;
  setProject: (id: string, initial: DesignState) => void;
  apply: (fn: (d: DesignState) => DesignState, recordHistory?: boolean) => void;
  /** Live furniture move without history (called every pointer-move frame). */
  moveFurnitureLive: (id: string, x: number, z: number) => void;
  /** Push a drag-start snapshot as a single undo step when the drag ends. */
  commitDrag: (startSnapshot: DesignState) => void;
  select: (id: string | null) => void;
  undo: () => void;
  redo: () => void;
  setPendingPlan: (p: AIActionPlan | null) => void;
  confirmPendingPlan: () => { applied: number; notes: string[] };
  loadSnapshot: (snap: DesignState) => void;
};

function clone(d: DesignState): DesignState {
  return JSON.parse(JSON.stringify(d));
}

function matchRooms(design: DesignState, roomQuery: string): Room[] {
  const rooms = design.geometry?.floors.flatMap((f) => f.rooms) ?? [];
  const q = roomQuery.toLowerCase().trim();
  if (q === "all rooms" || q === "all") return rooms;
  if (q === "all bedrooms") return rooms.filter((r) => r.type === "bedroom");
  const exact = rooms.filter((r) => r.name.toLowerCase() === q);
  if (exact.length) return exact;
  const partial = rooms.filter((r) => r.name.toLowerCase().includes(q) || q.includes(r.name.toLowerCase().split(" ")[0]));
  if (partial.length) return partial;
  // type match
  const byType = rooms.filter((r) => q.includes(r.type));
  if (byType.length) return byType;
  return rooms.slice(0, 1);
}

function roomCenter(room: Room) {
  const xs = room.polygon.map((p) => p.x);
  const ys = room.polygon.map((p) => p.y);
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...ys) + Math.max(...ys)) / 2 };
}

export function executeAction(design: DesignState, action: AIAction): { design: DesignState; note: string } {
  const d = clone(design);
  d.updatedAt = new Date().toISOString();
  switch (action.type) {
    case "set_wall_color": {
      const rooms = matchRooms(d, action.room);
      if (!rooms.length) return { design: d, note: `No room matched "${action.room}" — skipped` };
      for (const r of rooms) {
        const ex = d.roomOverrides.find((o) => o.roomId === r.id);
        if (ex) ex.wallColor = action.color;
        else d.roomOverrides.push({ roomId: r.id, wallColor: action.color });
      }
      if (action.room.toLowerCase().includes("all")) d.wallColor = action.color;
      return { design: d, note: `Walls → ${action.color} in ${rooms.map((r) => r.name).join(", ")}` };
    }
    case "set_floor_material": {
      const rooms = matchRooms(d, action.room);
      const mat = MATERIAL_CATALOG.find((m) => m.id === action.material);
      const color = action.color ?? mat?.color ?? d.floorColor;
      for (const r of rooms) {
        const ex = d.roomOverrides.find((o) => o.roomId === r.id);
        if (ex) { ex.floorMaterial = action.material; ex.floorColor = color; }
        else d.roomOverrides.push({ roomId: r.id, floorMaterial: action.material, floorColor: color });
      }
      if (action.room.toLowerCase().includes("all")) { d.floorMaterial = action.material; d.floorColor = color; }
      return { design: d, note: `Floor → ${action.material} in ${rooms.map((r) => r.name).join(", ")}` };
    }
    case "set_lighting": {
      d.lighting.mode = action.mode;
      if (action.brightness != null) d.lighting.brightness = action.brightness;
      else d.lighting.brightness = action.mode === "day" ? 1 : action.mode === "evening" ? 0.85 : 0.6;
      return { design: d, note: `Lighting → ${action.mode}` };
    }
    case "add_furniture": {
      const asset = FURNITURE_CATALOG.find((f) => f.id === action.asset);
      if (!asset) return { design: d, note: `Unknown furniture "${action.asset}" — skipped` };
      const rooms = matchRooms(d, action.room);
      const count = Math.min(6, action.count ?? 1);
      for (let i = 0; i < count; i++) {
        const room = rooms[i % Math.max(1, rooms.length)];
        const c = room ? roomCenter(room) : { x: 3 + d.furniture.length, z: 3 };
        d.furniture.push({
          id: `f_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}_${i}`,
          assetId: asset.id,
          name: asset.name,
          category: asset.category,
          floor: room?.floor ?? d.visibleFloors[0] ?? 1,
          roomId: room?.id,
          position: { x: +(c.x + (i % 3) * 0.9 - 0.9).toFixed(2), y: 0, z: +(c.z + Math.floor(i / 3) * 0.9).toFixed(2) },
          rotationY: 0,
          scale: 1,
          color: asset.color,
          size: asset.size,
          price: asset.price,
        });
      }
      return { design: d, note: `Added ${count}× ${asset.name} in ${rooms.map((r) => r.name).join(", ") || "scene"}` };
    }
    case "move_furniture": {
      const q = action.furnitureName.toLowerCase();
      const items = d.furniture.filter((f) => f.name.toLowerCase().includes(q) || q.includes(f.name.toLowerCase().split(" ")[0]));
      if (!items.length) return { design: d, note: `No "${action.furnitureName}" in scene — skipped` };
      for (const it of items) {
        it.position.x = +(it.position.x + (action.dx ?? 0)).toFixed(2);
        it.position.z = +(it.position.z + (action.dz ?? 0)).toFixed(2);
        if (action.toRoom) {
          const rooms = matchRooms(d, action.toRoom);
          if (rooms[0]) { const c = roomCenter(rooms[0]); it.position.x = c.x; it.position.z = c.z; it.roomId = rooms[0].id; it.floor = rooms[0].floor; }
        }
      }
      return { design: d, note: `Moved ${items.length}× ${action.furnitureName}` };
    }
    case "remove_furniture": {
      const q = action.furnitureName.toLowerCase();
      const before = d.furniture.length;
      d.furniture = d.furniture.filter((f) => !(f.name.toLowerCase().includes(q) || q.includes(f.name.toLowerCase().split(" ")[0])));
      return { design: d, note: before === d.furniture.length ? `No "${action.furnitureName}" found` : `Removed ${before - d.furniture.length}× ${action.furnitureName}` };
    }
    case "set_style_preset": {
      return { design: d, note: `Preset "${action.preset}" acknowledged (use explicit actions)` };
    }
    case "set_visible_floors": {
      d.visibleFloors = action.floors;
      return { design: d, note: `Visible floors → ${action.floors.join(", ")}` };
    }
  }
}

export const useDesignStore = create<DesignStore>((set, get) => ({
  design: emptyDesignState(),
  past: [],
  future: [],
  projectId: null,
  dirty: false,
  lastSaved: null,
  pendingPlan: null,
  setProject: (id, initial) => set({ projectId: id, design: initial, past: [], future: [], dirty: false, pendingPlan: null }),
  apply: (fn, recordHistory = true) =>
    set((s) => {
      const next = fn(clone(s.design));
      next.updatedAt = new Date().toISOString();
      return {
        design: next,
        past: recordHistory ? [...s.past.slice(-49), clone(s.design)] : s.past,
        future: recordHistory ? [] : s.future,
        dirty: true,
      };
    }),
  moveFurnitureLive: (id, x, z) =>
    set((s) => {
      const next = clone(s.design);
      const f = next.furniture.find((it) => it.id === id);
      if (f) {
        const geo = next.geometry;
        const bw = geo?.buildingWidthM ?? 20;
        const bd = geo?.buildingDepthM ?? 20;
        f.position.x = +Math.min(Math.max(x, 0.3), Math.max(0.4, bw - 0.3)).toFixed(2);
        f.position.z = +Math.min(Math.max(z, 0.3), Math.max(0.4, bd - 0.3)).toFixed(2);
        // keep roomId in sync: find containing room bbox on same floor
        const floors = geo?.floors ?? [];
        for (const fl of floors) {
          if (fl.floor !== f.floor) continue;
          for (const r of fl.rooms) {
            const xs = r.polygon.map((p) => p.x);
            const ys = r.polygon.map((p) => p.y);
            if (f.position.x >= Math.min(...xs) && f.position.x <= Math.max(...xs) && f.position.z >= Math.min(...ys) && f.position.z <= Math.max(...ys)) {
              f.roomId = r.id;
              break;
            }
          }
        }
        next.selectedObjectId = id;
        next.updatedAt = new Date().toISOString();
      }
      return { design: next, dirty: true };
    }),
  commitDrag: (startSnapshot) =>
    set((s) => ({
      past: [...s.past.slice(-49), clone(startSnapshot)],
      future: [],
      dirty: true,
    })),
  select: (id) =>
    set((s) => ({
      design: { ...s.design, selectedObjectId: id },
    })),
  undo: () =>
    set((s) => {
      if (!s.past.length) return s;
      const prev = s.past[s.past.length - 1];
      return { design: prev, past: s.past.slice(0, -1), future: [clone(s.design), ...s.future].slice(0, 50), dirty: true };
    }),
  redo: () =>
    set((s) => {
      if (!s.future.length) return s;
      const [next, ...rest] = s.future;
      return { design: next, past: [...s.past, clone(s.design)], future: rest, dirty: true };
    }),
  setPendingPlan: (p) => set({ pendingPlan: p }),
  confirmPendingPlan: () => {
    const { pendingPlan, design, past } = get();
    if (!pendingPlan) return { applied: 0, notes: ["No pending plan"] };
    let cur = clone(design);
    const notes: string[] = [];
    for (const a of pendingPlan.actions) {
      const r = executeAction(cur, a as AIAction);
      cur = r.design;
      notes.push(r.note);
    }
    cur.updatedAt = new Date().toISOString();
    set({ design: cur, past: [...past.slice(-49), clone(design)], future: [], dirty: true, pendingPlan: null });
    return { applied: pendingPlan.actions.length, notes };
  },
  loadSnapshot: (snap) =>
    set((s) => ({ design: clone(snap), past: [...s.past.slice(-49), clone(s.design)], future: [], dirty: true })),
}));
