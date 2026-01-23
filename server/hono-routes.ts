import { Hono } from 'hono';
import { z } from 'zod';
import { GoogleFormParser, extractFormId, FormSchemaMismatchError } from './form-parser.js';
import { GoogleFormSubmitter } from './form-submitter.js';
import { isValidEntryFieldName, normalizeEntryFieldName } from './utils/entries.js';
import { log } from './utils/log.js';
import { debugLog } from './utils/log.js';
import { notifyTeam } from './utils/notify.js';
import { formCache } from './cache.js';
import { storage } from './storage.js';
import { parseFormRequestSchema } from '../shared/schema.js';
import { type HonoVariables } from './auth.js';

const app = new Hono<{ Variables: HonoVariables }>();

/**
 * Debug endpoint to check Supabase connection
 */
app.get('/api/debug', async (c) => {
    try {
        const hasUrl = !!process.env.VITE_SUPABASE_URL;
        const hasKey = !!process.env.VITE_SUPABASE_ANON_KEY;

        let dbStatus = "unchecked";
        try {
            // Attempt simple read
            const forms = await storage.getForm("test");
            dbStatus = "connected";
        } catch (e: any) {
            dbStatus = `failed: ${e.message}`;
        }

        return c.json({
            status: "ok",
            env: { hasUrl, hasKey },
            db: dbStatus,
            workerTime: new Date().toISOString()
        });
    } catch (e: any) {
        return c.json({ error: e.message }, 500);
    }
});

/**
 * Parse Google Form URL and extract form structure
 */
app.post('/api/parse', async (c) => {
    try {
        const body = await c.req.json();
        const parseRequest = parseFormRequestSchema.parse(body);
        const { url } = parseRequest;
        const clearCache = (body as any).clearCache;

        log(`Parsing form URL: ${url}`, 'hono-routes');

        if (clearCache) {
            log(`Clearing cache for URL: ${url}`, 'hono-routes');
            formCache.delete(url);
        }

        const cacheKey = url;
        const cachedForm = !clearCache ? formCache.get(cacheKey) : null;

        if (cachedForm) {
            log('Returning cached form data', 'hono-routes');
            const formId = extractFormId(url);
            if (formId) {
                const existingForm = await storage.getForm(formId);
                if (!existingForm) {
                    await storage.createForm({
                        title: cachedForm.title,
                        description: cachedForm.description || undefined,
                        actionUrl: cachedForm.actionUrl,
                        totalQuestions: cachedForm.questions.length,
                        theme: "indigo",
                        sections: cachedForm.sections || null,
                        requiresLogin: cachedForm.requiresLogin || false,
                        introPage: null,
                        originalUrl: url
                    }, formId);
                }
            }
            return c.json({ success: true, data: cachedForm });
        }

        const response = await fetch(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
                'Accept-Language': 'en-US,en;q=0.5',
                'Cookie': 'NID=511=...', // Optional: sometimes needed to bypass aggressive consent pages
                'Cache-Control': 'no-cache',
                'Pragma': 'no-cache',
            }
        });

        if (!response.ok) {
            console.error(`Fetch failed for ${url}: ${response.status} ${response.statusText}`);
            throw new Error(`Failed to fetch form: ${response.status}`);
        }

        const html = await response.text();
        const formId = extractFormId(url);
        const parser = new GoogleFormParser(html, formId);
        const parsedForm = parser.parse();

        const questionsWithIds = parsedForm.questions.map((question, index) => ({
            ...question,
            id: `question_${Date.now()}_${index}_${Math.random().toString(36).substr(2, 9)}`,
            formId
        }));

        const formWithIds = {
            ...parsedForm,
            id: formId,
            questions: questionsWithIds
        };

        formCache.set(cacheKey, formWithIds);
        if (formId) {
            formCache.set(formId, formWithIds);
        }

        const savedForm = await storage.createForm({
            title: formWithIds.title,
            description: formWithIds.description || undefined,
            actionUrl: formWithIds.actionUrl,
            totalQuestions: formWithIds.questions.length,
            theme: "indigo",
            sections: formWithIds.sections || null,
            requiresLogin: false,
            originalUrl: url
        }, formId);

        if (clearCache) {
            try {
                await storage.deleteQuestionsByFormId(savedForm.id);
            } catch (delErr) {
                console.warn('Failed to delete existing questions:', delErr);
            }
        }

        for (const question of formWithIds.questions) {
            await storage.createQuestion({
                formId: savedForm.id,
                fieldName: question.fieldName,
                text: question.text,
                description: question.description || null,
                type: question.type,
                required: question.required,
                options: question.options || null,
                order: question.order,
                sectionId: question.sectionId || null
            });
        }

        formWithIds.id = savedForm.id;
        log(`Successfully parsed form: ${parsedForm.title}`, 'hono-routes');

        return c.json({ success: true, data: formWithIds });
    } catch (error) {
        console.error('Error parsing form:', error);
        if (error instanceof z.ZodError) {
            return c.json({ success: false, error: 'Invalid request format', details: error.errors }, 400);
        }
        const message = error instanceof Error ? error.message : 'Failed to parse form';
        return c.json({ success: false, error: message }, 500);
    }
});

