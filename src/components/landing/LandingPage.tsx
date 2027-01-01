"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

// Lazy-load 3D WebGL components so initial HTML is instant and memory stays light
const HeroScene = dynamic(() => import("./HeroScene"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center rounded-xl border border-[#2a2a2f] bg-[#0b0b0d]">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#c9a227] border-t-transparent" />
    </div>
  ),
});

const ConstructionShowcase = dynamic(() => import("./ConstructionShowcase"), {
  ssr: false,
  loading: () => (
    <section
      id="construction"
      className="flex min-h-screen items-center justify-center bg-[#0a0a0c]"
    >
      <div className="text-center">
        <div className="mx-auto mb-3 h-6 w-6 animate-spin rounded-full border-2 border-[#c9a227] border-t-transparent" />
        <div className="text-xs uppercase tracking-[0.2em] text-[#a8a6a0]">
          Preparing 3D Construction Stage…
        </div>
      </div>
    </section>
  ),
});

const STEPS = [
  {
    num: "01",
    title: "Upload Floor Plan",
    desc: "Import a dimensioned floor plan or start directly from a residential or commercial specification.",
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 16V4m0 0l-4 4m4-4l4 4M4 17v2a1 1 0 001 1h14a1 1 0 001-1v-2" />
      </svg>
    ),
  },
  {
    num: "02",
    title: "Generate 3D Model",
    desc: "Procedural geometry builds walls, slabs, real door and window openings, stairs, and room metadata.",
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 12l8-4.5M12 12v9M12 12L4 7.5" />
      </svg>
    ),
  },
  {
    num: "03",
    title: "Customize Your Design",
    desc: "Refine materials, lighting, and furniture directly in 3D or through the confirmation-gated AI assistant.",
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 21v-7m0-4V3m8 18v-9m0-4V3m8 18v-5m0-4V3M1 14h6m2-6h6m2 8h6" />
      </svg>
    ),
  },
  {
    num: "04",
    title: "Save and Share",
    desc: "Review geometry-driven budget estimates, compare saved versions, share links, and export reports.",
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
      </svg>
    ),
  },
];

const TEMPLATES = [
  {
    title: "Modern Single Floor",
    type: "Residential · 1 Floor",
    area: "1,650 sqft",
    description: "Minimal low-slung residence with warm cedar soffits and floor-to-ceiling glazing.",
    image: "/templates/modern-single-floor.jpg",
    href: "/projects/new",
  },
  {
    title: "Modern Duplex",
    type: "Residential · 2 Floors",
    area: "2,400 sqft",
    description: "Cantilevered upper floor, glass terrace railing, and double-height living room.",
    image: "/templates/modern-duplex.jpg",
    href: "/projects/new",
  },
  {
    title: "Luxury Villa",
    type: "Villa · 2 Floors",
    area: "3,800 sqft",
    description: "Travertine and blackened steel estate with cantilevered decks and reflecting pool.",
    image: "/templates/luxury-villa.jpg",
    href: "/projects/new",
  },
  {
    title: "Compact Home",
    type: "Residential · 2 Floors",
    area: "1,250 sqft",
    description: "Space-efficient urban footprint with warm timber accents and private deck.",
    image: "/templates/compact-home.jpg",
    href: "/projects/new",
  },
];

