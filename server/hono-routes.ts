import { Hono } from 'hono';
import { z } from 'zod';
import { extractFormId, GoogleFormParser, FormSchemaMismatchError } from './form-parser.js';
import { supabaseAdmin } from './supabase.js';
import { GoogleFormSubmitter } from './form-submitter.js';
import { isValidEntryFieldName, normalizeEntryFieldName } from './utils/entries.js';
import { log } from './utils/log.js';
import { debugLog } from './utils/log.js';
import { notifyTeam } from './utils/notify.js';
import { formCache } from './cache.js';
import { storage } from './storage.js';
import { parseFormRequestSchema } from '../shared/schema.js';
import { optionalAuth, type HonoVariables } from './hono-auth.js';

const app = new Hono<{ Variables: HonoVariables }>();

/**
 * Robust fetch for Google Forms that works in Cloudflare Workers.
 * 
 * Cloudflare Workers sometimes get DNS error 1016 when following
 * Google's redirect chain automatically. We handle redirects manually
 * and retry with progressively simpler headers.
 */
async function fetchGoogleForm(url: string): Promise<{ response: globalThis.Response, finalUrl: string }> {
    const MAX_REDIRECTS = 5;
    const MAX_RETRIES = 2;

    for (let retry = 0; retry <= MAX_RETRIES; retry++) {
        let currentUrl = url;

        // Use simpler headers on retries
        const headers: Record<string, string> = retry === 0
            ? {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                'Accept-Language': 'en-US,en;q=0.5',
            }
            : {
                'User-Agent': 'Mozilla/5.0',
            };

        try {
            // Manually follow redirects to avoid Cloudflare DNS issues with Google's redirect chain
            for (let redirectCount = 0; redirectCount < MAX_REDIRECTS; redirectCount++) {
                log(`Fetch attempt ${retry + 1}, redirect ${redirectCount}: ${currentUrl} `, 'hono-routes');

                const response = await fetch(currentUrl, {
                    headers,
                    redirect: 'manual'
                });

                log(`Response: ${response.status} ${response.statusText} for URL ${currentUrl}`, 'hono-routes');

                // Handle redirects manually
                if (response.status >= 300 && response.status < 400) {
                    const location = response.headers.get('location');
                    if (!location) {
                        log('Redirect without Location header, using current URL', 'hono-routes');
                        break;
                    }
                    // Resolve relative URLs
                    currentUrl = location.startsWith('http')
                        ? location
                        : new URL(location, currentUrl).toString();
                    log(`Following redirect to: ${currentUrl} `, 'hono-routes');
                    continue;
                }

                // Check for Cloudflare 1016 error in response body (must be an actual error page, not form HTML)
                if (!response.ok) {
                    const bodyText = await response.text();
                    const isCloudflareErrorPage = bodyText.length < 10000 &&
                        (bodyText.includes('error code: 1016') || bodyText.includes('Error 1016'));
                    if (isCloudflareErrorPage) {
                        log(`Got Cloudflare 1016 error page on attempt ${retry + 1}, body length: ${bodyText.length} `, 'hono-routes');
                        break; // Break inner loop, will retry in outer loop
                    }
                    // Return non-1016 error responses as-is
                    return {
                        response: new Response(bodyText, {
                            status: response.status,
                            statusText: response.statusText,
                            headers: response.headers,
                        }),
                        finalUrl: currentUrl
                    };
                }

                // If 200 OK, check if it's actually a meta-refresh redirect page (common for forms.gle with modern user-agents)
                const bodyText = await response.text();
                const metaRefreshMatch = bodyText.match(/<meta\s+http-equiv="refresh"\s+content="[^;]+;url=([^"]+)"/i)
                    || bodyText.match(/<meta\s+http-equiv=["']refresh["']\s+content=["'][^;]+;url=([^"']+)["']/i);

                if (metaRefreshMatch && metaRefreshMatch[1]) {
                    let refreshUrl = metaRefreshMatch[1].replace(/&amp;/g, '&');
                    currentUrl = refreshUrl.startsWith('http') ? refreshUrl : new URL(refreshUrl, currentUrl).toString();
                    log(`Followed meta-refresh redirect to: ${currentUrl}`, 'hono-routes');
                    continue;
                }

                // If no meta refresh, this is the real page!
                // We need to return a new Response because we already consumed the body text
                log(`Success! Returning finalUrl: ${currentUrl}`, 'hono-routes');
                return {
                    response: new Response(bodyText, { status: response.status, statusText: response.statusText, headers: response.headers }),
                    finalUrl: currentUrl
                };
            }
        } catch (e) {
            log(`Fetch attempt ${retry + 1} threw: ${e instanceof Error ? e.message : String(e)} `, 'hono-routes');
        }

        // Wait before retrying
        if (retry < MAX_RETRIES) {
            await new Promise(r => setTimeout(r, 1000 * (retry + 1)));
        }
    }

    // All retries exhausted — return a synthetic error response
    log('All fetch attempts exhausted, returning error', 'hono-routes');
    return {
        response: new Response(
            JSON.stringify({ error: 'error code: 1016' }),
            { status: 502, statusText: 'Bad Gateway' }
        ),
        finalUrl: url
    };
}

const buildFetchFailure = (status: number, statusText: string, bodyText: string | undefined) => {
    const normalizedBody = bodyText?.toLowerCase() || '';
    if (normalizedBody.includes('error code: 1016') || normalizedBody.includes('error 1016')) {
        return { status: 502, body: { success: false, error: "We couldn't reach Google Forms. Please try using the full form URL instead of a shortened link.", code: 'UPSTREAM_DNS_ERROR' } };
    }
    if (normalizedBody.includes('accounts.google.com') || normalizedBody.includes('servicelogin')) {
        return { status: 403, body: { success: false, error: 'Google requires sign-in to access this form. Make the form public and try again.', code: 'LOGIN_REQUIRED' } };
    }
    if (status === 403) {
        return { status: 403, body: { success: false, error: 'Google Form is not publicly accessible. Turn off sign-in requirements and try again.', code: 'FORM_ACCESS_DENIED' } };
    }
    if (status === 404) {
        return { status: 404, body: { success: false, error: 'Google Form not found. Check the link and try again.', code: 'FORM_NOT_FOUND' } };
    }
    if (status === 429) {
        return { status: 429, body: { success: false, error: 'Google rate-limited this request. Please retry shortly.', code: 'RATE_LIMITED' } };
    }
    return { status: 502, body: { success: false, error: `Failed to fetch form: ${status} ${statusText} `.trim(), code: 'FETCH_FAILED' } };
};

const buildParseFailure = (error: unknown) => {
    if (error instanceof z.ZodError) {
        return { status: 400, body: { success: false, error: 'Invalid request format', details: error.errors } };
    }
    if (error instanceof FormSchemaMismatchError) {
        return { status: 422, body: { success: false, error: 'Google Form schema mismatch', code: 'SCHEMA_MISMATCH' } };
    }
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('Invalid URL format') || message.includes('Could not extract form ID')) {
        return { status: 400, body: { success: false, error: 'Invalid Google Form URL. Use a public Google Forms link.', code: 'INVALID_URL' } };
    }
    if (message.includes('FB_PUBLIC_LOAD_DATA')) {
        return { status: 422, body: { success: false, error: 'Google Form schema mismatch', code: 'SCHEMA_MISMATCH' } };
    }
    return { status: 500, body: { success: false, error: message || 'Failed to parse form' } };
};

/**
 * Debug endpoint to check Supabase connection
 */
app.get('/api/debug', async (c) => {
    try {
        const hasUrl = !!process.env.VITE_SUPABASE_URL;
        const hasAnonKey = !!process.env.VITE_SUPABASE_ANON_KEY;
        const hasSecretKey = !!process.env.SUPABASE_SECRET_KEY;
        const hasServiceKey = !!process.env.SUPABASE_SERVICE_KEY;

        let dbStatus = "unchecked";
        let dbError = "none";

        let urlHost = "unknown";
        try {
            if (process.env.VITE_SUPABASE_URL) {
                urlHost = new URL(process.env.VITE_SUPABASE_URL).hostname;
            }
        } catch (e) {
            urlHost = "invalid_url";
        }

        try {
            // Attempt a real simple read to force a network request
            const { data, error } = await supabaseAdmin.from('forms').select('id').limit(1);
            if (error) {
                dbStatus = "failed_with_db_error";
                dbError = error.message;
            } else {
                dbStatus = "connected";
            }
        } catch (e: any) {
            dbStatus = `failed_with_exception`;
            dbError = e.message;
        }

        return c.json({
            status: "ok",
            env: { hasUrl, urlHost, hasAnonKey, hasSecretKey, hasServiceKey },
            db: dbStatus,
            dbError: dbError,
            workerTime: new Date().toISOString()
        });
    } catch (e: any) {
        return c.json({ error: e.message }, 500);
    }
});

/**
 * Mock /api/auth/user to prevent 404 errors from useAuth hook
 */
app.get('/api/auth/user', (c) => {
    return c.json({ user: null }, 200);
});

/**
 * Parse Google Form URL and extract form structure
 */
app.post('/api/parse', async (c) => {
    try {
        const body = await c.req.json();
        const parseRequest = parseFormRequestSchema.parse(body);
        let { url } = parseRequest;
        const clearCache = (body as any).clearCache;

        // Ensure URL has protocol
        if (!url.startsWith('http://') && !url.startsWith('https://')) {
            url = `https://${url}`;
        }

        // Strip unnecessary query parameters that can cause issues
        try {
            const parsedUrl = new URL(url);
            parsedUrl.searchParams.delete('usp');
            url = parsedUrl.toString();
        } catch { /* keep original URL if parsing fails */ }

        // Resolve forms.gle shortlinks to full docs.google.com URLs
        // Cloudflare Workers often can't follow these redirects (DNS error 1016)
        if (url.includes('forms.gle')) {
            try {
                log(`Resolving forms.gle shortlink: ${url}`, 'hono-routes');
                const redirectRes = await fetch(url, { redirect: 'manual' });
                const location = redirectRes.headers.get('location');
                if (location && location.includes('docs.google.com')) {
                    log(`Resolved to: ${location}`, 'hono-routes');
                    url = location;
                }
            } catch (e) {
                console.warn('Failed to resolve forms.gle shortlink:', e);
                // Continue with original URL as fallback
            }
        }

        log(`Parsing form URL: ${url}`, 'hono-routes');

        if (clearCache) {
            log(`Clearing cache for URL: ${url}`, 'hono-routes');
            formCache.delete(url);
        }

        const cacheKey = url;
        const cachedForm = !clearCache ? formCache.get(cacheKey) : null;

        if (cachedForm) {
            log('Returning cached form data', 'hono-routes');
            return c.json({ success: true, data: cachedForm });
        }

        const fetchResult = await fetchGoogleForm(url);
        const response = fetchResult.response;
        const resolvedUrl = fetchResult.finalUrl;

        if (!response.ok) {
            const responseText = await response.text();
            console.error(`Fetch failed for ${url}: ${response.status} ${response.statusText}`);
            const failure = buildFetchFailure(response.status, response.statusText, responseText);
            return c.json(failure.body, failure.status as any);
        }

        const html = await response.text();
        let formId: string;
        try {
            formId = extractFormId(resolvedUrl);
        } catch {
            return c.json({ success: false, error: 'Invalid Google Form URL. Use a public Google Forms link.', code: 'INVALID_URL' }, 400);
        }
        const parser = new GoogleFormParser(html, formId);
        const parsedForm = parser.parse();

        const questionsWithIds = parsedForm.questions.map((question, index) => ({
            ...question,
            id: `question_${Date.now()}_${index}_${Math.random().toString(36).substr(2, 9)}`,
            formId,
            title: question.text // Alias text to title for frontend compatibility
        }));

        const formWithIds = {
            ...parsedForm,
            id: formId,
            questions: questionsWithIds
        };

        const { questions, ...formDetails } = formWithIds;

        // Store in the nested { form, questions } format expected by frontend and api/publish
        formCache.set(cacheKey, { form: formDetails, questions } as any);
        if (formId) {
            formCache.set(formId, { form: formDetails, questions } as any);
        }

        log(`Successfully parsed form: ${parsedForm.title}`, 'hono-routes');

        return c.json({ success: true, data: { form: formDetails, questions } });
    } catch (error) {
        console.error('Error parsing form:', error);
        const failure = buildParseFailure(error);
        return c.json(failure.body, failure.status as any);
    }
});

/**
 * Publish form to database
 */
app.post('/api/publish', optionalAuth, async (c) => {
    try {
        const body = await c.req.json();
        const { form, questions } = body;
        const user = c.get('user');
        const userId = user?.id || null;

        if (!form || !questions) {
            return c.json({ success: false, error: 'Missing form or questions data' }, 400);
        }

        log(`Publishing form: ${form.title}`, 'hono-routes');

        let savedForm = await storage.getForm(form.id);

        // If it doesn't exist by uuid, try by external_form_id
        if (!savedForm) {
            savedForm = await storage.getFormByGoogleId(form.id);
        }

        if (!savedForm) {
            savedForm = await storage.createForm({
                title: form.title,
                description: form.description || undefined,
                actionUrl: form.actionUrl,
                totalQuestions: questions.length,
                theme: form.theme || "indigo",
                sections: form.sections || null,
                requiresLogin: form.requiresLogin || false,
                originalUrl: form.original_url || form.originalUrl || form.actionUrl,
                userId: userId
            });

            // Generate form ID mapping for questions
            for (const question of questions) {
                try {
                    await storage.createQuestion({
                        formId: savedForm.id,
                        fieldName: question.fieldName || question.field_name || undefined,
                        title: question.text || question.title || 'Untitled Question',
                        description: question.description || null,
                        type: question.type,
                        required: question.required,
                        options: question.options || null,
                        orderIndex: question.order || question.order_index || 0,
                        sectionId: question.sectionId || question.section_id || null
                    });
                } catch (qErr) {
                    console.warn(`Failed to save question: ${qErr}`);
                }
            }

            // Create form claim for ownership attribution
            try {
                await storage.createFormClaim(savedForm.id, userId);
            } catch (claimErr) {
                console.warn('Failed to create form claim:', claimErr);
            }
        } else {
            // Form already exists — apply any customization updates from the payload
            const needsUpdate =
                (form.theme && form.theme !== savedForm.theme) ||
                (form.title && form.title !== savedForm.title) ||
                (form.description !== undefined && form.description !== savedForm.description);

            if (needsUpdate) {
                const updatedForm = {
                    ...savedForm,
                    theme: form.theme || savedForm.theme,
                    title: form.title || savedForm.title,
                    description: form.description !== undefined ? form.description : savedForm.description,
                };
                const result = await storage.updateForm(savedForm.id, updatedForm);
                if (result) savedForm = result;
                log(`Updated existing form ${savedForm.id} with new customizations`, 'hono-routes');
            }

            // Re-sync questions in case parsing has improved
            try {
                await storage.deleteQuestionsByFormId(savedForm.id);
                for (const question of questions) {
                    await storage.createQuestion({
                        formId: savedForm.id,
                        fieldName: question.fieldName || question.field_name || undefined,
                        title: question.text || question.title || 'Untitled Question',
                        description: question.description || null,
                        type: question.type,
                        required: question.required,
                        options: question.options || null,
                        orderIndex: question.order || question.order_index || 0,
                        sectionId: question.sectionId || question.section_id || null
                    });
                }
            } catch (qErr) {
                console.warn('Failed to re-sync questions:', qErr);
            }
        }

        // Generate return links
        const baseUrl = c.req.header('origin') || 'https://fyll.cc';
        const shareLink = `${baseUrl}${savedForm.beautified_url}`;

        return c.json({
            success: true,
            data: savedForm,
            shareLink
        });
    } catch (error: any) {
        console.error('Error publishing form:', error);
        return c.json({ success: false, error: error.message || 'Failed to publish form' }, 500);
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

        const expandGridAnswers = (
            inputAnswers: Record<string, string | string[]>,
            questionsForExpansion: Array<{ fieldName?: string; type?: string; options?: Array<{ value: string; text: string; entryId?: string }> }>
        ): Record<string, string | string[]> => {
            const expanded: Record<string, string | string[]> = { ...inputAnswers };
            for (const q of questionsForExpansion) {
                if (!q?.fieldName || !q?.type) continue;
                if (q.type !== 'multiple_choice_grid' && q.type !== 'checkbox_grid') continue;
                if (!q.options || q.options.length === 0) continue;
                const raw = expanded[q.fieldName];
                if (!raw) continue;
                const selections = Array.isArray(raw) ? raw : [raw];
                const rowSelections = new Map<string, string[]>();
                for (const sel of selections) {
                    if (typeof sel !== 'string') continue;
                    const [rowVal, colVal] = sel.split(':::');
                    if (!rowVal || !colVal) continue;
                    const normalizedRow = normalizeLabelKey(rowVal);
                    const rowKey = normalizedRow || String(rowVal);
                    const list = rowSelections.get(rowKey) || [];
                    list.push(colVal);
                    rowSelections.set(rowKey, list);
                }
                if (rowSelections.size === 0) continue;
                let didExpand = false;
                for (const rowOpt of q.options) {
                    const entryId = rowOpt.entryId;
                    const rowKey = rowOpt.value ?? rowOpt.text;
                    if (!entryId || !rowKey) continue;
                    const normalizedRowKey = normalizeLabelKey(String(rowKey));
                    const lookupKey = normalizedRowKey || String(rowKey);
                    const cols = rowSelections.get(lookupKey);
                    if (!cols || cols.length === 0) continue;
                    const entryName = normalizeEntryFieldName(entryId.startsWith('entry.') ? entryId : `entry.${entryId}`);
                    expanded[entryName] = q.type === 'checkbox_grid' ? cols : cols[0];
                    didExpand = true;
                }
                if (didExpand) {
                    delete expanded[q.fieldName];
                }
            }
            return expanded;
        };

        const expandSubmitQuestions = (
            sourceQuestions: Array<{ fieldName?: string; type?: string; required?: boolean; sectionId?: string | null; options?: Array<{ entryId?: string }> }>
        ) => {
            const expanded: Array<{ fieldName: string; type: any; required: boolean; sectionId?: string | null }> = [];
            for (const q of sourceQuestions) {
                if (!q?.fieldName || !q?.type) continue;
                if (q.type === 'multiple_choice_grid' || q.type === 'checkbox_grid') {
                    const rows = (q.options || [])
                        .map(opt => {
                            const entryId = opt.entryId;
                            if (!entryId) return null;
                            const entryName = normalizeEntryFieldName(entryId.startsWith('entry.') ? entryId : `entry.${entryId}`);
                            return {
                                fieldName: entryName,
                                type: q.type === 'checkbox_grid' ? 'checkboxes' : 'multiple_choice',
                                required: !!q.required,
                                sectionId: q.sectionId || null
                            };
                        })
                        .filter(Boolean) as Array<{ fieldName: string; type: any; required: boolean; sectionId?: string | null }>;
                    if (rows.length > 0) {
                        expanded.push(...rows);
                        continue;
                    }
                }
                expanded.push({
                    fieldName: q.fieldName,
                    type: q.type,
                    required: !!q.required,
                    sectionId: q.sectionId || null
                });
            }
            return expanded;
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
            const submitQuestions = expandSubmitQuestions(cachedForm.questions.filter(q => q.fieldName).map(q => ({ ...q, fieldName: q.fieldName || undefined })) as any);
            const submitter = new GoogleFormSubmitter(
                cachedForm.actionUrl,
                cachedForm.hiddenTokens,
                submitQuestions,
                new Set(skippedSectionIds || []),
                new Set(skippedFieldNames || []),
                cachedForm.sections || []
            );
            const mappedAnswers = mapAnswersToEntryIds(answers, cachedForm.questions.filter(q => q.text && q.fieldName).map(q => ({ text: q.text!, fieldName: q.fieldName || '' })));
            const expandedAnswers = expandGridAnswers(mappedAnswers, cachedForm.questions.map(q => ({ ...q, fieldName: q.fieldName || undefined })));
            result = await submitter.submit(expandedAnswers);

            // Try to resolve UUID for storage if we have a Google ID
            const gId = extractFormId(formUrl || '') || formId;
            if (gId) {
                const dbForm = await storage.getFormByGoogleId(gId);
                if (dbForm) {
                    responseFormId = dbForm.id;
                }
            }
        } else if (formId) {
            let resolvedFormId = formId;
            // Try by ID first (UUID)
            let form = await storage.getForm(formId);

            // If not found, try by Google ID
            if (!form) {
                form = await storage.getFormByGoogleId(formId);
            }

            // If still not found, try by beautified URL
            if (!form) {
                form = await storage.getFormByBeautifiedUrl(`/f/${formId}`) || await storage.getFormByBeautifiedUrl(`/form/${formId}`);
            }

            if (form) {
                resolvedFormId = form.id;
            } else {
                return c.json({ success: false, error: 'Form not found' }, 400);
            }
            responseFormId = resolvedFormId;

            const questions = await storage.getQuestionsByFormId(resolvedFormId);
            let submitQuestions = expandSubmitQuestions(questions.filter(q => q.fieldName).map(q => ({
                fieldName: q.fieldName || undefined,
                type: q.type as any,
                required: q.required,
                sectionId: q.sectionId || q.section_id || null,
                options: (q as any).options
            })));
            let hiddenTokens: Record<string, string> = {};
            let actionUrl = form.actionUrl;
            let mappingQuestions = questions.filter(q => q.text && q.fieldName).map(q => ({ text: q.text!, fieldName: q.fieldName || '' }));
            let expansionQuestions: Array<any> = questions.filter(q => q.fieldName).map(q => ({ ...q, fieldName: q.fieldName || undefined }));
            let submitSections = form.sections || [];

            try {
                let googleFormId = form.external_form_id;

                // Try to extract Google ID from original URL if not present
                if ((!googleFormId || googleFormId === 'unknown') && form.original_url) {
                    try {
                        googleFormId = extractFormId(form.original_url);
                    } catch { }
                }

                // Try to extract Google ID from action URL if not present
                if ((!googleFormId || googleFormId === 'unknown') && form.actionUrl) {
                    try {
                        googleFormId = extractFormId(form.actionUrl);
                    } catch { }
                }

                let viewUrl = form.actionUrl ? form.actionUrl.replace(/\/formResponse(?:\?.*)?$/, '/viewform') : '';

                // If viewUrl is effectively just the actionUrl (replacement didn't change anything or wasn't needed)
                // or if it is empty, try to construct it from the Google ID
                if ((!viewUrl || viewUrl === form.actionUrl) && googleFormId && googleFormId !== 'unknown') {
                    viewUrl = `https://docs.google.com/forms/d/e/${googleFormId}/viewform`;
                }

                // Fallback: if we still don't have a viewUrl but have original_url
                if (!viewUrl && form.original_url && form.original_url.includes('docs.google.com')) {
                    viewUrl = form.original_url;
                }

                // Ensure actionUrl is set if missing
                if (!actionUrl && googleFormId && googleFormId !== 'unknown') {
                    actionUrl = `https://docs.google.com/forms/d/e/${googleFormId}/formResponse`;
                }

                if (viewUrl) {
                    const response = await fetch(viewUrl, {
                        headers: { 'User-Agent': 'Mozilla/5.0' }
                    });

                    if (response.ok) {
                        const html = await response.text();
                        const parser = new GoogleFormParser(html, resolvedFormId);
                        const parsedForm = parser.parse();
                        hiddenTokens = parsedForm.hiddenTokens || {};
                        actionUrl = parsedForm.actionUrl || form.actionUrl;
                        submitQuestions = expandSubmitQuestions(parsedForm.questions.filter(q => q.fieldName).map(q => ({ ...q, fieldName: q.fieldName || undefined })) as any);
                        mappingQuestions = parsedForm.questions.filter(q => q.text && q.fieldName).map(q => ({ text: q.text!, fieldName: q.fieldName || '' }));
                        expansionQuestions = parsedForm.questions.filter(q => q.fieldName).map(q => ({ ...q, fieldName: q.fieldName || undefined }));
                        submitSections = parsedForm.sections || [];
                    }
                }
            } catch (tokenErr) {
                console.warn('Error retrieving hidden tokens:', tokenErr);
            }

            const submitter = new GoogleFormSubmitter(actionUrl || '', hiddenTokens, submitQuestions, new Set(skippedSectionIds || []), new Set(skippedFieldNames || []), submitSections);
            const mappedAnswers = mapAnswersToEntryIds(answers, mappingQuestions);
            const expandedAnswers = expandGridAnswers(mappedAnswers, expansionQuestions as any);
            result = await submitter.submit(expandedAnswers);
        } else {
            return c.json({ success: false, error: 'Form not found in cache' }, 400);
        }

        if (result.success) {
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

        // 1. Check in-memory cache first (crucial since Supabase writes are currently failing)
        let cachedForm: any = formCache.get(id);
        if (!cachedForm) {
            cachedForm = formCache.get(`/f/${id}`) || formCache.get(`/form/${id}`);
        }

        if (cachedForm) {
            // Reconstruct the response format expected by the frontend
            const { questions, ...formDetails } = cachedForm;
            return c.json({ success: true, data: { form: formDetails, questions: questions || [] } });
        }

        // 2. Fallback to storage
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

        // Update cache if present (crucial for forms that failed to save to Supabase)
        let cachedForm: any = formCache.get(id) || formCache.get(`/f/${id}`) || formCache.get(`/form/${id}`);
        if (cachedForm) {
            cachedForm.theme = theme;
            formCache.set(id, cachedForm);
            if (cachedForm.beautified_url) formCache.set(cachedForm.beautified_url, cachedForm);

            // Fire-and-forget update to DB in case it actually exists
            storage.updateFormTheme(id, theme).catch(() => { });

            return c.json({ success: true, data: cachedForm });
        }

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

        // Update cache if present
        let cachedForm: any = formCache.get(id) || formCache.get(`/f/${id}`) || formCache.get(`/form/${id}`);
        if (cachedForm) {
            cachedForm.theme = theme !== undefined ? theme : cachedForm.theme;
            cachedForm.intro_page = introPage !== undefined ? introPage : cachedForm.intro_page;
            cachedForm.title = title !== undefined ? title : cachedForm.title;
            cachedForm.description = description !== undefined ? description : cachedForm.description;
            cachedForm.updated_at = new Date().toISOString();

            formCache.set(id, cachedForm);
            if (cachedForm.beautified_url) formCache.set(cachedForm.beautified_url, cachedForm);

            const updatedFormWithoutQuestions = { ...cachedForm };
            delete updatedFormWithoutQuestions.questions;

            // Fire-and-forget update to DB in case it actually exists
            storage.updateForm(id, updatedFormWithoutQuestions).catch(() => { });

            return c.json({ success: true, data: cachedForm });
        }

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

app.get('/api/debug-parse', async (c) => {
    let testUrl = c.req.query('url') || 'https://docs.google.com/forms/d/e/1FAIpQLSdvjHDjbO4KdMV20I-_9PmGEByAPyBhD7SERnXFoCVxh7oJYg/viewform';
    const steps: any[] = [];
    let html = '';
    try {
        const fetchResult = await fetchGoogleForm(testUrl);
        const response = fetchResult.response;
        testUrl = fetchResult.finalUrl;
        steps.push({ step: 'fetch', status: response.status, url: testUrl, ok: response.ok });
        if (!response.ok) {
            const t = await response.text();
            steps.push({ step: 'fetch_body', len: t.length, preview: t.substring(0, 300), has1016: t.includes('error code: 1016') });
            return c.json({ success: false, steps });
        }
        html = await response.text();
        steps.push({ step: 'html', len: html.length, hasTitle: html.includes('<title>') });
    } catch (e) { steps.push({ step: 'fetch_err', msg: String(e) }); return c.json({ success: false, steps }); }
    let formId = '';
    try { formId = extractFormId(testUrl); steps.push({ step: 'id', formId }); }
    catch (e) { steps.push({ step: 'id_err', msg: String(e) }); return c.json({ success: false, steps }); }
    try {
        const parser = new GoogleFormParser(html, formId);
        const parsed = parser.parse();
        steps.push({ step: 'parse', title: parsed.title, qCount: parsed.questions?.length, action: parsed.actionUrl?.substring(0, 80) });
    } catch (e) {
        const m = e instanceof Error ? e.message : String(e);
        steps.push({ step: 'parse_err', type: e?.constructor?.name, msg: m.substring(0, 500), has1016: m.includes('1016') });
        return c.json({ success: false, steps });
    }
    try { await storage.getForm(formId); steps.push({ step: 'storage_ok' }); }
    catch (e) { steps.push({ step: 'storage_err', msg: String(e).substring(0, 200) }); }
    return c.json({ success: true, steps });
});

export default app;
