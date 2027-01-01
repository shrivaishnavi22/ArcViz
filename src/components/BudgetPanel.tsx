"use client";

import { useEffect, useMemo, useState } from "react";
import { MATERIAL_CATALOG } from "@/lib/types";
import type { BudgetResult } from "@/lib/budget";

export default function BudgetPanel({ projectId, budgetLimit }: { projectId: string; budgetLimit: number }) {
  const [data, setData] = useState<BudgetResult | null>(null);
  const [overrides, setOverrides] = useState<Record<string, number>>({});
  const [labor, setLabor] = useState(18);
  const [contingency, setContingency] = useState(8);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = async (po = overrides, l = labor, c = contingency) => {
    setBusy(true); setError("");
    try {
      const r = await fetch(`/api/projects/${projectId}/budget`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ priceOverrides: po, laborPct: l, contingencyPct: c }),
      });
      const j = await r.json();
      if (!j.success) throw new Error(j.error || "Budget failed");
      setData(j.data.budget);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally { setBusy(false); }
  };

  useEffect(() => { load({}, 18, 8); }, [projectId]);

  const utilization = useMemo(() => {
    if (!data || !budgetLimit) return 0;
    return Math.min(200, (data.total / budgetLimit) * 100);
  }, [data, budgetLimit]);

  const setPrice = (id: string, v: number) => {
    const next = { ...overrides, [id]: v };
    setOverrides(next);
  };

  return (
    <div className="space-y-4">
      {error && <div className="rounded border border-red-900 bg-red-950/40 px-3 py-2 text-sm text-red-300">{error}</div>}
      <div className="grid gap-4 md:grid-cols-4">
        <div className="panel rounded-lg p-4">
          <div className="label">Estimated total</div>
          <div className="mt-1 text-2xl font-semibold text-[#e3c766]">{data ? `$${data.total.toLocaleString()}` : busy ? "…" : "—"}</div>
          <div className="mt-1 text-xs text-[#a8a6a0]">Estimates only — verify with suppliers</div>
        </div>
        <div className="panel rounded-lg p-4">
          <div className="label">Cost / sqft</div>
          <div className="mt-1 text-2xl font-semibold">{data ? `$${data.costPerSqft}` : "—"}</div>
          <div className="mt-1 text-xs text-[#a8a6a0]">{(data?.floorAreaSqft ?? 0).toLocaleString()} sqft built</div>
        </div>
        <div className="panel rounded-lg p-4">
          <div className="label">Budget utilization</div>
          <div className="mt-1 text-2xl font-semibold">{utilization.toFixed(1)}%</div>
          <div className="mt-2 h-2 overflow-hidden rounded bg-[#2a2a2f]">
            <div className="h-full rounded" style={{ width: `${Math.min(100, utilization)}%`, background: utilization > 100 ? "#c0392b" : "#c9a227" }} />
          </div>
          <div className="mt-1 text-xs text-[#a8a6a0]">Budget ${budgetLimit.toLocaleString()}</div>
        </div>
        <div className="panel rounded-lg p-4">
          <div className="label">Quantities</div>
          {data ? (
            <div className="mt-1 grid grid-cols-2 gap-1 text-xs">
              <span className="text-[#a8a6a0]">Walls</span><span>{data.quantities.wallSqft} sqft</span>
              <span className="text-[#a8a6a0]">Paint</span><span>{data.quantities.paintLitres} L</span>
              <span className="text-[#a8a6a0]">Doors</span><span>{data.quantities.doors}</span>
              <span className="text-[#a8a6a0]">Windows</span><span>{data.quantities.windows}</span>
            </div>
          ) : <div className="text-sm text-[#a8a6a0]">—</div>}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="panel overflow-hidden rounded-lg">
          <div className="border-b border-[#2a2a2f] px-4 py-3 text-sm font-semibold">Cost breakdown — from actual geometry</div>
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-[#a8a6a0]"><th className="px-4 py-2">Category</th><th className="px-4 py-2">Qty</th><th className="px-4 py-2">Rate</th><th className="px-4 py-2 text-right">Amount</th></tr></thead>
            <tbody>
              {data?.breakdown.map((b, i) => (
                <tr key={i} className="border-t border-[#232328]">
                  <td className="px-4 py-2">{b.category}<div className="text-[11px] text-[#a8a6a0]">{b.note}</div></td>
                  <td className="px-4 py-2 text-xs">{b.qty}</td>
                  <td className="px-4 py-2 text-xs">{b.unitRate ? `$${b.unitRate}` : "—"}</td>
                  <td className="px-4 py-2 text-right font-medium">${b.amount.toLocaleString()}</td>
                </tr>
              )) ?? <tr><td className="px-4 py-6 text-center text-[#a8a6a0]" colSpan={4}>{busy ? "Calculating…" : "No data"}</td></tr>}
            </tbody>
          </table>
          {data?.roomRows && (
            <div className="border-t border-[#2a2a2f] px-4 py-3">
              <div className="label mb-2">Room-wise flooring</div>
              <div className="grid gap-1 text-xs">
                {data.roomRows.map((r, i) => (
                  <div key={i} className="flex justify-between border-b border-[#1e1e22] py-1">
                    <span>Floor {r.floor} · {r.room} — {r.areaSqft} sqft ({r.floorMaterial})</span>
                    <span className="font-medium">${r.floorCost.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="border-t border-[#2a2a2f] px-4 py-3 text-xs text-[#a8a6a0]">{data?.disclaimer}</div>
        </div>

        <div className="panel h-fit rounded-lg p-4">
          <div className="mb-3 text-sm font-semibold">Editable prices & assumptions</div>
          <div className="space-y-2">
            {MATERIAL_CATALOG.filter((m) => ["floor", "wall", "ceiling"].includes(m.category)).map((m) => (
              <div key={m.id} className="flex items-center gap-2 text-xs">
                <span className="h-4 w-4 rounded-sm border border-black/40" style={{ background: m.color }} />
                <span className="flex-1">{m.name}</span>
                <input
                  type="number" step={0.1} min={0}
                  value={overrides[m.id] ?? m.pricePerUnit}
                  onChange={(e) => setPrice(m.id, parseFloat(e.target.value) || 0)}
                  className="input w-20 rounded px-2 py-1 text-right"
                />
                <span className="text-[#a8a6a0]">$/sqft</span>
              </div>
            ))}
            <div className="flex items-center gap-2 text-xs">
              <span className="flex-1">Wall paint blended rate</span>
              <input type="number" step={0.1} value={overrides["wall-paint"] ?? 2.6}
                onChange={(e) => setOverrides({ ...overrides, ["wall-paint"]: parseFloat(e.target.value) || 0 })}
                className="input w-20 rounded px-2 py-1 text-right" />
              <span className="text-[#a8a6a0]">$/sqft</span>
            </div>
            <div>
              <div className="label mb-1">Labor {labor}%</div>
              <input type="range" min={0} max={40} value={labor} onChange={(e) => setLabor(parseInt(e.target.value))} className="w-full accent-[#c9a227]" />
            </div>
            <div>
              <div className="label mb-1">Contingency {contingency}%</div>
              <input type="range" min={0} max={25} value={contingency} onChange={(e) => setContingency(parseInt(e.target.value))} className="w-full accent-[#c9a227]" />
            </div>
            <button onClick={() => load()} disabled={busy} className="btn-gold w-full rounded-md px-3 py-2 text-sm">
              {busy ? "Calculating…" : "Recalculate from geometry"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
