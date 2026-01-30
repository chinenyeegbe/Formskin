import { type Form, type Question, type Response, type InsertForm, type InsertQuestion, type InsertResponse, type User, type UpsertUser, type GuestLink, type InsertGuestLink, type Payment, type DiscoverForm, type AnalyticsEvent, type InsertAnalyticsEvent } from "@shared/schema";
import { randomUUID } from "crypto";
import { SupabaseStorage } from "./supabase-storage";

function log(message: string, source = "storage") {
  console.log(`[${source}] ${message}`);
}

const BASE62_CHARS = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const BASE62 = BigInt(62);
const ZERO = BigInt(0);

const encodeBase62 = (value: bigint): string => {
  if (value === ZERO) return "0";
  let result = "";
  let remaining = value;
  while (remaining > ZERO) {
    const mod = remaining % BASE62;
    result = BASE62_CHARS[Number(mod)] + result;
    remaining = remaining / BASE62;
  }
  return result;
};

const uuidToBase62 = (uuid: string): string | null => {
  const hex = uuid.replace(/-/g, "");
  if (!/^[0-9a-fA-F]+$/.test(hex)) return null;
  const numeric = BigInt(`0x${hex}`);
  return encodeBase62(numeric);
};

export interface IStorage {
  // User operations (IMPORTANT: mandatory for Replit Auth)
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;

  // Form operations
  createForm(form: InsertForm, customId?: string): Promise<Form>;
  getForm(id: string): Promise<Form | undefined>;
  getFormByGoogleId(googleId: string): Promise<Form | undefined>;
  getFormByBeautifiedUrl(beautifiedUrl: string): Promise<Form | undefined>;
  updateForm(id: string, form: Form): Promise<Form | undefined>;
  updateFormTheme(id: string, theme: string): Promise<Form | undefined>;

  // Question operations
  createQuestion(question: InsertQuestion): Promise<Question>;
  getQuestionsByFormId(formId: string): Promise<Question[]>;
  deleteQuestionsByFormId(formId: string): Promise<void>;

  // Response operations
  createResponse(response: InsertResponse): Promise<Response>;
  getResponsesByFormId(formId: string): Promise<Response[]>;

  // Guest link operations
  createGuestLink(guestLink: InsertGuestLink): Promise<GuestLink>;
  getGuestLink(token: string): Promise<GuestLink | undefined>;
  deleteExpiredGuestLinks(): Promise<void>;

  // Analytics operations
  createAnalyticsEvent(event: InsertAnalyticsEvent): Promise<AnalyticsEvent>;
  getAnalyticsEvents(formId: string): Promise<AnalyticsEvent[]>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private forms: Map<string, Form>;
  private questions: Map<string, Question>;
  private responses: Map<string, Response>;
  private guestLinks: Map<string, GuestLink>;
  private analyticsEvents: Map<string, AnalyticsEvent>;

  constructor() {
    this.users = new Map();
    this.forms = new Map();
    this.questions = new Map();
    this.responses = new Map();
    this.guestLinks = new Map();
    this.analyticsEvents = new Map();
  }

  // ... (existing methods omitted for brevity, assuming replace matches correctly)
  // Wait, I can't assume omitted methods are kept if I replace the class start. 
  // I should use multi_replace to target specific insertion points.
  // I'll return to 'User operations' to anchor, but better to target the class end.

  // Let's insert the interface methods first


