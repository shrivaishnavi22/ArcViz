"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { clamp01, stageRange } from "./webgl-utils";

export interface ConstructionStageMeta {
  id: number;
  code: string;
  title: string;
  description: string;
  start: number;
  end: number;
}

export const CONSTRUCTION_STAGES: ConstructionStageMeta[] = [
  {
    id: 1,
    code: "01",
    title: "Site & Foundation",
    description: "Excavated terrain plinth, perimeter footings, and reinforced concrete slab.",
    start: 0.0,
    end: 0.14,
  },
  {
    id: 2,
    code: "02",
    title: "Ground Floor Structure",
    description: "Primary structural columns, load-bearing walls, and interior partitions.",
    start: 0.14,
    end: 0.28,
  },
  {
    id: 3,
    code: "03",
    title: "First Floor Structure",
    description: "Cantilevered upper slab, steel columns, and upper-level enclosure walls.",
    start: 0.28,
    end: 0.43,
  },
  {
    id: 4,
    code: "04",
    title: "Openings, Balcony & Stairs",
    description: "Panoramic glazing, entry doors, floating staircase, and glass terrace railing.",
    start: 0.43,
    end: 0.58,
  },
  {
    id: 5,
    code: "05",
    title: "Roof & Exterior Details",
    description: "Deep cantilevered flat roof, parapet cap, cedar soffit, and timber louvers.",
    start: 0.58,
    end: 0.73,
  },
  {
    id: 6,
    code: "06",
    title: "Materials, Lighting & Landscaping",
    description: "Warm travertine finishes, interior furnishings, soffit glow, pool, and greenery.",
    start: 0.73,
    end: 0.87,
  },
  {
    id: 7,
    code: "07",
    title: "Completed Modern Residence",
    description: "Photorealistic two-storey home ready for walkthrough, customization, and export.",
    start: 0.87,
    end: 1.0,
  },
];

interface ProceduralHouseProps {
  /** Target construction progress from 0 to 1 */
  progress: number;
  /** Optional ref for high-frequency scroll progress updates without React re-renders */
  progressRef?: React.MutableRefObject<number>;
  /** 0 = pure wireframe, 1 = fully rendered solid house (for hero transition) */
  renderMixRef?: React.MutableRefObject<number>;
  /** Static hero mode skips foundation growth and transitions wireframe -> solid */
  wireframeOverlay?: boolean;
  /** Respect user reduced-motion preference */
  reducedMotion?: boolean;
  /** Scale multiplier */
  scale?: number;
}

/**
 * Helper to smoothly scale a Three.js group along Y from its base pivot.
 */
function applyRise(group: THREE.Group | null, t: number, dropOffset = 0.8) {
  if (!group) return;
  group.visible = t > 0.004;
  if (!group.visible) return;
  const s = Math.max(0.001, t);
  group.scale.set(1, s, 1);
  group.position.y = (1 - t) * dropOffset * 0.25;
}

function applyFadeScale(group: THREE.Group | null, t: number, fromScale = 0.92) {
  if (!group) return;
  group.visible = t > 0.004;
  if (!group.visible) return;
  const s = fromScale + (1 - fromScale) * t;
  group.scale.set(s, s, s);
}

/**
 * Coherent procedural modern two-storey architectural house.
 * Built solely from lightweight Three.js primitives for smooth 60fps performance on 8GB RAM laptops.
 */
