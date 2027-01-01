"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Navbar, PageShell, Field } from "@/components/ui";

export default function NewProject() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: "Sunset Villa — 2 Floor Residence",
    buildingType: "residential",
    floors: 2,
    builtUpArea: 2400,
    estimatedBudget: 120000,
    description: "Two-floor residential villa with living, kitchen, dining and 3 bedrooms.",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError("");
    if (form.name.trim().length < 2) { setError("Project name is required"); setBusy(false); return; }
    try {
      const r = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const text = await r.text();
      let j: { success?: boolean; error?: string; details?: unknown; data?: { project: { id: string } } } | null = null;
      if (text) {
        try {
          j = JSON.parse(text);
        } catch {
          throw new Error(`Server returned an unexpected response (${r.status} ${r.statusText})`);
        }
      }
      if (!r.ok || !j?.success || !j.data) {
        throw new Error(
          j?.error
            ? j.error + (j.details ? ` — ${JSON.stringify(j.details)}` : "")
            : `Request failed (${r.status} ${r.statusText})`
        );
      }
      router.push(`/projects/${j.data.project.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally { setBusy(false); }
  };

  const set = (k: string, v: string | number) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <div className="min-h-screen">
      <Navbar />
      <PageShell title="Create project" sub="Residential or commercial — floors, area and budget drive geometry and estimates.">
        <form onSubmit={submit} className="panel max-w-2xl rounded-lg p-6">
          {error && <div className="mb-4 rounded border border-red-900 bg-red-950/40 px-3 py-2 text-sm text-red-300">{error}</div>}
          <div className="grid gap-4">
            <Field label="Project name">
              <input value={form.name} onChange={(e) => set("name", e.target.value)} className="input w-full rounded-md px-3 py-2 text-sm" required minLength={2} />
            </Field>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Building type">
                <select value={form.buildingType} onChange={(e) => set("buildingType", e.target.value)} className="input w-full rounded-md px-3 py-2 text-sm">
                  <option value="residential">Residential</option>
                  <option value="villa">Villa</option>
                  <option value="apartment">Apartment</option>
                  <option value="commercial">Commercial</option>
                  <option value="office">Office</option>
                </select>
              </Field>
              <Field label="Number of floors (1–5)">
                <input type="number" min={1} max={5} value={form.floors} onChange={(e) => set("floors", parseInt(e.target.value) || 1)} className="input w-full rounded-md px-3 py-2 text-sm" />
              </Field>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Built-up area (sqft)">
                <input type="number" min={100} value={form.builtUpArea} onChange={(e) => set("builtUpArea", parseFloat(e.target.value) || 0)} className="input w-full rounded-md px-3 py-2 text-sm" />
              </Field>
              <Field label="Estimated budget (USD)">
                <input type="number" min={0} value={form.estimatedBudget} onChange={(e) => set("estimatedBudget", parseFloat(e.target.value) || 0)} className="input w-full rounded-md px-3 py-2 text-sm" />
              </Field>
            </div>
            <Field label="Project description">
              <textarea value={form.description} onChange={(e) => set("description", e.target.value)} rows={3} className="input w-full rounded-md px-3 py-2 text-sm" />
            </Field>
            <button disabled={busy} className="btn-gold rounded-md px-4 py-2.5 text-sm">{busy ? "Creating…" : "Create project"}</button>
          </div>
        </form>
      </PageShell>
    </div>
  );
}