  // User operations (IMPORTANT: mandatory for Replit Auth)
  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const existingUser = this.users.get(userData.id!);
    const normalizedStatus = (() => {
      const value = userData.subscriptionStatus ?? existingUser?.subscriptionStatus ?? null;
      if (value === 'active' || value === 'past_due' || value === 'canceled' || value === 'trialing') {
        return value;
      }
      return null;
    })();
    const user: User = {
      id: userData.id!,
      email: userData.email ?? null,
      firstName: userData.firstName ?? null,
      lastName: userData.lastName ?? null,
      profileImageUrl: userData.profileImageUrl ?? null,
      subscriptionTier: userData.subscriptionTier ?? existingUser?.subscriptionTier ?? 'free',
      subscriptionStatus: normalizedStatus,
      paddleCustomerId: userData.paddleCustomerId ?? existingUser?.paddleCustomerId ?? null,
      paddleSubscriptionId: userData.paddleSubscriptionId ?? existingUser?.paddleSubscriptionId ?? null,
      createdAt: existingUser?.createdAt ?? new Date(),
      updatedAt: new Date(),
    };
    this.users.set(user.id, user);
    return user;
  }

  async createForm(insertForm: InsertForm, customId?: string): Promise<Form> {
    const id = customId || randomUUID();
    const shortCode = uuidToBase62(id);
    const form: Form = {
      ...insertForm as any,
      original_url: (insertForm as any).originalUrl,
      beautified_url: shortCode ? `/f/${shortCode}` : null,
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

  async getFormByGoogleId(googleId: string): Promise<Form | undefined> {
    // Search for form where original_url or action_url contains the googleId
    return Array.from(this.forms.values()).find(form => 
      (form.original_url && form.original_url.includes(googleId)) ||
      (form.action_url && form.action_url.includes(googleId))
    );
  }

  async getFormByBeautifiedUrl(beautifiedUrl: string): Promise<Form | undefined> {
    return Array.from(this.forms.values()).find(form => form.beautified_url === beautifiedUrl);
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
    const id = randomUUID();
    // Support both 'title' and 'text' for backward compatibility
    const titleValue = insertQuestion.title || (insertQuestion as any).text || '';
    const sectionIdValue = insertQuestion.sectionId || (insertQuestion as any).section_id || undefined;
    const question: Question = {
      id,
      form_id: (insertQuestion as any).formId,
      title: titleValue,
      text: titleValue, // Also set text alias for frontend compatibility
      type: insertQuestion.type,
      options: insertQuestion.options,
      required: insertQuestion.required || false,
      order_index: (insertQuestion as any).orderIndex ?? (insertQuestion as any).order ?? 0,
      field_name: (insertQuestion as any).fieldName,
      fieldName: (insertQuestion as any).fieldName, // camelCase alias
      section_id: sectionIdValue,
      sectionId: sectionIdValue, // camelCase alias for frontend compatibility
      description: (insertQuestion as any).description,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    this.questions.set(id, question);
    return question;
  }

  async getQuestionsByFormId(formId: string): Promise<Question[]> {
    return Array.from(this.questions.values())
      .filter(question => question.form_id === formId)
      .sort((a, b) => a.order_index - b.order_index);
  }

  async deleteQuestionsByFormId(formId: string): Promise<void> {
    for (const [id, question] of Array.from(this.questions.entries())) {
      if (question.form_id === formId) {
        this.questions.delete(id);
      }
    }
  }

  async createResponse(insertResponse: InsertResponse): Promise<Response> {
    const id = randomUUID();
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

  // Guest link operations
  async createGuestLink(insertGuestLink: InsertGuestLink): Promise<GuestLink> {
    const id = randomUUID();
    const guestLink: GuestLink = {
      id,
      formId: insertGuestLink.formId,
      token: insertGuestLink.token,
      createdAt: new Date(),
      expiresAt: insertGuestLink.expiresAt,
    };
    this.guestLinks.set(guestLink.token, guestLink);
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

  async createAnalyticsEvent(insertEvent: InsertAnalyticsEvent): Promise<AnalyticsEvent> {
    const id = randomUUID();
    const event: AnalyticsEvent = {
      id,
      ...insertEvent,
      timestamp: new Date().toISOString()
    };
    this.analyticsEvents.set(id, event);
    return event;
  }

  async getAnalyticsEvents(formId: string): Promise<AnalyticsEvent[]> {
    return Array.from(this.analyticsEvents.values())
      .filter(e => e.formId === formId)
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
  }
}

// Use database storage only in production, memory storage in development
// Avoid importing db-storage (and thus db.ts) in development to prevent env errors
const isProd = process.env.NODE_ENV === 'production';
let _storageImpl: IStorage | null = null;

function getStorage(): IStorage {
  if (!_storageImpl) {
    if (process.env.VITE_SUPABASE_URL) {
      // Use direct import for Supabase storage
      try {
        _storageImpl = new SupabaseStorage();
      } catch (e) {
        // Fallback or re-throw
        console.error("Failed to load SupabaseStorage", e);
        throw e;
      }
    } else {
      _storageImpl = new MemStorage();
    }
  }
  if (!_storageImpl) throw new Error("Storage initialization failed");
  return _storageImpl;
}

export const storage = new Proxy({} as IStorage, {
  get(_target, prop) {
    return Reflect.get(getStorage(), prop);
  }
});

log(`Using ${isProd && process.env.DATABASE_URL ? 'Database' : 'Memory'} storage (lazy init)`, 'storage');