export function ProceduralHouse({
  progress,
  progressRef,
  renderMixRef,
  wireframeOverlay = false,
  reducedMotion = false,
  scale = 1,
}: ProceduralHouseProps) {
  const rootRef = useRef<THREE.Group>(null);

  // Stage group refs
  const siteRef = useRef<THREE.Group>(null);
  const foundationRef = useRef<THREE.Group>(null);
  const groundStructRef = useRef<THREE.Group>(null);
  const firstStructRef = useRef<THREE.Group>(null);
  const openingsRef = useRef<THREE.Group>(null);
  const balconyRef = useRef<THREE.Group>(null);
  const stairsRef = useRef<THREE.Group>(null);
  const roofRef = useRef<THREE.Group>(null);
  const exteriorDetailsRef = useRef<THREE.Group>(null);
  const landscapingRef = useRef<THREE.Group>(null);
  const furnitureRef = useRef<THREE.Group>(null);
  const poolRef = useRef<THREE.Group>(null);
  const wireframeGroupRef = useRef<THREE.Group>(null);
  const interiorLight1Ref = useRef<THREE.PointLight>(null);
  const interiorLight2Ref = useRef<THREE.PointLight>(null);
  const exteriorLightRef = useRef<THREE.PointLight>(null);

  const smoothP = useRef(progress);

  // Shared materials (properly disposed on unmount)
  const mats = useMemo(() => {
    return {
      site: new THREE.MeshStandardMaterial({
        color: "#1b1c1f",
        roughness: 0.95,
        metalness: 0.05,
      }),
      foundation: new THREE.MeshStandardMaterial({
        color: "#3f4147",
        roughness: 0.88,
        metalness: 0.05,
      }),
      wallRaw: new THREE.MeshStandardMaterial({
        color: "#5b5a57",
        roughness: 0.9,
        metalness: 0.02,
      }),
      wallCharcoal: new THREE.MeshStandardMaterial({
        color: "#25262a",
        roughness: 0.72,
        metalness: 0.1,
      }),
      column: new THREE.MeshStandardMaterial({
        color: "#2d2e33",
        roughness: 0.45,
        metalness: 0.55,
      }),
      wood: new THREE.MeshStandardMaterial({
        color: "#8f6239",
        roughness: 0.62,
        metalness: 0.04,
      }),
      roof: new THREE.MeshStandardMaterial({
        color: "#1e1f23",
        roughness: 0.65,
        metalness: 0.2,
      }),
      soffitGlow: new THREE.MeshStandardMaterial({
        color: "#ffe4a8",
        emissive: "#d9a432",
        emissiveIntensity: 0.0,
        roughness: 0.3,
      }),
      glass: new THREE.MeshPhysicalMaterial({
        color: "#9ec0d6",
        transparent: true,
        opacity: 0.36,
        roughness: 0.08,
        metalness: 0.2,
        reflectivity: 0.9,
      }),
      warmGlass: new THREE.MeshStandardMaterial({
        color: "#f7dfb0",
        emissive: "#e3aa42",
        emissiveIntensity: 0.25,
        transparent: true,
        opacity: 0.52,
        roughness: 0.15,
      }),
      mullion: new THREE.MeshStandardMaterial({
        color: "#141417",
        roughness: 0.35,
        metalness: 0.75,
      }),
      grass: new THREE.MeshStandardMaterial({
        color: "#2f422b",
        roughness: 0.95,
        metalness: 0.0,
      }),
      leafDark: new THREE.MeshStandardMaterial({
        color: "#283f25",
        roughness: 0.85,
      }),
      leafMid: new THREE.MeshStandardMaterial({
        color: "#3b5633",
        roughness: 0.8,
      }),
      paver: new THREE.MeshStandardMaterial({
        color: "#4a4843",
        roughness: 0.85,
      }),
      water: new THREE.MeshStandardMaterial({
        color: "#1e566d",
        emissive: "#0c2d3d",
        emissiveIntensity: 0.35,
        roughness: 0.08,
        metalness: 0.65,
        transparent: true,
        opacity: 0.9,
      }),
      furniture: new THREE.MeshStandardMaterial({
        color: "#c9c0b1",
        roughness: 0.82,
      }),
      furnitureAccent: new THREE.MeshStandardMaterial({
        color: "#b8911f",
        roughness: 0.55,
        metalness: 0.25,
      }),
      wireGold: new THREE.MeshBasicMaterial({
        color: "#e3c766",
        wireframe: true,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      }),
      wireLine: new THREE.LineBasicMaterial({
        color: "#c9a227",
        transparent: true,
        opacity: 0.55,
      }),
    };
  }, []);

  // Reusable architectural footprint wireframe edges for Hero / Stage 1
  const blueprintEdges = useMemo(() => {
    const boxes: Array<[number, number, number, number, number, number]> = [
      // Ground floor mass
      [9.4, 3.0, 6.4, 0, 1.85, -0.2],
      // Cantilevered upper floor mass
      [10.2, 2.9, 6.8, 0.7, 4.95, 0.35],
      // Upper roof canopy
      [11.4, 0.32, 7.8, 0.5, 6.56, 0.35],
      // Foundation outline
      [10.6, 0.35, 7.6, 0, 0.175, 0],
    ];
    return boxes.map(([w, h, d, x, y, z]) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      const edges = new THREE.EdgesGeometry(geo);
      geo.dispose();
      return { edges, pos: [x, y, z] as [number, number, number] };
    });
  }, []);

  const matsRef = useRef(mats);

  // Cleanup GPU resources on unmount
  useEffect(() => {
    matsRef.current = mats;
    return () => {
      Object.values(mats).forEach((m) => m.dispose());
      blueprintEdges.forEach((b) => b.edges.dispose());
    };
  }, [mats, blueprintEdges]);

  const rawWallColor = useMemo(() => new THREE.Color("#63625e"), []);
  const warmStoneColor = useMemo(() => new THREE.Color("#d9d1c2"), []);
  const rawSlabColor = useMemo(() => new THREE.Color("#4a4b50"), []);
  const darkStuccoColor = useMemo(() => new THREE.Color("#26282e"), []);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const targetP = progressRef ? progressRef.current : progress;

    if (reducedMotion) {
      smoothP.current = targetP;
    } else {
      smoothP.current = THREE.MathUtils.lerp(smoothP.current, targetP, 1 - Math.exp(-delta * 6.5));
    }

    const p = clamp01(smoothP.current);

    // Stage progress values (0..1)
    const tSite = stageRange(p, 0.0, 0.09);
    const tFound = stageRange(p, 0.03, 0.15);
    const tGround = stageRange(p, 0.14, 0.29);
    const tFirst = stageRange(p, 0.28, 0.44);
    const tOpenings = stageRange(p, 0.43, 0.56);
    const tBalcony = stageRange(p, 0.47, 0.6);
    const tRoof = stageRange(p, 0.58, 0.72);
    const tDetails = stageRange(p, 0.62, 0.76);
    const tMaterials = stageRange(p, 0.73, 0.9);
    const tFurn = stageRange(p, 0.74, 0.86);
    const tLand = stageRange(p, 0.76, 0.94);

    // Animate construction groups
    applyFadeScale(siteRef.current, tSite, 0.94);
    applyRise(foundationRef.current, tFound, -0.5);
    applyRise(groundStructRef.current, tGround, -0.6);
    applyRise(firstStructRef.current, tFirst, -0.6);
    applyFadeScale(openingsRef.current, tOpenings, 0.95);
    applyRise(stairsRef.current, tOpenings, -0.4);
    applyFadeScale(balconyRef.current, tBalcony, 0.96);
    applyRise(roofRef.current, tRoof, 1.4);
    applyFadeScale(exteriorDetailsRef.current, tDetails, 0.94);
    applyFadeScale(furnitureRef.current, tFurn, 0.9);
    applyRise(landscapingRef.current, tLand, -0.3);
    applyFadeScale(poolRef.current, tLand, 0.95);

    // Morph materials from raw concrete (Stages 2–5) to luxury finishes (Stages 6–7)
    const m = matsRef.current;
    m.wallRaw.color.lerpColors(rawWallColor, warmStoneColor, tMaterials);
    m.wallRaw.roughness = THREE.MathUtils.lerp(0.92, 0.66, tMaterials);
    m.foundation.color.lerpColors(rawSlabColor, darkStuccoColor, tMaterials * 0.5);
    m.soffitGlow.emissiveIntensity = THREE.MathUtils.lerp(0.0, 1.8, tMaterials);
    m.warmGlass.emissiveIntensity = THREE.MathUtils.lerp(0.1, 1.15, tMaterials);

    // Interior & exterior architectural lighting ramps up in Stages 6–7
    if (interiorLight1Ref.current) {
      interiorLight1Ref.current.intensity = THREE.MathUtils.lerp(0, 14, tMaterials);
    }
    if (interiorLight2Ref.current) {
      interiorLight2Ref.current.intensity = THREE.MathUtils.lerp(0, 12, tMaterials);
    }
    if (exteriorLightRef.current) {
      exteriorLightRef.current.intensity = THREE.MathUtils.lerp(0, 8, tMaterials);
    }

    // Wireframe overlay for Hero transition (glowing gold wireframe -> rendered house)
    if (wireframeGroupRef.current) {
      const mix = renderMixRef ? renderMixRef.current : 1;
      const wireAlpha = wireframeOverlay ? clamp01(1.15 - mix * 1.15) : clamp01(1 - tGround * 1.15);
      m.wireLine.opacity = wireAlpha * 0.85;
      m.wireGold.opacity = wireAlpha * 0.14;
      wireframeGroupRef.current.visible = wireAlpha > 0.015;
    }

    // Solid house visibility scaling in hero wireframe mode
    if (wireframeOverlay && renderMixRef) {
      const solidMix = clamp01((renderMixRef.current - 0.1) / 0.9);
      m.wallRaw.transparent = solidMix < 0.99;
      m.wallRaw.opacity = solidMix;
      m.wallCharcoal.transparent = solidMix < 0.99;
      m.wallCharcoal.opacity = solidMix;
      m.roof.transparent = solidMix < 0.99;
      m.roof.opacity = solidMix;
      m.foundation.transparent = solidMix < 0.99;
      m.foundation.opacity = Math.max(0.25, solidMix);
      m.wood.transparent = solidMix < 0.99;
      m.wood.opacity = solidMix;
    }
  });

  return (
    <group ref={rootRef} scale={scale} position={[0, -0.8, 0]}>
      {/* Architectural blueprint wireframe overlay */}
      <group ref={wireframeGroupRef}>
        {blueprintEdges.map((b, i) => (
          <lineSegments key={i} geometry={b.edges} position={b.pos} material={mats.wireLine} />
        ))}
        {/* Translucent gold wireframe volumes during wireframe phase */}
        <mesh position={[0, 1.85, -0.2]} material={mats.wireGold}>
          <boxGeometry args={[9.4, 3.0, 6.4]} />
        </mesh>
        <mesh position={[0.7, 4.95, 0.35]} material={mats.wireGold}>
          <boxGeometry args={[10.2, 2.9, 6.8]} />
        </mesh>
      </group>

      {/* ───────── STAGE 1: Site & Foundation ───────── */}
      <group ref={siteRef}>
        {/* Ground terrain plinth */}
        <mesh position={[0, -0.2, 0]} receiveShadow material={mats.site}>
          <boxGeometry args={[19, 0.4, 15]} />
        </mesh>
        {/* Subtle gold lot border lines */}
        <mesh position={[0, 0.01, -6.2]} material={mats.furnitureAccent}>
          <boxGeometry args={[16.8, 0.02, 0.04]} />
        </mesh>
        <mesh position={[0, 0.01, 6.2]} material={mats.furnitureAccent}>
          <boxGeometry args={[16.8, 0.02, 0.04]} />
        </mesh>
        <mesh position={[-8.4, 0.01, 0]} material={mats.furnitureAccent}>
          <boxGeometry args={[0.04, 0.02, 12.4]} />
        </mesh>
        <mesh position={[8.4, 0.01, 0]} material={mats.furnitureAccent}>
          <boxGeometry args={[0.04, 0.02, 12.4]} />
        </mesh>
      </group>

      <group ref={foundationRef}>
        {/* Main foundation slab */}
        <mesh position={[0, 0.18, 0]} receiveShadow castShadow material={mats.foundation}>
          <boxGeometry args={[10.6, 0.36, 7.6]} />
        </mesh>
        {/* Perimeter footings */}
        {[
          [-4.8, -3.2],
          [0, -3.2],
          [4.8, -3.2],
          [-4.8, 3.2],
          [0, 3.2],
          [4.8, 3.2],
        ].map(([x, z], idx) => (
          <mesh key={idx} position={[x, 0.05, z]} receiveShadow material={mats.wallCharcoal}>
            <boxGeometry args={[0.9, 0.1, 0.9]} />
          </mesh>
        ))}
        {/* Entry steps */}
        <mesh position={[-1.4, 0.12, 4.15]} receiveShadow castShadow material={mats.paver}>
          <boxGeometry args={[2.6, 0.24, 0.7]} />
        </mesh>
        <mesh position={[-1.4, 0.05, 4.65]} receiveShadow material={mats.paver}>
          <boxGeometry args={[2.9, 0.1, 0.6]} />
        </mesh>
      </group>

      {/* ───────── STAGE 2: Ground Floor Structure ───────── */}
      <group ref={groundStructRef}>
        {/* Steel/concrete structural columns */}
        {[
          [-4.55, 1.85, 2.9],
          [-1.5, 1.85, 2.9],
          [4.55, 1.85, 2.9],
          [-4.55, 1.85, -3.15],
          [0.0, 1.85, -3.15],
          [4.55, 1.85, -3.15],
        ].map(([x, y, z], i) => (
          <mesh key={i} position={[x, y, z]} castShadow receiveShadow material={mats.column}>
            <boxGeometry args={[0.26, 3.0, 0.26]} />
          </mesh>
        ))}

        {/* Rear main wall */}
        <mesh position={[0, 1.85, -3.25]} castShadow receiveShadow material={mats.wallRaw}>
          <boxGeometry args={[9.4, 3.0, 0.28]} />
        </mesh>
        {/* Left side wall */}
        <mesh position={[-4.56, 1.85, -0.15]} castShadow receiveShadow material={mats.wallRaw}>
          <boxGeometry args={[0.28, 3.0, 6.4]} />
        </mesh>
        {/* Right dark feature wall */}
        <mesh position={[4.56, 1.85, -0.15]} castShadow receiveShadow material={mats.wallCharcoal}>
          <boxGeometry args={[0.28, 3.0, 6.4]} />
        </mesh>
        {/* Front left wall segment (next to entry) */}
        <mesh position={[-3.35, 1.85, 2.9]} castShadow receiveShadow material={mats.wallRaw}>
          <boxGeometry args={[2.4, 3.0, 0.28]} />
        </mesh>
        {/* Front solid pier right of door */}
        <mesh position={[0.1, 1.85, 2.9]} castShadow receiveShadow material={mats.wallCharcoal}>
          <boxGeometry args={[0.8, 3.0, 0.28]} />
        </mesh>
        {/* Interior partition wall */}
        <mesh position={[-0.6, 1.85, -0.7]} castShadow receiveShadow material={mats.wallRaw}>
          <boxGeometry args={[0.18, 2.95, 4.9]} />
        </mesh>
      </group>

      {/* ───────── STAGE 3: First Floor Structure ───────── */}
      <group ref={firstStructRef}>
        {/* Cantilevered first floor slab */}
        <mesh position={[0.7, 3.45, 0.35]} castShadow receiveShadow material={mats.wallCharcoal}>
          <boxGeometry args={[10.4, 0.32, 7.0]} />
        </mesh>

        {/* Upper structural columns */}
        {[
          [-4.2, 5.05, 3.55],
          [0.9, 5.05, 3.55],
          [5.6, 5.05, 3.55],
          [-4.2, 5.05, -2.85],
          [5.6, 5.05, -2.85],
        ].map(([x, y, z], i) => (
          <mesh key={i} position={[x, y, z]} castShadow receiveShadow material={mats.column}>
            <boxGeometry args={[0.24, 2.9, 0.24]} />
          </mesh>
        ))}

        {/* Upper rear wall */}
        <mesh position={[0.7, 5.05, -2.95]} castShadow receiveShadow material={mats.wallRaw}>
          <boxGeometry args={[10.1, 2.9, 0.28]} />
        </mesh>
        {/* Upper left wall */}
        <mesh position={[-4.2, 5.05, 0.35]} castShadow receiveShadow material={mats.wallCharcoal}>
          <boxGeometry args={[0.28, 2.9, 6.7]} />
        </mesh>
        {/* Upper right wall */}
        <mesh position={[5.62, 5.05, 0.35]} castShadow receiveShadow material={mats.wallRaw}>
          <boxGeometry args={[0.28, 2.9, 6.7]} />
        </mesh>
        {/* Upper front solid volume (right wing) */}
        <mesh position={[3.9, 5.05, 2.95]} castShadow receiveShadow material={mats.wallRaw}>
          <boxGeometry args={[3.5, 2.9, 0.28]} />
        </mesh>
        {/* Upper interior divider */}
        <mesh position={[1.1, 5.05, -0.3]} castShadow receiveShadow material={mats.wallRaw}>
          <boxGeometry args={[0.18, 2.85, 5.1]} />
        </mesh>
      </group>

      {/* ───────── STAGE 4: Doors, Windows, Balcony & Staircase ───────── */}
      <group ref={openingsRef}>
        {/* Ground floor wide living room sliding glass */}
        <mesh position={[2.45, 1.75, 2.9]} material={mats.warmGlass}>
          <boxGeometry args={[3.95, 2.75, 0.08]} />
        </mesh>
        {/* Mullions for ground floor glazing */}
        {[0.55, 1.85, 3.15, 4.4].map((x, i) => (
          <mesh key={i} position={[x, 1.75, 2.94]} material={mats.mullion}>
            <boxGeometry args={[0.07, 2.8, 0.12]} />
          </mesh>
        ))}

        {/* Modern wood front entry door */}
        <mesh position={[-1.4, 1.55, 2.92]} castShadow material={mats.wood}>
          <boxGeometry args={[1.3, 2.35, 0.12]} />
        </mesh>
        {/* Door frame + gold handle */}
        <mesh position={[-1.4, 2.75, 2.94]} material={mats.mullion}>
          <boxGeometry args={[1.45, 0.08, 0.15]} />
        </mesh>
        <mesh position={[-0.95, 1.48, 3.01]} material={mats.furnitureAccent}>
          <boxGeometry args={[0.04, 0.55, 0.04]} />
        </mesh>

        {/* Ground left corner window */}
        <mesh position={[-4.58, 1.9, 1.2]} material={mats.glass}>
          <boxGeometry args={[0.1, 1.9, 2.1]} />
        </mesh>
        <mesh position={[-4.6, 1.9, 1.2]} material={mats.mullion}>
          <boxGeometry args={[0.12, 0.07, 2.15]} />
        </mesh>

        {/* Upper panoramic glass wall overlooking balcony */}
        <mesh position={[-1.35, 4.95, 2.3]} material={mats.warmGlass}>
          <boxGeometry args={[5.3, 2.55, 0.08]} />
        </mesh>
        {[-3.95, -2.25, -0.5, 1.2].map((x, i) => (
          <mesh key={i} position={[x, 4.95, 2.34]} material={mats.mullion}>
            <boxGeometry args={[0.07, 2.6, 0.12]} />
          </mesh>
        ))}

        {/* Upper right accent window */}
        <mesh position={[3.9, 5.15, 3.1]} material={mats.glass}>
          <boxGeometry args={[2.1, 1.45, 0.08]} />
        </mesh>
        <mesh position={[3.9, 5.15, 3.13]} material={mats.mullion}>
          <boxGeometry args={[0.06, 1.5, 0.12]} />
        </mesh>
      </group>

      {/* Floating interior staircase */}
      <group ref={stairsRef}>
        {Array.from({ length: 10 }).map((_, i) => (
          <mesh
            key={i}
            position={[-2.9, 0.55 + i * 0.28, -2.4 + i * 0.34]}
            castShadow
            material={mats.wood}
          >
            <boxGeometry args={[1.35, 0.09, 0.32]} />
          </mesh>
        ))}
        {/* Minimal stair stringer */}
        <mesh position={[-3.55, 1.8, -0.85]} rotation={[0.69, 0, 0]} material={mats.mullion}>
          <boxGeometry args={[0.08, 0.14, 4.4]} />
        </mesh>
      </group>

      {/* Cantilevered glass balcony railing */}
      <group ref={balconyRef}>
        <mesh position={[-1.0, 4.12, 3.72]} material={mats.glass}>
          <boxGeometry args={[6.2, 0.96, 0.06]} />
        </mesh>
        <mesh position={[-1.0, 4.61, 3.72]} material={mats.mullion}>
          <boxGeometry args={[6.26, 0.06, 0.09]} />
        </mesh>
        <mesh position={[-4.08, 4.12, 3.0]} material={mats.glass}>
          <boxGeometry args={[0.06, 0.96, 1.42]} />
        </mesh>
        <mesh position={[2.08, 4.12, 3.0]} material={mats.glass}>
          <boxGeometry args={[0.06, 0.96, 1.42]} />
        </mesh>
      </group>

      {/* ───────── STAGE 5: Roof & Exterior Details ───────── */}
      <group ref={roofRef}>
        {/* Main upper flat roof slab with wide overhang */}
        <mesh position={[0.55, 6.62, 0.35]} castShadow receiveShadow material={mats.roof}>
          <boxGeometry args={[11.6, 0.34, 8.2]} />
        </mesh>
        {/* Architectural parapet cap */}
        <mesh position={[0.55, 6.84, 0.35]} castShadow material={mats.wallCharcoal}>
          <boxGeometry args={[11.8, 0.14, 8.4]} />
        </mesh>
        {/* Cedar timber soffit */}
        <mesh position={[0.55, 6.42, 0.35]} material={mats.wood}>
          <boxGeometry args={[11.1, 0.06, 7.7]} />
        </mesh>
        {/* Recessed soffit warm LED strips */}
        <mesh position={[0.55, 6.38, 3.65]} material={mats.soffitGlow}>
          <boxGeometry args={[9.4, 0.04, 0.12]} />
        </mesh>
        <mesh position={[2.45, 3.27, 3.45]} material={mats.soffitGlow}>
          <boxGeometry args={[5.8, 0.04, 0.12]} />
        </mesh>
      </group>

      <group ref={exteriorDetailsRef}>
        {/* Vertical timber architectural privacy louvers */}
        {Array.from({ length: 8 }).map((_, i) => (
          <mesh key={i} position={[2.45 + i * 0.28, 5.05, 3.55]} castShadow material={mats.wood}>
            <boxGeometry args={[0.08, 2.86, 0.22]} />
          </mesh>
        ))}
        {/* Entry timber canopy accent */}
        <mesh position={[-1.4, 3.26, 3.7]} castShadow material={mats.wood}>
          <boxGeometry args={[2.8, 0.1, 1.5]} />
        </mesh>
        {/* Walkway pavers */}
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} position={[-1.4, 0.02, 5.3 + i * 0.58]} receiveShadow material={mats.paver}>
            <boxGeometry args={[1.6, 0.04, 0.42]} />
          </mesh>
        ))}
      </group>

      {/* ───────── STAGE 6: Interior Furniture, Lighting & Landscaping ───────── */}
      <group ref={furnitureRef}>
        {/* Living room L-sofa */}
        <mesh position={[2.3, 0.62, 0.5]} castShadow material={mats.furniture}>
          <boxGeometry args={[2.4, 0.48, 0.88]} />
        </mesh>
        <mesh position={[3.15, 0.62, 1.35]} castShadow material={mats.furniture}>
          <boxGeometry args={[0.75, 0.48, 1.0]} />
        </mesh>
        {/* Coffee table */}
        <mesh position={[2.1, 0.5, 1.45]} material={mats.furnitureAccent}>
          <boxGeometry args={[1.05, 0.26, 0.55]} />
        </mesh>
        {/* Upper bedroom bed */}
        <mesh position={[-1.4, 3.88, -0.8]} castShadow material={mats.furniture}>
          <boxGeometry args={[2.1, 0.46, 2.3]} />
        </mesh>
        {/* Outdoor terrace lounge chairs */}
        <mesh position={[-2.2, 3.82, 3.15]} castShadow material={mats.furnitureAccent}>
          <boxGeometry args={[0.7, 0.36, 0.65]} />
        </mesh>
        <mesh position={[-1.2, 3.82, 3.15]} castShadow material={mats.furnitureAccent}>
          <boxGeometry args={[0.7, 0.36, 0.65]} />
        </mesh>
      </group>

      <group ref={landscapingRef}>
        {/* Lawn strips */}
        <mesh position={[-6.7, 0.015, 0.8]} receiveShadow material={mats.grass}>
          <boxGeometry args={[2.6, 0.05, 10.2]} />
        </mesh>
        <mesh position={[6.7, 0.015, 0.5]} receiveShadow material={mats.grass}>
          <boxGeometry args={[2.6, 0.05, 10.4]} />
        </mesh>
        <mesh position={[2.4, 0.015, 5.1]} receiveShadow material={mats.grass}>
          <boxGeometry args={[5.4, 0.05, 2.1]} />
        </mesh>

        {/* Sculpted architectural trees */}
        {[
          [-6.7, 0, -2.5, 1.1],
          [-6.5, 0, 3.5, 0.85],
          [6.8, 0, -2.1, 1.15],
          [6.6, 0, 3.4, 0.8],
        ].map(([x, y, z, s], i) => (
          <group key={i} position={[x, y, z]} scale={s}>
            <mesh position={[0, 1.15, 0]} castShadow material={mats.wood}>
              <cylinderGeometry args={[0.1, 0.14, 2.3, 8]} />
            </mesh>
            <mesh position={[0, 2.45, 0]} castShadow material={i % 2 === 0 ? mats.leafDark : mats.leafMid}>
              <dodecahedronGeometry args={[1.05, 0]} />
            </mesh>
          </group>
        ))}

        {/* Low hedges */}
        <mesh position={[-3.9, 0.32, 3.85]} castShadow material={mats.leafDark}>
          <boxGeometry args={[1.7, 0.58, 0.55]} />
        </mesh>
        <mesh position={[3.9, 0.3, 3.9]} castShadow material={mats.leafMid}>
          <boxGeometry args={[1.8, 0.54, 0.55]} />
        </mesh>
      </group>

      {/* Infinity reflecting pool */}
      <group ref={poolRef}>
        <mesh position={[3.1, 0.04, 5.25]} receiveShadow material={mats.paver}>
          <boxGeometry args={[4.4, 0.08, 2.2]} />
        </mesh>
        <mesh position={[3.1, 0.075, 5.25]} material={mats.water}>
          <boxGeometry args={[3.95, 0.04, 1.75]} />
        </mesh>
      </group>

      {/* Warm twilight interior & exterior lights (fade in at Stage 6–7) */}
      <pointLight ref={interiorLight1Ref} position={[2.2, 2.3, 0.8]} color="#ffcf80" intensity={0} distance={9} decay={1.6} />
      <pointLight ref={interiorLight2Ref} position={[-1.2, 5.3, 0.3]} color="#ffd58f" intensity={0} distance={9} decay={1.6} />
      <pointLight ref={exteriorLightRef} position={[-1.4, 2.9, 3.9]} color="#ffcf7d" intensity={0} distance={7} decay={1.8} />
    </group>
  );
}
