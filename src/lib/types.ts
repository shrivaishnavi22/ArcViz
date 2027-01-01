export type Vec2 = { x: number; y: number };

export type WallSegment = {
  id: string;
  floor: number;
  start: Vec2;
  end: Vec2;
  thickness: number;
  height: number;
  materialId?: string;
  color?: string;
  isExterior?: boolean;
};

export type Opening = {
  id: string;
  floor: number;
  wallId: string;
  kind: "door" | "window";
  /** distance along wall from start (meters) */
  offset: number;
  width: number;
  height: number;
  sillHeight: number;
};

export type Room = {
  id: string;
  floor: number;
  name: string;
  type: string;
  polygon: Vec2[];
  color?: string;
  labelPosition?: Vec2;
  areaSqm?: number;
};

export type Dimension = {
  id: string;
  floor: number;
  label: string;
  valueMeters: number;
  from: Vec2;
  to: Vec2;
};

export type FloorLayout = {
  floor: number;
  walls: WallSegment[];
  openings: Opening[];
  rooms: Room[];
  dimensions: Dimension[];
  scalePxPerMeter: number;
  widthM: number;
  depthM: number;
};

export type BuildingGeometry = {
  floors: FloorLayout[];
  buildingWidthM: number;
  buildingDepthM: number;
  floorHeightM: number;
  generatedAt: string;
  source: string;
};

export type FurnitureInstance = {
  id: string;
  assetId: string;
  name: string;
  category: string;
  floor: number;
  roomId?: string;
  position: { x: number; y: number; z: number };
  rotationY: number;
  scale: number;
  color: string;
  size: { w: number; h: number; d: number };
  price: number;
};

export type RoomMaterialOverride = {
  roomId: string;
  wallColor?: string;
  floorMaterial?: string;
  floorColor?: string;
  ceilingColor?: string;
};

export type DesignState = {
  geometry: BuildingGeometry | null;
  wallColor: string;
  floorMaterial: string;
  floorColor: string;
  ceilingColor: string;
  roomOverrides: RoomMaterialOverride[];
  furniture: FurnitureInstance[];
  lighting: {
    mode: "day" | "evening" | "night";
    brightness: number;
    shadows: boolean;
    ambientIntensity: number;
  };
  visibleFloors: number[];
  selectedObjectId?: string | null;
  updatedAt: string;
};

export type AIAction =
  | { type: "set_wall_color"; room: string; color: string }
  | { type: "set_floor_material"; room: string; material: string; color?: string }
  | { type: "set_lighting"; mode: "day" | "evening" | "night"; brightness?: number }
  | { type: "add_furniture"; asset: string; room: string; count?: number }
  | { type: "move_furniture"; furnitureName: string; dx?: number; dz?: number; toRoom?: string }
  | { type: "remove_furniture"; furnitureName: string }
  | { type: "set_style_preset"; preset: string }
  | { type: "set_visible_floors"; floors: number[] };

export type AIActionPlan = {
  summary: string;
  actions: AIAction[];
  warnings: string[];
  needsClarification?: string;
};

