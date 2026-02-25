import { z } from "zod";
import { pgTable, text, timestamp, boolean, integer, jsonb, uuid } from "drizzle-orm/pg-core";

// Supabase-based Formskin schema
// Types for database tables (snake_case to match Supabase)

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  email: text("email"),
  firstName: text("first_name"),
  lastName: text("last_name"),
  profileImageUrl: text("profile_image_url"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const forms = pgTable("forms", {
  id: text("id").primaryKey(),
  userId: text("user_id"),
  originalUrl: text("original_url"),
  beautifiedUrl: text("beautified_url"),
  title: text("title"),
  description: text("description"),
  actionUrl: text("action_url"),
  totalQuestions: integer("total_questions"),
  theme: text("theme"),
  sections: jsonb("sections"),
  introPage: jsonb("intro_page"),
  isAnonymous: boolean("is_anonymous").default(false),
  isArchived: boolean("is_archived").default(false),
  requiresLogin: boolean("requires_login").default(false),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  externalFormId: text("external_form_id"), // Added for Google Forms
});

export const questions = pgTable("questions", {
  id: text("id").primaryKey(),
  formId: text("form_id").notNull(),
  title: text("title").notNull(),
  type: text("type").notNull(),
  options: jsonb("options"),
  required: boolean("required").default(false),
  order: integer("order_index").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  fieldName: text("field_name"),
  sectionId: text("section_id"),
  description: text("description"),
  gridColumns: jsonb("grid_columns"),
});

export const responses = pgTable("responses", {
  id: text("id").primaryKey(),
  formId: text("form_id").notNull(),
  questionId: text("question_id").notNull(),
  value: text("value"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const guestLinks = pgTable("guest_links", {
  id: text("id").primaryKey(),
  formId: text("form_id").notNull(),
  token: text("token").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  expiresAt: timestamp("expires_at").notNull(),
});

export const analyticsEvents = pgTable("analytics_events", {
  id: text("id").primaryKey(),
  formId: text("form_id").notNull(),
  sessionId: text("session_id").notNull(),
  eventType: text("event_type").notNull(),
  stepIndex: integer("step_index"),
  questionId: text("question_id"),
  metadata: jsonb("metadata"),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
});


export interface Form {
  id: string;
  user_id: string | null;
  original_url: string | null;
  beautified_url: string | null;
  title: string;
  description: string | null;
  action_url: string | null;
  total_questions: number | null;
  theme: string;
  sections: any | null;
  intro_page: any | null;
  is_anonymous: boolean;
  is_archived: boolean;
  requires_login: boolean;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
  introPage?: any; // camelCase alias for backward compat
  actionUrl?: string; // camelCase alias for backward compat
  external_form_id?: string | null; // Added for Google Forms compatibility
}

export interface Question {
  id: string;
  form_id: string;
  title: string;
  type: string;
  options: any | null;
  required: boolean;
  order: number;
  created_at: string;
  updated_at: string;
  field_name?: string | null;
  section_id?: string | null;
  description?: string | null;
  grid_columns?: any | null;

  // CamelCase aliases
  formId?: string;
  orderIndex?: number;
  fieldName?: string | null;
  sectionId?: string | null;
  text?: string;
  gridColumns?: any | null;
}

export interface Response {
  id: string;
  form_id: string;
  question_id: string;
  value: string | null;
  created_at: string;
}

export interface Payment {
  id: string;
  user_id: string;
  paddle_customer_id: string | null;
  paddle_subscription_id: string | null;
  is_premium: boolean;
  plan: string;
  seats: number;
  status: string;
  current_period_end: string | null;
  created_at: string;
  updated_at: string;
}

export interface DiscoverForm {
  id: string;
  original_url: string;
  title: string | null;
  description: string | null;
  ai_blurb: string | null;
  image_url: string | null;
  scraped_at: string;
  is_archived: boolean;
}

// Types for Replit Auth
export interface User {
  id: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  profileImageUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface UpsertUser {
  id?: string;
  email?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  profileImageUrl?: string | null;
}

// Guest link types
export interface GuestLink {
  id: string;
  formId: string;
  token: string;
  createdAt: Date;
  expiresAt: Date;
}

export type QuestionType = string;

export interface InsertGuestLink {
  formId: string;
  token: string;
  expiresAt: Date;
}

// Zod schemas for validation
export const parseFormRequestSchema = z.object({
  url: z.string()
    .min(1, "URL is required")
    .refine(
      (url) => {
        try {
          new URL(url);
          return true;
        } catch {
          return false;
        }
      },
      "Invalid URL format"
    ),
  clearCache: z.boolean().optional(),
});

export const submitFormRequestSchema = z.object({
  formId: z.string(),
  answers: z.record(z.string(), z.union([z.string(), z.array(z.string())])),
});

export const updateFormThemeRequestSchema = z.object({
  formId: z.string(),
  theme: z.string(),
});

export const insertFormSchema = z.object({
  originalUrl: z.string().url(),
  title: z.string().optional(),
  description: z.string().optional(),
  actionUrl: z.string().optional(),
  totalQuestions: z.number().optional(),
  theme: z.string().optional(),
  requiresLogin: z.boolean().optional(),
  sections: z.any().optional(),
  introPage: z.any().optional(),
});

export const insertQuestionSchema = z.object({
  formId: z.string(),
  title: z.string(),
  type: z.string(),
  options: z.any().optional(),
  required: z.boolean().optional(),
  orderIndex: z.number(),
  fieldName: z.string().nullable().optional(),
  sectionId: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  gridColumns: z.any().optional(),
});

export const insertResponseSchema = z.object({
  formId: z.string(),
  questionId: z.string(),
  value: z.string().nullable().optional(),
});

// Interface for sections
export interface FormSection {
  id: string;
  title: string;
  description?: string;
  goToSection?: string;
}

// Type aliases for insert operations
export type InsertForm = z.infer<typeof insertFormSchema>;
export type InsertQuestion = z.infer<typeof insertQuestionSchema>;
export type InsertResponse = z.infer<typeof insertResponseSchema>;

export interface AnalyticsEvent {
  id: string;
  formId: string;
  sessionId: string;
  eventType: string;
  stepIndex?: number;
  questionId?: string;
  metadata?: any;
  timestamp: string;
}

export interface InsertAnalyticsEvent {
  formId: string;
  sessionId: string;
  eventType: string;
  stepIndex?: number;
  questionId?: string;
  metadata?: any;
}
