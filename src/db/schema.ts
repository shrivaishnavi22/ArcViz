import {
  pgTable,
  uuid,
  text,
  integer,
  doublePrecision,
  timestamp,
  jsonb,
  varchar,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  name: varchar("name", { length: 255 }).notNull(),
  passwordHash: text("password_hash").notNull().default("demo"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const projects = pgTable("projects", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id"),
  name: varchar("name", { length: 255 }).notNull(),
  buildingType: varchar("building_type", { length: 100 }).notNull().default("residential"),
  floors: integer("floors").notNull().default(1),
  builtUpArea: doublePrecision("built_up_area").notNull().default(1200),
  estimatedBudget: doublePrecision("estimated_budget").notNull().default(50000),
  description: text("description").default(""),
  status: varchar("status", { length: 50 }).notNull().default("draft"),
  currentLayout: jsonb("current_layout"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const floorPlans = pgTable("floor_plans", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: uuid("project_id").notNull(),
  fileName: varchar("file_name", { length: 500 }).notNull(),
  fileUrl: text("file_url").notNull(),
  fileType: varchar("file_type", { length: 50 }).notNull().default("image/png"),
  fileSize: integer("file_size").notNull().default(0),
  width: integer("width").default(0),
  height: integer("height").default(0),
  status: varchar("status", { length: 50 }).notNull().default("uploaded"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const processingJobs = pgTable("processing_jobs", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: uuid("project_id").notNull(),
  floorPlanId: uuid("floor_plan_id").notNull(),
  status: varchar("status", { length: 50 }).notNull().default("queued"),
  result: jsonb("result"),
  error: text("error"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const generatedModels = pgTable("generated_models", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: uuid("project_id").notNull(),
  floorPlanId: uuid("floor_plan_id"),
  version: integer("version").notNull().default(1),
  geometry: jsonb("geometry").notNull(),
  stats: jsonb("stats"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const customizations = pgTable("customizations", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: uuid("project_id").notNull().unique(),
  state: jsonb("state").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const customizationVersions = pgTable("customization_versions", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: uuid("project_id").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  snapshot: jsonb("snapshot").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const projectVersions = pgTable("project_versions", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: uuid("project_id").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  snapshot: jsonb("snapshot").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const aiConversations = pgTable("ai_conversations", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: uuid("project_id").notNull(),
  title: varchar("title", { length: 255 }).notNull().default("Design chat"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const aiMessages = pgTable("ai_messages", {
  id: uuid("id").defaultRandom().primaryKey(),
  conversationId: uuid("conversation_id").notNull(),
  role: varchar("role", { length: 20 }).notNull(),
  content: text("content").notNull(),
  actionPlan: jsonb("action_plan"),
  status: varchar("status", { length: 50 }).notNull().default("done"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const aiActionPlans = pgTable("ai_action_plans", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: uuid("project_id").notNull(),
  messageId: uuid("message_id"),
  actions: jsonb("actions").notNull(),
  status: varchar("status", { length: 50 }).notNull().default("proposed"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const materials = pgTable("materials", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  category: varchar("category", { length: 100 }).notNull(),
  pricePerUnit: doublePrecision("price_per_unit").notNull().default(0),
  unit: varchar("unit", { length: 30 }).notNull().default("sqft"),
  color: varchar("color", { length: 30 }).notNull().default("#e8e2d9"),
  texture: varchar("texture", { length: 100 }).notNull().default("matte"),
  description: text("description").default(""),
});

export const furnitureAssets = pgTable("furniture_assets", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  category: varchar("category", { length: 100 }).notNull(),
  dimensions: jsonb("dimensions").notNull(),
  price: doublePrecision("price").notNull().default(0),
  color: varchar("color", { length: 30 }).notNull().default("#8a6f4d"),
  modelType: varchar("model_type", { length: 100 }).notNull().default("box"),
});

export const budgetEstimates = pgTable("budget_estimates", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: uuid("project_id").notNull(),
  inputs: jsonb("inputs").notNull(),
  breakdown: jsonb("breakdown").notNull(),
  total: doublePrecision("total").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const sharedProjects = pgTable("shared_projects", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: uuid("project_id").notNull(),
  shareToken: varchar("share_token", { length: 100 }).notNull().unique(),
  permissions: varchar("permissions", { length: 30 }).notNull().default("view"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type ProjectRow = typeof projects.$inferSelect;
export type NewProject = typeof projects.$inferInsert;
