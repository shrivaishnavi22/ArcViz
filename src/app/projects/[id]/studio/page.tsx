"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { Navbar, PageShell, Loading, ProjectNav } from "@/components/ui";
import Studio2D from "@/components/Studio2D";
import type { BuildingGeometry } from "@/lib/types";

export default function StudioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [geometry, setGeometry] = useState<BuildingGeometry | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [meta, setMeta] = useState<{ stages: { stage: string; status: string; detail: string }[]; confidence: number } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const r = await fetch(`/api/projects/${id}/geometry`);
      const j = await r.json();
      if (j.success && j.data.layout) setGeometry(j.data.layout);
      else setMsg("No processed layout yet — upload and process a floor plan from the Overview tab.");
    } catch { setMsg("Failed to load geometry"); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [id]);

  const save = async () => {
    if (!geometry) return;
    setSaving(true); setMsg("");
    try {
      const r = await fetch(`/api/projects/${id}/geometry`, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ geometry }),
      });
      const j = await r.json();
      if (!j.success) throw new Error(j.error);
      setMsg(`Reviewed layout saved — ${j.data.stats.rooms} rooms, ${j.data.stats.wallLengthM} m walls, model v${j.data.model.version} regenerated.`);
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : "Save failed");
    } finally { setSaving(false); }
  };

  return (
    <div className="min-h-screen">
      <Navbar />
      <PageShell
        title="Floor-Plan Studio"
        sub="Detection output as editable vectors — correct walls, rooms, doors and windows before 3D generation."
        actions={<>
          <button onClick={save} disabled={!geometry || saving} className="btn-gold rounded-md px-4 py-1.5 text-sm">{saving ? "Saving…" : "Save reviewed layout"}</button>
          <Link href={`/projects/${id}/design`} className="btn-ghost rounded-md px-3 py-1.5 text-sm">To 3D →</Link>
        </>}
      >
        <ProjectNav id={id} />
        {msg && <div className="panel mb-4 rounded-lg px-4 py-3 text-sm text-[#e3c766]">{msg}</div>}
        {loading ? <Loading label="Loading structured geometry…" /> :
          geometry ? <Studio2D geometry={geometry} onChange={setGeometry} /> :
          <div className="panel rounded-lg p-8 text-center text-sm text-[#a8a6a0]">No geometry. <Link href={`/projects/${id}`} className="text-[#e3c766] underline">Upload & process a plan first.</Link></div>}
      </PageShell>
    </div>
  );
}
