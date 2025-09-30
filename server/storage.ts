import { type Form, type Question, type Response, type InsertForm, type InsertQuestion, type InsertResponse } from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  // Form operations
  createForm(form: InsertForm): Promise<Form>;
  getForm(id: string): Promise<Form | undefined>;
  updateForm(id: string, form: Form): Promise<Form | undefined>;
  updateFormTheme(id: string, theme: string): Promise<Form | undefined>;
  
  // Question operations
  createQuestion(question: InsertQuestion): Promise<Question>;
  getQuestionsByFormId(formId: string): Promise<Question[]>;
  
  // Response operations
  createResponse(response: InsertResponse): Promise<Response>;
  getResponsesByFormId(formId: string): Promise<Response[]>;
}

export class MemStorage implements IStorage {
  private forms: Map<string, Form>;
  private questions: Map<string, Question>;
  private responses: Map<string, Response>;

  constructor() {
    this.forms = new Map();
    this.questions = new Map();
    this.responses = new Map();
  }

  async createForm(insertForm: InsertForm): Promise<Form> {
    const id = randomUUID();
    const form: Form = { 
      ...insertForm,
      description: insertForm.description || undefined, // Convert null to undefined
      sections: (insertForm.sections as any) || undefined, // Type assertion for array compatibility
      introPage: (insertForm.introPage as any) || undefined, // Type assertion for compatibility
      id,
      theme: insertForm.theme || "indigo",
      requiresLogin: insertForm.requiresLogin || false,
      createdAt: new Date()
    };
    this.forms.set(id, form);
    return form;
  }

  async getForm(id: string): Promise<Form | undefined> {
    return this.forms.get(id);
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
    const question: Question = { 
      ...insertQuestion,
      description: insertQuestion.description || undefined, // Convert null to undefined
      options: (insertQuestion.options as any) || undefined, // Type assertion for array compatibility
      sectionId: insertQuestion.sectionId || undefined, // Convert null to undefined
      id,
      required: insertQuestion.required || false,
      type: insertQuestion.type as any // Type assertion for enum compatibility
    };
    this.questions.set(id, question);
    return question;
  }

  async getQuestionsByFormId(formId: string): Promise<Question[]> {
    return Array.from(this.questions.values())
      .filter(question => question.formId === formId)
      .sort((a, b) => a.order - b.order);
  }

  async createResponse(insertResponse: InsertResponse): Promise<Response> {
    const id = randomUUID();
    const response: Response = { 
      ...insertResponse,
      answers: insertResponse.answers as Record<string, string | string[]>, // Type assertion for compatibility
      id,
      submittedAt: new Date()
    };
    this.responses.set(id, response);
    return response;
  }

  async getResponsesByFormId(formId: string): Promise<Response[]> {
    return Array.from(this.responses.values())
      .filter(response => response.formId === formId)
      .sort((a, b) => b.submittedAt.getTime() - a.submittedAt.getTime());
  }
}

import { DbStorage } from "./db-storage";

// Use database storage only in production, memory storage in development
// This ensures development works reliably even with DATABASE_URL set
export const storage: IStorage = process.env.NODE_ENV === 'production' && process.env.DATABASE_URL
  ? new DbStorage() 
  : new MemStorage();

console.log(`Using ${process.env.NODE_ENV === 'production' && process.env.DATABASE_URL ? 'Database' : 'Memory'} storage`);
