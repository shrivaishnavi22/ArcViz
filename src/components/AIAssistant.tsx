"use client";

import { useEffect, useState } from "react";
import type { AIActionPlan, DesignState } from "@/lib/types";
import { useDesignStore } from "@/store/design-store";

export default function AIAssistant({ projectId }: { projectId: string }) {
  const design = useDesignStore((s) => s.design);
  const pendingPlan = useDesignStore((s) => s.pendingPlan);
  const setPendingPlan = useDesignStore((s) => s.setPendingPlan);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<{ role: string; content: string }[]>([]);
  const [notes, setNotes] = useState<string[]>([]);
  const [provider, setProvider] = useState("");

  const load = async () => {
    try {
      const r = await fetch(`/api/ai/chat?projectId=${projectId}`);
      const j = await r.json();
      if (j.success && j.data.messages) setHistory(j.data.messages.map((m: { role: string; content: string }) => ({ role: m.role, content: m.content })));
    } catch { /* offline */ }
  };
  useEffect(() => { load(); }, [projectId]);

  const send = async () => {
    const text = input.trim();
    if (!text || busy) return;
    setBusy(true);
    setNotes([]);
    setHistory((h) => [...h, { role: "user", content: text }]);
    setInput("");
    try {
      const r = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, message: text, design }),
      });
      const j = await r.json();
      if (!j.success) throw new Error(j.error || "AI failed");
      const d = j.data;
      if (d.status === "clarification") {
        setHistory((h) => [...h, { role: "assistant", content: d.question }]);
      } else {
        setProvider(d.provider);
        setPendingPlan(d.plan as AIActionPlan);
        setHistory((h) => [...h, { role: "assistant", content: d.plan.summary }]);
      }
    } catch (e: unknown) {
      setHistory((h) => [...h, { role: "assistant", content: `AI request failed: ${e instanceof Error ? e.message : "unknown error"}. Your scene was not changed.` }]);
    } finally {
      setBusy(false);
    }
  };

  const confirm = () => {
    const res = useDesignStore.getState().confirmPendingPlan();
    setNotes(res.notes);
    setHistory((h) => [...h, { role: "assistant", content: `Applied ${res.applied} action(s): ${res.notes.join(" · ")}` }]);
  };

  return (
    <div className="panel flex h-full flex-col rounded-lg">
      <div className="border-b border-[#2a2a2f] p-3">
        <div className="text-sm font-semibold">AI Design Assistant {provider && <span className="ml-1 text-[11px] font-normal text-[#a8a6a0]">via {provider}</span>}</div>
        <div className="text-xs text-[#a8a6a0]">Validated action plans · confirmation required · undo-safe</div>
      </div>
      <div className="max-h-72 flex-1 space-y-2 overflow-auto p-3 text-[13px]">
        {history.length === 0 && (
          <div className="text-[#a8a6a0]">
            Try: “Change the living room walls to warm white” · “Add a modern sofa in the living room” · “Switch the lighting to evening mode” · “Make it look like a modern luxury villa”
          </div>
        )}
        {history.map((m, i) => (
          <div key={i} className={`rounded-md px-2.5 py-2 ${m.role === "user" ? "ml-6 bg-[#232328]" : "mr-6 border border-[rgba(201,162,39,.25)] bg-[#17171a]"}`}>
            <div className="mb-0.5 text-[10px] uppercase tracking-widest text-[#a8a6a0]">{m.role}</div>
            <div className="whitespace-pre-wrap">{m.content}</div>
          </div>
        ))}
        {busy && <div className="text-xs text-[#a8a6a0]">Planning…</div>}
      </div>

      {pendingPlan && (
        <div className="fade-in border-t border-[rgba(201,162,39,.4)] bg-[#141310] p-3">
          <div className="label mb-1">Proposed plan — review before applying</div>
          <div className="mb-2 text-[13px]">{pendingPlan.summary}</div>
          <ul className="mb-2 space-y-1 text-[12px] text-[#d8d5cf]">
            {pendingPlan.actions.map((a, i) => (
              <li key={i} className="rounded border border-[#2a2a2f] bg-[#1c1c1f] px-2 py-1 font-mono text-[11px]">{JSON.stringify(a)}</li>
            ))}
          </ul>
          {pendingPlan.warnings?.length > 0 && <div className="mb-2 text-xs text-amber-400">{pendingPlan.warnings.join(" ")}</div>}
          <div className="flex gap-2">
            <button onClick={confirm} className="btn-gold flex-1 rounded-md px-3 py-1.5 text-sm">Confirm & apply</button>
            <button onClick={() => setPendingPlan(null)} className="btn-ghost rounded-md px-3 py-1.5 text-sm">Discard</button>
          </div>
        </div>
      )}
      {notes.length > 0 && (
        <div className="border-t border-[#2a2a2f] p-3 text-xs text-emerald-400">{notes.join(" · ")}</div>
      )}
      <div className="flex gap-2 border-t border-[#2a2a2f] p-3">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="Describe the change…"
          className="input flex-1 rounded-md px-3 py-2 text-sm"
        />
        <button onClick={send} disabled={busy || !input.trim()} className="btn-gold rounded-md px-4 py-2 text-sm">Send</button>
      </div>
    </div>
  );
}
