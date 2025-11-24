import { z } from "zod";
import { pgTable, varchar, text, integer, boolean, timestamp, jsonb, index } from "drizzle-orm/pg-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { sql } from "drizzle-orm";

// Actual database schema (matches Neon PostgreSQL setup with Formskin extensions)
export const formsTable = pgTable("forms", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id"), // NULL for anonymous forms
  originalUrl: text("original_url"),
  beautifiedUrl: varchar("beautified_url", { length: 500 }).unique(),
  title: text("title").notNull(),
  description: text("description"),
  actionUrl: text("action_url"),
  totalQuestions: integer("total_questions"),
  theme: varchar("theme", { length: 50 }).default("indigo"),
  sections: jsonb("sections").$type<{ id: string; title?: string; description?: string; order: number; questionIds: string[] }[]>(),
  introPage: jsonb("intro_page").$type<{ enabled?: boolean; title?: string; description?: string; buttonText?: string }>(),
  isAnonymous: boolean("is_anonymous").default(false),
  isArchived: boolean("is_archived").default(false),
  requiresLogin: boolean("requires_login").default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  index("idx_user_id").on(table.userId),
  index("idx_created_at").on(table.createdAt),
  index("idx_is_archived").on(table.isArchived),
  index("idx_beautified_url").on(table.beautifiedUrl),
]);

export const questionsTable = pgTable("questions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  formId: varchar("form_id").notNull().references(() => formsTable.id, { onDelete: 'cascade' }),
  title: text("title").notNull(),
  type: varchar("type", { length: 50 }).notNull(),
  options: jsonb("options").$type<{ value: string; text: string }[]>(),
  required: boolean("required").default(false),
  orderIndex: integer("order_index").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  index("idx_form_id_questions").on(table.formId),
]);

export const responsesTable = pgTable("responses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  formId: varchar("form_id").notNull().references(() => formsTable.id, { onDelete: 'cascade' }),
  questionId: varchar("question_id").notNull().references(() => questionsTable.id, { onDelete: 'cascade' }),
  value: text("value"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  index("idx_form_id_responses").on(table.formId),
  index("idx_question_id_responses").on(table.questionId),
]);

export const paymentsTable = pgTable("payments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().unique(),
  paddleCustomerId: varchar("paddle_customer_id", { length: 100 }),
  paddleSubscriptionId: varchar("paddle_subscription_id", { length: 100 }),
  isPremium: boolean("is_premium").default(false),
  plan: varchar("plan", { length: 50 }).default("free"),
  seats: integer("seats").default(1),
  status: varchar("status", { length: 50 }).default("active"),
  currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  index("idx_user_id_payments").on(table.userId),
]);

export const discoverFormsTable = pgTable("discover_forms", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  originalUrl: text("original_url").notNull().unique(),
  title: varchar("title", { length: 500 }),
  description: text("description"),
  aiBlurb: text("ai_blurb"),
  imageUrl: text("image_url"),
  scrapedAt: timestamp("scraped_at", { withTimezone: true }).defaultNow(),
  isArchived: boolean("is_archived").default(false),
});

export const analyticsTable = pgTable("analytics", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  formId: varchar("form_id").references(() => formsTable.id, { onDelete: 'cascade' }),
  event: varchar("event", { length: 100 }).notNull(),
  userId: varchar("user_id"),
  anonymousId: varchar("anonymous_id"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  index("idx_analytics_form_id").on(table.formId),
  index("idx_analytics_created_at").on(table.createdAt),
]);

// Zod schemas for validation
export const formInsertSchema = createInsertSchema(formsTable).omit({ id: true, createdAt: true, updatedAt: true });
export const formSelectSchema = createSelectSchema(formsTable);
export const questionInsertSchema = createInsertSchema(questionsTable).omit({ id: true, createdAt: true, updatedAt: true });
export const responseInsertSchema = createInsertSchema(responsesTable).omit({ id: true, createdAt: true });

// Types
export type Form = typeof formsTable.$inferSelect;
export type InsertForm = z.infer<typeof formInsertSchema>;
export type Question = typeof questionsTable.$inferSelect;
export type InsertQuestion = z.infer<typeof questionInsertSchema>;
export type Response = typeof responsesTable.$inferSelect;
export type InsertResponse = z.infer<typeof responseInsertSchema>;
export type Payment = typeof paymentsTable.$inferSelect;
export type DiscoverForm = typeof discoverFormsTable.$inferSelect;

// Sections interface for form organization
export interface FormSection {
  id: string;
  title: string;
  description?: string;
}

// Legacy schemas for backward compatibility with routes.ts
export const forms = formsTable;
export const questions = questionsTable;
export const responses = responsesTable;

// Legacy Zod schemas for backward compatibility with routes.ts
export const parseFormRequestSchema = z.object({
  url: z.string().url(),
});

export const submitFormRequestSchema = z.object({
  formId: z.string(),
  answers: z.record(z.string(), z.union([z.string(), z.array(z.string())])),
});

export const updateFormThemeRequestSchema = z.object({
  formId: z.string(),
  theme: z.string(),
});

export const insertFormSchema = formInsertSchema;
export const insertQuestionSchema = questionInsertSchema;
