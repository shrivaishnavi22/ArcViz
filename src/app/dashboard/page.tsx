"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Navbar, PageShell, Empty, Loading } from "@/components/ui";

type Project = {
  id: string; name: string; buildingType: string; floors: number;
  builtUpArea: number; estimatedBudget: number; description: string;
  status: string; createdAt: string;
};

export default function Dashboard() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [q, setQ] = useState("");
  const [type, setType] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true); setError("");
    try {
      const r = await fetch(`/api/projects?q=${encodeURIComponent(q)}&type=${type}`);
      const j = await r.json();
      if (!j.success) throw new Error(j.error);
      setProjects(j.data.projects);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);
  const filtered = projects.filter((p) =>
    (!q || p.name.toLowerCase().includes(q.toLowerCase())) &&
    (type === "all" || p.buildingType === type)
  );

  return (
    <div className="min-h-screen">
      <Navbar />
      <PageShell
        title="Project Workspace"
        sub="Real projects from PostgreSQL — search, filter, open, and continue designing."
        actions={<>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search projects…" className="input rounded-md px-3 py-1.5 text-sm" />
          <select value={type} onChange={(e) => setType(e.target.value)} className="input rounded-md px-3 py-1.5 text-sm">
            <option value="all">All types</option>
            <option value="residential">Residential</option>
            <option value="commercial">Commercial</option>
            <option value="villa">Villa</option>
            <option value="apartment">Apartment</option>
            <option value="office">Office</option>
          </select>
          <button onClick={load} className="btn-ghost rounded-md px-3 py-1.5 text-sm">Refresh</button>
          <Link href="/projects/new" className="btn-gold rounded-md px-4 py-1.5 text-sm">+ New</Link>
        </>}
      >
        {loading ? <Loading label="Loading projects…" /> :
          error ? <div className="panel rounded-lg p-6 text-sm text-red-300">{error} <button onClick={load} className="ml-2 underline">Retry</button></div> :
          filtered.length === 0 ? <Empty title="No projects yet" hint="Create your first residential or commercial project — for example a two-floor villa — then upload its floor plan." action={<Link href="/projects/new" className="btn-gold rounded-md px-4 py-2 text-sm">Create project</Link>} /> : (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((p) => (
              <Link key={p.id} href={`/projects/${p.id}`} className="panel fade-in rounded-lg p-5 transition hover:border-[rgba(201,162,39,.5)]">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-semibold">{p.name}</div>
                  <span className="chip rounded px-2 py-0.5 text-[11px] text-[#a8a6a0]">{p.status}</span>
                </div>
                <div className="mt-1 text-xs text-[#a8a6a0]">{p.buildingType} · {p.floors} floor(s) · {Number(p.builtUpArea).toLocaleString()} sqft</div>
                <div className="mt-2 line-clamp-2 text-[13px] text-[#d8d5cf]">{p.description || "No description"}</div>
                <div className="mt-3 flex items-center justify-between text-xs">
                  <span className="text-[#e3c766]">Budget ${Number(p.estimatedBudget).toLocaleString()}</span>
                  <span className="text-[#a8a6a0]">{new Date(p.createdAt).toLocaleDateString()}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </PageShell>
    </div>
  );
}
