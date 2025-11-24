import { z } from "zod";
import { pgTable, varchar, text, integer, boolean, timestamp, jsonb, serial, index, uuid } from "drizzle-orm/pg-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { sql } from "drizzle-orm";

// Actual database schema (matches your Neon setup)
export const formsTable = pgTable("forms", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  description: text("description"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  index("idx_created_at").on(table.createdAt),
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
  index("idx_form_id").on(table.formId),
]);

export const responsesTable = pgTable("responses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  formId: varchar("form_id").notNull().references(() => formsTable.id, { onDelete: 'cascade' }),
  questionId: varchar("question_id").notNull().references(() => questionsTable.id, { onDelete: 'cascade' }),
  value: text("value"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  index("idx_form_id").on(table.formId),
  index("idx_question_id").on(table.questionId),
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