export default function LandingPage() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollToDemo = () => {
    const el = document.getElementById("construction");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-[#0a0a0c] text-[#f2f0ea]">
      {/* Minimal premium navigation */}
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
          scrolled
            ? "border-b border-[#2a2a2f]/90 bg-[#0a0a0c]/88 backdrop-blur-md"
            : "border-b border-transparent bg-gradient-to-b from-[#0a0a0c]/85 to-transparent"
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3.5 md:px-8">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center border border-[rgba(201,162,39,.55)] bg-[#141416] font-serif text-lg font-bold text-[#c9a227]">
              A
            </div>
            <div className="leading-tight">
              <div className="text-[14px] font-semibold tracking-[0.14em] text-[#f2f0ea]">
                ARCHVIZ <span className="text-[#c9a227]">AI</span>
              </div>
              <div className="text-[9px] tracking-[0.22em] text-[#a8a6a0]">
                3D ARCHITECTURE
              </div>
            </div>
          </Link>

          <nav className="hidden items-center gap-7 text-xs uppercase tracking-[0.16em] text-[#a8a6a0] md:flex">
            <a href="#construction" className="transition-colors hover:text-[#e3c766]">
              Construction
            </a>
            <a href="#how-it-works" className="transition-colors hover:text-[#e3c766]">
              How It Works
            </a>
            <a href="#templates" className="transition-colors hover:text-[#e3c766]">
              Templates
            </a>
          </nav>

          <div className="flex items-center gap-2.5 text-xs md:text-sm">
            <Link
              href="/dashboard"
              className="btn-ghost rounded-md px-3 py-1.5"
            >
              Workspace
            </Link>
            <Link
              href="/projects/new"
              className="btn-gold rounded-md px-3.5 py-1.5"
            >
              Create Project
            </Link>
          </div>
        </div>
      </header>

      {/* ───────── 1. HERO SECTION ───────── */}
      <section className="relative flex min-h-screen items-center overflow-hidden border-b border-[#1c1c20] bg-[#0a0a0c] pt-20">
        {/* Subtle architectural background grid */}
        <div className="arch-grid pointer-events-none absolute inset-0 opacity-40" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(201,162,39,0.08),transparent_55%)]" />

        <div className="relative mx-auto grid w-full max-w-7xl items-center gap-10 px-5 py-12 md:px-8 lg:grid-cols-12 lg:gap-12">
          {/* Left copy */}
          <div className="fade-in lg:col-span-5">
            <div className="mb-4 flex items-center gap-3 text-[11px] uppercase tracking-[0.24em] text-[#c9a227]">
              <span className="h-px w-8 bg-[#c9a227]/70" />
              Interactive 3D Architecture Platform
            </div>

            <h1 className="text-4xl font-semibold leading-[1.08] tracking-tight text-[#f2f0ea] sm:text-5xl xl:text-[58px]">
              Design. Visualize.{" "}
              <span className="text-[#c9a227]">Build Your Dream.</span>
            </h1>

            <p className="mt-5 max-w-md text-[15px] leading-relaxed text-[#a8a6a0]">
              Create stunning architectural designs with the power of AI and 3D
              visualization.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/projects/new"
                className="btn-gold rounded-md px-6 py-3 text-sm"
              >
                Create Project
              </Link>
              <button
                type="button"
                onClick={scrollToDemo}
                className="btn-ghost flex items-center gap-2 rounded-md px-6 py-3 text-sm"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4 text-[#c9a227]" fill="currentColor">
                  <path d="M8 5v14l11-7z" />
                </svg>
                Watch Demo
              </button>
            </div>

            <div className="mt-10 flex items-center gap-6 border-t border-[#222227] pt-6 text-[11px] uppercase tracking-[0.18em] text-[#7e7d78]">
              <span>Procedural 3D</span>
              <span className="h-1 w-1 rounded-full bg-[#c9a227]/60" />
              <span>AI Assisted</span>
              <span className="h-1 w-1 rounded-full bg-[#c9a227]/60" />
              <span>Live Budgets</span>
            </div>
          </div>

          {/* Right house visual */}
          <div className="h-[340px] w-full sm:h-[420px] lg:col-span-7 lg:h-[500px]">
            <HeroScene />
          </div>
        </div>

        {/* Scroll down cue */}
        <button
          type="button"
          onClick={scrollToDemo}
          aria-label="Scroll to 3D house construction"
          className="absolute bottom-5 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-[10px] uppercase tracking-[0.24em] text-[#8c8a84] transition-colors hover:text-[#e3c766] md:flex"
        >
          <span>Scroll to build</span>
          <span className="h-7 w-px bg-gradient-to-b from-[#c9a227] to-transparent" />
        </button>
      </section>

      {/* ───────── 2. SIGNATURE SCROLL-DRIVEN 3D HOUSE CONSTRUCTION ───────── */}
      <ConstructionShowcase />

      {/* ───────── 3. FINAL CREATE PROJECT CTA ───────── */}
      <section className="relative overflow-hidden border-y border-[#232328] bg-[#0e0e11] py-24 md:py-32">
        <div className="arch-grid pointer-events-none absolute inset-0 opacity-30" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(201,162,39,0.09),transparent_60%)]" />
        <div className="relative mx-auto max-w-3xl px-5 text-center md:px-8">
          <div className="mb-4 text-[11px] uppercase tracking-[0.24em] text-[#c9a227]">
            Begin Your Project
          </div>
          <h2 className="text-3xl font-semibold tracking-tight text-[#f2f0ea] sm:text-5xl">
            Your Dream Home Starts Here.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-[#a8a6a0]">
            Turn your vision into an interactive architectural design.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href="/projects/new"
              className="btn-gold rounded-md px-8 py-3.5 text-sm"
            >
              Create Your Project
            </Link>
            <Link
              href="/dashboard"
              className="btn-ghost rounded-md px-6 py-3.5 text-sm"
            >
              Open Workspace
            </Link>
          </div>
        </div>
      </section>

      {/* ───────── 4. HOW IT WORKS ───────── */}
      <section id="how-it-works" className="bg-[#0a0a0c] py-24 md:py-28">
        <div className="mx-auto max-w-7xl px-5 md:px-8">
          <div className="mb-12 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <div className="text-[11px] uppercase tracking-[0.24em] text-[#c9a227]">
                Workflow
              </div>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-[#f2f0ea] md:text-4xl">
                How It Works
              </h2>
            </div>
            <p className="max-w-md text-sm text-[#a8a6a0]">
              From initial floor plan to interactive 3D walkthrough, customization, and budget estimates.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step) => (
              <div
                key={step.num}
                className="group relative rounded-xl border border-[#242429] bg-[#121215] p-6 transition-all duration-300 hover:border-[rgba(201,162,39,0.5)] hover:bg-[#16161a]"
              >
                <div className="mb-6 flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[rgba(201,162,39,0.35)] bg-[#19191d] text-[#c9a227] transition-transform duration-300 group-hover:scale-105">
                    {step.icon}
                  </div>
                  <span className="font-mono text-xs tracking-[0.18em] text-[#6d6c67]">
                    {step.num}
                  </span>
                </div>
                <h3 className="text-base font-semibold text-[#f2f0ea]">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#a8a6a0]">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ───────── 5. SAMPLE TEMPLATES ───────── */}
      <section id="templates" className="border-t border-[#1e1e23] bg-[#0d0d10] py-24 md:py-28">
        <div className="mx-auto max-w-7xl px-5 md:px-8">
          <div className="mb-12 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <div className="text-[11px] uppercase tracking-[0.24em] text-[#c9a227]">
                Starting Points
              </div>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-[#f2f0ea] md:text-4xl">
                Sample Templates
              </h2>
            </div>
            <p className="max-w-md text-sm text-[#a8a6a0]">
              Explore residential archetypes and launch a new project tailored to your floors, area, and budget.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {TEMPLATES.map((tpl) => (
              <Link
                key={tpl.title}
                href={tpl.href}
                className="group flex flex-col overflow-hidden rounded-xl border border-[#242429] bg-[#141417] transition-all duration-300 hover:-translate-y-1 hover:border-[rgba(201,162,39,0.55)]"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#1a1a1f]">
                  <Image
                    src={tpl.image}
                    alt={`${tpl.title} architectural render`}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#141417] via-transparent to-transparent opacity-70" />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.16em] text-[#c9a227]">
                    <span>{tpl.type}</span>
                    <span className="text-[#8d8b85]">{tpl.area}</span>
                  </div>
                  <h3 className="mt-2 text-base font-semibold text-[#f2f0ea] transition-colors group-hover:text-[#e3c766]">
                    {tpl.title}
                  </h3>
                  <p className="mt-1.5 flex-1 text-xs leading-relaxed text-[#a8a6a0]">
                    {tpl.description}
                  </p>
                  <div className="mt-4 flex items-center gap-1.5 text-xs font-medium text-[#e3c766]">
                    <span>Start with this style</span>
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6l6 6-6 6" />
                    </svg>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Minimal footer */}
      <footer className="border-t border-[#1e1e23] bg-[#0a0a0c] py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-5 text-xs text-[#7c7b75] sm:flex-row md:px-8">
          <div className="flex items-center gap-2">
            <span className="font-serif text-sm font-bold text-[#c9a227]">A</span>
            <span className="tracking-[0.16em] text-[#d8d5cf]">ARCHVIZ AI</span>
            <span className="text-[#4a4a50]">·</span>
            <span>Interactive 3D Architecture Platform</span>
          </div>
          <div className="flex items-center gap-6">
            <Link href="/dashboard" className="transition-colors hover:text-[#e3c766]">
              Workspace
            </Link>
            <Link href="/projects/new" className="transition-colors hover:text-[#e3c766]">
              Create Project
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
