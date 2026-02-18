import { type Form, type Question, type Response, type InsertForm, type InsertQuestion, type InsertResponse, type User, type UpsertUser, type GuestLink, type InsertGuestLink, type Payment, type DiscoverForm, type AnalyticsEvent, type InsertAnalyticsEvent } from "@shared/schema";
import { log } from "./utils/log";

export interface IStorage {
  // User operations (IMPORTANT: mandatory for Replit Auth)
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  
  // Form operations
  createForm(form: InsertForm, customId?: string): Promise<Form>;
  getForm(id: string): Promise<Form | undefined>;
  getFormByBeautifiedUrl(beautifiedUrl: string): Promise<Form | undefined>;
  getFormByGoogleId(googleId: string): Promise<Form | undefined>;
  updateForm(id: string, form: Form): Promise<Form | undefined>;
  updateFormTheme(id: string, theme: string): Promise<Form | undefined>;
  
  // Question operations
  createQuestion(question: InsertQuestion): Promise<Question>;
  getQuestionsByFormId(formId: string): Promise<Question[]>;
  deleteQuestionsByFormId(formId: string): Promise<void>;
  
  // Response operations
  createResponse(response: InsertResponse): Promise<Response>;
  getResponsesByFormId(formId: string): Promise<Response[]>;

  // Analytics operations
  createAnalyticsEvent(event: InsertAnalyticsEvent): Promise<AnalyticsEvent>;
  getAnalyticsEvents(formId: string): Promise<AnalyticsEvent[]>;
  
  // Guest link operations
  createGuestLink(guestLink: InsertGuestLink): Promise<GuestLink>;
  getGuestLink(token: string): Promise<GuestLink | undefined>;
  deleteExpiredGuestLinks(): Promise<void>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private forms: Map<string, Form>;
  private questions: Map<string, Question>;
  private responses: Map<string, Response>;
  private analyticsEvents: Map<string, AnalyticsEvent>;
  private guestLinks: Map<string, GuestLink>;

  constructor() {
    this.users = new Map();
    this.forms = new Map();
    this.questions = new Map();
    this.responses = new Map();
    this.analyticsEvents = new Map();
    this.guestLinks = new Map();
  }

