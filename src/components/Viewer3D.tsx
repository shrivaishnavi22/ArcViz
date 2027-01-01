"use client";

import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, Grid } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { DesignState, WallSegment, Opening, FurnitureInstance } from "@/lib/types";
import { useDesignStore } from "@/store/design-store";

export type ViewOptions = {
  showCeilings: boolean;
  xrayWalls: boolean;
  showLabels: boolean;
};

type ViewerCallbacks = {
  onSelect?: (id: string | null) => void;
  onFurnitureMoveLive?: (id: string, x: number, z: number) => void;
  onFurnitureDragStart?: (id: string) => void;
  onFurnitureDragEnd?: (id: string) => void;
};

function Label3D({
  text,
  position,
  selected = false,
  gold = false,
  scale = 1,
  onClick,
}: {
  text: string;
  position: [number, number, number];
  selected?: boolean;
  gold?: boolean;
  scale?: number;
  onClick?: () => void;
}) {
  const { texture, width, height } = useMemo(() => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const fontSize = 28;
    const padX = 18;
    const padY = 10;
    const font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;
    if (ctx) {
      ctx.font = font;
      const metrics = ctx.measureText(text);
      canvas.width = Math.max(64, Math.ceil(metrics.width + padX * 2));
      canvas.height = fontSize + padY * 2;
      ctx.font = font;
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";

      const r = 8;
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = selected ? "rgba(0, 0, 0, 0.88)" : "rgba(0, 0, 0, 0.72)";
      ctx.beginPath();
      ctx.roundRect(1, 1, w - 2, h - 2, r);
      ctx.fill();

      ctx.lineWidth = 2;
      ctx.strokeStyle = selected
        ? "#c9a227"
        : gold
        ? "rgba(201, 162, 39, 0.55)"
        : "rgba(255, 255, 255, 0.18)";
      ctx.stroke();

      ctx.fillStyle = selected || gold ? "#e3c766" : "#ffffff";
      ctx.fillText(text, w / 2, h / 2 + 1);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    const aspect = canvas.width / Math.max(1, canvas.height);
    const hWorld = 0.42 * scale;
    return { texture: tex, width: hWorld * aspect, height: hWorld };
  }, [text, selected, gold, scale]);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  return (
    <sprite
      position={position}
      scale={[width, height, 1]}
      renderOrder={10}
      onClick={
        onClick
          ? (e) => {
              e.stopPropagation();
              onClick();
            }
          : undefined
      }
    >
      <spriteMaterial map={texture} transparent depthTest={false} sizeAttenuation />
    </sprite>
  );
}

function wallLength(w: WallSegment) {
  return Math.hypot(w.end.x - w.start.x, w.end.y - w.start.y);
}

/** Split a wall into solid segments around door/window openings (real openings, not decals). */
function segmentsForWall(wall: WallSegment, openings: Opening[]) {
  const len = wallLength(wall);
  if (len < 0.01) return [];
  const dx = (wall.end.x - wall.start.x) / len;
  const dz = (wall.end.y - wall.start.y) / len;
  const ops = openings
    .filter((o) => o.wallId === wall.id)
    .sort((a, b) => a.offset - b.offset);
  type Seg = { from: number; to: number; y0: number; y1: number };
  let segs: Seg[] = [{ from: 0, to: len, y0: 0, y1: wall.height }];
  for (const o of ops) {
    const o0 = Math.max(0, o.offset);
    const o1 = Math.min(len, o.offset + o.width);
    const sill = o.sillHeight;
    const head = o.sillHeight + o.height;
    const next: Seg[] = [];
    for (const s of segs) {
      if (o1 <= s.from || o0 >= s.to) { next.push(s); continue; }
      if (o0 > s.from) next.push({ from: s.from, to: o0, y0: s.y0, y1: s.y1 });
      if (o1 < s.to) next.push({ from: o1, to: s.to, y0: s.y0, y1: s.y1 });
      if (sill > s.y0 && o0 < s.to && o1 > s.from) {
        next.push({ from: Math.max(s.from, o0), to: Math.min(s.to, o1), y0: s.y0, y1: Math.min(s.y1, sill) });
      }
      if (head < s.y1) {
        next.push({ from: Math.max(s.from, o0), to: Math.min(s.to, o1), y0: Math.max(s.y0, head), y1: s.y1 });
      }
    }
    segs = next;
  }
  return segs.map((s) => {
    const cx = wall.start.x + dx * ((s.from + s.to) / 2);
    const cz = wall.start.y + dz * ((s.from + s.to) / 2);
    const segLen = Math.max(0.02, s.to - s.from);
    const h = Math.max(0.02, s.y1 - s.y0);
    const y = (s.y0 + s.y1) / 2;
    const angle = Math.atan2(dz, dx);
    return { cx, cz, segLen, h, y, angle, thickness: wall.thickness };
  });
}

