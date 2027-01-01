"use client";

import Link from "next/link";
import { ReactNode } from "react";

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-[#2a2a2f] bg-[#101012]/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3">
        <Link href="/" className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center border border-[rgba(201,162,39,.5)] bg-[#17171a] font-serif text-lg font-bold text-[#c9a227]">A</div>
          <div className="leading-tight">
            <div className="text-[15px] font-semibold tracking-wide">ARCHVIZ <span className="text-[#c9a227]">AI</span></div>
            <div className="text-[11px] tracking-[.18em] text-[#a8a6a0]">ARCHITECTURAL INTELLIGENCE</div>
          </div>
        </Link>
        <nav className="flex items-center gap-2 text-sm">
          <Link href="/dashboard" className="btn-ghost rounded-md px-3 py-1.5">Workspace</Link>
          <Link href="/projects/new" className="btn-gold rounded-md px-3 py-1.5">New Project</Link>
        </nav>
      </div>
    </header>
  );
}

export function PageShell({ title, sub, actions, children }: { title: string; sub?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-7xl px-5 py-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {sub && <p className="mt-1 text-sm text-[#a8a6a0]">{sub}</p>}
        </div>
        <div className="flex gap-2">{actions}</div>
      </div>
      {children}
    </div>
  );
}

export function Empty({ title, hint, action }: { title: string; hint: string; action?: ReactNode }) {
  return (
    <div className="panel rounded-lg p-10 text-center">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center border border-[rgba(201,162,39,.4)] text-[#c9a227]">◈</div>
      <div className="text-lg font-medium">{title}</div>
      <div className="mx-auto mt-1 max-w-md text-sm text-[#a8a6a0]">{hint}</div>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="panel rounded-lg p-8 text-center text-sm text-[#a8a6a0]">
      <div className="mx-auto mb-3 h-6 w-6 animate-spin rounded-full border-2 border-[#c9a227] border-t-transparent" />
      {label}
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <div className="label mb-1.5">{label}</div>
      {children}
    </label>
  );
}

export function ProjectNav({ id }: { id: string }) {
  const items = [
    { href: `/projects/${id}`, label: "Overview" },
    { href: `/projects/${id}/studio`, label: "Floor-Plan Studio" },
    { href: `/projects/${id}/design`, label: "3D Workspace" },
    { href: `/projects/${id}/budget`, label: "Budget" },
    { href: `/projects/${id}/history`, label: "History" },
  ];
  return (
    <div className="mb-5 flex flex-wrap gap-2">
      {items.map((it) => (
        <Link key={it.href} href={it.href} className="chip btn-ghost rounded-md px-3 py-1.5 text-[13px]">
          {it.label}
        </Link>
      ))}
    </div>
  );
}
