"use client";

import { useMemo, useState } from "react";
import type { BuildingGeometry } from "@/lib/types";

const SCALE = 34;

export default function Studio2D({
  geometry,
  onChange,
}: {
  geometry: BuildingGeometry;
  onChange: (g: BuildingGeometry) => void;
}) {
  const [floor, setFloor] = useState(geometry.floors[0]?.floor ?? 1);
  const [selWall, setSelWall] = useState<string | null>(null);
  const [selRoom, setSelRoom] = useState<string | null>(null);

  const layout = useMemo(() => geometry.floors.find((f) => f.floor === floor) ?? geometry.floors[0], [geometry, floor]);
  if (!layout) return <div className="text-sm text-[#a8a6a0]">No geometry yet.</div>;

  const W = Math.max(320, layout.widthM * SCALE + 120);
  const H = Math.max(260, layout.depthM * SCALE + 120);
  const ox = 60, oy = 60;
  const X = (x: number) => ox + x * SCALE;
  const Y = (y: number) => oy + y * SCALE;

  const update = (fn: (g: BuildingGeometry) => BuildingGeometry) => onChange(fn(structuredClone(geometry)));

  const moveWall = (id: string, dx: number, dy: number) => {
    update((g) => {
      const f = g.floors.find((x) => x.floor === floor)!;
      const w = f.walls.find((x) => x.id === id);
      if (w) { w.start.x = +(w.start.x + dx).toFixed(2); w.start.y = +(w.start.y + dy).toFixed(2); w.end.x = +(w.end.x + dx).toFixed(2); w.end.y = +(w.end.y + dy).toFixed(2); }
      return g;
    });
  };

  const setWallThickness = (id: string, t: number) => {
    update((g) => {
      const f = g.floors.find((x) => x.floor === floor)!;
      const w = f.walls.find((x) => x.id === id);
      if (w) w.thickness = Math.min(0.6, Math.max(0.08, t));
      return g;
    });
  };

  const deleteWall = (id: string) => {
    update((g) => {
      const f = g.floors.find((x) => x.floor === floor)!;
      f.walls = f.walls.filter((x) => x.id !== id);
      f.openings = f.openings.filter((o) => o.wallId !== id);
      return g;
    });
    setSelWall(null);
  };

  const addWall = () => {
    update((g) => {
      const f = g.floors.find((x) => x.floor === floor)!;
      const id = `wall_${Date.now().toString(36)}`;
      f.walls.push({ id, floor, start: { x: 1, y: 1 }, end: { x: 4, y: 1 }, thickness: 0.2, height: 3, isExterior: false });
      return g;
    });
  };

  const addOpening = (kind: "door" | "window") => {
    if (!selWall) return;
    update((g) => {
      const f = g.floors.find((x) => x.floor === floor)!;
      const w = f.walls.find((x) => x.id === selWall);
      if (!w) return g;
      const len = Math.hypot(w.end.x - w.start.x, w.end.y - w.start.y);
      f.openings.push({
        id: `op_${Date.now().toString(36)}`, floor, wallId: w.id, kind,
        offset: +(Math.max(0.3, len / 2 - 0.5)).toFixed(2),
        width: kind === "door" ? 0.9 : 1.4, height: kind === "door" ? 2.1 : 1.4,
        sillHeight: kind === "door" ? 0 : 0.9,
      });
      return g;
    });
  };

  const deleteOpening = (id: string) => {
    update((g) => {
      const f = g.floors.find((x) => x.floor === floor)!;
      f.openings = f.openings.filter((o) => o.id !== id);
      return g;
    });
  };

  const renameRoom = (id: string, name: string) => {
    update((g) => {
      const f = g.floors.find((x) => x.floor === floor)!;
      const r = f.rooms.find((x) => x.id === id);
      if (r) r.name = name;
      return g;
    });
  };

  const wall = layout.walls.find((w) => w.id === selWall);

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
      <div className="panel overflow-auto rounded-lg p-3">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          {geometry.floors.map((f) => (
            <button key={f.floor} onClick={() => { setFloor(f.floor); setSelWall(null); setSelRoom(null); }}
              className={`rounded-md px-3 py-1 text-sm ${f.floor === floor ? "btn-gold" : "btn-ghost"}`}>
              Floor {f.floor}
            </button>
          ))}
          <span className="ml-auto text-xs text-[#a8a6a0]">{layout.rooms.length} rooms · {layout.walls.length} walls · {layout.openings.length} openings</span>
        </div>
        <svg width={W} height={H} className="arch-grid rounded border border-[#2a2a2f] bg-[#131316]">
          {layout.rooms.map((r) => (
            <g key={r.id} onClick={() => { setSelRoom(r.id); setSelWall(null); }} className="cursor-pointer">
              <polygon
                points={r.polygon.map((p) => `${X(p.x)},${Y(p.y)}`).join(" ")}
                fill={selRoom === r.id ? "rgba(201,162,39,.18)" : "rgba(255,255,255,.045)"}
                stroke={selRoom === r.id ? "#c9a227" : "#4a4a52"}
                strokeWidth={1.5}
              />
              {r.labelPosition && (
                <text x={X(r.labelPosition.x)} y={Y(r.labelPosition.y)} textAnchor="middle" fill="#e8e6e0" fontSize={11} fontWeight={600}>
                  {r.name}
                </text>
              )}
              {r.areaSqm != null && r.labelPosition && (
                <text x={X(r.labelPosition.x)} y={Y(r.labelPosition.y) + 14} textAnchor="middle" fill="#a8a6a0" fontSize={10}>
                  {r.areaSqm.toFixed(1)} m²
                </text>
              )}
            </g>
          ))}
          {layout.walls.map((w) => (
            <line
              key={w.id}
              x1={X(w.start.x)} y1={Y(w.start.y)} x2={X(w.end.x)} y2={Y(w.end.y)}
              stroke={selWall === w.id ? "#c9a227" : w.isExterior ? "#d8d5cf" : "#8a8a90"}
              strokeWidth={Math.max(3, w.thickness * SCALE * 0.6)}
              strokeLinecap="round"
              className="cursor-pointer"
              onClick={(e) => { e.stopPropagation(); setSelWall(w.id); setSelRoom(null); }}
            />
          ))}
          {layout.openings.map((o) => {
            const w = layout.walls.find((x) => x.id === o.wallId);
            if (!w) return null;
            const len = Math.hypot(w.end.x - w.start.x, w.end.y - w.start.y) || 1;
            const t = (o.offset + o.width / 2) / len;
            const px = w.start.x + (w.end.x - w.start.x) * t;
            const py = w.start.y + (w.end.y - w.start.y) * t;
            return (
              <g key={o.id} onClick={() => deleteOpening(o.id)} className="cursor-pointer">
                <rect x={X(px) - 11} y={Y(py) - 11} width={22} height={22} rx={4}
                  fill={o.kind === "door" ? "#6f4f33" : "rgba(159,195,216,.25)"}
                  stroke={o.kind === "door" ? "#c9a227" : "#9fc3d8"} />
                <text x={X(px)} y={Y(py) + 4} textAnchor="middle" fontSize={11} fill="#fff">{o.kind === "door" ? "D" : "W"}</text>
                <title>{`${o.kind} ${o.width}m — click to delete`}</title>
              </g>
            );
          })}
          {layout.dimensions.map((d) => (
            <g key={d.id}>
              <line x1={X(d.from.x)} y1={Y(d.from.y)} x2={X(d.to.x)} y2={Y(d.to.y)} stroke="#c9a227" strokeWidth={1} strokeDasharray="4 3" />
              <text x={(X(d.from.x) + X(d.to.x)) / 2} y={(Y(d.from.y) + Y(d.to.y)) / 2 - 6} textAnchor="middle" fontSize={10} fill="#c9a227">{d.label}</text>
            </g>
          ))}
        </svg>
        <div className="mt-2 text-xs text-[#a8a6a0]">Click a wall or room to edit · click a D/W marker to delete that opening · dimensions from OCR are shown in gold.</div>
      </div>

      <div className="panel h-fit rounded-lg p-4">
        <div className="mb-3 text-sm font-semibold">Manual Correction</div>
        <button onClick={addWall} className="btn-ghost mb-3 w-full rounded-md px-3 py-1.5 text-sm">+ Add wall</button>
        {wall ? (
          <div className="space-y-3 text-sm">
            <div className="text-xs text-[#a8a6a0]">WALL {wall.id.slice(-6)} {wall.isExterior ? "· exterior" : "· interior"}</div>
            <div className="grid grid-cols-2 gap-2">
              <button className="btn-ghost rounded px-2 py-1" onClick={() => moveWall(wall.id, -0.25, 0)}>←</button>
              <button className="btn-ghost rounded px-2 py-1" onClick={() => moveWall(wall.id, 0.25, 0)}>→</button>
              <button className="btn-ghost rounded px-2 py-1" onClick={() => moveWall(wall.id, 0, -0.25)}>↑</button>
              <button className="btn-ghost rounded px-2 py-1" onClick={() => moveWall(wall.id, 0, 0.25)}>↓</button>
            </div>
            <div>
              <div className="label mb-1">Thickness ({wall.thickness.toFixed(2)} m)</div>
              <input type="range" min={0.08} max={0.6} step={0.02} value={wall.thickness}
                onChange={(e) => setWallThickness(wall.id, parseFloat(e.target.value))} className="w-full accent-[#c9a227]" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => addOpening("door")} className="btn-ghost rounded px-2 py-1.5 text-[13px]">+ Door</button>
              <button onClick={() => addOpening("window")} className="btn-ghost rounded px-2 py-1.5 text-[13px]">+ Window</button>
            </div>
            <button onClick={() => deleteWall(wall.id)} className="w-full rounded border border-red-900 px-2 py-1.5 text-[13px] text-red-400 hover:bg-red-950">Delete wall</button>
          </div>
        ) : selRoom ? (
          <div className="space-y-3 text-sm">
            <div className="label">Room label</div>
            <input
              className="input w-full rounded-md px-3 py-2 text-sm"
              value={layout.rooms.find((r) => r.id === selRoom)?.name ?? ""}
              onChange={(e) => renameRoom(selRoom, e.target.value)}
            />
            <div className="text-xs text-[#a8a6a0]">Room boundaries follow wall geometry. Rename to correct OCR mistakes (e.g. “Living Room”).</div>
          </div>
        ) : (
          <div className="text-[13px] text-[#a8a6a0]">Select a wall to move / resize / add openings, or a room to rename it. Every correction updates the structured JSON and the 3D model on save.</div>
        )}
        <div className="mt-4 border-t border-[#2a2a2f] pt-3 text-xs text-[#a8a6a0]">
          Floor {floor}: {layout.walls.length} walls · {layout.openings.filter((o) => o.kind === "door").length} doors · {layout.openings.filter((o) => o.kind === "window").length} windows
        </div>
      </div>
    </div>
  );
}