export const MATERIAL_CATALOG = [
  { id: "paint-warm-white", name: "Warm White Paint", category: "wall", pricePerUnit: 2.4, unit: "sqft", color: "#f2ede3", texture: "matte" },
  { id: "paint-sage", name: "Sage Green Paint", category: "wall", pricePerUnit: 2.8, unit: "sqft", color: "#9caf88", texture: "matte" },
  { id: "paint-charcoal", name: "Charcoal Paint", category: "wall", pricePerUnit: 3.1, unit: "sqft", color: "#3a3a3c", texture: "matte" },
  { id: "paint-terracotta", name: "Terracotta Paint", category: "wall", pricePerUnit: 2.9, unit: "sqft", color: "#c97b5a", texture: "matte" },
  { id: "paint-navy", name: "Navy Accent Paint", category: "wall", pricePerUnit: 3.2, unit: "sqft", color: "#2c3e63", texture: "matte" },
  { id: "floor-oak", name: "Oak Wood Flooring", category: "floor", pricePerUnit: 8.5, unit: "sqft", color: "#b98d5e", texture: "wood" },
  { id: "floor-walnut", name: "Walnut Wood Flooring", category: "floor", pricePerUnit: 11.2, unit: "sqft", color: "#6f4f33", texture: "wood" },
  { id: "floor-marble", name: "Carrara Marble", category: "floor", pricePerUnit: 18.5, unit: "sqft", color: "#e9e9e7", texture: "marble" },
  { id: "floor-tile", name: "Ceramic Tile", category: "floor", pricePerUnit: 5.4, unit: "sqft", color: "#cfd4d6", texture: "tile" },
  { id: "floor-concrete", name: "Polished Concrete", category: "floor", pricePerUnit: 4.2, unit: "sqft", color: "#9a9a9a", texture: "concrete" },
  { id: "ceiling-white", name: "White Ceiling", category: "ceiling", pricePerUnit: 1.8, unit: "sqft", color: "#f7f7f5", texture: "matte" },
  { id: "glass-clear", name: "Clear Glass", category: "glass", pricePerUnit: 12.0, unit: "sqft", color: "#bcd6e2", texture: "glass" },
  { id: "metal-brass", name: "Brushed Brass", category: "metal", pricePerUnit: 22.0, unit: "sqft", color: "#c9a227", texture: "metal" },
  { id: "wood-teak", name: "Teak Wood", category: "wood", pricePerUnit: 14.0, unit: "sqft", color: "#7a5230", texture: "wood" },
];

export const FURNITURE_CATALOG = [
  { id: "sofa-modern", name: "Modern Sofa", category: "living", size: { w: 2.2, h: 0.85, d: 0.95 }, price: 1299, color: "#4a5a6a" },
  { id: "sofa-lux", name: "Luxury Velvet Sofa", category: "living", size: { w: 2.4, h: 0.9, d: 1.0 }, price: 2199, color: "#6b4a5a" },
  { id: "dining-table", name: "Dining Table", category: "dining", size: { w: 1.8, h: 0.75, d: 0.95 }, price: 899, color: "#7a5230" },
  { id: "chair", name: "Dining Chair", category: "dining", size: { w: 0.5, h: 0.9, d: 0.5 }, price: 149, color: "#3d3d3d" },
  { id: "coffee-table", name: "Coffee Table", category: "living", size: { w: 1.2, h: 0.45, d: 0.6 }, price: 349, color: "#8a6f4d" },
  { id: "bed-king", name: "King Bed", category: "bedroom", size: { w: 1.9, h: 0.6, d: 2.1 }, price: 1599, color: "#5a4a6a" },
  { id: "bedside", name: "Bedside Table", category: "bedroom", size: { w: 0.5, h: 0.55, d: 0.4 }, price: 129, color: "#7a5230" },
  { id: "wardrobe", name: "Wardrobe", category: "bedroom", size: { w: 1.8, h: 2.1, d: 0.6 }, price: 1199, color: "#6f4f33" },
  { id: "tv-unit", name: "TV Unit", category: "living", size: { w: 1.8, h: 0.5, d: 0.45 }, price: 499, color: "#2b2b2e" },
  { id: "study-table", name: "Study Table", category: "office", size: { w: 1.4, h: 0.75, d: 0.7 }, price: 449, color: "#9a7b4f" },
  { id: "office-chair", name: "Office Chair", category: "office", size: { w: 0.65, h: 1.1, d: 0.65 }, price: 299, color: "#22252a" },
  { id: "kitchen-cabinet", name: "Kitchen Cabinet", category: "kitchen", size: { w: 2.4, h: 0.9, d: 0.65 }, price: 1899, color: "#d8d5cf" },
];

export function emptyDesignState(): DesignState {
  return {
    geometry: null,
    wallColor: "#ece7dc",
    floorMaterial: "floor-oak",
    floorColor: "#b98d5e",
    ceilingColor: "#f7f7f5",
    roomOverrides: [],
    furniture: [],
    lighting: { mode: "day", brightness: 1, shadows: true, ambientIntensity: 0.7 },
    visibleFloors: [1],
    selectedObjectId: null,
    updatedAt: new Date().toISOString(),
  };
}
