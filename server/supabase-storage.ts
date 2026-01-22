import { supabaseAdmin } from "./supabase";
import { type Form, type Question, type Response, type InsertForm, type InsertQuestion, type InsertResponse, type User, type UpsertUser, type GuestLink, type InsertGuestLink, type AnalyticsEvent, type InsertAnalyticsEvent } from "@shared/schema";
import { randomUUID } from "crypto";
import type { IStorage } from "./storage";

export class SupabaseStorage implements IStorage {
    // User operations
    async getUser(id: string): Promise<User | undefined> {
        const { data, error } = await supabaseAdmin
            .from('users')
            .select('*')
            .eq('id', id)
            .single();

        if (error || !data) return undefined;
        return data as User;
    }

    async upsertUser(userData: UpsertUser): Promise<User> {
        // userData might vary based on caller, Replit Auth vs Supabase Auth keys.
        // Assuming userData matches UpsertUser interface: id, email, firstName, lastName, profileImageUrl
        const { data, error } = await supabaseAdmin
            .from('users')
            .upsert({
                id: userData.id,
                // Map camelCase to potential snake_case columns if they exist in your DB, 
                // or assume DB uses camelCase if you set it up that way.
                // Standard Supabase starter often uses email, etc.
                email: userData.email,
                first_name: userData.firstName,
                last_name: userData.lastName,
                profile_image_url: userData.profileImageUrl,
                username: (userData as any).username, // Handle if passed
                created_at: new Date(),
                updated_at: new Date()
            })
            .select()
            .single();

        if (error) throw new Error(`Failed to upsert user: ${error.message}`);
        return data as unknown as User;
    }

    // Form operations
    async createForm(insertForm: InsertForm, customId?: string): Promise<Form> {
        const id = customId || randomUUID();
        const { data, error } = await supabaseAdmin
            .from('forms')
            .insert({
                id,
                title: insertForm.title,
                description: insertForm.description,
                action_url: insertForm.actionUrl, // Map camelCase to snake_case
                total_questions: insertForm.totalQuestions,
                theme: insertForm.theme || "indigo",
                sections: insertForm.sections,
                requires_login: insertForm.requiresLogin,
                intro_page: insertForm.introPage,
                created_at: new Date(),
                updated_at: new Date()
            })
            .select()
            .single();

        if (error) throw new Error(`Failed to create form: ${error.message}`);

        // Map back to camelCase for the app to consume safely
        const form = data as any;
        return {
            ...form,
            actionUrl: form.action_url,
            introPage: form.intro_page,
            requiresLogin: form.requires_login,
            totalQuestions: form.total_questions,
        } as Form;
    }

    async getForm(id: string): Promise<Form | undefined> {
        const { data, error } = await supabaseAdmin
            .from('forms')
            .select('*')
            .eq('id', id)
            .single();

        if (error || !data) return undefined;

        const form = data as any;
        return {
            ...form,
            actionUrl: form.action_url,
            introPage: form.intro_page,
            requiresLogin: form.requires_login,
            totalQuestions: form.total_questions,
        } as Form;
    }

    async updateForm(id: string, updatedForm: Form): Promise<Form | undefined> {
        const { data, error } = await supabaseAdmin
            .from('forms')
            .update({
                title: updatedForm.title,
                description: updatedForm.description,
                theme: updatedForm.theme,
                action_url: updatedForm.actionUrl,
                total_questions: updatedForm.totalQuestions,
                sections: updatedForm.sections,
                intro_page: updatedForm.introPage,
                requires_login: updatedForm.requiresLogin,
                updated_at: new Date()
            })
            .eq('id', id)
            .select()
            .single();

        if (error) return undefined;

        const form = data as any;
        return {
            ...form,
            actionUrl: form.action_url,
            introPage: form.intro_page,
            requiresLogin: form.requires_login,
            totalQuestions: form.total_questions,
        } as Form;
    }

    async updateFormTheme(id: string, theme: string): Promise<Form | undefined> {
        const { data, error } = await supabaseAdmin
            .from('forms')
            .update({ theme, updated_at: new Date() })
            .eq('id', id)
            .select()
            .single();

        if (error) return undefined;

        const form = data as any;
        return {
            ...form,
            actionUrl: form.action_url,
            introPage: form.intro_page,
            requiresLogin: form.requires_login,
            totalQuestions: form.total_questions,
        } as Form;
    }

    // Question operations
    async createQuestion(insertQuestion: InsertQuestion): Promise<Question> {
        const id = randomUUID();
        const { data, error } = await supabaseAdmin
            .from('questions')
            .insert({
                id,
                form_id: insertQuestion.formId,
                text: insertQuestion.text,
                description: insertQuestion.description,
                type: insertQuestion.type,
                required: insertQuestion.required,
                options: insertQuestion.options,
                field_name: insertQuestion.fieldName,
                order_index: insertQuestion.order,
                section_id: insertQuestion.sectionId,
                created_at: new Date(),
                updated_at: new Date()
            })
            .select()
            .single();

        if (error) throw new Error(`Failed to create question: ${error.message}`);

        const q = data as any;
        return {
            ...q,
            fieldName: q.field_name,
            sectionId: q.section_id,
            order: q.order_index
        } as Question;
    }