  // User operations (IMPORTANT: mandatory for Replit Auth)
  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const existingUser = this.users.get(userData.id!);
    const user: User = {
      id: userData.id!,
      email: userData.email ?? null,
      firstName: userData.firstName ?? null,
      lastName: userData.lastName ?? null,
      profileImageUrl: userData.profileImageUrl ?? null,
      createdAt: existingUser?.createdAt ?? new Date(),
      updatedAt: new Date(),
    };
    this.users.set(user.id, user);
    return user;
  }

  async createForm(insertForm: InsertForm, customId?: string): Promise<Form> {
    const id = customId || globalThis.crypto.randomUUID();
    const form: Form = { 
      ...insertForm as any,
      original_url: (insertForm as any).originalUrl,
      beautified_url: null,
      action_url: (insertForm as any).actionUrl,
      total_questions: (insertForm as any).totalQuestions,
      intro_page: (insertForm as any).introPage,
      is_anonymous: false,
      is_archived: false,
      requires_login: (insertForm as any).requiresLogin || false,
      id,
      user_id: null,
      title: (insertForm as any).title || "Untitled Form",
      description: (insertForm as any).description,
      theme: (insertForm as any).theme || "indigo",
      sections: (insertForm as any).sections,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    this.forms.set(id, form);
    return form;
  }

  async getForm(id: string): Promise<Form | undefined> {
    return this.forms.get(id);
  }

  async getFormByBeautifiedUrl(beautifiedUrl: string): Promise<Form | undefined> {
    return Array.from(this.forms.values()).find(form => form.beautified_url === beautifiedUrl);
  }

  async getFormByGoogleId(googleId: string): Promise<Form | undefined> {
    // In memory implementation, check if original_url contains the ID or if we have an external_form_id field
    return Array.from(this.forms.values()).find(form => 
      form.external_form_id === googleId || 
      (form.original_url && form.original_url.includes(googleId))
    );
  }

  async updateForm(id: string, updatedForm: Form): Promise<Form | undefined> {
    if (!this.forms.has(id)) return undefined;
    
    this.forms.set(id, updatedForm);
    return updatedForm;
  }

  async updateFormTheme(id: string, theme: string): Promise<Form | undefined> {
    const form = this.forms.get(id);
    if (!form) return undefined;
    
    const updatedForm = { ...form, theme };
    this.forms.set(id, updatedForm);
    return updatedForm;
  }

  async createQuestion(insertQuestion: InsertQuestion): Promise<Question> {
    const id = globalThis.crypto.randomUUID();
    const question: Question = { 
      id,
      form_id: (insertQuestion as any).formId,
      title: insertQuestion.title,
      type: insertQuestion.type,
      options: insertQuestion.options,
      required: insertQuestion.required || false,
      order: (insertQuestion as any).orderIndex ?? (insertQuestion as any).order ?? 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      field_name: (insertQuestion as any).fieldName,
      section_id: (insertQuestion as any).sectionId,
      description: (insertQuestion as any).description
    };
    this.questions.set(id, question);
    return question;
  }

  async getQuestionsByFormId(formId: string): Promise<Question[]> {
    return Array.from(this.questions.values())
      .filter(question => question.form_id === formId)
      .sort((a, b) => a.order - b.order);
  }

  async deleteQuestionsByFormId(formId: string): Promise<void> {
    for (const [id, question] of Array.from(this.questions.entries())) {
      if (question.formId === formId) {
        this.questions.delete(id);
      }
    }
  }

  async createResponse(insertResponse: InsertResponse): Promise<Response> {
    const id = globalThis.crypto.randomUUID();
    const response: Response = { 
      id,
      form_id: (insertResponse as any).formId,
      question_id: (insertResponse as any).questionId,
      value: (insertResponse as any).value,
      created_at: new Date().toISOString()
    };
    this.responses.set(id, response);
    return response;
  }

  async getResponsesByFormId(formId: string): Promise<Response[]> {
    return Array.from(this.responses.values())
      .filter(response => response.form_id === formId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  // Analytics operations
  async createAnalyticsEvent(insertEvent: InsertAnalyticsEvent): Promise<AnalyticsEvent> {
    const id = globalThis.crypto.randomUUID();
    const event: AnalyticsEvent = {
      id,
      formId: insertEvent.formId,
      sessionId: insertEvent.sessionId,
      eventType: insertEvent.eventType,
      stepIndex: insertEvent.stepIndex,
      questionId: insertEvent.questionId,
      metadata: insertEvent.metadata,
      timestamp: new Date().toISOString()
    };
    this.analyticsEvents.set(id, event);
    return event;
  }

  async getAnalyticsEvents(formId: string): Promise<AnalyticsEvent[]> {
    return Array.from(this.analyticsEvents.values())
      .filter(event => event.formId === formId)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  // Guest link operations
  async createGuestLink(insertGuestLink: InsertGuestLink): Promise<GuestLink> {
    const id = globalThis.crypto.randomUUID();
    const token = globalThis.crypto.randomUUID();
    const guestLink: GuestLink = {
      id,
      formId: insertGuestLink.formId,
      token,
      createdAt: new Date(),
      expiresAt: insertGuestLink.expiresAt,
    };
    this.guestLinks.set(token, guestLink);
    return guestLink;
  }

  async getGuestLink(token: string): Promise<GuestLink | undefined> {
    const link = this.guestLinks.get(token);
    if (!link) return undefined;
    
    // Check if expired
    if (link.expiresAt < new Date()) {
      this.guestLinks.delete(token);
      return undefined;
    }
    
    return link;
  }

  async deleteExpiredGuestLinks(): Promise<void> {
    const now = new Date();
    this.guestLinks.forEach((link, token) => {
      if (link.expiresAt < now) {
        this.guestLinks.delete(token);
      }
    });
  }
}

// Initialize storage
let storage: IStorage;
const isProd = process.env.NODE_ENV === 'production' || process.env.NODE_ENV === 'staging';

// Use Supabase Storage for Cloudflare Workers (or if configured)
if (process.env.VITE_SUPABASE_URL) {
  console.log(`[storage] Using Supabase storage`);
  const { SupabaseStorage } = await import("./supabase-storage");
  storage = new SupabaseStorage();
} 
// In Replit/local dev, we might not have DATABASE_URL set
// If so, fall back to MemStorage
else if (isProd && process.env.DATABASE_URL) {
  // Use dynamic import to avoid loading db-storage (and db.ts) if not needed
  // This prevents crash on startup if DATABASE_URL is missing
  console.log(`[storage] Using Database storage`);
  // Note: This might cause build issues on Cloudflare Workers due to 'pg' dependency
  // even if not executed at runtime, because esbuild sees the import.
  // For now, we keep it but it might need to be removed for Worker builds.
  // const { DbStorage } = await import("./db-storage");
  // storage = new DbStorage();
  console.warn("DbStorage (Postgres) is disabled for Cloudflare Worker compatibility. Using MemStorage instead.");
  storage = new MemStorage();
} else {
  console.log(`[storage] Using Memory storage`);
  storage = new MemStorage();
}

export async function initializeStorage() {
  if (storage instanceof MemStorage && process.env.VITE_SUPABASE_URL) {
    console.log(`[storage] Upgrading to Supabase storage`);
    const { SupabaseStorage } = await import("./supabase-storage");
    storage = new SupabaseStorage();
  }
}

export { storage };
