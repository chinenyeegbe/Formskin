import { supabaseAdmin } from "./supabase";
import { type Form, type Question, type Response, type InsertForm, type InsertQuestion, type InsertResponse, type User, type UpsertUser, type GuestLink, type InsertGuestLink, type AnalyticsEvent, type InsertAnalyticsEvent } from "@shared/schema";
import { randomUUID } from "crypto";
import type { IStorage } from "./storage";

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

const isUUID = (str: string): boolean => {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);
};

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
        // Generate a random short code (8 chars) for the beautified URL
        // instead of relying on the ID which might be incompatible
        const shortCode = Math.random().toString(36).substring(2, 10);
        const beautifiedUrl = `/f/${shortCode}`;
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
                beautified_url: beautifiedUrl,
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
        if (!isUUID(id)) return undefined;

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

    async getFormByGoogleId(googleId: string): Promise<Form | undefined> {
        // Search by action_url containing the ID
        const { data, error } = await supabaseAdmin
            .from('forms')
            .select('*')
            .ilike('action_url', `%${googleId}%`)
            .maybeSingle(); // Use maybeSingle() to avoid error if not found, or single() catches error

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

    async getFormByBeautifiedUrl(beautifiedUrl: string): Promise<Form | undefined> {
        const { data, error } = await supabaseAdmin
            .from('forms')
            .select('*')
            .eq('beautified_url', beautifiedUrl)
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
        const actionUrl = (updatedForm as any).actionUrl ?? updatedForm.action_url;
        const introPage = (updatedForm as any).introPage ?? updatedForm.intro_page;
        const totalQuestions = (updatedForm as any).totalQuestions ?? updatedForm.total_questions;
        const requiresLogin = (updatedForm as any).requiresLogin ?? updatedForm.requires_login;
        const { data, error } = await supabaseAdmin
            .from('forms')
            .update({
                title: updatedForm.title,
                description: updatedForm.description,
                theme: updatedForm.theme,
                action_url: actionUrl,
                total_questions: totalQuestions,
                sections: updatedForm.sections,
                intro_page: introPage,
                requires_login: requiresLogin,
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

        const value = insertResponse.value === undefined || insertResponse.value === null
            ? null
            : typeof insertResponse.value === 'string'
                ? insertResponse.value
                : JSON.stringify(insertResponse.value);

        const { data, error } = await supabaseAdmin
            .from('responses')
            .insert({
                id,
                form_id: insertResponse.formId,
                question_id: insertResponse.questionId,
                value,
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
        const insertPayload = {
            id,
            form_id: input.formId,
            session_id: input.sessionId,
            event_type: input.eventType,
            step_index: input.stepIndex,
            question_id: input.questionId,
            metadata: input.metadata,
            timestamp: new Date().toISOString()
        };

        const { data, error } = await supabaseAdmin
            .from('analytics_events')
            .insert(insertPayload)
            .select()
            .single();

        if (!error && data) {
            const e = data as any;
            return {
                ...e,
                formId: e.form_id,
                sessionId: e.session_id,
                eventType: e.event_type,
                stepIndex: e.step_index,
                questionId: e.question_id,
                metadata: e.metadata,
                timestamp: e.timestamp || e.created_at
            } as AnalyticsEvent;
        }

        const message = error?.message || '';
        if (!message.toLowerCase().includes('analytics_events')) {
            throw new Error(`Failed to create analytics event: ${message}`);
        }

        const fallback = await supabaseAdmin
            .from('analytics')
            .insert({
                id,
                form_id: input.formId,
                event: input.eventType,
                anonymous_id: input.sessionId,
                metadata: {
                    ...(input.metadata || {}),
                    stepIndex: input.stepIndex,
                    questionId: input.questionId
                },
                created_at: new Date().toISOString()
            })
            .select()
            .single();

        if (fallback.error || !fallback.data) {
            throw new Error(`Failed to create analytics event: ${fallback.error?.message || 'unknown error'}`);
        }

        const e = fallback.data as any;
        return {
            id: e.id,
            formId: e.form_id,
            sessionId: e.anonymous_id,
            eventType: e.event,
            stepIndex: e.metadata?.stepIndex,
            questionId: e.metadata?.questionId,
            metadata: e.metadata,
            timestamp: e.created_at
        } as AnalyticsEvent;
    }

    async getAnalyticsEvents(formId: string): Promise<AnalyticsEvent[]> {
        const { data, error } = await supabaseAdmin
            .from('analytics_events')
            .select('*')
            .eq('form_id', formId)
            .order('timestamp', { ascending: true });

        if (error) {
            const legacy = await supabaseAdmin
                .from('analytics')
                .select('*')
                .eq('form_id', formId)
                .order('created_at', { ascending: true });
            if (legacy.error) return [];
            return (legacy.data || []).map((e: any) => ({
                id: e.id,
                formId: e.form_id,
                sessionId: e.anonymous_id,
                eventType: e.event,
                stepIndex: e.metadata?.stepIndex,
                questionId: e.metadata?.questionId,
                metadata: e.metadata,
                timestamp: e.created_at
            })) as AnalyticsEvent[];
        }
        return (data || []).map((e: any) => ({
            ...e,
            formId: e.form_id,
            sessionId: e.session_id,
            eventType: e.event_type,
            stepIndex: e.step_index,
            questionId: e.question_id,
            metadata: e.metadata,
            timestamp: e.timestamp || e.created_at
        })) as AnalyticsEvent[];
    }
}
