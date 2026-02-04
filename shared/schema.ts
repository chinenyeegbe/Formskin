import { z } from "zod";

// Supabase-based Formskin schema
// Types for database tables (snake_case to match Supabase)

export interface Form {
  id: string;
  // user_id: string | null; // Removed from DB schema, but might be needed for app logic compatibility
  original_url: string | null; // Mapped from original_form_url or structure
  beautified_url: string | null; // In structure
  title: string; // In structure
  description: string | null; // In structure
  action_url: string | null; // In structure
  total_questions: number | null; // In structure
  theme: string; // In structure
  sections: any | null; // In structure
  intro_page: any | null; // In structure
  is_anonymous: boolean; // App logic
  is_archived: boolean;
  requires_login: boolean; // In structure
  expires_at: string | null; // App logic
  is_watermark_removed: boolean; // App logic
  created_at: string;
  updated_at: string; // Mapped from last_seen_at
  introPage?: any; // camelCase alias for backward compat
  actionUrl?: string; // camelCase alias for backward compat
  
  // New fields from actual DB schema
  external_provider?: string;
  external_form_id?: string;
  discovered_via?: string;
  structure?: any;
  last_seen_at?: string;
}

export interface Question {
  id: string;
  form_id: string;
  title: string;
  type: string;
  options: any | null;
  required: boolean;
  order_index: number;
  created_at: string;
  updated_at: string;
  field_name?: string; // For Google Forms field mapping
  section_id?: string; // For grouping questions into sections
  description?: string; // Optional question description
  text?: string; // Alias for title for backward compatibility
  fieldName?: string; // camelCase alias for backward compat
  sectionId?: string; // camelCase alias for backward compat
  gridColumns?: { value: string; text: string }[]; // For Grid questions
  order?: number; // camelCase alias for backward compat
}

// QuestionType for form-parser and form-submitter compatibility
export type QuestionType =
  | 'short_answer'
  | 'paragraph'
  | 'multiple_choice'
  | 'checkboxes'
  | 'dropdown'
  | 'linear_scale'
  | 'rating'
  | 'date'
  | 'time'
  | 'datetime'
  | 'file_upload'
  | 'multiple_choice_grid'
  | 'checkbox_grid'
  | 'section_header'
  | string;

// ParsedQuestion for form-parser output (before storage)
export interface ParsedQuestion {
  text?: string;
  description?: string;
  type: QuestionType;
  required: boolean;
  options?: { value: string; text: string; goToSectionId?: string; entryId?: string }[];
  fieldName?: string;
  order?: number;
  sectionId?: string;
  gridColumns?: { value: string; text: string }[];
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
  subscriptionTier: 'free' | 'starter' | 'pro'; // Added
  subscriptionStatus: 'active' | 'past_due' | 'canceled' | 'trialing' | null; // Added
  paddleCustomerId: string | null; // Added
  paddleSubscriptionId: string | null; // Added
  createdAt: Date;
  updatedAt: Date;
}

export interface UpsertUser {
  id?: string;
  email?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  profileImageUrl?: string | null;
  subscriptionTier?: 'free' | 'starter' | 'pro';
  subscriptionStatus?: string;
  paddleCustomerId?: string | null;
  paddleSubscriptionId?: string | null;
}

// Guest link types
export interface GuestLink {
  id: string;
  formId: string;
  token: string;
  createdAt: Date;
  expiresAt: Date;
}

export interface InsertGuestLink {
  formId: string;
  token: string;
  expiresAt: Date;
}

// Zod schemas for validation
export interface WaitlistSignup {
  id: string;
  email: string;
  plan: string;
  created_at: string;
}

export const waitlistRequestSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  plan: z.string().min(1, "Plan is required"),
});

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
  title: z.string().optional(),
  text: z.string().optional(), // Alias for title
  type: z.string(),
  options: z.any().optional(),
  required: z.boolean().optional(),
  orderIndex: z.number().optional(),
  order: z.number().optional(), // Alias for orderIndex
  sectionId: z.string().nullable().optional(),
  fieldName: z.string().optional(),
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
  googleId?: string; // Original Google Section ID for mapping logic jumps
  title?: string;
  description?: string;
  order: number;
  questionIds?: string[];
}

// Type aliases for insert operations
export type InsertForm = z.infer<typeof insertFormSchema>;
export type InsertQuestion = z.infer<typeof insertQuestionSchema>;
export type InsertResponse = z.infer<typeof insertResponseSchema>;

export interface AnalyticsEvent {
  id: string;
  formId: string;
  sessionId: string;
  eventType: 'view_question' | 'submit' | 'drop_off' | 'page_view';
  stepIndex?: number;
  questionId?: string;
  timestamp: string;
  metadata?: any;
}



export type InsertAnalyticsEvent = Omit<AnalyticsEvent, 'id' | 'timestamp'>;

// Stub drizzle table exports for build compatibility
// These are only actually used when DATABASE_URL is set in production
// For Cloudflare deployments without a database, these stubs satisfy the bundler
export const forms = {} as any;
export const questions = {} as any;
export const responses = {} as any;
export const users = {} as any;
export const guestLinks = {} as any;