function roomFloorColor(design: DesignState, roomId?: string): string {
  if (roomId) {
    const o = design.roomOverrides.find((r) => r.roomId === roomId);
    if (o?.floorColor) return o.floorColor;
  }
  return design.floorColor;
}

function CameraRig({ preset, frame, buildingSize }: { preset: string; frame: number; buildingSize: number }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as unknown as { target?: THREE.Vector3; update?: () => void } | null;
  // IMPORTANT: camera is positioned ONLY when the user presses a view button
  // (preset/frame change) or when the building size first loads — never on
  // furniture/material/lighting edits. The old version ran during render on
  // every design change, which yanked the camera back to exterior (the
  // "automatic zoom out") and foughtOrbitControls mid-drag.
  useEffect(() => {
    const r = Math.max(10, buildingSize * 1.5);
    if (preset === "top") {
      camera.position.set(0.01, r * 1.6, 0.01);
      if (controls?.target) { controls.target.set(0, 0, 0); controls.update?.(); }
    } else if (preset === "interior") {
      camera.position.set(r * 0.35, 2.4, r * 0.45);
      if (controls?.target) { controls.target.set(0, 1.1, 0); controls.update?.(); }
    } else {
      camera.position.set(r * 0.85, r * 0.7, r * 0.85);
      if (controls?.target) { controls.target.set(0, 1.5, 0); controls.update?.(); }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset, frame, buildingSize]);
  return null;
}

/** Safety net: if a drag is interrupted (pointer leaves, tab switch, error),
 *  orbit controls must never stay disabled — that was the "suddenly stuck,
 *  can't zoom or move" freeze. */
function ControlsSafety() {
  const controls = useThree((s) => s.controls) as unknown as { enabled?: boolean } | null;
  useEffect(() => {
    const reenable = () => {
      if (controls && typeof controls.enabled === "boolean") controls.enabled = true;
      if (typeof document !== "undefined") document.body.style.cursor = "";
    };
    if (typeof window !== "undefined") {
      window.addEventListener("pointerup", reenable);
      window.addEventListener("pointercancel", reenable);
      window.addEventListener("blur", reenable);
    }
    return () => {
      reenable();
      if (typeof window !== "undefined") {
        window.removeEventListener("pointerup", reenable);
        window.removeEventListener("pointercancel", reenable);
        window.removeEventListener("blur", reenable);
      }
    };
  }, [controls]);
  return null;
}

/** Draggable furniture — press and drag the piece across the floor. Orbit is auto-disabled while dragging. */
function FurnitureItem({
  fu,
  buildingW,
  buildingD,
  yBase,
  selected,
  showLabel,
  select,
  moveLive,
  dragStart,
  dragEnd,
  storeMode,
}: {
  fu: FurnitureInstance;
  buildingW: number;
  buildingD: number;
  yBase: number;
  selected: boolean;
  showLabel: boolean;
  select: (id: string | null) => void;
  moveLive: (id: string, x: number, z: number) => void;
  dragStart: (id: string) => void;
  dragEnd: (id: string) => void;
  storeMode: boolean;
}) {
  const controls = useThree((s) => s.controls) as unknown as { enabled?: boolean } | null;
  const gl = useThree((s) => s.gl);
  const [hovered, setHovered] = useState(false);
  const [dragging, setDragging] = useState(false);
  const drag = useRef({ on: false, offX: 0, offZ: 0, snap: null as DesignState | null });

  const worldX = fu.position.x - buildingW / 2;
  const worldZ = fu.position.z - buildingD / 2;
  const w = fu.size.w * fu.scale;
  const h = fu.size.h * fu.scale;
  const d = fu.size.d * fu.scale;

  const down = (e: { stopPropagation: () => void; pointerId: number; point: THREE.Vector3 }) => {
    e.stopPropagation();
    select(fu.id);
    try { gl.domElement.setPointerCapture(e.pointerId); } catch { /* noop */ }
    if (controls && typeof controls.enabled === "boolean") controls.enabled = false;
    drag.current.on = true;
    drag.current.offX = worldX - e.point.x;
    drag.current.offZ = worldZ - e.point.z;
    if (storeMode) {
      try { drag.current.snap = JSON.parse(JSON.stringify(useDesignStore.getState().design)); } catch { drag.current.snap = null; }
    }
    dragStart(fu.id);
    setDragging(true);
    document.body.style.cursor = "grabbing";
  };

  const move = (e: { stopPropagation: () => void; ray?: THREE.Ray; point: THREE.Vector3 }) => {
    if (!drag.current.on) return;
    e.stopPropagation();
    let bx: number | null = null;
    let bz: number | null = null;
    const ray = (e as { ray?: THREE.Ray }).ray;
    if (ray) {
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -yBase);
      const hit = new THREE.Vector3();
      if (ray.intersectPlane(plane, hit)) {
        bx = hit.x + drag.current.offX + buildingW / 2;
        bz = hit.z + drag.current.offZ + buildingD / 2;
      }
    }
    if (bx == null || bz == null) {
      bx = e.point.x + drag.current.offX + buildingW / 2;
      bz = e.point.z + drag.current.offZ + buildingD / 2;
    }
    moveLive(fu.id, bx, bz);
  };

  const endDrag = (pointerId?: number) => {
    if (!drag.current.on) return;
    drag.current.on = false;
    setDragging(false);
    if (controls && typeof controls.enabled === "boolean") controls.enabled = true;
    if (typeof document !== "undefined") document.body.style.cursor = "";
    if (pointerId != null) {
      try { gl.domElement.releasePointerCapture(pointerId); } catch { /* noop */ }
    }
    if (storeMode && drag.current.snap) {
      useDesignStore.getState().commitDrag(drag.current.snap);
      drag.current.snap = null;
    }
    dragEnd(fu.id);
  };

  const up = (e: { stopPropagation: () => void; pointerId: number }) => {
    e.stopPropagation();
    endDrag(e.pointerId);
  };

  // If this item unmounts mid-drag (floor toggle, undo), never leave orbit disabled.
  useEffect(() => () => {
    if (drag.current.on) {
      drag.current.on = false;
      try { if (controls && typeof (controls as { enabled?: boolean }).enabled === "boolean") (controls as { enabled?: boolean }).enabled = true; } catch { /* noop */ }
      if (typeof document !== "undefined") document.body.style.cursor = "";
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ringR = Math.max(w, d) * 0.75 + 0.18;

  return (
    <group position={[worldX, yBase + (dragging ? 0.14 : 0), worldZ]} rotation={[0, fu.rotationY, 0]}>
      {/* selection / hover ring */}
      {(selected || hovered || dragging) && (
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[Math.max(0.2, ringR - 0.14), ringR, 40]} />
          <meshBasicMaterial color={dragging ? "#e3c766" : "#c9a227"} transparent opacity={dragging ? 1 : 0.85} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      )}
      {/* generous invisible grab volume — makes small chairs easy to catch */}
      <mesh
        position={[0, Math.max(0.5, h / 2 + 0.1), 0]}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onPointerOver={(e) => { e.stopPropagation(); setHovered(true); if (!drag.current.on) document.body.style.cursor = "grab"; }}
        onPointerOut={() => { setHovered(false); if (!drag.current.on) document.body.style.cursor = ""; }}
      >
        <boxGeometry args={[Math.max(0.7, w * 1.4), Math.max(0.7, h * 1.6 + 0.3), Math.max(0.7, d * 1.4)]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {/* visible body */}
      <mesh
        position={[0, h / 2 + 0.02, 0]}
        castShadow
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onPointerOver={(e) => { e.stopPropagation(); setHovered(true); if (!drag.current.on) document.body.style.cursor = "grab"; }}
        onPointerOut={() => { setHovered(false); if (!drag.current.on) document.body.style.cursor = ""; }}
      >
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial
          color={selected ? "#c9a227" : fu.color}
          roughness={0.55}
          emissive={selected ? "#c9a227" : "#000000"}
          emissiveIntensity={selected ? 0.45 : 0}
        />
      </mesh>
      <mesh position={[0, 0.03, 0]}>
        <boxGeometry args={[w * 1.02, 0.06, d * 1.02]} />
        <meshStandardMaterial color="#1c1c1f" roughness={0.9} />
      </mesh>
      <mesh position={[0, h + 0.055, 0]}>
        <boxGeometry args={[w * 0.92, 0.07, d * 0.92]} />
        <meshStandardMaterial color={new THREE.Color(fu.color).offsetHSL(0, 0, 0.09)} roughness={0.8} />
      </mesh>
      {(showLabel || selected || hovered) && (
        <Label3D
          text={`${fu.name}${selected ? " · drag to move" : ""}`}
          position={[0, h + 0.5, 0]}
          selected={selected}
          gold
          scale={0.85}
        />
      )}
    </group>
  );
}

function Building({ design, view, cb }: { design: DesignState; view: ViewOptions; cb: ViewerCallbacks }) {
  const geo = design.geometry;
  const selected = design.selectedObjectId;

  const storeMode = !cb.onFurnitureMoveLive && !cb.onSelect;

  const select = cb.onSelect ?? ((id: string | null) => useDesignStore.getState().select(id));
  const moveLive =
    cb.onFurnitureMoveLive ?? ((id: string, x: number, z: number) => useDesignStore.getState().moveFurnitureLive(id, x, z));
  const dragStart = cb.onFurnitureDragStart ?? (() => {});
  const dragEnd = cb.onFurnitureDragEnd ?? (() => {});

  const floors = useMemo(() => geo?.floors.filter((f) => design.visibleFloors.includes(f.floor)) ?? [], [geo, design.visibleFloors]);
  if (!geo) return null;
  const H = geo.floorHeightM;
  const multiFloor = geo.floors.length > 1;

  return (
    <group>
      {multiFloor && (
        <group>
          {[
            [-geo.buildingWidthM / 2, -geo.buildingDepthM / 2],
            [geo.buildingWidthM / 2, -geo.buildingDepthM / 2],
            [geo.buildingWidthM / 2, geo.buildingDepthM / 2],
            [-geo.buildingWidthM / 2, geo.buildingDepthM / 2],
          ].map(([x, z], i) => (
            <mesh key={i} position={[x, (geo.floors.length * H) / 2, z]}>
              <boxGeometry args={[0.09, geo.floors.length * H, 0.09]} />
              <meshStandardMaterial color="#c9a227" roughness={0.5} />
            </mesh>
          ))}
        </group>
      )}
      {floors.map((f) => {
        const yBase = (f.floor - 1) * H;
        return (
          <group key={f.floor}>
            {f.rooms.map((r) => {
              const xs = r.polygon.map((p) => p.x);
              const ys = r.polygon.map((p) => p.y);
              const minX = Math.min(...xs), maxX = Math.max(...xs);
              const minZ = Math.min(...ys), maxZ = Math.max(...ys);
              const w = Math.max(0.1, maxX - minX), d = Math.max(0.1, maxZ - minZ);
              const cx = (minX + maxX) / 2 - geo.buildingWidthM / 2;
              const cz = (minZ + maxZ) / 2 - geo.buildingDepthM / 2;
              const col = roomFloorColor(design, r.id);
              return (
                <group key={r.id}>
                  <mesh position={[cx, yBase - 0.05, cz]} onClick={(e) => { e.stopPropagation(); select(r.id); }}
                    receiveShadow={design.lighting.shadows}>
                    <boxGeometry args={[w, 0.1, d]} />
                    <meshStandardMaterial color={col} roughness={0.8} metalness={0.05} />
                  </mesh>
                  {view.showLabels && r.labelPosition && (
                    <Label3D
                      text={r.name}
                      position={[r.labelPosition.x - geo.buildingWidthM / 2, yBase + 0.5, r.labelPosition.y - geo.buildingDepthM / 2]}
                      selected={selected === r.id}
                      onClick={() => select(r.id)}
                    />
                  )}
                  {view.showCeilings ? (
                    <mesh position={[cx, yBase + H, cz]}>
                      <boxGeometry args={[w, 0.08, d]} />
                      <meshStandardMaterial color={design.ceilingColor} roughness={0.95} />
                    </mesh>
                  ) : (
                    <mesh position={[cx, yBase + H - 0.02, cz]}>
                      <boxGeometry args={[w, 0.03, d]} />
                      <meshStandardMaterial color="#c9a227" transparent opacity={0.18} roughness={1} />
                    </mesh>
                  )}
                  <pointLight position={[cx, yBase + H - 0.6, cz]} intensity={design.lighting.mode === "night" ? 6 : 2.2} distance={Math.max(w, d) * 2.2} color="#ffe9c4" decay={1.6} />
                </group>
              );
            })}
            {f.walls.map((wl) => {
              const segs = segmentsForWall(wl, f.openings);
              const col = design.wallColor;
              return (
                <group key={wl.id}>
                  {segs.map((s, i) => (
                    <mesh
                      key={i}
                      position={[(s.cx - geo.buildingWidthM / 2), yBase + s.y, (s.cz - geo.buildingDepthM / 2)]}
                      rotation={[0, -s.angle, 0]}
                      onClick={(e) => { e.stopPropagation(); select(wl.id); }}
                      castShadow={design.lighting.shadows}
                      receiveShadow
                    >
                      <boxGeometry args={[s.segLen, s.h, s.thickness]} />
                      <meshStandardMaterial
                        color={selected === wl.id ? "#c9a227" : col}
                        roughness={0.9}
                        transparent={view.xrayWalls}
                        opacity={view.xrayWalls ? 0.28 : 1}
                        depthWrite={!view.xrayWalls}
                      />
                    </mesh>
                  ))}
                  {f.openings.filter((o) => o.wallId === wl.id).map((o) => {
                    const len = wallLength(wl);
                    const t = (o.offset + o.width / 2) / Math.max(0.01, len);
                    const px = wl.start.x + (wl.end.x - wl.start.x) * t - geo.buildingWidthM / 2;
                    const pz = wl.start.y + (wl.end.y - wl.start.y) * t - geo.buildingDepthM / 2;
                    const angle = Math.atan2(wl.end.y - wl.start.y, wl.end.x - wl.start.x);
                    const isDoor = o.kind === "door";
                    return (
                      <mesh
                        key={o.id}
                        position={[px, yBase + o.sillHeight + o.height / 2, pz]}
                        rotation={[0, -angle, 0]}
                        onClick={(e) => { e.stopPropagation(); select(o.id); }}
                      >
                        <boxGeometry args={[o.width, o.height, 0.08]} />
                        <meshStandardMaterial
                          color={isDoor ? "#6f4f33" : "#9fc3d8"}
                          transparent={!isDoor || view.xrayWalls}
                          opacity={isDoor && !view.xrayWalls ? 1 : 0.45}
                          roughness={0.4}
                          metalness={isDoor ? 0.1 : 0.3}
                          emissive={selected === o.id ? "#c9a227" : "#000000"}
                          emissiveIntensity={selected === o.id ? 0.5 : 0}
                        />
                      </mesh>
                    );
                  })}
                </group>
              );
            })}
            {f.rooms.filter((r) => r.type === "circulation").map((r) => {
              const xs = r.polygon.map((p) => p.x);
              const ys = r.polygon.map((p) => p.y);
              const cx = ((Math.min(...xs) + Math.max(...xs)) / 2) - geo.buildingWidthM / 2;
              const cz = ((Math.min(...ys) + Math.max(...ys)) / 2) - geo.buildingDepthM / 2;
              return (
                <group key={`stair-${r.id}`} position={[cx, yBase, cz]}>
                  {Array.from({ length: 8 }).map((_, i) => (
                    <mesh key={i} position={[(i - 3.5) * 0.32, 0.15 + i * ((H - 0.4) / 8), 0]} castShadow>
                      <boxGeometry args={[0.3, 0.12, 1.4]} />
                      <meshStandardMaterial color="#8a8a8e" roughness={0.7} />
                    </mesh>
                  ))}
                </group>
              );
            })}
          </group>
        );
      })}
      {design.furniture.filter((fu) => design.visibleFloors.includes(fu.floor)).map((fu) => (
        <FurnitureItem
          key={fu.id}
          fu={fu}
          buildingW={geo.buildingWidthM}
          buildingD={geo.buildingDepthM}
          yBase={(fu.floor - 1) * H}
          selected={selected === fu.id}
          showLabel={view.showLabels}
          select={select}
          moveLive={moveLive}
          dragStart={dragStart}
          dragEnd={dragEnd}
          storeMode={storeMode}
        />
      ))}
    </group>
  );
}

export default function Viewer3D({
  design,
  height = 560,
  initialView,
  onSelect,
  onFurnitureMoveLive,
  onFurnitureDragStart,
  onFurnitureDragEnd,
}: {
  design: DesignState;
  height?: number;
  initialView?: Partial<ViewOptions>;
} & ViewerCallbacks) {
  const [showCeilings, setShowCeilings] = useState(initialView?.showCeilings ?? false);
  const [xrayWalls, setXrayWalls] = useState(initialView?.xrayWalls ?? false);
  const [showLabels, setShowLabels] = useState(initialView?.showLabels ?? true);
  const [preset, setPreset] = useState("exterior");
  const [presetTick, setPresetTick] = useState(0);

  const mode = design.lighting.mode;
  const bg = mode === "day" ? "#15161a" : mode === "evening" ? "#171310" : "#0b0d14";
  const sunIntensity = (mode === "day" ? 1.7 : mode === "evening" ? 1.0 : 0.4) * design.lighting.brightness;
  const amb = Math.max(0.55, design.lighting.ambientIntensity) * (mode === "night" ? 0.7 : 1);
  const sunColor = mode === "day" ? "#fff4e0" : mode === "evening" ? "#ffb46b" : "#8aa0ff";
  const buildingSize = Math.max(design.geometry?.buildingWidthM ?? 10, design.geometry?.buildingDepthM ?? 8);

  const go = (p: string) => { setPreset(p); setPresetTick((t) => t + 1); };
  const selectFn = onSelect ?? ((id: string | null) => useDesignStore.getState().select(id));

  return (
    <div className="panel overflow-hidden rounded-lg">
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[#2a2a2f] bg-[#141416] px-3 py-2 text-[11px]">
        <span className="mr-1 text-[#a8a6a0]">VIEW</span>
        <button onClick={() => setShowCeilings((v) => !v)} className={`rounded px-2 py-1 ${showCeilings ? "btn-gold" : "btn-ghost"}`} title="Ceilings hide interiors — turn OFF to see sofas & tables">
          {showCeilings ? "Ceilings: on" : "Ceilings: off"}
        </button>
        <button onClick={() => setXrayWalls((v) => !v)} className={`rounded px-2 py-1 ${xrayWalls ? "btn-gold" : "btn-ghost"}`} title="See through exterior walls into rooms">
          {xrayWalls ? "X-ray: on" : "X-ray: off"}
        </button>
        <button onClick={() => setShowLabels((v) => !v)} className={`rounded px-2 py-1 ${showLabels ? "btn-gold" : "btn-ghost"}`}>Labels</button>
        <span className="mx-1 h-4 w-px bg-[#2a2a2f]" />
        <button onClick={() => go("exterior")} className="btn-ghost rounded px-2 py-1">Exterior</button>
        <button onClick={() => { setShowCeilings(false); go("interior"); }} className="btn-ghost rounded px-2 py-1" title="Dive inside at eye level with ceilings off">Interior</button>
        <button onClick={() => { setShowCeilings(false); go("top"); }} className="btn-ghost rounded px-2 py-1" title="Plan view from above">Top</button>
        <span className="ml-auto hidden text-[#a8a6a0] lg:inline">click sofa/chair to select · drag it to move · drag background to orbit</span>
      </div>
      {design.furniture.length > 0 && (
        <div className="border-b border-[rgba(201,162,39,.3)] bg-[#141310] px-3 py-1.5 text-[11px] text-[#e3c766]">
          {design.furniture.length} piece(s) in scene — <b>drag any sofa, table or chair directly</b> across the floor. Fine-tune with the inspector below.
        </div>
      )}
      {!showCeilings && design.furniture.length === 0 && (
        <div className="border-b border-[rgba(201,162,39,.3)] bg-[#141310] px-3 py-1.5 text-[11px] text-[#e3c766]">
          Ceilings are off so interiors stay visible — add sofas & tables from the furniture library, then drag them into place.
        </div>
      )}
      <div className="canvas-wrap" style={{ height, touchAction: "none" }}>
        <Canvas shadows={design.lighting.shadows} camera={{ position: [13, 10, 13], fov: 45 }} onPointerMissed={() => selectFn(null)}>
          <color attach="background" args={[bg]} />
          <fog attach="fog" args={[bg, 34, 80]} />
          <ambientLight intensity={amb} />
          <directionalLight
            position={[10, 14, 6]}
            intensity={sunIntensity}
            color={sunColor}
            castShadow={design.lighting.shadows}
            shadow-mapSize={[1024, 1024]}
          />
          {mode !== "day" && (
            <pointLight position={[0, 5, 0]} intensity={mode === "evening" ? 12 : 6} color="#ffd9a0" distance={34} decay={1.5} />
          )}
          <Building design={design} view={{ showCeilings, xrayWalls, showLabels }} cb={{ onSelect, onFurnitureMoveLive, onFurnitureDragStart, onFurnitureDragEnd }} />
          <Grid infiniteGrid sectionColor="#3a3a40" cellColor="#232328" fadeDistance={60} position={[0, -0.12, 0]} />
          <CameraRig preset={preset} frame={presetTick} buildingSize={buildingSize} />
          <ControlsSafety />
          <OrbitControls
            makeDefault
            enableDamping
            dampingFactor={0.08}
            maxPolarAngle={Math.PI / 2.05}
            minDistance={0.5}
            maxDistance={60}
            enablePan
            zoomSpeed={0.9}
          />
        </Canvas>
      </div>
    </div>
  );
}
