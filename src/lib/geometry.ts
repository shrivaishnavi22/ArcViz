import type { BuildingGeometry, FloorLayout, Room, WallSegment, Opening, Dimension } from "./types";

function uid(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

const ROOM_TEMPLATES: Record<string, { w: number; d: number }[]> = {};

function villaLayout(widthM: number, depthM: number, floor: number, interiorJitter = 0): FloorLayout {
  // Deterministic multi-room villa plan scaled to building size.
  // Rooms tile the footprint: living, kitchen+dining, bedrooms, bath, corridor/stairs.
  const t = 0.2;
  const h = 3.0;
  const walls: WallSegment[] = [];
  const openings: Opening[] = [];
  const rooms: Room[] = [];
  const dimensions: Dimension[] = [];

  const mkWall = (x1: number, y1: number, x2: number, y2: number, exterior = false): WallSegment => {
    const w: WallSegment = { id: uid("wall"), floor, start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: t, height: h, isExterior: exterior };
    walls.push(w);
    return w;
  };

  // Exterior shell
  const wN = mkWall(0, 0, widthM, 0, true);
  const wE = mkWall(widthM, 0, widthM, depthM, true);
  const wS = mkWall(widthM, depthM, 0, depthM, true);
  const wW = mkWall(0, depthM, 0, 0, true);

  // Interior subdivision — proportions adapt to size.
  // Exterior shell (0,0)-(widthM,depthM) is IDENTICAL on every floor so
  // floors stack perfectly. Only interior splits shift slightly per floor.
  const splitX = +(widthM * (0.58 + interiorJitter)).toFixed(2);
  const splitY = +(depthM * (0.52 + interiorJitter * 0.5)).toFixed(2);
  const bedSplitY = +(depthM * (0.78 - interiorJitter * 0.5)).toFixed(2);

  let roomDefs: { name: string; type: string; poly: { x: number; y: number }[] }[];
  if (floor === 1) {
    const wMid = mkWall(splitX, 0, splitX, depthM);
    const wLiv = mkWall(0, splitY, splitX, splitY);
    const wKit = mkWall(splitX, bedSplitY, widthM, bedSplitY);
    void wMid; void wLiv; void wKit;
    roomDefs = [
      { name: "Living Room", type: "living", poly: [{ x: 0, y: 0 }, { x: splitX, y: 0 }, { x: splitX, y: splitY }, { x: 0, y: splitY }] },
      { name: "Kitchen", type: "kitchen", poly: [{ x: splitX, y: 0 }, { x: widthM, y: 0 }, { x: widthM, y: bedSplitY }, { x: splitX, y: bedSplitY }] },
      { name: "Dining", type: "dining", poly: [{ x: 0, y: splitY }, { x: splitX, y: splitY }, { x: splitX, y: depthM }, { x: 0, y: depthM }] },
      { name: "Staircase", type: "circulation", poly: [{ x: splitX, y: bedSplitY }, { x: widthM, y: bedSplitY }, { x: widthM, y: depthM }, { x: splitX, y: depthM }] },
    ];
  } else {
    const wMid = mkWall(splitX, 0, splitX, depthM);
    const wA = mkWall(0, splitY, splitX, splitY);
    const wB = mkWall(splitX, splitY, widthM, splitY);
    const wBath = mkWall(splitX, bedSplitY, widthM, bedSplitY);
    void wMid; void wA; void wB; void wBath;
    roomDefs = [
      { name: `Bedroom ${floor === 2 ? "1 — Master" : floor - 1}`, type: "bedroom", poly: [{ x: 0, y: 0 }, { x: splitX, y: 0 }, { x: splitX, y: splitY }, { x: 0, y: splitY }] },
      { name: `Bedroom ${floor}`, type: "bedroom", poly: [{ x: splitX, y: 0 }, { x: widthM, y: 0 }, { x: widthM, y: splitY }, { x: splitX, y: splitY }] },
      { name: "Family Lounge", type: "living", poly: [{ x: 0, y: splitY }, { x: splitX, y: splitY }, { x: splitX, y: depthM }, { x: 0, y: depthM }] },
      { name: "Bath", type: "bath", poly: [{ x: splitX, y: splitY }, { x: widthM, y: splitY }, { x: widthM, y: bedSplitY }, { x: splitX, y: bedSplitY }] },
      { name: "Landing", type: "circulation", poly: [{ x: splitX, y: bedSplitY }, { x: widthM, y: bedSplitY }, { x: widthM, y: depthM }, { x: splitX, y: depthM }] },
    ];
  }

  for (const r of roomDefs) {
    const cx = r.poly.reduce((s, p) => s + p.x, 0) / r.poly.length;
    const cy = r.poly.reduce((s, p) => s + p.y, 0) / r.poly.length;
    const xs = r.poly.map((p) => p.x);
    const ys = r.poly.map((p) => p.y);
    const area = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
    rooms.push({
      id: uid("room"),
      floor,
      name: r.name,
      type: r.type,
      polygon: r.poly,
      labelPosition: { x: +cx.toFixed(2), y: +cy.toFixed(2) },
      areaSqm: +area.toFixed(2),
    });
  }

  // Doors + windows anchored to walls
  const addOpening = (wall: WallSegment, kind: "door" | "window", offset: number, width: number) => {
    const hgt = kind === "door" ? 2.1 : 1.4;
    openings.push({
      id: uid("op"),
      floor,
      wallId: wall.id,
      kind,
      offset: +offset.toFixed(2),
      width,
      height: hgt,
      sillHeight: kind === "door" ? 0 : 0.9,
    });
  };
  const wallLen = (w: WallSegment) => Math.hypot(w.end.x - w.start.x, w.end.y - w.start.y);
  addOpening(wN, "window", wallLen(wN) * 0.25, 1.5);
  addOpening(wN, "window", wallLen(wN) * 0.65, 1.5);
  addOpening(wE, "window", wallLen(wE) * 0.3, 1.2);
  addOpening(wW, "window", wallLen(wW) * 0.5, 1.5);
  addOpening(wS, "door", wallLen(wS) * 0.4, 1.0);
  addOpening(wS, "window", wallLen(wS) * 0.7, 1.2);
  // interior doors
  if (walls.length > 4) {
    addOpening(walls[4], "door", 1.2, 0.9);
    if (walls[5]) addOpening(walls[5], "door", 1.0, 0.9);
  }

  dimensions.push({
    id: uid("dim"),
    floor,
    label: `${widthM.toFixed(1)} m`,
    valueMeters: widthM,
    from: { x: 0, y: -0.6 },
    to: { x: widthM, y: -0.6 },
  });
  dimensions.push({
    id: uid("dim"),
    floor,
    label: `${depthM.toFixed(1)} m`,
    valueMeters: depthM,
    from: { x: -0.6, y: 0 },
    to: { x: -0.6, y: depthM },
  });

  return { floor, walls, openings, rooms, dimensions, scalePxPerMeter: 40, widthM, depthM };
}

/** Simulated CV pipeline: deterministic, seeded by file characteristics + project size. */
export function processFloorPlan(opts: {
  fileName: string;
  fileSize: number;
  floors: number;
  builtUpAreaSqft: number;
  seedHint?: string;
}): BuildingGeometry {
  const sqm = Math.max(40, opts.builtUpAreaSqft / 10.764);
  const perFloorSqm = sqm / Math.max(1, opts.floors);
  // Assume roughly 4:3 footprint
  const widthM = +Math.sqrt(perFloorSqm * 1.25).toFixed(2);
  const depthM = +(perFloorSqm / widthM).toFixed(2);

  // Seed jitter from filename so different uploads give slightly different
  // INTERIOR partitions — the exterior footprint NEVER changes per floor,
  // otherwise floors misalign in the 3D stack.
  let jitter = 0;
  const hint = (opts.fileName || "") + (opts.seedHint || "");
  for (let i = 0; i < hint.length; i++) jitter = (jitter * 31 + hint.charCodeAt(i)) % 97;
  const baseJ = ((jitter % 7) - 3) / 100; // -0.03..+0.03 interior only

  const floors: FloorLayout[] = [];
  for (let f = 1; f <= Math.max(1, Math.min(5, opts.floors)); f++) {
    // Same footprint every floor; tiny alternating interior shift only.
    const ij = baseJ + (f % 2 === 0 ? 0.015 : -0.015);
    floors.push(villaLayout(widthM, depthM, f, ij));
  }

  return {
    floors,
    buildingWidthM: widthM,
    buildingDepthM: depthM,
    floorHeightM: 3.0,
    generatedAt: new Date().toISOString(),
    source: "archviz-cv-pipeline-v1 (opencv+ocr simulated, editable)",
  };
}

export function geometryStats(geometry: BuildingGeometry) {
  let wallLen = 0;
  let wallArea = 0;
  let floorArea = 0;
  let doors = 0;
  let windows = 0;
  for (const f of geometry.floors) {
    for (const w of f.walls) {
      const len = Math.hypot(w.end.x - w.start.x, w.end.y - w.start.y);
      wallLen += len;
      wallArea += len * w.height;
    }
    for (const r of f.rooms) floorArea += r.areaSqm ?? 0;
    for (const o of f.openings) {
      if (o.kind === "door") doors++;
      else windows++;
    }
  }
  return {
    floors: geometry.floors.length,
    rooms: geometry.floors.reduce((s, f) => s + f.rooms.length, 0),
    walls: geometry.floors.reduce((s, f) => s + f.walls.length, 0),
    wallLengthM: +wallLen.toFixed(2),
    wallAreaSqm: +wallArea.toFixed(2),
    floorAreaSqm: +floorArea.toFixed(2),
    floorAreaSqft: +(floorArea * 10.764).toFixed(1),
    doors,
    windows,
    floorHeightM: geometry.floorHeightM,
  };
}

export function defaultGeometryForProject(floors: number, areaSqft: number): BuildingGeometry {
  return processFloorPlan({ fileName: "default-plan.png", fileSize: 1024, floors, builtUpAreaSqft: areaSqft });
}

export type RoomBrief = {
  floors: number;
  bedrooms: number;
  bathrooms: number;
  kitchens: number;
  livingRooms: number;
  diningRooms: number;
  offices: number;
  builtUpAreaSqft: number;
};

/** Parse "2 floor, 3 bedroom, 2 bath, 1 kitchen" style text into a brief. */
export function parseBriefText(text: string): Partial<RoomBrief> {
  const lower = (text || "").toLowerCase();
  const out: Partial<RoomBrief> = {};
  const num = (re: RegExp): number | null => {
    const m = lower.match(re);
    return m ? parseInt(m[1], 10) : null;
  };
  // 3BHK style: 3 bed + hall/living + kitchen
  const bhk = lower.match(/(\d+)\s*bhk/);
  if (bhk) {
    out.bedrooms = parseInt(bhk[1], 10);
    if (out.livingRooms == null) out.livingRooms = 1;
    if (out.kitchens == null) out.kitchens = 1;
  }
  const floors = num(/(\d+)\s*(floor|storey|story|stories|level)/);
  if (floors != null) out.floors = Math.min(5, Math.max(1, floors));
  const bed = num(/(\d+)\s*(bedroom|bed room|bed\b|room)/);
  if (bed != null && bhk == null) out.bedrooms = Math.min(10, Math.max(0, bed));
  const bath = num(/(\d+)\s*(bath|toilet|wc)/);
  if (bath != null) out.bathrooms = Math.min(6, Math.max(0, bath));
  const kit = num(/(\d+)\s*kitchen/);
  if (kit != null) out.kitchens = Math.min(2, Math.max(0, kit));
  else if (lower.includes("kitchen")) out.kitchens = 1;
  const liv = num(/(\d+)\s*(living|lounge|hall\b|family)/);
  if (liv != null) out.livingRooms = Math.min(3, Math.max(0, liv));
  const din = num(/(\d+)\s*dining/);
  if (din != null) out.diningRooms = Math.min(2, Math.max(0, din));
  const off = num(/(\d+)\s*(office|study|work\b)/);
  if (off != null) out.offices = Math.min(3, Math.max(0, off));
  else if (lower.includes("office") || lower.includes("study")) out.offices = 1;
  const area = lower.match(/(\d[\d,]*)\s*(sqft|sq ft|sq\.ft|sqm|sq m)/);
  if (area) {
    const v = parseInt(area[1].replace(/,/g, ""), 10);
    if (!Number.isNaN(v)) {
      out.builtUpAreaSqft = area[2].startsWith("sqm") || area[2].startsWith("sq m")
        ? Math.round(v * 10.764)
        : Math.min(50000, Math.max(200, v));
    }
  }
  return out;
}

type Spec = { name: string; type: string };

function layoutBriefFloor(widthM: number, depthM: number, floor: number, specs: Spec[]): FloorLayout {
  const t = 0.2;
  const h = 3.0;
  const walls: WallSegment[] = [];
  const openings: Opening[] = [];
  const rooms: Room[] = [];
  const dimensions: Dimension[] = [];

  const mkWall = (x1: number, y1: number, x2: number, y2: number, exterior = false): WallSegment => {
    const w: WallSegment = {
      id: uid("wall"), floor,
      start: { x: +x1.toFixed(2), y: +y1.toFixed(2) },
      end: { x: +x2.toFixed(2), y: +y2.toFixed(2) },
      thickness: t, height: h, isExterior: exterior,
    };
    walls.push(w);
    return w;
  };

  // Exterior shell — identical on every floor so the stack aligns.
  const wN = mkWall(0, 0, widthM, 0, true);
  const wE = mkWall(widthM, 0, widthM, depthM, true);
  const wS = mkWall(widthM, depthM, 0, depthM, true);
  const wW = mkWall(0, depthM, 0, 0, true);

  const list = specs.length ? specs : [{ name: "Open Hall", type: "living" }];
  const N = list.length;
  // Aspect-aware grid: tiles the footprint with zero gaps.
  const colsGuess = Math.max(1, Math.min(4, Math.ceil(Math.sqrt(N * (widthM / Math.max(0.1, depthM))))));
  const cols = Math.min(N, colsGuess);
  const rows = Math.ceil(N / cols);
  const rowH = depthM / rows;
  const base = Math.floor(N / rows);
  const rem = N % rows;

  let idx = 0;
  for (let r = 0; r < rows; r++) {
    const inRow = base + (r < rem ? 1 : 0);
    if (inRow <= 0) continue;
    const y0 = r * rowH;
    const y1 = y0 + rowH;
    if (r > 0) mkWall(0, y0, widthM, y0);
    const cellW = widthM / inRow;
    for (let c = 0; c < inRow; c++) {
      const x0 = c * cellW;
      const x1 = x0 + cellW;
      if (c > 0) mkWall(x0, y0, x0, y1);
      const spec = list[idx++];
      const poly = [{ x: +x0.toFixed(2), y: +y0.toFixed(2) }, { x: +x1.toFixed(2), y: +y0.toFixed(2) }, { x: +x1.toFixed(2), y: +y1.toFixed(2) }, { x: +x0.toFixed(2), y: +y1.toFixed(2) }];
      const area = (x1 - x0) * (y1 - y0);
      rooms.push({
        id: uid("room"), floor, name: spec.name, type: spec.type, polygon: poly,
        labelPosition: { x: +((x0 + x1) / 2).toFixed(2), y: +((y0 + y1) / 2).toFixed(2) },
        areaSqm: +area.toFixed(2),
      });
    }
  }

  const wallLen = (w: WallSegment) => Math.hypot(w.end.x - w.start.x, w.end.y - w.start.y);
  const addOpening = (wall: WallSegment, kind: "door" | "window", offset: number, width: number) => {
    openings.push({
      id: uid("op"), floor, wallId: wall.id, kind,
      offset: +Math.max(0.2, offset).toFixed(2), width,
      height: kind === "door" ? 2.1 : 1.4,
      sillHeight: kind === "door" ? 0 : 0.9,
    });
  };
  addOpening(wN, "window", wallLen(wN) * 0.22, 1.5);
  addOpening(wN, "window", wallLen(wN) * 0.62, 1.5);
  addOpening(wE, "window", wallLen(wE) * 0.3, 1.2);
  addOpening(wW, "window", wallLen(wW) * 0.5, 1.5);
  addOpening(wS, "door", wallLen(wS) * 0.4, 1.0);
  addOpening(wS, "window", wallLen(wS) * 0.7, 1.2);
  // One interior door per interior wall so every room is reachable.
  const interior = walls.filter((w) => !w.isExterior);
  for (const w of interior) {
    const len = wallLen(w);
    if (len > 1.4) addOpening(w, "door", len / 2 - 0.45, 0.9);
  }

  dimensions.push({ id: uid("dim"), floor, label: `${widthM.toFixed(1)} m`, valueMeters: widthM, from: { x: 0, y: -0.6 }, to: { x: widthM, y: -0.6 } });
  dimensions.push({ id: uid("dim"), floor, label: `${depthM.toFixed(1)} m`, valueMeters: depthM, from: { x: -0.6, y: 0 }, to: { x: -0.6, y: depthM } });

  return { floor, walls, openings, rooms, dimensions, scalePxPerMeter: 40, widthM, depthM };
}

/** Generate an aligned multi-floor building directly from a room brief — no upload needed. */
export function generateFromBrief(brief: RoomBrief): BuildingGeometry {
  const floors = Math.max(1, Math.min(5, Math.round(brief.floors) || 1));
  let bedrooms = Math.max(0, Math.min(10, Math.round(brief.bedrooms) || 0));
  let bathrooms = Math.max(0, Math.min(6, Math.round(brief.bathrooms) || 0));
  let kitchens = Math.max(0, Math.min(2, Math.round(brief.kitchens) || 0));
  let living = Math.max(0, Math.min(3, Math.round(brief.livingRooms) || 0));
  const dining = Math.max(0, Math.min(2, Math.round(brief.diningRooms) || 0));
  let offices = Math.max(0, Math.min(3, Math.round(brief.offices) || 0));

  // Sensible defaults so a brief like "3 bedrooms" still yields a home.
  if (bedrooms + living + kitchens + dining + offices === 0) living = 1;
  if (kitchens === 0 && bedrooms + living > 0) kitchens = 1;
  if (living === 0 && bedrooms > 0) living = 1;
  if (bathrooms === 0 && bedrooms > 0) bathrooms = 1;

  const areaSqft = Math.max(300, Math.min(50000, brief.builtUpAreaSqft || (400 + bedrooms * 300 + living * 200 + kitchens * 120 + dining * 150 + offices * 120 + bathrooms * 60) * floors));
  const sqm = areaSqft / 10.764;
  const perFloorSqm = sqm / floors;
  const widthM = +Math.sqrt(perFloorSqm * 1.25).toFixed(2);
  const depthM = +(perFloorSqm / widthM).toFixed(2);

  let bedN = 1, bathN = 1, liveN = 1, kitN = 1, dinN = 1, offN = 1;
  const bedName = () => (bedN === 1 ? "Bedroom 1 — Master" : `Bedroom ${bedN}`);
  const bathName = () => (bathN === 1 ? "Bath 1" : `Bath ${bathN}`);
  const mkBed = (): Spec => ({ name: bedName(), type: "bedroom" });
  const mkBath = (): Spec => ({ name: bathName(), type: "bath" });

  const perFloor: Spec[][] = Array.from({ length: floors }, () => []);

  if (floors === 1) {
    for (let i = 0; i < living; i++) perFloor[0].push({ name: liveN === 1 ? "Living Room" : `Family Lounge ${liveN - 1}`, type: "living" }), liveN++;
    for (let i = 0; i < kitchens; i++) perFloor[0].push({ name: kitN === 1 ? "Kitchen" : `Kitchen ${kitN}`, type: "kitchen" }), kitN++;
    for (let i = 0; i < dining; i++) perFloor[0].push({ name: dinN === 1 ? "Dining" : `Dining ${dinN}`, type: "dining" }), dinN++;
    for (let i = 0; i < bedrooms; i++) perFloor[0].push(mkBed()), bedN++;
    for (let i = 0; i < bathrooms; i++) perFloor[0].push(mkBath()), bathN++;
    for (let i = 0; i < offices; i++) perFloor[0].push({ name: offN === 1 ? "Office" : `Study ${offN}`, type: "office" }), offN++;
  } else {
    // Ground floor: living + kitchen + dining + office + bath + staircase.
    perFloor[0].push({ name: "Living Room", type: "living" }); liveN++;
    living = Math.max(0, living - 1);
    if (kitchens > 0) { perFloor[0].push({ name: "Kitchen", type: "kitchen" }); kitN++; kitchens--; }
    if (dining > 0) { perFloor[0].push({ name: "Dining", type: "dining" }); dinN++; }
    const diningRest = Math.max(0, dining - 1);
    if (offices > 0) { perFloor[0].push({ name: "Office", type: "office" }); offN++; offices--; }
    if (bathrooms > 0) { perFloor[0].push({ name: "Bath 1 — Powder", type: "bath" }); bathN++; bathrooms--; }
    perFloor[0].push({ name: "Staircase", type: "circulation" });

    // Upper floors share the remainder evenly.
    const upper = floors - 1;
    const bedPer: number[] = Array(upper).fill(0);
    for (let i = 0; i < bedrooms; i++) bedPer[i % upper]++;
    const bathPer: number[] = Array(upper).fill(0);
    for (let i = 0; i < bathrooms; i++) bathPer[i % upper]++;
    const livePer: number[] = Array(upper).fill(0);
    for (let i = 0; i < living; i++) livePer[i % upper]++;
    const kitPer: number[] = Array(upper).fill(0);
    for (let i = 0; i < kitchens; i++) kitPer[i % upper]++;
    const offPer: number[] = Array(upper).fill(0);
    for (let i = 0; i < offices; i++) offPer[i % upper]++;

    for (let u = 0; u < upper; u++) {
      const arr = perFloor[u + 1];
      for (let i = 0; i < livePer[u]; i++) arr.push({ name: `Family Lounge${upper > 1 ? ` ${u + 1}` : ""}`, type: "living" });
      if (livePer[u] === 0 && bedPer[u] > 0 && u === 0) arr.push({ name: "Family Lounge", type: "living" });
      for (let i = 0; i < kitPer[u]; i++) arr.push({ name: `Kitchen ${kitN}`, type: "kitchen" }), kitN++;
      for (let i = 0; i < (u === 0 ? diningRest : 0); i++) arr.push({ name: `Dining ${dinN}`, type: "dining" }), dinN++;
      for (let i = 0; i < bedPer[u]; i++) arr.push(mkBed()), bedN++;
      for (let i = 0; i < bathPer[u]; i++) arr.push(mkBath()), bathN++;
      for (let i = 0; i < offPer[u]; i++) arr.push({ name: `Study ${offN}`, type: "office" }), offN++;
      arr.push({ name: "Landing", type: "circulation" });
      void bedN; void bathN;
    }
    void diningRest;
  }

  const built: FloorLayout[] = perFloor.map((specs, i) => layoutBriefFloor(widthM, depthM, i + 1, specs));

  return {
    floors: built,
    buildingWidthM: widthM,
    buildingDepthM: depthM,
    floorHeightM: 3.0,
    generatedAt: new Date().toISOString(),
    source: "archviz-brief-generator-v1 (describe → editable 3D, no upload)",
  };
}
