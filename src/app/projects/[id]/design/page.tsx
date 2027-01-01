"use client";

import { use, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Navbar, PageShell, Loading, ProjectNav } from "@/components/ui";
import AIAssistant from "@/components/AIAssistant";
import { useDesignStore } from "@/store/design-store";
import { MATERIAL_CATALOG, FURNITURE_CATALOG, emptyDesignState } from "@/lib/types";
import type { DesignState } from "@/lib/types";

const Viewer3D = dynamic(() => import("@/components/Viewer3D"), { ssr: false, loading: () => <Loading label="Loading 3D engine…" /> });

export default function DesignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const design = useDesignStore((s) => s.design);
  const past = useDesignStore((s) => s.past);
  const future = useDesignStore((s) => s.future);
  const dirty = useDesignStore((s) => s.dirty);
  const lastSaved = useDesignStore((s) => s.lastSaved);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [saveState, setSaveState] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const r = await fetch(`/api/projects/${id}/customizations`);
        const j = await r.json();
        let initial: DesignState = emptyDesignState();
        if (j.success && j.data.customization) {
          initial = j.data.customization as DesignState;
        } else {
          const g = await fetch(`/api/projects/${id}/geometry`);
          const gj = await g.json();
          if (gj.success && gj.data.layout) {
            initial = { ...emptyDesignState(), geometry: gj.data.layout, visibleFloors: gj.data.layout.floors.map((f: { floor: number }) => f.floor) };
          }
        }
        useDesignStore.getState().setProject(id, initial);
      } catch { setMsg("Failed to load design"); }
      finally { setLoading(false); }
    })();
  }, [id]);

  // Autosave (debounced 4s after change)
  useEffect(() => {
    if (!dirty || loading) return;
    const t = setTimeout(() => persist(false), 4000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [design, dirty]);

  const persist = async (manual: boolean) => {
    const d = useDesignStore.getState().design;
    if (manual) setSaving(true);
    setSaveState(manual ? "Saving…" : "Autosaving…");
    try {
      const r = await fetch(`/api/projects/${id}/customizations`, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: d }),
      });
      const j = await r.json();
      if (!j.success) throw new Error(j.error);
      useDesignStore.setState({ dirty: false, lastSaved: new Date().toISOString() });
      setSaveState(manual ? "Saved ✓" : `Autosaved ${new Date().toLocaleTimeString()}`);
      if (manual) setMsg("Design saved — it will survive refresh.");
    } catch (e: unknown) {
      setSaveState("Save failed — retry");
      if (manual) setMsg(e instanceof Error ? e.message : "Save failed");
    } finally { if (manual) setSaving(false); }
  };

  const apply = useDesignStore((s) => s.apply);
  const undo = useDesignStore((s) => s.undo);
  const redo = useDesignStore((s) => s.redo);

  const rooms = design.geometry?.floors.flatMap((f) => f.rooms) ?? [];
  const selId = design.selectedObjectId;
  const selFurniture = design.furniture.find((f) => f.id === selId);
  const selRoom = rooms.find((r) => r.id === selId);

  const setGlobal = (patch: Partial<DesignState>) => apply((d) => ({ ...d, ...patch }));
  const setRoomOverride = (roomId: string, patch: Record<string, string>) =>
    apply((d) => {
      const ex = d.roomOverrides.find((o) => o.roomId === roomId);
      if (ex) Object.assign(ex, patch);
      else d.roomOverrides.push({ roomId, ...patch });
      return { ...d };
    });

  const addFurniture = (assetId: string) => {
    const asset = FURNITURE_CATALOG.find((a) => a.id === assetId);
    if (!asset || !rooms.length) { setMsg(!rooms.length ? "Generate geometry first." : "Unknown asset"); return; }
    const target = selRoom ?? rooms[0];
    const xs = target.polygon.map((p) => p.x); const ys = target.polygon.map((p) => p.y);
    apply((d) => {
      d.furniture.push({
        id: `f_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        assetId: asset.id, name: asset.name, category: asset.category,
        floor: target.floor, roomId: target.id,
        position: { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: 0, z: (Math.min(...ys) + Math.max(...ys)) / 2 },
        rotationY: 0, scale: 1, color: asset.color, size: asset.size, price: asset.price,
      });
      d.selectedObjectId = d.furniture[d.furniture.length - 1].id;
      return { ...d };
    });
  };

  const nudge = (dx: number, dz: number) => {
    if (!selFurniture) return;
    const bw = design.geometry?.buildingWidthM ?? 20;
    const bd = design.geometry?.buildingDepthM ?? 20;
    apply((d) => {
      const f = d.furniture.find((x) => x.id === selFurniture.id);
      if (f) {
        f.position.x = +Math.min(Math.max(f.position.x + dx, 0.3), Math.max(0.4, bw - 0.3)).toFixed(2);
        f.position.z = +Math.min(Math.max(f.position.z + dz, 0.3), Math.max(0.4, bd - 0.3)).toFixed(2);
      }
      return { ...d };
    });
  };

  // Slider dragging: transient moves (no history spam) + single undo step on release.
  const sliderSnap = useRef<DesignState | null>(null);
  const sliderBegin = () => {
    try { sliderSnap.current = JSON.parse(JSON.stringify(useDesignStore.getState().design)); } catch { sliderSnap.current = null; }
  };
  const sliderMove = (id: string, x: number, z: number) => {
    useDesignStore.getState().moveFurnitureLive(id, x, z);
  };
  const sliderEnd = () => {
    if (sliderSnap.current) {
      useDesignStore.getState().commitDrag(sliderSnap.current);
      sliderSnap.current = null;
    }
  };
  const moveToRoom = (roomId: string) => {
    if (!selFurniture) return;
    const room = rooms.find((r) => r.id === roomId);
    if (!room) return;
    const xs = room.polygon.map((p) => p.x);
    const ys = room.polygon.map((p) => p.y);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const cz = (Math.min(...ys) + Math.max(...ys)) / 2;
    apply((d) => {
      const f = d.furniture.find((x) => x.id === selFurniture.id);
      if (f) { f.position.x = +cx.toFixed(2); f.position.z = +cz.toFixed(2); f.roomId = room.id; f.floor = room.floor; }
      return { ...d };
    });
  };

  if (loading) return <div className="min-h-screen"><Navbar /><div className="mx-auto max-w-7xl px-5 py-6"><Loading label="Loading 3D workspace…" /></div></div>;

  if (!design.geometry) {
    return (
      <div className="min-h-screen"><Navbar />
        <PageShell title="3D Workspace" sub="No building geometry yet.">
          <ProjectNav id={id} />
          <div className="panel rounded-lg p-8 text-center text-sm text-[#a8a6a0]">Process a floor plan first, then return here to customize the 3D building.</div>
        </PageShell>
      </div>
    );
  }

  const wallMats = MATERIAL_CATALOG.filter((m) => m.category === "wall");
  const floorMats = MATERIAL_CATALOG.filter((m) => m.category === "floor");

  return (
    <div className="min-h-screen">
      <Navbar />
      <PageShell
        title="3D Design Workspace"
        sub={`${design.geometry.floors.length} floor(s) · ${design.furniture.length} furniture · ${design.lighting.mode} mode ${dirty ? "· unsaved changes" : ""}`}
        actions={<>
          <button onClick={undo} disabled={!past.length} className="btn-ghost rounded-md px-3 py-1.5 text-sm">Undo</button>
          <button onClick={redo} disabled={!future.length} className="btn-ghost rounded-md px-3 py-1.5 text-sm">Redo</button>
          <button onClick={() => persist(true)} disabled={saving} className="btn-gold rounded-md px-4 py-1.5 text-sm">{saving ? "Saving…" : "Save design"}</button>
        </>}
      >
        <ProjectNav id={id} />
        {msg && <div className="panel mb-3 rounded-lg px-4 py-2.5 text-sm text-[#e3c766]">{msg}</div>}
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-[#a8a6a0]">
          <span>{saveState ?? (dirty ? "Unsaved changes" : lastSaved ? `Saved ${new Date(lastSaved).toLocaleTimeString()}` : "No changes")}</span>
          <span className="ml-auto">Floors:</span>
          {design.geometry.floors.map((f) => (
            <button key={f.floor}
              onClick={() => {
                const vis = design.visibleFloors.includes(f.floor)
                  ? design.visibleFloors.filter((x) => x !== f.floor)
                  : [...design.visibleFloors, f.floor];
                setGlobal({ visibleFloors: vis.length ? vis : [f.floor] });
              }}
              className={`rounded px-2.5 py-1 ${design.visibleFloors.includes(f.floor) ? "btn-gold" : "btn-ghost"}`}>
              {f.floor}
            </button>
          ))}
          <span className="ml-2">Lighting:</span>
          {(["day", "evening", "night"] as const).map((m) => (
            <button key={m} onClick={() => apply((d) => ({ ...d, lighting: { ...d.lighting, mode: m, brightness: m === "day" ? 1 : m === "evening" ? 0.85 : 0.6 } }))}
              className={`rounded px-2.5 py-1 capitalize ${design.lighting.mode === m ? "btn-gold" : "btn-ghost"}`}>{m}</button>
          ))}
          <label className="ml-2 flex items-center gap-1">Brightness
            <input type="range" min={0.2} max={1.8} step={0.05} value={design.lighting.brightness}
              onChange={(e) => apply((d) => ({ ...d, lighting: { ...d.lighting, brightness: parseFloat(e.target.value) } }), false)}
              className="w-24 accent-[#c9a227]" />
          </label>
        </div>

        <div className="mb-3 rounded border border-[rgba(201,162,39,.35)] bg-[#141310] px-3 py-2 text-xs text-[#e3c766]">
          <b>How to move furniture:</b> <b>drag any sofa, chair or table directly</b> in the 3D view (it lifts + glows gold while dragging, orbit pauses automatically) — or select it and use the Move arrows / X-Z sliders below. Show only <b>one floor</b>, keep <b>Ceilings: off</b>, use <b>Interior / Top</b> for the clearest drag view.
        </div>

        <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
          <div className="space-y-4">
            <Viewer3D design={design} height={560} />
            <div className="panel rounded-lg p-4">
              <div className="label mb-2">Selection & inspector</div>
              {!selId && <div className="text-[13px] text-[#a8a6a0]">Click a sofa, chair, wall or room label to select it. <b>Drag furniture directly to move it.</b> Drag background to orbit · scroll to zoom · right-drag to pan.</div>}
              {selFurniture && (
                <div className="text-sm">
                  <div className="font-semibold">{selFurniture.name} <span className="text-xs font-normal text-[#a8a6a0]">floor {selFurniture.floor} · ${selFurniture.price}</span></div>
                  <div className="mt-1 text-[11px] text-[#e3c766]">Tip: drag it in 3D, or use the controls below — every move is undoable.</div>
                  <div className="label mb-1 mt-3">Move (X–Z on floor)</div>
                  <div className="grid grid-cols-4 gap-2">
                    <button onClick={() => nudge(-0.5, 0)} className="btn-ghost rounded px-2 py-1.5" title="Move left 0.5 m">←</button>
                    <button onClick={() => nudge(0.5, 0)} className="btn-ghost rounded px-2 py-1.5" title="Move right 0.5 m">→</button>
                    <button onClick={() => nudge(0, -0.5)} className="btn-ghost rounded px-2 py-1.5" title="Move up 0.5 m">↑</button>
                    <button onClick={() => nudge(0, 0.5)} className="btn-ghost rounded px-2 py-1.5" title="Move down 0.5 m">↓</button>
                  </div>
                  <div className="mt-2 space-y-2 text-xs">
                    <div>
                      <div className="mb-1 flex justify-between text-[#a8a6a0]"><span>X — left ↔ right</span><span>{selFurniture.position.x.toFixed(2)} m</span></div>
                      <input
                        type="range" min={0.3} max={Math.max(0.4, (design.geometry?.buildingWidthM ?? 12) - 0.3)} step={0.05}
                        value={selFurniture.position.x}
                        onPointerDown={sliderBegin} onFocus={sliderBegin}
                        onChange={(e) => sliderMove(selFurniture.id, parseFloat(e.target.value), selFurniture.position.z)}
                        onPointerUp={sliderEnd} onBlur={sliderEnd}
                        className="w-full accent-[#c9a227]"
                      />
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between text-[#a8a6a0]"><span>Z — front ↔ back</span><span>{selFurniture.position.z.toFixed(2)} m</span></div>
                      <input
                        type="range" min={0.3} max={Math.max(0.4, (design.geometry?.buildingDepthM ?? 10) - 0.3)} step={0.05}
                        value={selFurniture.position.z}
                        onPointerDown={sliderBegin} onFocus={sliderBegin}
                        onChange={(e) => sliderMove(selFurniture.id, selFurniture.position.x, parseFloat(e.target.value))}
                        onPointerUp={sliderEnd} onBlur={sliderEnd}
                        className="w-full accent-[#c9a227]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex items-center gap-1 text-[#a8a6a0]">X
                        <input type="number" step={0.1} value={selFurniture.position.x}
                          onFocus={sliderBegin}
                          onChange={(e) => sliderMove(selFurniture.id, parseFloat(e.target.value) || 0, selFurniture.position.z)}
                          onBlur={sliderEnd}
                          className="input w-full rounded px-2 py-1 text-right" />
                      </label>
                      <label className="flex items-center gap-1 text-[#a8a6a0]">Z
                        <input type="number" step={0.1} value={selFurniture.position.z}
                          onFocus={sliderBegin}
                          onChange={(e) => sliderMove(selFurniture.id, selFurniture.position.x, parseFloat(e.target.value) || 0)}
                          onBlur={sliderEnd}
                          className="input w-full rounded px-2 py-1 text-right" />
                      </label>
                    </div>
                    <div>
                      <div className="label mb-1">Move to room</div>
                      <select value={selFurniture.roomId ?? ""} onChange={(e) => moveToRoom(e.target.value)} className="input w-full rounded px-2 py-1.5 text-xs">
                        <option value="">— choose room —</option>
                        {rooms.filter((r) => r.floor === selFurniture.floor).map((r) => (
                          <option key={r.id} value={r.id}>{r.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <div className="label mb-1">Floor</div>
                      <div className="flex gap-1.5">
                        {design.geometry?.floors.map((f) => (
                          <button key={f.floor}
                            onClick={() => apply((d) => { const it = d.furniture.find((x) => x.id === selFurniture.id); if (it) it.floor = f.floor; return { ...d }; })}
                            className={`rounded px-3 py-1 text-xs ${selFurniture.floor === f.floor ? "btn-gold" : "btn-ghost"}`}>{f.floor}</button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="label mb-1 mt-3">Rotate & size</div>
                  <div className="mt-1 grid grid-cols-3 gap-2">
                    <button onClick={() => apply((d) => { const f = d.furniture.find((x) => x.id === selFurniture.id); if (f) f.rotationY += Math.PI / 4; return { ...d }; })} className="btn-ghost rounded px-2 py-1 text-xs">Rotate 45°</button>
                    <button onClick={() => apply((d) => { const f = d.furniture.find((x) => x.id === selFurniture.id); if (f) f.scale = Math.min(2, +(f.scale + 0.1).toFixed(2)); return { ...d }; })} className="btn-ghost rounded px-2 py-1 text-xs">Scale +</button>
                    <button onClick={() => apply((d) => { const f = d.furniture.find((x) => x.id === selFurniture.id); if (f) f.scale = Math.max(0.5, +(f.scale - 0.1).toFixed(2)); return { ...d }; })} className="btn-ghost rounded px-2 py-1 text-xs">Scale −</button>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <button onClick={() => apply((d) => { const src = d.furniture.find((x) => x.id === selFurniture.id); if (src) d.furniture.push({ ...structuredClone(src), id: `f_${Date.now().toString(36)}`, position: { ...src.position, x: src.position.x + 0.8 } }); return { ...d }; })} className="btn-ghost rounded px-2 py-1 text-xs">Duplicate</button>
                    <button onClick={() => apply((d) => ({ ...d, furniture: d.furniture.filter((x) => x.id !== selFurniture.id), selectedObjectId: null }))} className="rounded border border-red-900 px-2 py-1 text-xs text-red-400">Delete</button>
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-xs">
                    <span className="text-[#a8a6a0]">Color</span>
                    <input type="color" value={selFurniture.color} onChange={(e) => apply((d) => { const f = d.furniture.find((x) => x.id === selFurniture.id); if (f) f.color = e.target.value; return { ...d }; }, false)} className="h-7 w-12 cursor-pointer bg-transparent" />
                  </div>
                </div>
              )}
              {selRoom && (
                <div className="text-sm">
                  <div className="font-semibold">{selRoom.name} <span className="text-xs font-normal text-[#a8a6a0]">floor {selRoom.floor} · {selRoom.areaSqm?.toFixed(1)} m²</span></div>
                  <div className="mt-2 text-xs text-[#a8a6a0]">Use the Materials panel to recolor this room, or the furniture list to furnish it.</div>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div className="panel rounded-lg p-4">
              <div className="label mb-2">Materials — {selRoom ? selRoom.name : "whole building"}</div>
              <div className="label mb-1 mt-2">Wall color</div>
              <div className="flex flex-wrap gap-1.5">
                {wallMats.map((m) => (
                  <button key={m.id} title={m.name}
                    onClick={() => selRoom ? setRoomOverride(selRoom.id, { wallColor: m.color }) : setGlobal({ wallColor: m.color })}
                    className="h-8 w-8 rounded border border-black/50" style={{ background: m.color }} />
                ))}
                <input type="color" value={selRoom ? (design.roomOverrides.find((o) => o.roomId === selRoom.id)?.wallColor ?? design.wallColor) : design.wallColor}
                  onChange={(e) => selRoom ? setRoomOverride(selRoom.id, { wallColor: e.target.value }) : setGlobal({ wallColor: e.target.value })}
                  className="h-8 w-10 cursor-pointer bg-transparent" />
              </div>
              <div className="label mb-1 mt-3">Floor material</div>
              <div className="grid grid-cols-2 gap-1.5">
                {floorMats.map((m) => (
                  <button key={m.id}
                    onClick={() => selRoom ? setRoomOverride(selRoom.id, { floorMaterial: m.id, floorColor: m.color }) : setGlobal({ floorMaterial: m.id, floorColor: m.color })}
                    className="btn-ghost flex items-center gap-1.5 rounded px-2 py-1.5 text-left text-[11px]">
                    <span className="h-4 w-4 shrink-0 rounded-sm" style={{ background: m.color }} />{m.name}
                  </button>
                ))}
              </div>
              <div className="mt-2 text-[11px] text-[#a8a6a0]">Select a room label in 3D first to recolor one room, otherwise the whole building.</div>
            </div>

            <div className="panel rounded-lg p-4">
              <div className="label mb-2">Furniture library — real 3D assets</div>
              <div className="grid grid-cols-2 gap-1.5">
                {FURNITURE_CATALOG.map((f) => (
                  <button key={f.id} onClick={() => addFurniture(f.id)} className="btn-ghost rounded px-2 py-1.5 text-left text-[11px]">
                    <div className="font-medium text-[12px]">{f.name}</div>
                    <div className="text-[#a8a6a0]">${f.price} · {f.size.w}×{f.size.d}m</div>
                  </button>
                ))}
              </div>
              <div className="mt-2 text-[11px] text-[#a8a6a0]">{design.furniture.length} item(s) in scene. Click one in 3D to move / rotate / scale / delete.</div>
            </div>

            <AIAssistant projectId={id} />
          </div>
        </div>
      </PageShell>
    </div>
  );
}
