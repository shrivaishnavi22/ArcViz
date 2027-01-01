"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CONSTRUCTION_STAGES, ProceduralHouse } from "./ProceduralHouse";
import { clamp01, usePrefersReducedMotion, useWebGLSupport } from "./webgl-utils";

function ShowcaseCamera({
  progressRef,
  reducedMotion,
}: {
  progressRef: React.MutableRefObject<number>;
  reducedMotion: boolean;
}) {
  const smoothP = useRef(0);
  const target = useRef(new THREE.Vector3(0, 2.0, 0));

  useFrame(({ camera }, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const pTarget = progressRef.current;

    if (reducedMotion) {
      smoothP.current = pTarget;
    } else {
      smoothP.current = THREE.MathUtils.lerp(smoothP.current, pTarget, 1 - Math.exp(-delta * 6));
    }

    const p = smoothP.current;
    // Gentle cinematic orbit from front-right -> elevated side -> completed front-3/4 twilight hero
    const azimuth = -0.35 + p * 1.15;
    const radius = 20.5 - Math.sin(p * Math.PI) * 1.8 - p * 1.2;
    const elevation = 8.4 - p * 2.2 + Math.sin(p * Math.PI * 0.9) * 0.9;

    camera.position.set(
      Math.sin(azimuth) * radius,
      elevation,
      Math.cos(azimuth) * radius
    );

    target.current.set(0.25, 1.3 + p * 1.1, 0.1);
    camera.lookAt(target.current);
  });

  return (
    <>
      <color attach="background" args={["#0a0a0c"]} />
      <fog attach="fog" args={["#0a0a0c", 26, 56]} />

      <ambientLight intensity={0.4} color="#dfe5f2" />
      <hemisphereLight args={["#7589ad", "#1a1917", 0.58]} />
      <directionalLight
        position={[15, 20, 12]}
        intensity={1.75}
        color="#ffebd0"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={2}
        shadow-camera-far={52}
        shadow-camera-left={-13}
        shadow-camera-right={13}
        shadow-camera-top={13}
        shadow-camera-bottom={-13}
        shadow-bias={-0.0005}
      />
      <directionalLight position={[-14, 9, -12]} intensity={0.45} color="#7ea3d1" />

      <gridHelper args={[32, 32, "#2d2a20", "#18181c"]} position={[0, -0.82, 0]} />

      <ProceduralHouse
        progress={0}
        progressRef={progressRef}
        reducedMotion={reducedMotion}
        scale={0.96}
      />
    </>
  );
}

function getStageIndex(progress: number): number {
  for (let i = CONSTRUCTION_STAGES.length - 1; i >= 0; i--) {
    if (progress >= CONSTRUCTION_STAGES[i].start) return i;
  }
  return 0;
}

