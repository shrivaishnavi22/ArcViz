"use client";

import { use, useEffect, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { Navbar, PageShell, Loading, ProjectNav } from "@/components/ui";
import type { BuildingGeometry } from "@/lib/types";
import { emptyDesignState } from "@/lib/types";
import { parseBriefText } from "@/lib/geometry";

const Viewer3D = dynamic(() => import("@/components/Viewer3D"), {
  ssr: false,
  loading: () => <Loading label="Loading 3D preview…" />,
});

type Project = {
  id: string; name: string; buildingType: string; floors: number;
  builtUpArea: number; estimatedBudget: number; description: string; status: string;
};

type Stats = { rooms: number; walls: number; doors: number; windows: number; floorAreaSqft: number; wallLengthM: number };

export default function ProjectOverview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [project, setProject] = useState<Project | null>(null);
  const [plans, setPlans] = useState<{ id: string; fileName: string; fileUrl: string; status: string; createdAt: string }[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [shareUrl, setShareUrl] = useState("");
  const [preview, setPreview] = useState<BuildingGeometry | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [stages, setStages] = useState<{ stage: string; status: string; detail: string }[]>([]);
  // Describe-to-3D brief (no upload needed)
  const [briefText, setBriefText] = useState("2 floor house with 3 bedrooms, 2 baths, 1 kitchen, living room and dining");
  const [brief, setBrief] = useState({ floors: 2, bedrooms: 3, bathrooms: 2, kitchens: 1, livingRooms: 1, diningRooms: 1, offices: 0 });
  const [generating, setGenerating] = useState(false);

  const load = async () => {
    const r = await fetch(`/api/projects/${id}`);
    const j = await r.json();
    if (j.success) setProject(j.data.project);
    const r2 = await fetch(`/api/projects/${id}/floorplans`);
    const j2 = await r2.json();
    if (j2.success) setPlans(j2.data.floorPlans);
    // If a model already exists, show it below automatically
    try {
      const r3 = await fetch(`/api/projects/${id}/geometry`);
      const j3 = await r3.json();
      if (j3.success && j3.data.layout) {
        setPreview(j3.data.layout);
        const m = j3.data.models?.[0]?.stats;
        if (m) setStats(m);
      }
    } catch { /* no geometry yet */ }
  };
  useEffect(() => { load(); }, [id]);

  const upload = async () => {
    if (!file) { setMsg("Choose a JPG, PNG or PDF first."); return; }
    setBusy(true); setMsg("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const r = await fetch(`/api/projects/${id}/floorplans`, { method: "POST", body: fd });
      const j = await r.json();
      if (!j.success) throw new Error(j.error);
      setMsg(`Uploaded ${j.data.floorPlan.fileName}. Now click Process to run detection — the 3D model will appear below.`);
      setFile(null);
      await load();
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : "Upload failed");
    } finally { setBusy(false); }
  };

  const processPlan = async (planId: string) => {
    setProcessingId(planId); setMsg("");
    try {
      const r = await fetch(`/api/floorplans/${planId}/process`, { method: "POST" });
      const j = await r.json();
      if (!j.success) throw new Error(j.error);
      setPreview(j.data.geometry);
      setStats(j.data.stats);
      setStages(j.data.detectionMeta?.stages ?? []);
      setMsg(`Detected ${j.data.stats.rooms} rooms, ${j.data.stats.walls} walls, ${j.data.stats.doors} doors, ${j.data.stats.windows} windows — 3D model generated below. Floors are stacked on one aligned footprint.`);
      // Scroll the preview into view
      setTimeout(() => document.getElementById("model-preview")?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
      await load();
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : "Processing failed");
    } finally { setProcessingId(null); }
  };

  const share = async () => {
    const r = await fetch(`/api/projects/${id}/share`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ permissions: "view" }) });
    const j = await r.json();
    if (j.success) setShareUrl(`${window.location.origin}${j.data.url}`);
  };

  const fillFromText = () => {
    const p = parseBriefText(briefText);
    setBrief((b) => ({
      floors: p.floors ?? b.floors,
      bedrooms: p.bedrooms ?? b.bedrooms,
      bathrooms: p.bathrooms ?? b.bathrooms,
      kitchens: p.kitchens ?? b.kitchens,
      livingRooms: p.livingRooms ?? b.livingRooms,
      diningRooms: p.diningRooms ?? b.diningRooms,
      offices: p.offices ?? b.offices,
    }));
    setMsg("Description interpreted — check the numbers, then Generate 3D.");
  };

  const generateFromBrief = async () => {
    setGenerating(true); setMsg("");
    try {
      const r = await fetch(`/api/projects/${id}/generate`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...brief, briefText, builtUpAreaSqft: project?.builtUpArea }),
      });
      const j = await r.json();
      if (!j.success) throw new Error(j.error);
      setPreview(j.data.geometry);
      setStats(j.data.stats);
      setStages([]);
      const bb = j.data.brief;
      setMsg(`Generated ${bb.floors}-floor building: ${bb.bedrooms} bedroom(s), ${bb.bathrooms} bath(s), ${bb.kitchens} kitchen(s), ${bb.livingRooms} living — ${j.data.stats.rooms} rooms, ${j.data.stats.doors} doors, ${j.data.stats.windows} windows. Model below, fully editable.`);
      setTimeout(() => document.getElementById("model-preview")?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
      await load();
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : "Generation failed");
    } finally { setGenerating(false); }
  };

  const [previewSel, setPreviewSel] = useState<string | null>(null);
  const briefInit = useRef(false);
  useEffect(() => {
    if (project && !briefInit.current) {
      briefInit.current = true;
      setBrief((b) => ({ ...b, floors: project.floors ?? b.floors }));
    }
  }, [project]);

  if (!project) return <div className="min-h-screen"><Navbar /><div className="mx-auto max-w-7xl px-5 py-6"><Loading label="Loading project…" /></div></div>;

  const previewDesign = preview
    ? { ...emptyDesignState(), geometry: preview, visibleFloors: preview.floors.map((f) => f.floor), selectedObjectId: previewSel }
    : null;

  return (
    <div className="min-h-screen">
      <Navbar />
      <PageShell
        title={project.name}
        sub={`${project.buildingType} · ${project.floors} floor(s) · ${Number(project.builtUpArea).toLocaleString()} sqft · status: ${project.status}`}
        actions={<>
          <Link href={`/projects/${id}/studio`} className="btn-ghost rounded-md px-3 py-1.5 text-sm">Floor-Plan Studio</Link>
          <Link href={`/projects/${id}/design`} className="btn-gold rounded-md px-3 py-1.5 text-sm">Open 3D Workspace</Link>
        </>}
      >
        <ProjectNav id={id} />
        {msg && <div className="panel mb-4 rounded-lg px-4 py-3 text-sm text-[#e3c766]">{msg}</div>}
        <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
          <div className="space-y-4">
            <div className="panel rounded-lg p-5">
              <div className="label mb-2">Upload floor plan (JPG · PNG · PDF)</div>
              <div className="flex flex-wrap items-center gap-2">
                <input type="file" accept=".jpg,.jpeg,.png,.webp,.pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="input rounded-md px-3 py-1.5 text-sm" />
                <button onClick={upload} disabled={busy} className="btn-gold rounded-md px-4 py-1.5 text-sm">{busy ? "Uploading…" : "Upload"}</button>
              </div>
              <div className="mt-1 text-xs text-[#a8a6a0]">Validated server-side (type + 15 MB limit), stored under /uploads, then processed by the CV pipeline.</div>
            </div>
            <div className="panel rounded-lg border-[rgba(201,162,39,.35)] p-5">
              <div className="label mb-2">No floor plan? Describe your building → 3D</div>
              <textarea
                value={briefText}
                onChange={(e) => setBriefText(e.target.value)}
                rows={2}
                placeholder="e.g. 2 floor house with 3 bedrooms, 2 baths, 1 kitchen, living room and dining"
                className="input w-full rounded-md px-3 py-2 text-sm"
              />
              <div className="mt-2 grid grid-cols-4 gap-2 text-xs sm:grid-cols-7">
                {[["Floors", "floors", 1, 5], ["Beds", "bedrooms", 0, 10], ["Baths", "bathrooms", 0, 6], ["Kitchen", "kitchens", 0, 2], ["Living", "livingRooms", 0, 3], ["Dining", "diningRooms", 0, 2], ["Office", "offices", 0, 3]].map(([label, key, min, max]) => (
                  <label key={key as string} className="block">
                    <div className="mb-1 text-[10px] uppercase tracking-widest text-[#a8a6a0]">{label}</div>
                    <input
                      type="number" min={min as number} max={max as number}
                      value={brief[key as keyof typeof brief]}
                      onChange={(e) => setBrief((b) => ({ ...b, [key as keyof typeof brief]: Math.max(min as number, Math.min(max as number, parseInt(e.target.value) || 0)) }))}
                      className="input w-full rounded px-2 py-1.5 text-center text-sm"
                    />
                  </label>
                ))}
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <button onClick={fillFromText} className="btn-ghost rounded-md px-3 py-1.5 text-xs">Interpret text ↓</button>
                <button onClick={generateFromBrief} disabled={generating} className="btn-gold rounded-md px-4 py-1.5 text-xs">
                  {generating ? "Generating 3D…" : "Generate 3D from description"}
                </button>
                <span className="self-center text-[11px] text-[#a8a6a0]">Same aligned multi-floor engine — editable in Studio + 3D, no upload.</span>
              </div>
              {generating && <div className="mt-2 text-xs text-[#e3c766]">Building walls, rooms, doors, windows… the model appears below.</div>}
            </div>
            <div className="panel rounded-lg p-5">
              <div className="label mb-3">Floor plans ({plans.length})</div>
              {plans.length === 0 ? <div className="text-sm text-[#a8a6a0]">No plans yet — upload one above, or generate from the description instead.</div> : (
                <div className="space-y-2">
                  {plans.map((p) => (
                    <div key={p.id} className="panel2 flex flex-wrap items-center gap-2 rounded-md p-3 text-sm">
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{p.fileName}</div>
                        <div className="text-xs text-[#a8a6a0]">{p.status} · {new Date(p.createdAt).toLocaleString()}</div>
                      </div>
                      {p.fileUrl && <a href={p.fileUrl} target="_blank" className="btn-ghost rounded px-2 py-1 text-xs">View</a>}
                      <button onClick={() => processPlan(p.id)} disabled={processingId !== null} className="btn-gold rounded px-3 py-1 text-xs">
                        {processingId === p.id ? "Processing…" : "Process → 3D"}
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {processingId && (
                <div className="mt-3 rounded border border-[rgba(201,162,39,.4)] bg-[#141310] px-3 py-2 text-xs text-[#e3c766]">
                  Running CV pipeline — enhance → wall detect → room segment → doors/windows → OCR → 3D… the model appears below when done.
                </div>
              )}
            </div>

            {/* 3D outcome — appears right here after Process */}
            <div id="model-preview" className="panel scroll-mt-24 rounded-lg p-5">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <div className="label">Generated 3D model {preview ? `— ${preview.floors.length} floor(s), aligned` : ""}</div>
                {preview && (
                  <div className="ml-auto flex gap-2">
                    <Link href={`/projects/${id}/studio`} className="btn-ghost rounded px-3 py-1 text-xs">Review layout</Link>
                    <Link href={`/projects/${id}/design`} className="btn-gold rounded px-3 py-1 text-xs">Customize in 3D →</Link>
                  </div>
                )}
              </div>
              {!preview ? (
                <div className="rounded border border-dashed border-[#2a2a2f] p-8 text-center text-sm text-[#a8a6a0]">
                  No 3D model yet — press <b>Process → 3D</b> on a floor plan, or <b>Generate 3D from description</b> above, and the editable building will render here.
                </div>
              ) : (
                <>
                  {stats && (
                    <div className="mb-3 grid grid-cols-3 gap-2 text-center text-xs sm:grid-cols-6">
                      {[["Rooms", stats.rooms], ["Walls", stats.walls], ["Doors", stats.doors], ["Windows", stats.windows], ["Area sqft", Math.round(stats.floorAreaSqft)], ["Walls m", Math.round(stats.wallLengthM)]].map(([k, v]) => (
                        <div key={k as string} className="panel2 rounded px-2 py-1.5">
                          <div className="font-semibold text-[#e3c766]">{v}</div>
                          <div className="text-[#a8a6a0]">{k}</div>
                        </div>
                      ))}
                    </div>
                  )}
                  {previewDesign && <Viewer3D design={previewDesign} height={440} onSelect={setPreviewSel} />}
                  {stages.length > 0 && (
                    <details className="mt-3 text-xs text-[#a8a6a0]">
                      <summary className="cursor-pointer text-[#e3c766]">Detection pipeline report</summary>
                      <ul className="mt-1 space-y-0.5">
                        {stages.map((s) => (
                          <li key={s.stage}>✓ <b>{s.stage}</b> — {s.detail}</li>
                        ))}
                      </ul>
                    </details>
                  )}
                  <div className="mt-2 text-xs text-[#a8a6a0]">
                    All floors share one {preview.buildingWidthM}×{preview.buildingDepthM} m footprint with gold corner guides — stacked exactly. Use the viewer toolbar: turn ceilings off / X-ray on, then Interior or Top view to inspect rooms.
                  </div>
                </>
              )}
            </div>

            <div className="panel rounded-lg p-5 text-sm">
              <div className="label mb-2">Description & budget</div>
              <div className="text-[#d8d5cf]">{project.description || "—"}</div>
              <div className="mt-2 text-[#e3c766]">Target budget ${Number(project.estimatedBudget).toLocaleString()}</div>
            </div>
          </div>
          <div className="space-y-4">
            <div className="panel rounded-lg p-5">
              <div className="label mb-2">Workflow</div>
              <ol className="space-y-2 text-[13px] text-[#d8d5cf]">
                <li><b className="text-[#e3c766]">1.</b> Upload plan <i>or</i> describe rooms above</li>
                <li><b className="text-[#e3c766]">2.</b> Process / Generate → model appears below</li>
                <li><b className="text-[#e3c766]">3.</b> <Link className="underline" href={`/projects/${id}/studio`}>Review & correct layout</Link></li>
                <li><b className="text-[#e3c766]">4.</b> <Link className="underline" href={`/projects/${id}/design`}>Customize in 3D + AI (ceilings off to see furniture)</Link></li>
                <li><b className="text-[#e3c766]">5.</b> <Link className="underline" href={`/projects/${id}/budget`}>Check budget</Link> → <Link className="underline" href={`/projects/${id}/history`}>save version & export</Link></li>
              </ol>
            </div>
            <div className="panel rounded-lg p-5">
              <div className="label mb-2">Client sharing</div>
              <button onClick={share} className="btn-ghost w-full rounded-md px-3 py-1.5 text-sm">Create share link</button>
              {shareUrl && <a href={shareUrl} target="_blank" className="mt-2 block break-all text-xs text-[#e3c766] underline">{shareUrl}</a>}
            </div>
          </div>
        </div>
      </PageShell>
    </div>
  );
}
