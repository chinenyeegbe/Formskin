import { db } from "./db";
import { forms, questions, responses, users, guestLinks, analyticsEvents } from "@shared/schema";
import { type Form, type Question, type Response, type InsertForm, type InsertQuestion, type InsertResponse, type User, type UpsertUser, type GuestLink, type InsertGuestLink, type AnalyticsEvent, type InsertAnalyticsEvent } from "@shared/schema";
import { eq, lt, desc, or, like } from "drizzle-orm";
import type { IStorage } from "./storage";

export class DbStorage implements IStorage {
  // User operations (IMPORTANT: mandatory for Replit Auth)
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    if (!userData.id) throw new Error("User ID is required for upsert");
    const existingUser = await this.getUser(userData.id);
    const isNewUser = !existingUser;
    const [user] = await db
      .insert(users)
      .values({
        id: userData.id,
        email: userData.email,
        firstName: userData.firstName,
        lastName: userData.lastName,
        profileImageUrl: userData.profileImageUrl,
      })
      .onConflictDoUpdate({
        target: users.id,
        set: {
          email: userData.email,
          firstName: userData.firstName,
          lastName: userData.lastName,
          profileImageUrl: userData.profileImageUrl,
          updatedAt: new Date(),
        },
      })
      .returning();

    if (isNewUser && userData.email) {
      import('./utils/email')
        .then(m => m.sendWelcomeEmail(userData.firstName || '', userData.email!))
        .catch(err => console.error('Error importing email utility:', err));
    }

    return user;
  }

  private mapToForm(dbForm: any): Form {
    return {
      ...dbForm,
      user_id: dbForm.userId,
      original_url: dbForm.originalUrl,
      beautified_url: dbForm.beautifiedUrl,
      action_url: dbForm.actionUrl,
      total_questions: dbForm.totalQuestions,
      requires_login: dbForm.requiresLogin,
      is_anonymous: dbForm.isAnonymous,
      is_archived: dbForm.isArchived,
      expires_at: dbForm.expiresAt ? dbForm.expiresAt.toISOString() : null,
      created_at: dbForm.createdAt.toISOString(),
      updated_at: dbForm.updatedAt.toISOString(),
      // Legacy compatibility
      introPage: dbForm.introPage,
      actionUrl: dbForm.actionUrl,
      external_form_id: dbForm.externalFormId,
    };
  }

  async createForm(insertForm: InsertForm, customId?: string): Promise<Form> {
    const id = customId || globalThis.crypto.randomUUID();
    // Shape and cast to satisfy Drizzle insert types
    const formData = {
      id,
      title: insertForm.title,
      description: insertForm.description ?? null,
      actionUrl: insertForm.actionUrl,
      totalQuestions: insertForm.totalQuestions,
      theme: insertForm.theme || "indigo",
      sections: insertForm.sections ?? null,
      requiresLogin: insertForm.requiresLogin || false,
      introPage: insertForm.introPage ?? null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    await db.insert(forms).values([formData as any]);

    // Return the created form
    const createdForm = await db.select().from(forms).where(eq(forms.id, id)).limit(1);
    return this.mapToForm(createdForm[0]);
  }

  async getForm(id: string): Promise<Form | undefined> {
    const result = await db.select().from(forms).where(eq(forms.id, id)).limit(1);
    if (!result[0]) return undefined;
    return this.mapToForm(result[0]);
  }

  async getFormByBeautifiedUrl(beautifiedUrl: string): Promise<Form | undefined> {
    const result = await db.select().from(forms).where(eq(forms.beautifiedUrl, beautifiedUrl)).limit(1);
    if (!result[0]) return undefined;
    return this.mapToForm(result[0]);
  }

  async getFormByGoogleId(googleId: string): Promise<Form | undefined> {
    const result = await db.select().from(forms)
      .where(
        or(
          eq(forms.externalFormId, googleId),
          like(forms.originalUrl, `%${googleId}%`)
        )
      )
      .limit(1);
    if (!result[0]) return undefined;
    return this.mapToForm(result[0]);
  }

  async updateForm(id: string, updatedForm: Form): Promise<Form | undefined> {
    await db.update(forms).set({
      title: updatedForm.title,
      description: updatedForm.description,
      theme: updatedForm.theme,
      actionUrl: updatedForm.action_url,
      totalQuestions: updatedForm.total_questions,
      sections: updatedForm.sections,
      introPage: updatedForm.intro_page,
      requiresLogin: updatedForm.requires_login,
      updatedAt: new Date(),
    }).where(eq(forms.id, id));

    return this.getForm(id);
  }

  async updateFormTheme(id: string, theme: string): Promise<Form | undefined> {
    await db.update(forms).set({ theme, updatedAt: new Date() }).where(eq(forms.id, id));
    return this.getForm(id);
  }

  async createQuestion(insertQuestion: InsertQuestion): Promise<Question> {
    const id = globalThis.crypto.randomUUID();
    // Shape and cast to satisfy Drizzle insert types
    const questionData = {
      id,
      formId: insertQuestion.formId,
      title: insertQuestion.title,
      description: insertQuestion.description ?? null,
      type: insertQuestion.type,
      required: insertQuestion.required || false,
      options: insertQuestion.options ?? null,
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
    const id = globalThis.crypto.randomUUID();
    // InsertResponse from shared/schema might be inferred differently, but here we expect single answer
    // based on usage in server/routes.ts and MemStorage implementation.

    const responseData = {
      id,
      formId: insertResponse.formId,
      questionId: insertResponse.questionId,
      value: insertResponse.value,
      createdAt: new Date()
    };

    await db.insert(responses).values([responseData]);

    // Return the created response
    const createdResponse = await db.select().from(responses).where(eq(responses.id, id)).limit(1);
    return createdResponse[0] as unknown as Response;
  }

  async getResponsesByFormId(formId: string): Promise<Response[]> {
    const result = await db.select().from(responses)
      .where(eq(responses.formId, formId))
      .orderBy(responses.createdAt);
    return result as unknown as Response[];
  }

  // Analytics operations
  async createAnalyticsEvent(insertEvent: InsertAnalyticsEvent): Promise<AnalyticsEvent> {
    const id = globalThis.crypto.randomUUID();
    const eventData = {
      id,
      formId: insertEvent.formId,
      sessionId: insertEvent.sessionId,
      eventType: insertEvent.eventType,
      stepIndex: insertEvent.stepIndex ?? null,
      questionId: insertEvent.questionId ?? null,
      metadata: insertEvent.metadata ?? null,
      timestamp: new Date(),
    };

    await db.insert(analyticsEvents).values([eventData]);

    // Return the created event
    const createdEvent = await db.select().from(analyticsEvents).where(eq(analyticsEvents.id, id)).limit(1);

    // Map date to string for AnalyticsEvent interface compliance if needed, but Drizzle usually returns Date objects
    // The interface expects string for timestamp, so we map it.
    const e = createdEvent[0];
    return {
      ...e,
      timestamp: e.timestamp.toISOString()
    } as unknown as AnalyticsEvent;
  }

  async getAnalyticsEvents(formId: string): Promise<AnalyticsEvent[]> {
    const result = await db.select().from(analyticsEvents)
      .where(eq(analyticsEvents.formId, formId))
      .orderBy(desc(analyticsEvents.timestamp));

    return result.map(e => ({
      ...e,
      timestamp: e.timestamp.toISOString()
    })) as unknown as AnalyticsEvent[];
  }

  // Guest link operations
  async createGuestLink(insertGuestLink: InsertGuestLink): Promise<GuestLink> {
    const id = globalThis.crypto.randomUUID();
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