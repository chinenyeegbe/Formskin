import {
  users,
  forms,
  questions,
  responses,
  type User,
  type UpsertUser,
  type Form,
  type Question,
  type Response,
  type InsertForm,
  type InsertQuestion,
  type InsertResponse
} from "@shared/schema";
import { db } from "./db";
import { eq, desc } from "drizzle-orm";

export interface IStorage {
  // User operations (required for Replit Auth)
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  
  // Form operations
  createForm(form: InsertForm): Promise<Form>;
  getForm(id: string): Promise<Form | undefined>;
  getUserForms(userId: string): Promise<Form[]>;
  updateForm(id: string, form: Partial<Form>): Promise<Form | undefined>;
  updateFormTheme(id: string, theme: string): Promise<Form | undefined>;
  deleteForm(id: string): Promise<boolean>;
  
  // Question operations
  createQuestion(question: InsertQuestion): Promise<Question>;
  getQuestionsByFormId(formId: string): Promise<Question[]>;
  
  // Response operations
  createResponse(response: InsertResponse): Promise<Response>;
  getResponsesByFormId(formId: string): Promise<Response[]>;
}

export class DatabaseStorage implements IStorage {
  // User operations (required for Replit Auth)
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

  // Form operations
  async createForm(insertForm: InsertForm): Promise<Form> {
    const [form] = await db.insert(forms).values(insertForm).returning();
    return form;
  }

  async getForm(id: string): Promise<Form | undefined> {
    const [form] = await db.select().from(forms).where(eq(forms.id, id));
    return form;
  }

  async getUserForms(userId: string): Promise<Form[]> {
    return await db
      .select()
      .from(forms)
      .where(eq(forms.userId, userId))
      .orderBy(desc(forms.createdAt));
  }

  async updateForm(id: string, formData: Partial<Form>): Promise<Form | undefined> {
    const [form] = await db
      .update(forms)
      .set({ ...formData, updatedAt: new Date() })
      .where(eq(forms.id, id))
      .returning();
    return form;
  }

  async updateFormTheme(id: string, theme: string): Promise<Form | undefined> {
    const [form] = await db
      .update(forms)
      .set({ theme, updatedAt: new Date() })
      .where(eq(forms.id, id))
      .returning();
    return form;
  }

  async deleteForm(id: string): Promise<boolean> {
    const result = await db.delete(forms).where(eq(forms.id, id));
    return result.rowCount > 0;
  }

  // Question operations
  async createQuestion(insertQuestion: InsertQuestion): Promise<Question> {
    const [question] = await db.insert(questions).values(insertQuestion).returning();
    return question;
  }

  async getQuestionsByFormId(formId: string): Promise<Question[]> {
    return await db
      .select()
      .from(questions)
      .where(eq(questions.formId, formId))
      .orderBy(questions.order);
  }

  // Response operations
  async createResponse(insertResponse: InsertResponse): Promise<Response> {
    const [response] = await db.insert(responses).values(insertResponse).returning();
    return response;
  }

  async getResponsesByFormId(formId: string): Promise<Response[]> {
    return await db
      .select()
      .from(responses)
      .where(eq(responses.formId, formId))
      .orderBy(desc(responses.submittedAt));
  }
}

export const storage = new DatabaseStorage();