/**
 * Submit form response to Google Forms
 */
app.post('/api/submit', async (c) => {
    try {
        const body = await c.req.json();
        const { formUrl, formId, answers, skippedSectionIds, skippedFieldNames } = body;

        if ((!formUrl && !formId) || !answers) {
            return c.json({ success: false, error: 'Missing formUrl or formId, or answers' }, 400);
        }

        log(`Submitting form response to: ${formUrl || formId}`, 'hono-routes');

        const cacheKey = formUrl || formId;
        const cachedForm = cacheKey ? formCache.get(cacheKey) : null;

        const normalizeLabelKey = (s: string) => {
            try {
                return (s || '').toLowerCase().replace(/\s+/g, ' ').trim().replace(/["'`’“”\(\)\[\]\{\}:;,.!?]/g, '').replace(/\s+/g, ' ');
            } catch { return s; }
        };

        const mapAnswersToEntryIds = (inputAnswers: Record<string, string | string[]>, questionsForMapping: Array<{ text: string; fieldName: string }>) => {
            const mapped: Record<string, string | string[]> = {};
            const byText = new Map<string, string>();
            for (const q of questionsForMapping) {
                const norm = normalizeLabelKey(q.text);
                if (norm) byText.set(norm, q.fieldName);
            }
            for (const [key, value] of Object.entries(inputAnswers)) {
                if (isValidEntryFieldName(key)) {
                    mapped[normalizeEntryFieldName(key)] = value;
                    continue;
                }
                const candidate = byText.get(normalizeLabelKey(key));
                if (candidate) {
                    mapped[candidate] = value;
                    continue;
                }
                mapped[key] = value;
            }
            return mapped;
        };

        let result;
        let responseFormId = formId;
        if (cachedForm) {
            const submitter = new GoogleFormSubmitter(
                cachedForm.actionUrl,
                cachedForm.hiddenTokens,
                cachedForm.questions.filter(q => q.fieldName).map(q => ({
                    fieldName: q.fieldName!,
                    type: q.type as any,
                    required: q.required,
                    sectionId: q.sectionId || null
                })),
                skippedSectionIds,
                skippedFieldNames
            );
            const mappedAnswers = mapAnswersToEntryIds(answers, cachedForm.questions.filter(q => q.text && q.fieldName).map(q => ({ text: q.text!, fieldName: q.fieldName! })));
            result = await submitter.submit(mappedAnswers);
        } else if (formId) {
            let resolvedFormId = formId;
            let form = await storage.getForm(formId);
            if (!form) {
                form = await storage.getFormByBeautifiedUrl(`/f/${formId}`) || await storage.getFormByBeautifiedUrl(`/form/${formId}`);
                if (form) {
                    resolvedFormId = form.id;
                }
            }
            if (!form) return c.json({ success: false, error: 'Form not found' }, 400);
            responseFormId = resolvedFormId;

            const questions = await storage.getQuestionsByFormId(resolvedFormId);
            let submitQuestions = questions.filter(q => q.fieldName).map(q => ({
                fieldName: q.fieldName!,
                type: q.type as any,
                required: q.required,
                sectionId: q.sectionId || q.section_id || null
            }));
            let hiddenTokens: Record<string, string> = {};
            let actionUrl = form.actionUrl;
            let mappingQuestions = questions.filter(q => q.text && q.fieldName).map(q => ({ text: q.text!, fieldName: q.fieldName! }));

            try {
                let viewUrl = form.actionUrl ? form.actionUrl.replace(/\/formResponse(?:\?.*)?$/, '/viewform') : '';
                if (viewUrl === form.actionUrl) viewUrl = `https://docs.google.com/forms/d/e/${resolvedFormId}/viewform`;

                const response = await fetch(viewUrl, {
                    headers: { 'User-Agent': 'Mozilla/5.0' }
                });

                if (response.ok) {
                    const html = await response.text();
                    const parser = new GoogleFormParser(html, resolvedFormId);
                    const parsedForm = parser.parse();
                    hiddenTokens = parsedForm.hiddenTokens || {};
                    actionUrl = parsedForm.actionUrl || form.actionUrl;
                    submitQuestions = parsedForm.questions.filter(q => q.fieldName).map(q => ({
                        fieldName: q.fieldName!,
                        type: q.type as any,
                        required: q.required,
                        sectionId: q.sectionId || null
                    }));
                    mappingQuestions = parsedForm.questions.filter(q => q.text && q.fieldName).map(q => ({ text: q.text!, fieldName: q.fieldName! }));
                }
            } catch (tokenErr) {
                console.warn('Error retrieving hidden tokens:', tokenErr);
            }

            const submitter = new GoogleFormSubmitter(actionUrl || '', hiddenTokens, submitQuestions, skippedSectionIds, skippedFieldNames);
            const mappedAnswers = mapAnswersToEntryIds(answers, mappingQuestions);
            result = await submitter.submit(mappedAnswers);
        } else {
            return c.json({ success: false, error: 'Form not found in cache' }, 400);
        }

        if (result.success) {
            try {
                const finalFormId = responseFormId || (formUrl ? extractFormId(formUrl) ?? 'unknown_form' : 'unknown_form');
                await storage.createResponse({
                    formId: finalFormId,
                    questionId: 'form_response',
                    value: JSON.stringify(answers)
                });
            } catch (dbError) { console.warn('Failed to store response:', dbError); }

            return c.json({
                success: true,
                message: 'Form submitted successfully',
                redirectUrl: result.googleResponse?.redirectUrl
            });
        } else {
            return c.json({ success: false, error: result.error || 'Form submission failed' }, 400);
        }
    } catch (error) {
        console.error('Error submitting form:', error);
        return c.json({ success: false, error: error instanceof Error ? error.message : 'Failed to submit form' }, 500);
    }
});

/**
 * Get form by ID
 */
app.get('/api/forms/:id', async (c) => {
    try {
        const id = c.req.param('id');
        let form = await storage.getForm(id);
        if (!form) {
            form = await storage.getFormByBeautifiedUrl(`/f/${id}`) || await storage.getFormByBeautifiedUrl(`/form/${id}`);
        }
        if (!form) return c.json({ success: false, error: 'Form not found' }, 404);
        const questions = await storage.getQuestionsByFormId(form.id);
        return c.json({ success: true, data: { form, questions } });
    } catch (error) {
        return c.json({ success: false, error: 'Failed to get form' }, 500);
    }
});

/**
 * Update form theme
 */
app.patch('/api/forms/:id/theme', async (c) => {
    try {
        const id = c.req.param('id');
        const { theme } = await c.req.json();
        if (!theme) return c.json({ success: false, error: 'Missing theme data' }, 400);
        const updatedForm = await storage.updateFormTheme(id, theme);
        if (!updatedForm) return c.json({ success: false, error: 'Form not found' }, 404);
        return c.json({ success: true, data: updatedForm });
    } catch (error) {
        return c.json({ success: false, error: 'Failed to update theme' }, 500);
    }
});

/**
 * Customize form
 */
app.patch('/api/forms/:id/customize', async (c) => {
    try {
        const id = c.req.param('id');
        const body = await c.req.json();
        const { theme, introPage, title, description } = body;
        const form = await storage.getForm(id);
        if (!form) return c.json({ success: false, error: 'Form not found' }, 404);

        const updatedForm = {
            ...form,
            theme: theme !== undefined ? theme : form.theme,
            intro_page: introPage !== undefined ? introPage : form.intro_page,
            title: title !== undefined ? title : form.title,
            description: description !== undefined ? description : form.description,
            updated_at: new Date().toISOString()
        };
        const savedForm = await storage.updateForm(id, updatedForm);
        return c.json({ success: true, data: savedForm });
    } catch (error) {
        return c.json({ success: false, error: 'Failed to update customization' }, 500);
    }
});

/**
 * Guest links
 */
app.post('/api/forms/:id/guest-link', async (c) => {
    try {
        const id = c.req.param('id');
        const form = await storage.getForm(id);
        if (!form) return c.json({ success: false, error: 'Form not found' }, 404);
        const guestLink = await storage.createGuestLink({
            formId: id,
            token: `guest_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        });
        return c.json({ success: true, data: guestLink });
    } catch (error) {
        return c.json({ success: false, error: 'Failed' }, 500);
    }
});

app.get('/api/guest/:token', async (c) => {
    try {
        const token = c.req.param('token');
        const guestLink = await storage.getGuestLink(token);
        if (!guestLink) return c.json({ success: false, error: 'Invalid' }, 404);
        const form = await storage.getForm(guestLink.formId);
        return c.json({ success: true, data: form });
    } catch (error) {
        return c.json({ success: false }, 500);
    }
});

/**
 * Analytics
 */
app.post('/api/analytics', async (c) => {
    try {
        const body = await c.req.json();
        if (Array.isArray(body.events)) {
            const sessionId = body.sessionId || 'unknown';
            const created = await Promise.all(body.events.map((evt: any) => {
                const properties = evt.properties || evt.data || {};
                return storage.createAnalyticsEvent({
                    formId: properties.formId || body.formId || 'unknown',
                    sessionId,
                    eventType: evt.event || evt.eventType || body.event,
                    stepIndex: properties.stepIndex,
                    questionId: properties.questionId,
                    metadata: properties
                });
            }));
            return c.json({ success: true, count: created.length });
        }

        const { event, data, formId, sessionId, stepIndex, questionId } = body;
        const analyticsEvent = await storage.createAnalyticsEvent({
            formId: formId || (data?.formId) || 'unknown',
            sessionId: sessionId || (data?.sessionId) || 'unknown',
            eventType: event,
            stepIndex: stepIndex !== undefined ? stepIndex : (data?.stepIndex),
            questionId: questionId || (data?.questionId),
            metadata: data
        });
        return c.json({ success: true, id: analyticsEvent.id });
    } catch (error) {
        return c.json({ success: false }, 500);
    }
});

app.get('/api/forms/:id/analytics', async (c) => {
    try {
        const id = c.req.param('id');
        const events = await storage.getAnalyticsEvents(id);
        return c.json({ success: true, data: events });
    } catch (error) {
        return c.json({ success: false }, 500);
    }
});

/**
 * Health check
 */
app.get('/api/health', (c) => {
    return c.json({
        success: true,
        status: 'healthy',
        timestamp: new Date().toISOString(),
        cache: formCache.getStats()
    });
});

export default app;
