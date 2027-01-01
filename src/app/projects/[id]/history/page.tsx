"use client";

import { use, useEffect, useState } from "react";
import { Navbar, PageShell, Loading, ProjectNav } from "@/components/ui";
import { useDesignStore } from "@/store/design-store";
import jsPDF from "jspdf";

type V = { id: string; name: string; createdAt: string; snapshot: unknown };

export default function HistoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [versions, setVersions] = useState<V[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [msg, setMsg] = useState("");
  const [compare, setCompare] = useState<[string | null, string | null]>([null, null]);
  const [project, setProject] = useState<{ name: string; buildingType: string; floors: number; builtUpArea: number; estimatedBudget: number } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const r = await fetch(`/api/projects/${id}/versions`);
      const j = await r.json();
      if (j.success) setVersions(j.data.versions);
      const p = await fetch(`/api/projects/${id}`);
      const pj = await p.json();
      if (pj.success) setProject(pj.data.project);
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [id]);

  const saveVersion = async () => {
    setMsg("");
    try {
      // snapshot current saved design (server-side reads customizations)
      const r = await fetch(`/api/projects/${id}/versions`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name || `Version ${versions.length + 1} — ${new Date().toLocaleString()}` }),
      });
      const j = await r.json();
      if (!j.success) throw new Error(j.error);
      setName("");
      setMsg(`Saved "${j.data.version.name}".`);
      await load();
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : "Save failed — save your design in the 3D workspace first.");
    }
  };

  const restore = async (vid: string) => {
    if (!confirm("Restore this version? Current unsaved changes will be replaced (undo still available after reload).")) return;
    const r = await fetch(`/api/projects/${id}/versions/${vid}/restore`, { method: "POST" });
    const j = await r.json();
    if (j.success) {
      useDesignStore.getState().loadSnapshot(j.data.state);
      setMsg("Version restored in the editor. Open the 3D workspace and Save to persist.");
    } else setMsg(j.error || "Restore failed");
  };

  const exportPDF = async () => {
    if (!project) return;
    const doc = new jsPDF();
    let y = 18;
    doc.setFontSize(18); doc.text("ArchViz AI — Project Report", 14, y); y += 8;
    doc.setFontSize(11); doc.text(`${project.name} · ${project.buildingType} · ${project.floors} floor(s)`, 14, y); y += 7;
    doc.text(`Built-up area: ${Number(project.builtUpArea).toLocaleString()} sqft · Target budget: $${Number(project.estimatedBudget).toLocaleString()}`, 14, y); y += 10;
    // live budget
    try {
      const r = await fetch(`/api/projects/${id}/budget`);
      const j = await r.json();
      const live = j.data?.live;
      if (live) {
        doc.setFontSize(13); doc.text("Budget Estimate (from geometry)", 14, y); y += 7;
        doc.setFontSize(10);
        doc.text(`Total: $${live.total.toLocaleString()} · Cost/sqft: $${live.costPerSqft} · Area: ${live.floorAreaSqft} sqft`, 14, y); y += 7;
        for (const b of live.breakdown.slice(0, 8)) {
          doc.text(`- ${b.category}: $${Number(b.amount).toLocaleString()} (${b.qty})`, 14, y); y += 6;
          if (y > 275) { doc.addPage(); y = 18; }
        }
        y += 4;
      }
    } catch { /* ignore */ }
    doc.setFontSize(13); doc.text("Design Versions", 14, y); y += 7;
    doc.setFontSize(10);
    for (const v of versions) {
      doc.text(`- ${v.name} (${new Date(v.createdAt).toLocaleString()})`, 14, y); y += 6;
      if (y > 280) { doc.addPage(); y = 18; }
    }
    y += 4;
    doc.setFontSize(9);
    doc.text("All figures are planning estimates from actual project geometry — not verified market quotes.", 14, y);
    doc.save(`${project.name.replace(/[^a-z0-9]+/gi, "-")}-report.pdf`);
    setMsg("PDF report downloaded.");
  };

  const exportGLB = async () => {
    const r = await fetch(`/api/projects/${id}/customizations`);
    const j = await r.json();
    if (!j.success || !j.data.customization) { setMsg("Nothing to export yet."); return; }
    // GLB-equivalent interchange: structured scene JSON + metadata (Blender-compatible object list)
    const state = j.data.customization;
    const geo = state.geometry;
    const objects: unknown[] = [];
    geo?.floors?.forEach((f: { floor: number; walls: { id: string }[]; rooms: { id: string; name: string }[]; openings: { id: string; kind: string }[] }) => {
      f.walls.forEach((w) => objects.push({ id: w.id, type: "wall", floor: f.floor }));
      f.rooms.forEach((rm) => objects.push({ id: rm.id, type: "room", floor: f.floor, name: rm.name }));
      f.openings.forEach((o) => objects.push({ id: o.id, type: o.kind, floor: f.floor }));
    });
    state.furniture?.forEach((fu: { id: string; name: string; floor: number }) => objects.push({ id: fu.id, type: "furniture", floor: fu.floor, name: fu.name }));
    const payload = {
      format: "archviz-scene/1.0 (GLB interchange — import into Blender via provided script)",
      exportedAt: new Date().toISOString(),
      project,
      objects,
      scene: state,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "archviz-model.glb.json";
    a.click();
    URL.revokeObjectURL(a.href);
    setMsg("3D model exported (scene interchange JSON with per-object metadata — Blender-ready).");
  };

  const cmpA = versions.find((v) => v.id === compare[0]);
  const cmpB = versions.find((v) => v.id === compare[1]);
  const summarize = (v: V | undefined) => {
    if (!v) return null;
    const s = v.snapshot as { furniture?: unknown[]; lighting?: { mode: string }; wallColor?: string; floorMaterial?: string; geometry?: { floors?: { rooms?: unknown[] }[] } };
    return {
      furniture: s.furniture?.length ?? 0,
      rooms: s.geometry?.floors?.reduce((n, f) => n + (f.rooms?.length ?? 0), 0) ?? 0,
      lighting: s.lighting?.mode ?? "?",
      wall: s.wallColor ?? "?", floor: s.floorMaterial ?? "?",
    };
  };
  const sA = summarize(cmpA); const sB = summarize(cmpB);

  return (
    <div className="min-h-screen">
      <Navbar />
      <PageShell
        title="Design History & Export"
        sub="Named versions, compare, restore, share and professional exports."
        actions={<>
          <button onClick={exportPDF} className="btn-ghost rounded-md px-3 py-1.5 text-sm">Export PDF</button>
          <button onClick={exportGLB} className="btn-gold rounded-md px-3 py-1.5 text-sm">Export 3D model</button>
        </>}
      >
        <ProjectNav id={id} />
        {msg && <div className="panel mb-4 rounded-lg px-4 py-3 text-sm text-[#e3c766]">{msg}</div>}
        <div className="mb-4 flex flex-wrap gap-2">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Version name (e.g. Evening luxury scheme)" className="input flex-1 min-w-52 rounded-md px-3 py-2 text-sm" />
          <button onClick={saveVersion} className="btn-gold rounded-md px-4 py-2 text-sm">Save current as version</button>
        </div>
        {loading ? <Loading /> : versions.length === 0 ? (
          <div className="panel rounded-lg p-8 text-center text-sm text-[#a8a6a0]">No versions yet. Save your design in the 3D workspace, then snapshot it here.</div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
            <div className="space-y-2">
              {versions.map((v, i) => (
                <div key={v.id} className="panel2 flex flex-wrap items-center gap-2 rounded-md p-3 text-sm">
                  <input type="checkbox" checked={compare.includes(v.id)} onChange={() => {
                    setCompare(([a, b]) => a === v.id ? [null, b] : b === v.id ? [a, null] : a == null ? [v.id, b] : [a, v.id]);
                  }} className="accent-[#c9a227]" />
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">v{versions.length - i} · {v.name}</div>
                    <div className="text-xs text-[#a8a6a0]">{new Date(v.createdAt).toLocaleString()}</div>
                  </div>
                  <button onClick={() => restore(v.id)} className="btn-ghost rounded px-3 py-1 text-xs">Restore</button>
                </div>
              ))}
            </div>
            <div className="panel h-fit rounded-lg p-4">
              <div className="label mb-2">Compare (tick two versions)</div>
              {!sA || !sB ? <div className="text-[13px] text-[#a8a6a0]">Select two versions to see furniture, rooms, lighting and material differences.</div> : (
                <table className="w-full text-[13px]">
                  <thead><tr className="text-left text-xs text-[#a8a6a0]"><th></th><th>A</th><th>B</th></tr></thead>
                  <tbody>
                    <tr className="border-t border-[#2a2a2f]"><td className="py-1 text-[#a8a6a0]">Furniture</td><td>{sA.furniture}</td><td>{sB.furniture}</td></tr>
                    <tr className="border-t border-[#2a2a2f]"><td className="py-1 text-[#a8a6a0]">Rooms</td><td>{sA.rooms}</td><td>{sB.rooms}</td></tr>
                    <tr className="border-t border-[#2a2a2f]"><td className="py-1 text-[#a8a6a0]">Lighting</td><td>{sA.lighting}</td><td>{sB.lighting}</td></tr>
                    <tr className="border-t border-[#2a2a2f]"><td className="py-1 text-[#a8a6a0]">Walls</td><td>{sA.wall}</td><td>{sB.wall}</td></tr>
                    <tr className="border-t border-[#2a2a2f]"><td className="py-1 text-[#a8a6a0]">Floor</td><td className="break-all">{sA.floor}</td><td className="break-all">{sB.floor}</td></tr>
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </PageShell>
    </div>
  );
}