export default function ConstructionShowcase() {
  const sectionRef = useRef<HTMLElement>(null);
  const progressRef = useRef(0);
  const webgl = useWebGLSupport();
  const reducedMotion = usePrefersReducedMotion();

  const [uiProgress, setUiProgress] = useState(0);
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [inView, setInView] = useState(false);

  // Scroll listener mapped cleanly to pinned section progress (0..1)
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    let rafId = 0;

    const update = () => {
      const rect = section.getBoundingClientRect();
      const totalScroll = Math.max(1, rect.height - window.innerHeight);
      const raw = clamp01(-rect.top / totalScroll);
      progressRef.current = raw;

      const idx = getStageIndex(raw);
      setActiveStageIdx((prev) => (prev === idx ? prev : idx));
      setUiProgress((prev) => (Math.abs(prev - raw) > 0.004 || raw === 0 || raw === 1 ? raw : prev));
    };

    const onScroll = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(update);
    };

    // Mount Canvas only when near viewport to save GPU/RAM on initial load
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setInView(true);
      },
      { rootMargin: "450px 0px" }
    );
    io.observe(section);

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const jumpToStage = useCallback((idx: number) => {
    const section = sectionRef.current;
    if (!section) return;
    const stage = CONSTRUCTION_STAGES[idx];
    const targetP = idx === CONSTRUCTION_STAGES.length - 1 ? 1 : (stage.start + stage.end) / 2;
    const rect = section.getBoundingClientRect();
    const sectionTop = window.scrollY + rect.top;
    const totalScroll = Math.max(1, rect.height - window.innerHeight);
    window.scrollTo({
      top: sectionTop + targetP * totalScroll,
      behavior: reducedMotion ? "auto" : "smooth",
    });
  }, [reducedMotion]);

  const activeStage = CONSTRUCTION_STAGES[activeStageIdx];
  const pct = Math.round(uiProgress * 100);

  return (
    <section
      id="construction"
      ref={sectionRef}
      aria-label="Scroll-driven 3D house construction"
      className="relative min-h-[560vh] bg-[#0a0a0c]"
    >
      {/* Pinned full-viewport 3D stage */}
      <div className="sticky top-0 flex h-screen w-full flex-col overflow-hidden">
        {/* Top subtle section header */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between bg-gradient-to-b from-[#0a0a0c]/95 via-[#0a0a0c]/55 to-transparent px-5 pb-10 pt-20 md:px-10">
          <div>
            <div className="text-[10px] font-medium uppercase tracking-[0.24em] text-[#c9a227]">
              Interactive Construction Sequence
            </div>
            <h2 className="mt-1 text-lg font-medium tracking-tight text-[#f2f0ea] md:text-2xl">
              Watch your house rise as you scroll
            </h2>
          </div>
          <div className="hidden text-right md:block">
            <div className="font-mono text-xs tracking-[0.16em] text-[#a8a6a0]">
              PROGRESS
            </div>
            <div className="font-mono text-2xl font-light text-[#e3c766]">
              {String(pct).padStart(2, "0")}%
            </div>
          </div>
        </div>

        {/* Full-bleed 3D WebGL viewport */}
        <div className="relative h-full w-full">
          {webgl === false ? (
            <div className="flex h-full w-full items-center justify-center bg-[#0a0a0c] px-6">
              <div className="max-w-lg overflow-hidden rounded-xl border border-[#2a2a2f] bg-[#141416]">
                <div className="relative h-64 w-full">
                  <Image
                    src="/templates/luxury-villa.jpg"
                    alt="Completed modern architectural residence"
                    fill
                    sizes="(max-width: 768px) 100vw, 512px"
                    className="object-cover"
                  />
                </div>
                <div className="p-6">
                  <div className="text-[11px] uppercase tracking-[0.2em] text-[#c9a227]">
                    Stage {activeStage.code} / 07
                  </div>
                  <h3 className="mt-1 text-xl font-semibold text-[#f2f0ea]">
                    {activeStage.title}
                  </h3>
                  <p className="mt-2 text-sm text-[#a8a6a0]">{activeStage.description}</p>
                </div>
              </div>
            </div>
          ) : inView && webgl === true ? (
            <Canvas
              shadows
              dpr={[1, 1.5]}
              camera={{ position: [-6.8, 8.4, 19.2], fov: 36, near: 0.1, far: 140 }}
              gl={{ antialias: true, powerPreference: "high-performance", alpha: false }}
              onCreated={({ gl }) => {
                gl.toneMapping = THREE.ACESFilmicToneMapping;
                gl.toneMappingExposure = 1.08;
              }}
            >
              <ShowcaseCamera progressRef={progressRef} reducedMotion={reducedMotion} />
            </Canvas>
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[#0a0a0c]">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#c9a227] border-t-transparent" />
            </div>
          )}

          {/* Subtle cinematic vignette */}
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_45%,rgba(10,10,12,0.72)_100%)]" />
        </div>

        {/* Bottom HUD overlay: stage label + progress bar + stage selector */}
        <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-[#0a0a0c] via-[#0a0a0c]/80 to-transparent px-5 pb-6 pt-16 md:px-10 md:pb-8">
          <div className="mx-auto flex max-w-7xl flex-col gap-4 md:flex-row md:items-end md:justify-between">
            {/* Active stage card */}
            <div className="max-w-lg rounded-lg border border-[#2a2a2f]/90 bg-[#121215]/85 p-4 backdrop-blur-md md:p-5">
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs font-semibold tracking-[0.2em] text-[#c9a227]">
                  STAGE {activeStage.code} / 07
                </span>
                <span className="h-px w-8 bg-[#c9a227]/50" />
                <span className="font-mono text-[11px] text-[#a8a6a0] md:hidden">
                  {pct}%
                </span>
                {activeStageIdx === CONSTRUCTION_STAGES.length - 1 && (
                  <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#e3c766]">
                    Complete
                  </span>
                )}
              </div>
              <h3 className="mt-1.5 text-lg font-semibold tracking-tight text-[#f2f0ea] md:text-2xl">
                {activeStage.title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#a8a6a0] md:text-sm">
                {activeStage.description}
              </p>

              {activeStageIdx === CONSTRUCTION_STAGES.length - 1 && (
                <div className="mt-3 flex items-center gap-3">
                  <Link
                    href="/projects/new"
                    className="btn-gold rounded-md px-4 py-1.5 text-xs"
                  >
                    Create Your Project
                  </Link>
                  <Link
                    href="/dashboard"
                    className="btn-ghost rounded-md px-3 py-1.5 text-xs"
                  >
                    Open Workspace
                  </Link>
                </div>
              )}
            </div>

            {/* Interactive stage progress rail */}
            <div className="flex flex-col gap-2 md:min-w-[320px]">
              <div className="flex items-center justify-between gap-1.5">
                {CONSTRUCTION_STAGES.map((stage, i) => {
                  const isActive = i === activeStageIdx;
                  const isDone = i < activeStageIdx;
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      onClick={() => jumpToStage(i)}
                      aria-label={`Jump to Stage ${stage.code}: ${stage.title}`}
                      className="group flex flex-1 flex-col items-start gap-1 py-1 text-left focus:outline-none"
                    >
                      <span
                        className={`block h-1 w-full rounded-full transition-all duration-300 ${
                          isActive
                            ? "bg-[#e3c766] shadow-[0_0_10px_rgba(227,199,102,0.55)]"
                            : isDone
                            ? "bg-[#c9a227]/70"
                            : "bg-white/15 group-hover:bg-white/30"
                        }`}
                      />
                      <span
                        className={`font-mono text-[10px] transition-colors ${
                          isActive
                            ? "text-[#e3c766]"
                            : isDone
                            ? "text-[#c9a227]/75"
                            : "text-[#6e6d68] group-hover:text-[#a8a6a0]"
                        }`}
                      >
                        {stage.code}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Smooth continuous gold progress track */}
              <div className="h-[2px] w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-gradient-to-r from-[#b8911f] via-[#c9a227] to-[#e3c766] transition-[width] duration-75"
                  style={{ width: `${pct}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.18em] text-[#7c7b75]">
                <span>{pct < 6 ? "Scroll down to construct" : pct >= 98 ? "House complete" : "Scrolling through stages"}</span>
                <span>{activeStage.code} / 07</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
