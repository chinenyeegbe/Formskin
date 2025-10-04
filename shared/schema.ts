import { z } from "zod";
import { pgTable, varchar, text, integer, boolean, timestamp, jsonb, serial, index } from "drizzle-orm/pg-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { sql } from "drizzle-orm";

// Session storage table for Replit Auth
// (IMPORTANT) This table is mandatory for Replit Auth, don't drop it.
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User storage table for Replit Auth
// (IMPORTANT) This table is mandatory for Replit Auth, don't drop it.
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;

// Drizzle table definitions - designed to match legacy types
export const forms = pgTable("forms", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: varchar("title", { length: 500 }).notNull(),
  description: text("description"),
  actionUrl: text("action_url").notNull(),
  totalQuestions: integer("total_questions").notNull(),
  theme: varchar("theme", { length: 50 }).notNull().default("indigo"),
  sections: jsonb("sections").$type<{ id: string; title?: string; description?: string; order: number; questionIds: string[] }[]>(),
  requiresLogin: boolean("requires_login").notNull().default(false),
  introPage: jsonb("intro_page").$type<{ enabled?: boolean; title?: string; description?: string; buttonText?: string }>(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const questions = pgTable("questions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  formId: varchar("form_id", { length: 36 }).notNull().references(() => forms.id, { onDelete: 'cascade' }),
  text: text("text").notNull(),
  description: text("description"),
  type: varchar("type", { length: 50 }).notNull().$type<"short_answer" | "paragraph" | "multiple_choice" | "checkboxes" | "dropdown" | "linear_scale" | "rating" | "multiple_choice_grid" | "checkbox_grid" | "file_upload" | "date" | "time" | "datetime">(),
  required: boolean("required").notNull().default(false),
  options: jsonb("options").$type<{ value: string; text: string }[]>(),
  fieldName: varchar("field_name", { length: 100 }).notNull(),
  order: integer("order").notNull(),
  sectionId: varchar("section_id", { length: 36 }),
});

export const responses = pgTable("responses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  formId: varchar("form_id", { length: 36 }).notNull().references(() => forms.id, { onDelete: 'cascade' }),
  answers: jsonb("answers").notNull().$type<Record<string, string | string[]>>(),
  submittedAt: timestamp("submitted_at").notNull().defaultNow(),
});

// Guest links table for shareable form access with 24-hour expiry
export const guestLinks = pgTable("guest_links", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  formId: varchar("form_id", { length: 36 }).notNull().references(() => forms.id, { onDelete: 'cascade' }),
  token: varchar("token", { length: 100 }).notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  expiresAt: timestamp("expires_at").notNull(),
});

// Form section schema for section-based navigation
export const formSectionSchema = z.object({
  id: z.string(),
  title: z.string().optional(),
  description: z.string().optional(),
  order: z.number(),
  questionIds: z.array(z.string()),
});

// Form metadata schema
export const formSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().optional(),
  actionUrl: z.string(), // Google Form submission endpoint
  totalQuestions: z.number(),
  theme: z.string().default("indigo"),
  sections: z.array(formSectionSchema).optional(), // Support for form sections
  requiresLogin: z.boolean().default(false), // Track if form requires Google login
  introPage: z.object({
    enabled: z.boolean().default(false),
    title: z.string().optional(),
    description: z.string().optional(),
    buttonText: z.string().default("Start Form"),
  }).optional(),
  createdAt: z.date().default(() => new Date()),
});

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

// Individual question schema
export const questionSchema = z.object({
  id: z.string(),
  formId: z.string(),
  text: z.string(),
  description: z.string().optional(),
  type: questionTypeSchema,
  required: z.boolean().default(false),
  options: z.array(questionOptionSchema).optional(),
  fieldName: z.string(), // Google Form entry name (e.g., "entry.123456")
  order: z.number(),
  sectionId: z.string().optional(), // Reference to the section this question belongs to
});

// Form response schema
export const responseSchema = z.object({
  id: z.string(),
  formId: z.string(),
  answers: z.record(z.string(), z.union([z.string(), z.array(z.string())])),
  submittedAt: z.date().default(() => new Date()),
});

// Drizzle-generated schemas
export const insertFormSchema = createInsertSchema(forms).omit({ id: true, createdAt: true });
export const selectFormSchema = createSelectSchema(forms);
export const insertQuestionSchema = createInsertSchema(questions).omit({ id: true });
export const selectQuestionSchema = createSelectSchema(questions);
export const insertResponseSchema = createInsertSchema(responses).omit({ id: true, submittedAt: true });
export const selectResponseSchema = createSelectSchema(responses);
export const insertGuestLinkSchema = createInsertSchema(guestLinks).omit({ id: true, createdAt: true });
export const selectGuestLinkSchema = createSelectSchema(guestLinks);

// Types - use the legacy Zod types for compatibility
export type Form = z.infer<typeof formSchema>;
export type FormSection = z.infer<typeof formSectionSchema>;
export type Question = z.infer<typeof questionSchema>;
export type QuestionOption = z.infer<typeof questionOptionSchema>;
export type Response = z.infer<typeof responseSchema>;
export type InsertForm = z.infer<typeof insertFormSchema>;
export type InsertQuestion = z.infer<typeof insertQuestionSchema>;
export type InsertResponse = z.infer<typeof insertResponseSchema>;
export type QuestionType = z.infer<typeof questionTypeSchema>;
export type GuestLink = typeof guestLinks.$inferSelect;
export type InsertGuestLink = z.infer<typeof insertGuestLinkSchema>;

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