    async getQuestionsByFormId(formId: string): Promise<Question[]> {
        const { data, error } = await supabaseAdmin
            .from('questions')
            .select('*')
            .eq('form_id', formId)
            .order('order_index', { ascending: true });

        if (error) return [];

        return (data || []).map((q: any) => ({
            ...q,
            fieldName: q.field_name,
            sectionId: q.section_id,
            order: q.order_index
        })) as Question[];
    }

    async deleteQuestionsByFormId(formId: string): Promise<void> {
        await supabaseAdmin.from('questions').delete().eq('form_id', formId);
    }

    // Response operations
    async createResponse(insertResponse: InsertResponse): Promise<Response> {
        const id = randomUUID();

        // Normalize answers - same logic as before
        // Normalize answers
        const normalizedAnswers: Record<string, string | string[]> = {};
        let rawAnswers = (insertResponse as any).answers as Record<string, unknown>;

        // Fallback: try parsing 'value' if answers is missing (routes.ts sends value=JSON.stringify(answers))
        if (!rawAnswers && (insertResponse as any).value) {
            try {
                rawAnswers = JSON.parse((insertResponse as any).value);
            } catch (e) {
                rawAnswers = {};
            }
        }

        for (const [key, value] of Object.entries(rawAnswers || {})) {
            if (Array.isArray(value)) {
                normalizedAnswers[key] = value.map((v) => String(v));
            } else if (value !== undefined && value !== null) {
                normalizedAnswers[key] = String(value);
            }
        }

        const { data, error } = await supabaseAdmin
            .from('responses')
            .insert({
                id,
                form_id: insertResponse.formId,
                answers: normalizedAnswers,
                submitted_at: new Date()
            })
            .select()
            .single();

        if (error) throw new Error(`Failed to create response: ${error.message}`);

        return data as Response;
    }

    async getResponsesByFormId(formId: string): Promise<Response[]> {
        const { data, error } = await supabaseAdmin
            .from('responses')
            .select('*')
            .eq('form_id', formId)
            .order('submitted_at', { ascending: true });

        if (error) return [];
        return data as Response[];
    }

    // Guest Link operations
    async createGuestLink(insertGuestLink: InsertGuestLink): Promise<GuestLink> {
        const id = randomUUID();
        const { data, error } = await supabaseAdmin
            .from('guest_links')
            .insert({
                id,
                form_id: insertGuestLink.formId,
                token: insertGuestLink.token,
                expires_at: insertGuestLink.expiresAt,
                created_at: new Date()
            })
            .select()
            .single();

        if (error) throw new Error(`Failed to create guest link: ${error.message}`);

        const gl = data as any;
        return {
            ...gl,
            formId: gl.form_id,
            expiresAt: gl.expires_at,
            createdAt: gl.created_at
        } as GuestLink;
    }

    async getGuestLink(token: string): Promise<GuestLink | undefined> {
        const { data, error } = await supabaseAdmin
            .from('guest_links')
            .select('*')
            .eq('token', token)
            .single();

        if (error || !data) return undefined;

        const gl = data as any;
        // Check expiry manually or rely on DB cleanup. Let's check manually too.
        if (new Date(gl.expires_at) < new Date()) {
            await this.deleteExpiredGuestLinks(); // Helper cleanup
            return undefined;
        }

        return {
            ...gl,
            formId: gl.form_id,
            expiresAt: gl.expires_at,
            createdAt: gl.created_at
        } as GuestLink;
    }

    async deleteExpiredGuestLinks(): Promise<void> {
        await supabaseAdmin
            .from('guest_links')
            .delete()
            .lt('expires_at', new Date().toISOString());
    }

    // Analytics operations
    async createAnalyticsEvent(insertEvent: InsertAnalyticsEvent): Promise<AnalyticsEvent> {
        const id = randomUUID();
        const input = insertEvent as any;
        const { data, error } = await supabaseAdmin
            .from('analytics_events')
            .insert({
                id,
                form_id: input.formId,
                event_type: input.eventType,
                details: input.details,
                timestamp: new Date().toISOString()
            })
            .select()
            .single();

        if (error) throw new Error(`Failed to create analytics event: ${error.message}`);

        const e = data as any;
        return {
            ...e,
            formId: e.form_id,
            eventType: e.event_type
        } as AnalyticsEvent;
    }

    async getAnalyticsEvents(formId: string): Promise<AnalyticsEvent[]> {
        const { data, error } = await supabaseAdmin
            .from('analytics_events')
            .select('*')
            .eq('form_id', formId)
            .order('timestamp', { ascending: true });

        if (error) return [];
        return (data || []).map((e: any) => ({
            ...e,
            formId: e.form_id,
            eventType: e.event_type
        })) as AnalyticsEvent[];
    }
}
