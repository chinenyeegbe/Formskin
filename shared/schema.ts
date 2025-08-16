import { z } from "zod";

// Form metadata schema
export const formSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().optional(),
  actionUrl: z.string(), // Google Form submission endpoint
  totalQuestions: z.number(),
  theme: z.string().default("indigo"),
  status: z.enum(["preview", "deployed"]).default("preview"),
  customSlug: z.string().optional(), // Custom URL slug for sharing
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
});

// Form response schema
export const responseSchema = z.object({
  id: z.string(),
  formId: z.string(),
  answers: z.record(z.string(), z.union([z.string(), z.array(z.string())])),
  submittedAt: z.date().default(() => new Date()),
});

// Insert schemas
export const insertFormSchema = formSchema.omit({ id: true, createdAt: true });
export const insertQuestionSchema = questionSchema.omit({ id: true });
export const insertResponseSchema = responseSchema.omit({ id: true, submittedAt: true });

// Types
export type Form = z.infer<typeof formSchema>;
export type Question = z.infer<typeof questionSchema>;
export type QuestionOption = z.infer<typeof questionOptionSchema>;
export type Response = z.infer<typeof responseSchema>;
export type InsertForm = z.infer<typeof insertFormSchema>;
export type InsertQuestion = z.infer<typeof insertQuestionSchema>;
export type InsertResponse = z.infer<typeof insertResponseSchema>;
export type QuestionType = z.infer<typeof questionTypeSchema>;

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

export const deployFormRequestSchema = z.object({
  formId: z.string(),
  customSlug: z.string().optional(),
});

export const updateFormCustomizationSchema = z.object({
  theme: z.string(),
  introPage: z.object({
    enabled: z.boolean(),
    title: z.string().optional(),
    description: z.string().optional(),
    buttonText: z.string().default("Start Form"),
  }).optional(),
  customSlug: z.string().optional(),
});
