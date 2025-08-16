import { sql } from 'drizzle-orm';
import {
  index,
  jsonb,
  pgTable,
  timestamp,
  varchar,
  text,
  boolean,
  integer,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Session storage table for authentication
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User storage table for authentication
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Forms table - user's transformed Google Forms
export const forms = pgTable("forms", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  title: varchar("title").notNull(),
  description: text("description"),
  actionUrl: text("action_url").notNull(), // Google Form submission endpoint
  totalQuestions: integer("total_questions").notNull(),
  theme: varchar("theme").default("indigo").notNull(),
  introPageEnabled: boolean("intro_page_enabled").default(false),
  introPageTitle: varchar("intro_page_title"),
  introPageDescription: text("intro_page_description"),
  introPageButtonText: varchar("intro_page_button_text").default("Start Form"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Questions table - parsed from Google Forms
export const questions = pgTable("questions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  formId: varchar("form_id").references(() => forms.id, { onDelete: "cascade" }).notNull(),
  text: text("text").notNull(),
  description: text("description"),
  type: varchar("type").notNull(),
  required: boolean("required").default(false),
  options: jsonb("options"), // Array of { value, text } objects
  fieldName: varchar("field_name").notNull(), // Google Form entry name (e.g., "entry.123456")
  order: integer("order").notNull(),
});

// Responses table - form submissions
export const responses = pgTable("responses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  formId: varchar("form_id").references(() => forms.id, { onDelete: "cascade" }).notNull(),
  answers: jsonb("answers").notNull(), // Record of field names to answers
  submittedAt: timestamp("submitted_at").defaultNow(),
});

// Zod schemas for validation
export const insertUserSchema = createInsertSchema(users).omit({ id: true, createdAt: true, updatedAt: true });
export const insertFormSchema = createInsertSchema(forms).omit({ id: true, createdAt: true, updatedAt: true });
export const insertQuestionSchema = createInsertSchema(questions).omit({ id: true });
export const insertResponseSchema = createInsertSchema(responses).omit({ id: true, submittedAt: true });

// Question types supported by Google Forms
export const questionTypeSchema = z.enum([
  "short_answer",
  "paragraph",
  "multiple_choice",
  "checkboxes",
  "dropdown",
  "linear_scale",
  "rating",
  "multiple_choice_grid",
  "checkbox_grid",
  "file_upload",
  "date",
  "time",
  "datetime"
]);

// Question option for multiple choice, checkboxes, dropdown
export const questionOptionSchema = z.object({
  value: z.string(),
  text: z.string(),
});

// API request/response schemas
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

// Database types
export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;
export type Form = typeof forms.$inferSelect;
export type Question = typeof questions.$inferSelect;
export type Response = typeof responses.$inferSelect;
export type InsertForm = z.infer<typeof insertFormSchema>;
export type InsertQuestion = z.infer<typeof insertQuestionSchema>;
export type InsertResponse = z.infer<typeof insertResponseSchema>;
export type QuestionType = z.infer<typeof questionTypeSchema>;
export type QuestionOption = z.infer<typeof questionOptionSchema>;