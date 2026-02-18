import { db } from "./db";
import { forms, questions, responses, users, guestLinks } from "@shared/schema";
import { type Form, type Question, type Response, type InsertForm, type InsertQuestion, type InsertResponse, type User, type UpsertUser, type GuestLink, type InsertGuestLink } from "@shared/schema";
import { eq, lt } from "drizzle-orm";
import { randomUUID } from "crypto";
import type { IStorage } from "./storage";

export class DbStorage implements IStorage {
  // User operations (IMPORTANT: mandatory for Replit Auth)
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async createForm(insertForm: InsertForm, customId?: string): Promise<Form> {
    const id = customId || randomUUID();
    // Shape and cast to satisfy Drizzle insert types
    const formData = {
      id,
      title: insertForm.title,
      description: insertForm.description ?? null,
      actionUrl: insertForm.actionUrl,
      totalQuestions: insertForm.totalQuestions,
      theme: insertForm.theme || "indigo",
      sections: (insertForm.sections as any) ?? null,
      requiresLogin: insertForm.requiresLogin || false,
      introPage: (insertForm.introPage as any) ?? null,
      createdAt: new Date(),
    } as any;

    await db.insert(forms).values([formData as any]);
    
    // Return the created form
    const createdForm = await db.select().from(forms).where(eq(forms.id, id)).limit(1);
    return createdForm[0] as unknown as Form;
  }

  async getForm(id: string): Promise<Form | undefined> {
    const result = await db.select().from(forms).where(eq(forms.id, id)).limit(1);
    return result[0] as Form | undefined;
  }

  async updateForm(id: string, updatedForm: Form): Promise<Form | undefined> {
    await db.update(forms).set({
      title: updatedForm.title,
      description: updatedForm.description,
      theme: updatedForm.theme,
      actionUrl: updatedForm.actionUrl,
      totalQuestions: updatedForm.totalQuestions,
      sections: updatedForm.sections,
      introPage: updatedForm.introPage,
      requiresLogin: updatedForm.requiresLogin
    }).where(eq(forms.id, id));

    return this.getForm(id);
  }

  async updateFormTheme(id: string, theme: string): Promise<Form | undefined> {
    await db.update(forms).set({ theme }).where(eq(forms.id, id));
    return this.getForm(id);
  }

  async createQuestion(insertQuestion: InsertQuestion): Promise<Question> {
    const id = randomUUID();
    // Shape and cast to satisfy Drizzle insert types
    const questionData = {
      id,
      formId: insertQuestion.formId,
      title: insertQuestion.title,
      description: insertQuestion.description ?? null,
      type: (insertQuestion.type as any),
      required: insertQuestion.required || false,
      options: (insertQuestion.options as any) ?? null,
      fieldName: insertQuestion.fieldName,
      order: insertQuestion.orderIndex,
      sectionId: insertQuestion.sectionId ?? null,
    } as any;

    await db.insert(questions).values([questionData as any]);
    
    // Return the created question
    const createdQuestion = await db.select().from(questions).where(eq(questions.id, id)).limit(1);
    return createdQuestion[0] as unknown as Question;
  }

  async getQuestionsByFormId(formId: string): Promise<Question[]> {
    const result = await db.select().from(questions)
      .where(eq(questions.formId, formId))
      .orderBy(questions.order);
    return result as unknown as Question[];
  }

  async deleteQuestionsByFormId(formId: string): Promise<void> {
    await db.delete(questions).where(eq(questions.formId, formId));
  }

  async createResponse(insertResponse: InsertResponse): Promise<Response> {
    const id = randomUUID();
    // Normalize answers to Record<string, string | string[]>
    const normalizedAnswers: Record<string, string | string[]> = {};
    const rawAnswers = insertResponse.answers as Record<string, unknown>;
    for (const [key, value] of Object.entries(rawAnswers || {})) {
      if (Array.isArray(value)) {
        normalizedAnswers[key] = value.map((v) => String(v));
      } else if (value !== undefined && value !== null) {
        normalizedAnswers[key] = String(value);
      }
    }

    const responseData = {
      formId: insertResponse.formId,
      answers: normalizedAnswers,
      id,
      submittedAt: new Date()
    };

    await db.insert(responses).values([responseData]);
    
    // Return the created response
    const createdResponse = await db.select().from(responses).where(eq(responses.id, id)).limit(1);
    return createdResponse[0] as unknown as Response;
  }

  async getResponsesByFormId(formId: string): Promise<Response[]> {
    const result = await db.select().from(responses)
      .where(eq(responses.formId, formId))
      .orderBy(responses.submittedAt);
    return result as unknown as Response[];
  }

  // Guest link operations
  async createGuestLink(insertGuestLink: InsertGuestLink): Promise<GuestLink> {
    const id = randomUUID();
    const guestLinkData = {
      ...insertGuestLink,
      id,
      createdAt: new Date(),
    };

    await db.insert(guestLinks).values([guestLinkData]);
    
    // Return the created guest link
    const createdLink = await db.select().from(guestLinks).where(eq(guestLinks.id, id)).limit(1);
    return createdLink[0] as GuestLink;
  }

  async getGuestLink(token: string): Promise<GuestLink | undefined> {
    const result = await db.select().from(guestLinks)
      .where(eq(guestLinks.token, token))
      .limit(1);
    
    const link = result[0] as GuestLink | undefined;
    if (!link) return undefined;
    
    // Check if expired
    if (link.expiresAt < new Date()) {
      await db.delete(guestLinks).where(eq(guestLinks.token, token));
      return undefined;
    }
    
    return link;
  }

  async deleteExpiredGuestLinks(): Promise<void> {
    await db.delete(guestLinks).where(lt(guestLinks.expiresAt, new Date()));
  }
}