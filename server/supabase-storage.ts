import { supabaseAdmin } from "./supabase";
import { type Form, type Question, type Response, type InsertForm, type InsertQuestion, type InsertResponse, type User, type UpsertUser, type GuestLink, type InsertGuestLink, type AnalyticsEvent, type InsertAnalyticsEvent } from "@shared/schema";
import type { IStorage } from "./storage";
import { extractFormId } from "./form-parser";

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
        if (!userData.id) throw new Error("User ID is required for upsert");
        const existingUser = await this.getUser(userData.id);
        const isNewUser = !existingUser;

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

        if (isNewUser && userData.email) {
            import('./utils/email')
                .then(m => m.sendWelcomeEmail(userData.firstName || '', userData.email!))
                .catch(err => console.error('Error importing email utility:', err));
        }

        return data as unknown as User;
    }

    // Helper to map DB form to App Form
    private mapDatabaseFormToAppForm(dbForm: any): Form {
        const structure = dbForm.structure || {};
        return {
            id: dbForm.id,
            user_id: dbForm.user_id || null, // Removed from DB schema but required by type
            original_url: dbForm.original_form_url || structure.originalUrl,
            beautified_url: dbForm.beautified_url || structure.beautified_url || structure.beautifiedUrl || `/f/${dbForm.id.replace(/-/g, '').substring(0, 8)}`,
            title: dbForm.title || structure.title || "Untitled Form",
            description: dbForm.description || structure.description || null,
            action_url: dbForm.action_url || structure.action_url || structure.actionUrl || null,
            total_questions: structure.total_questions || structure.totalQuestions || 0,
            theme: structure.theme || "indigo",
            sections: structure.sections || null,
            intro_page: structure.intro_page || structure.introPage || null,
            is_anonymous: false, // Default
            is_archived: dbForm.is_archived || false,
            requires_login: structure.requires_login || structure.requiresLogin || false,
            expires_at: null,
            is_watermark_removed: false,
            created_at: dbForm.created_at,
            updated_at: dbForm.last_seen_at || new Date().toISOString(),
            // Compatibility aliases
            introPage: structure.intro_page || structure.introPage || null,
            actionUrl: structure.action_url || structure.actionUrl || null,

            // New fields from actual DB schema
            external_provider: dbForm.external_provider,
            external_form_id: dbForm.external_form_id,
            discovered_via: dbForm.discovered_via,
            structure: structure,
            last_seen_at: dbForm.last_seen_at
        } as Form;
    }

    // Form operations
    async createForm(insertForm: InsertForm, customId?: string): Promise<Form> {
        const id = customId || globalThis.crypto.randomUUID();
        // Generate a random short code (8 chars) for the beautified URL
        const shortCode = Math.random().toString(36).substring(2, 10);
        const beautifiedUrl = `/f/${shortCode}`;

        // Extract Google Form ID
        let externalFormId = "unknown";
        try {
            externalFormId = extractFormId(insertForm.originalUrl) || "unknown";
        } catch (e) {
            console.warn("Could not extract form ID:", e);
        }

        // Store application-specific data in the 'structure' JSONB column
        // to match the user's schema which lacks specific columns.
        const structure = {
            title: insertForm.title,
            description: insertForm.description,
            total_questions: insertForm.totalQuestions,
            theme: insertForm.theme || "indigo",
            sections: insertForm.sections,
            requires_login: insertForm.requiresLogin,
            intro_page: insertForm.introPage,
            action_url: insertForm.actionUrl,
            beautified_url: beautifiedUrl,
            original_url: insertForm.originalUrl // Redundant but safe
        };

        const payload = {
            id,
            external_provider: 'google_forms',
            external_form_id: `${externalFormId}_${shortCode}`,
            original_form_url: insertForm.originalUrl,
            structure: structure,
            created_at: new Date(),
            last_seen_at: new Date(),
            is_archived: false,
            // Populate columns from user schema
            title: insertForm.title,
            description: insertForm.description,
            action_url: insertForm.actionUrl,
            beautified_url: beautifiedUrl
        };

        const { data, error } = await supabaseAdmin
            .from('forms')
            .insert(payload)
            .select()
            .single();

        if (error) {
            throw new Error(`Failed to create form: ${error.message}`);
        }

        // Fire-and-forget: Ensure beautified_url is stored in the column (defensive against silent column insert failures)
        void Promise.resolve(supabaseAdmin.from('forms').update({ beautified_url: beautifiedUrl }).eq('id', data.id));

        return this.mapDatabaseFormToAppForm(data);
    }

    async getForm(id: string): Promise<Form | undefined> {
        if (!isUUID(id)) return undefined;

        const { data, error } = await supabaseAdmin
            .from('forms')
            .select('*')
            .eq('id', id)
            .single();

        if (error || !data) return undefined;

        return this.mapDatabaseFormToAppForm(data);
    }

    async getFormByGoogleId(googleId: string): Promise<Form | undefined> {
        // Search by external_form_id
        const { data, error } = await supabaseAdmin
            .from('forms')
            .select('*')
            .eq('external_form_id', googleId)
            .maybeSingle();

        if (data) {
            return this.mapDatabaseFormToAppForm(data);
        }

        // Fallback: search in original_form_url
        const { data: data2, error: error2 } = await supabaseAdmin
            .from('forms')
            .select('*')
            .ilike('original_form_url', `%${googleId}%`)
            .maybeSingle();

        if (data2) {
            return this.mapDatabaseFormToAppForm(data2);
        }

        return undefined;
    }

    async getFormByBeautifiedUrl(beautifiedUrl: string): Promise<Form | undefined> {
        // 1. Search by the direct beautified_url column first
        const { data: directData } = await supabaseAdmin
            .from('forms')
            .select('*')
            .eq('beautified_url', beautifiedUrl)
            .maybeSingle();

        if (directData) {
            return this.mapDatabaseFormToAppForm(directData);
        }

        // 2. Search inside structure JSONB column
        const { data, error } = await supabaseAdmin
            .from('forms')
            .select('*')
            .eq('structure->>beautified_url', beautifiedUrl)
            .maybeSingle();

        if (data) {
            return this.mapDatabaseFormToAppForm(data);
        }

        // 3. Try to find by the deterministic ID-based short code (/f/XXXXXXXX)
        // The short code is the first 8 chars of the UUID with dashes removed
        const shortCodeMatch = beautifiedUrl.match(/\/f\/([a-f0-9]{8})$/i);
        if (shortCodeMatch) {
            const shortCode = shortCodeMatch[1];
            // Search for forms whose uuid starts with the matching pattern
            const { data: idData } = await supabaseAdmin
                .from('forms')
                .select('*')
                .ilike('id', `${shortCode.substring(0, 8)}%`)
                .maybeSingle();

            if (idData) {
                return this.mapDatabaseFormToAppForm(idData);
            }
        }

        return undefined;
    }

    async updateForm(id: string, updatedForm: Form): Promise<Form | undefined> {
        // First get existing form to merge structure
        const existing = await this.getForm(id);
        if (!existing) return undefined;

        // We need to fetch the raw row to get the existing structure JSON
        const { data: rawData } = await supabaseAdmin.from('forms').select('structure').eq('id', id).single();
        const existingStructure = rawData?.structure || {};

        const actionUrl = (updatedForm as any).actionUrl ?? updatedForm.action_url;
        const introPage = (updatedForm as any).introPage ?? updatedForm.intro_page;
        const totalQuestions = (updatedForm as any).totalQuestions ?? updatedForm.total_questions;
        const requiresLogin = (updatedForm as any).requiresLogin ?? updatedForm.requires_login;

        const newStructure = {
            ...existingStructure,
            title: updatedForm.title,
            description: updatedForm.description,
            theme: updatedForm.theme,
            action_url: actionUrl,
            total_questions: totalQuestions,
            sections: updatedForm.sections,
            intro_page: introPage,
            requires_login: requiresLogin
        };

        const { data, error } = await supabaseAdmin
            .from('forms')
            .update({
                structure: newStructure,
                last_seen_at: new Date()
            })
            .eq('id', id)
            .select()
            .single();

        if (error || !data) return undefined;

        return this.mapDatabaseFormToAppForm(data);
    }

    async updateFormTheme(id: string, theme: string): Promise<Form | undefined> {
        // Fetch raw structure first
        const { data: rawData } = await supabaseAdmin.from('forms').select('structure').eq('id', id).single();
        if (!rawData) return undefined;

        const newStructure = {
            ...rawData.structure,
            theme: theme
        };

        const { data, error } = await supabaseAdmin
            .from('forms')
            .update({ structure: newStructure, last_seen_at: new Date() })
            .eq('id', id)
            .select()
            .single();

        if (error || !data) return undefined;

        return this.mapDatabaseFormToAppForm(data);
    }

    // Question operations
    async createQuestion(insertQuestion: InsertQuestion): Promise<Question> {
        const id = globalThis.crypto.randomUUID();
        const { data, error } = await supabaseAdmin
            .from('questions')
            .insert({
                id,
                form_id: insertQuestion.formId,
                title: insertQuestion.title,
                description: insertQuestion.description,
                type: insertQuestion.type,
                required: insertQuestion.required,
                options: insertQuestion.options,
                field_name: insertQuestion.fieldName,
                order_index: insertQuestion.orderIndex,
                section_id: insertQuestion.sectionId,
                grid_columns: insertQuestion.gridColumns,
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
            order: q.order_index,
            text: q.title // Alias title to text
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
            order: q.order_index,
            text: q.title // Alias title to text
        })) as Question[];
    }

    async deleteQuestionsByFormId(formId: string): Promise<void> {
        await supabaseAdmin.from('questions').delete().eq('form_id', formId);
    }

    // Response operations
    async createResponse(insertResponse: InsertResponse): Promise<Response> {
        const id = globalThis.crypto.randomUUID();

        const value = insertResponse.value === undefined || insertResponse.value === null
            ? null
            : typeof insertResponse.value === 'string'
                ? insertResponse.value
                : JSON.stringify(insertResponse.value);

        // Check if responses table exists and structure.
        // If responses table does not exist or has different schema, this will fail.
        // Assuming 'responses' table from reference schema:
        // id, form_id, question_id, value (text), submitted_at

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

        if (error) {
            // Fallback: Check if response should be stored in JSONB or other format?
            // For now, throw error to see what happens.
            throw new Error(`Failed to create response: ${error.message}`);
        }

        return data as Response;
    }

    async getResponsesByFormId(formId: string): Promise<Response[]> {
        const { data, error } = await supabaseAdmin
            .from('responses')
            .select('*')
            .eq('form_id', formId)
            .order('submitted_at', { ascending: false });

        if (error) return [];
        return data as Response[];
    }

    // Analytics operations
    async createAnalyticsEvent(insertEvent: InsertAnalyticsEvent): Promise<AnalyticsEvent> {
        const id = globalThis.crypto.randomUUID();
        const { data, error } = await supabaseAdmin
            .from('analytics_events')
            .insert({
                id,
                form_id: insertEvent.formId,
                session_id: insertEvent.sessionId,
                event_type: insertEvent.eventType,
                step_index: insertEvent.stepIndex,
                question_id: insertEvent.questionId,
                metadata: insertEvent.metadata,
                timestamp: new Date()
            })
            .select()
            .single();

        if (error) throw new Error(`Failed to create analytics event: ${error.message}`);

        const e = data as any;
        return {
            id: e.id,
            formId: e.form_id,
            sessionId: e.session_id,
            eventType: e.event_type,
            stepIndex: e.step_index,
            questionId: e.question_id,
            metadata: e.metadata,
            timestamp: e.timestamp
        } as AnalyticsEvent;
    }

    async getAnalyticsEvents(formId: string): Promise<AnalyticsEvent[]> {
        const { data, error } = await supabaseAdmin
            .from('analytics_events')
            .select('*')
            .eq('form_id', formId)
            .order('timestamp', { ascending: false });

        if (error || !data) {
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

        return data.map((e: any) => ({
            id: e.id,
            formId: e.form_id,
            sessionId: e.session_id,
            eventType: e.event_type,
            stepIndex: e.step_index,
            questionId: e.question_id,
            metadata: e.metadata,
            timestamp: e.timestamp
        })) as AnalyticsEvent[];
    }

    // Guest Link operations
    async createGuestLink(insertGuestLink: InsertGuestLink): Promise<GuestLink> {
        const id = globalThis.crypto.randomUUID();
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
}
