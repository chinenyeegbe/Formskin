import express from 'express';
import { createServer } from 'http';
import { z } from 'zod';
import { GoogleFormParser, extractFormId } from './form-parser.js';
import { GoogleFormSubmitter, buildSubmissionFormData } from './form-submitter.js';
import { normalizeEntryFieldName, isValidEntryFieldName } from './utils/entries.js';
import { log } from './vite.js';
import { formCache } from './cache.js';
import { storage } from './storage.js';
import { parseFormRequestSchema, submitFormRequestSchema, type Form } from '../shared/schema.js';
import { supabaseAuthMiddleware } from './supabaseAuth.js';

/**
 * Fetch a Google Form with retry logic and manual redirect handling
 * to reliably handle forms.gle shortlinks and circumvent Cloudflare 1016 errors
 */
async function fetchGoogleForm(url: string): Promise<{ response: globalThis.Response, finalUrl: string }> {
  const MAX_REDIRECTS = 5;
  const MAX_RETRIES = 2;

  const baseHeaders = {
    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9',
    'Upgrade-Insecure-Requests': '1',
  };

  const headerProfiles = [
    { 'User-Agent': 'Mozilla/5.0' }, // Minimal UA forces Google to return a standard 302 for forms.gle
    baseHeaders,
    { ...baseHeaders, 'Sec-Fetch-Dest': 'document', 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Site': 'none', 'Sec-Fetch-User': '?1' },
  ];

  for (let retry = 0; retry <= MAX_RETRIES; retry++) {
    let currentUrl = url;
    const headers = headerProfiles[retry % headerProfiles.length];

    try {
      for (let redirectCount = 0; redirectCount < MAX_REDIRECTS; redirectCount++) {
        console.log(`[fetchGoogleForm] Attempt ${retry + 1}, Redirect ${redirectCount}: fetching ${currentUrl} with headers`, headers);
        const response = await fetch(currentUrl, { headers, redirect: 'manual' });
        console.log(`[fetchGoogleForm] Response ${response.status} ${response.statusText}`);

        if (response.status >= 300 && response.status < 400) {
          const location = response.headers.get('location');
          console.log(`[fetchGoogleForm] 3xx Redirect location:`, location);
          if (!location) break;
          currentUrl = location.startsWith('http') ? location : new URL(location, currentUrl).toString();
          continue;
        }
        if (!response.ok) {
          const bodyText = await response.text();
          console.log(`[fetchGoogleForm] Not OK response length:`, bodyText.length);
          const isCloudflareErrorPage = bodyText.length < 10000 && (bodyText.includes('error code: 1016') || bodyText.includes('Error 1016'));
          if (isCloudflareErrorPage) {
            console.log(`[fetchGoogleForm] Cloudflare 1016 Error page detected!`);
            break;
          }
          return {
            response: new Response(bodyText, { status: response.status, statusText: response.statusText, headers: response.headers }),
            finalUrl: currentUrl
          };
        }

        // If 200 OK, check if it's actually a meta-refresh redirect page (common for forms.gle with modern user-agents)
        const bodyText = await response.text();
        const metaRefreshMatch = bodyText.match(/<meta\s+http-equiv="refresh"\s+content="[^;]+;url=([^"]+)"/i)
          || bodyText.match(/<meta\s+http-equiv=["']refresh["']\s+content=["'][^;]+;url=([^"']+)["']/i);

        if (metaRefreshMatch && metaRefreshMatch[1]) {
          let refreshUrl = metaRefreshMatch[1].replace(/&amp;/g, '&');
          console.log(`[fetchGoogleForm] HTML Meta Refresh found:`, refreshUrl);
          currentUrl = refreshUrl.startsWith('http') ? refreshUrl : new URL(refreshUrl, currentUrl).toString();
          continue;
        }

        console.log(`[fetchGoogleForm] Success! Returning finalUrl:`, currentUrl);
        // If no meta refresh, this is the real page!
        // We need to return a new Response because we already consumed the body text
        return {
          response: new Response(bodyText, { status: response.status, statusText: response.statusText, headers: response.headers }),
          finalUrl: currentUrl
        };
      }
    } catch (e) {
      console.log(`[fetchGoogleForm] Fetch attempt ${retry + 1} threw error`, e);
    }

    if (retry < MAX_RETRIES) await new Promise(r => setTimeout(r, 1000 * (retry + 1)));
  }

  return {
    response: new Response(JSON.stringify({ error: 'error code: 1016' }), { status: 502, statusText: 'Bad Gateway' }),
    finalUrl: url
  };
}

const router = express.Router();

/**
 * Parse Google Form URL and extract form structure
 */
router.post('/api/parse', async (req, res) => {
  try {
    // Validate request body
    const parseRequest = parseFormRequestSchema.parse(req.body);
    const { url, clearCache } = parseRequest;

    log(`Parsing form URL: ${url}`, 'routes');

    // Clear cache if requested
    if (clearCache) {
      log(`Clearing cache for URL: ${url}`, 'routes');
      formCache.delete(url);
    }

    // Check cache first (only if not clearing)
    const cacheKey = url;
    const cachedForm = !clearCache ? formCache.get(cacheKey) : null;

    if (cachedForm) {
      log('Returning cached form data', 'routes');
      return res.json({
        success: true,
        data: cachedForm
      });
    }

    // Fetch the form HTML with redirect resolution
    const fetchResult = await fetchGoogleForm(url);
    const response = fetchResult.response;
    const resolvedUrl = fetchResult.finalUrl;

    if (!response.ok) {
      throw new Error(`Failed to fetch form: ${response.status} ${response.statusText}`);
    }

    const html = await response.text();

    // Extract form ID from resolved URL
    const formId = extractFormId(resolvedUrl);

    // Parse the form
    const parser = new GoogleFormParser(html, formId);
    const parsedForm = parser.parse();

    // Add IDs to questions for frontend compatibility
    const questionsWithIds = parsedForm.questions.map((question, index) => ({
      ...question,
      id: `question_${Date.now()}_${index}_${Math.random().toString(36).substr(2, 9)}`,
      formId
    }));

    const formWithIds = {
      ...parsedForm,
      id: formId, // Add the form ID to the top level
      questions: questionsWithIds
    };

    const { questions, ...formDetails } = formWithIds;

    // Store in the nested { form, questions } format expected by frontend and api/publish
    formCache.set(cacheKey, { form: formDetails, questions } as any);
    if (formId) {
      formCache.set(formId, { form: formDetails, questions } as any);
    }

    log(`Successfully parsed form: ${parsedForm.title}`, 'routes');
    const totalQuestions = parsedForm.sections ?
      parsedForm.sections.reduce((acc: number, section: any) => acc + (section.questionIds?.length || 0), 0) :
      parsedForm.questions.length;
    log(`Found ${parsedForm.sections?.length || 0} sections with ${totalQuestions} total questions`, 'routes');

    res.json({
      success: true,
      data: { form: formDetails, questions }
    });

  } catch (error) {
    console.error('Error parsing form:', error);

    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: 'Invalid request format',
        details: error.errors
      });
    }

    if (error instanceof Error) {
      return res.status(500).json({
        success: false,
        error: error.message
      });
    }

    res.status(500).json({
      success: false,
      error: 'Failed to parse form'
    });
  }
});





/**
 * Publish form to database
 */
router.post('/api/publish', async (req, res) => {
  try {
    const body = req.body;
    const { form, questions } = body;

    if (!form || !questions) {
      return res.status(400).json({ success: false, error: 'Missing form or questions data' });
    }

    log(`Publishing form: ${form.title}`, 'routes');

    let savedForm: any = null;
    try {
      savedForm = await storage.getForm(form.id);
    } catch (e) {
      // Ignore if ID format is invalid
    }

    // Try finding it by Google Form ID to prevent duplicate constraints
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
        originalUrl: form.original_url || form.originalUrl || form.actionUrl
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
    } else {
      // Form exists, update it with new theme & customizations
      log(`Updating existing form ${savedForm.id} with new customizations`, 'routes');
      const updatedFormResult = await storage.updateForm(savedForm.id, {
        ...form,
        totalQuestions: questions.length
      } as any);

      if (updatedFormResult) {
        savedForm = updatedFormResult;
      }
    }

    // Generate return links
    const baseUrl = req.headers.origin || 'https://fyll.cc';
    const shareLink = `${baseUrl}${savedForm.beautified_url}`;

    return res.json({
      success: true,
      data: savedForm,
      shareLink
    });
  } catch (error: any) {
    console.error('Error publishing form:', error);
    return res.status(500).json({ success: false, error: error.message || 'Failed to publish form' });
  }
});

/**
 * Submit form response to Google Forms
 */
router.post('/api/submit', async (req, res) => {
  try {
    const body = req.body;
    const { formUrl, formId, answers, skippedSectionIds, skippedFieldNames } = body;

    if ((!formUrl && !formId) || !answers) {
      return res.status(400).json({ success: false, error: 'Missing formUrl or formId, or answers' });
    }

    log(`Submitting form response to: ${formUrl || formId}`, 'routes');

    const cacheKey = formUrl || formId;
    const cachedForm = cacheKey ? formCache.get(cacheKey) : null;

    const normalizeLabelKey = (s: string) => {
      try {
        return (s || '').toLowerCase().replace(/\s+/g, ' ').trim().replace(/["'\`’“”\(\)\[\]\{\}:;,.!?]/g, '').replace(/\s+/g, ' ');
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
      const submitQuestions = expandSubmitQuestions(cachedForm.questions.filter((q: any) => q.fieldName).map((q: any) => ({ ...q, fieldName: q.fieldName || undefined })));
      const submitter = new GoogleFormSubmitter(
        (cachedForm as any).form?.actionUrl || (cachedForm as any).actionUrl,
        (cachedForm as any).form?.hiddenTokens || (cachedForm as any).hiddenTokens,
        submitQuestions,
        new Set(skippedSectionIds || []),
        new Set(skippedFieldNames || []),
        (cachedForm as any).form?.sections || (cachedForm as any).sections || []
      );
      const mappedAnswers = mapAnswersToEntryIds(answers, cachedForm.questions.filter((q: any) => q.text && q.fieldName).map((q: any) => ({ text: q.text!, fieldName: q.fieldName || '' })));
      const expandedAnswers = expandGridAnswers(mappedAnswers, cachedForm.questions.map((q: any) => ({ ...q, fieldName: q.fieldName || undefined })));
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
        return res.status(400).json({ success: false, error: 'Form not found' });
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

        if ((!googleFormId || googleFormId === 'unknown') && form.original_url) {
          try { googleFormId = extractFormId(form.original_url); } catch { }
        }

        if ((!googleFormId || googleFormId === 'unknown') && form.actionUrl) {
          try { googleFormId = extractFormId(form.actionUrl); } catch { }
        }

        let viewUrl = form.actionUrl ? form.actionUrl.replace(/\/formResponse(?:\?.*)?$/, '/viewform') : '';

        if ((!viewUrl || viewUrl === form.actionUrl) && googleFormId && googleFormId !== 'unknown') {
          viewUrl = `https://docs.google.com/forms/d/e/${googleFormId}/viewform`;
        }

        if (!viewUrl && form.original_url && form.original_url.includes('docs.google.com')) {
          viewUrl = form.original_url;
        }

        if (!actionUrl && googleFormId && googleFormId !== 'unknown') {
          actionUrl = `https://docs.google.com/forms/d/e/${googleFormId}/formResponse`;
        }

        if (viewUrl) {
          const response = await fetch(viewUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } });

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
      return res.status(400).json({ success: false, error: 'Form not found in cache' });
    }

    if (result.success) {
      return res.json({
        success: true,
        message: 'Form submitted successfully',
        redirectUrl: result.googleResponse?.redirectUrl
      });
    } else {
      return res.status(400).json({ success: false, error: result.error || 'Form submission failed' });
    }
  } catch (error) {
    console.error('Error submitting form:', error);
    return res.status(500).json({ success: false, error: error instanceof Error ? error.message : 'Failed to submit form' });
  }
});

/**
 * Get form by ID (from database)
 */
router.get('/api/forms/:id', async (req, res) => {
  try {
    const { id } = req.params;

    let form = await storage.getForm(id);

    if (!form) {
      // Try to find by beautified URL or external ID
      form = await storage.getFormByBeautifiedUrl(`/f/${id}`) ||
        await storage.getFormByBeautifiedUrl(`/form/${id}`) ||
        await storage.getFormByGoogleId(id);

      if (!form) {
        return res.status(404).json({
          success: false,
          error: 'Form not found'
        });
      }
    }

    // Get questions for the form
    const questions = await storage.getQuestionsByFormId(form.id);

    res.json({
      success: true,
      data: {
        form,
        questions
      }
    });
  } catch (error) {
    console.error('Error fetching form:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch form'
    });
  }
});

/**
 * Analytics
 */
router.post('/api/analytics', async (req, res) => {
  try {
    const body = req.body;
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
      return res.json({ success: true, count: created.length });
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
    return res.json({ success: true, id: analyticsEvent.id });
  } catch (error) {
    console.error('Error creating analytics event:', error);
    return res.status(500).json({ success: false });
  }
});

router.get('/api/forms/:id/analytics', async (req, res) => {
  try {
    const { id } = req.params;
    const events = await storage.getAnalyticsEvents(id);
    return res.json({ success: true, data: events });
  } catch (error) {
    console.error('Error getting analytics events:', error);
    return res.status(500).json({ success: false });
  }
});





/**
 * Health check endpoint
 */
router.get('/api/health', (req, res) => {
  res.json({
    success: true,
    status: 'healthy',
    timestamp: new Date().toISOString(),
    cache: formCache.getStats()
  });
});

/**
 * Test endpoint for parsing HTML content directly
 */
router.post('/api/test-parse', async (req, res) => {
  try {
    const { html, debug } = req.body;

    if (!html) {
      return res.status(400).json({
        success: false,
        error: 'HTML content is required'
      });
    }

    // Use a test form ID
    const formId = 'test-form-id';

    // Parse the form
    const parser = new GoogleFormParser(html, formId);

    if (debug) {
      // Add debug information
      const cheerio = await import('cheerio');
      const $ = cheerio.load(html);

      const questionContainers = $('.freebirdFormviewerViewItemsItemItem');
      log(`Found ${questionContainers.length} question containers`, 'routes');

      questionContainers.each((index, element) => {
        const $element = $(element);
        const titleElement = $element.find('.freebirdFormviewerViewItemsItemItemTitle');
        log(`Question ${index}: "${titleElement.text().trim()}"`, 'routes');
      });
    }

    const parsedForm = parser.parse();

    res.json({
      success: true,
      form: parsedForm
    });
  } catch (error) {
    console.error('Error parsing form:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred'
    });
  }
});

/**
 * Dev-only: Load local test-form.html into storage for UI verification
 */
async function loadLocalTestForm(res: express.Response) {
  try {
    const formId = 'test-form';
    const fs = await import('fs');
    const path = await import('path');
    const filePath = path.resolve(process.cwd(), 'test-form.html');

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, error: 'test-form.html not found' });
    }

    const html = await fs.promises.readFile(filePath, 'utf-8');
    const parser = new GoogleFormParser(html, formId);
    const parsedForm = parser.parse();

    // Cache parsed test form by formId for submit lookups
    try {
      const questionsWithIds = parsedForm.questions.map((q, index) => ({
        ...q,
        id: `question_${Date.now()}_${index}_${Math.random().toString(36).substr(2, 9)}`,
        formId,
      }));
      const formWithIds = { ...parsedForm, id: formId, questions: questionsWithIds } as any;
      formCache.set(formId, formWithIds);
    } catch (e) {
      console.warn('Failed to cache test form by formId:', e);
    }

    // Save or update form
    const existingForm = await storage.getForm(formId);
    const formData = {
      originalUrl: 'test-form.html',
      title: parsedForm.title,
      description: parsedForm.description || undefined,
      actionUrl: parsedForm.actionUrl,
      totalQuestions: parsedForm.questions.length,
      theme: 'indigo',
      sections: parsedForm.sections || undefined,
      requiresLogin: parsedForm.requiresLogin || false,
      introPage: undefined
    };

    if (!existingForm) {
      await storage.createForm(formData, formId);
    } else {
      // Simple update path via theme endpoint or direct storage write if available
      await storage.createForm(formData, formId);
    }

    // Clear existing questions
    await storage.deleteQuestionsByFormId(formId);

    // Save questions
    let order = 0;
    for (const q of parsedForm.questions) {
      await storage.createQuestion({
        formId,
        fieldName: q.fieldName,
        title: q.text || 'Untitled Question',
        description: q.description || undefined,
        type: q.type,
        required: q.required,
        options: q.options || undefined,
        orderIndex: order++,
        sectionId: q.sectionId || undefined
      });
    }

    return res.json({ success: true, id: formId });
  } catch (error) {
    console.error('Error loading test form:', error);
    return res.status(500).json({ success: false, error: 'Failed to load test form' });
  }
}

router.post('/api/dev/load-test-form', async (_req, res) => loadLocalTestForm(res));
router.get('/api/dev/load-test-form', async (_req, res) => loadLocalTestForm(res));

// Auth routes  
router.get('/api/auth/user', supabaseAuthMiddleware, async (req: any, res) => {
  try {
    const userId = req.user?.id;
    const user = await storage.getUser(userId);
    res.json(user);
  } catch (error) {
    console.error("Error fetching user:", error);
    res.status(500).json({ message: "Failed to fetch user" });
  }
});



// Update form customization (theme + intro page + form details)
router.patch('/api/forms/:id/customize', async (req, res) => {
  try {
    const { id } = req.params;
    const { theme, introPage, title, description } = req.body;

    const form = await storage.getForm(id);
    if (!form) {
      return res.status(404).json({ message: 'Form not found' });
    }

    // Use a strictly typed variable to avoid Form | undefined assignments
    let finalForm: Form = form;
    let hasUpdates = false;

    // Update theme if provided
    if (theme) {
      const themed = await storage.updateFormTheme(id, theme);
      if (!themed) {
        return res.status(500).json({ message: 'Failed to update theme' });
      }
      finalForm = themed;
      hasUpdates = true;
    }

    // Update form details (title/description) if provided
    if (title !== undefined || description !== undefined) {
      if (title !== undefined) {
        finalForm.title = title;
      }
      if (description !== undefined) {
        finalForm.description = description;
      }
      hasUpdates = true;
    }

    // Update intro page if provided
    if (introPage !== undefined) {
      finalForm.intro_page = introPage;
      hasUpdates = true;
    }

    // Save all updates if any were made
    if (hasUpdates) {
      const persisted = await storage.updateForm(id, finalForm);
      return res.json(persisted);
    }

    res.status(400).json({ message: 'No updates provided' });
  } catch (error) {
    console.error('Update customize error:', error);
    res.status(500).json({ message: 'Failed to update form' });
  }
});





// Fetch stored responses for a form
router.get('/api/forms/:id/responses', async (req, res) => {
  try {
    const formId = req.params.id;
    if (!formId || typeof formId !== 'string') {
      return res.status(400).json({ message: 'Invalid form id' });
    }

    const form = await storage.getForm(formId);
    if (!form) {
      return res.status(404).json({ message: 'Form not found' });
    }

    const responses = await storage.getResponsesByFormId(formId);
    res.json({ formId, count: responses.length, responses });
  } catch (error) {
    console.error('Get responses error:', error);
    res.status(500).json({ message: 'Failed to fetch responses' });
  }
});

// Serve embed JavaScript
router.get('/embed.js', (req, res) => {
  res.setHeader('Content-Type', 'application/javascript');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, max-age=3600'); // Cache for 1 hour
  res.sendFile('embed.js', { root: './client/public' });
});

// Submit form response endpoint logic has moved up to line 298.

// Backward-compatible route: /api/forms/:id/submit
// Accepts body { answers: Record<string, string | string[]> }
// Delegates to the same submission logic as /api/submit
router.post('/api/forms/:id/submit', async (req, res) => {
  try {
    const formId = req.params.id;
    const answers = req.body?.answers;

    // Validate presence before schema parse mapping
    if (!formId || !answers || typeof answers !== 'object') {
      return res.status(400).json({ message: 'Invalid request data' });
    }

    // Reuse existing schema to validate shape
    const { formId: validatedFormId, answers: validatedAnswers } = submitFormRequestSchema.parse({ formId, answers });

    await processFormSubmission(res, validatedFormId, validatedAnswers);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Invalid request data' });
    }
    console.error('Route handler error:', error);
    if (!res.headersSent) {
      res.status(500).json({ message: 'Internal server error' });
    }
  }
});

/**
 * Core logic for handling form submissions
 * Shared by /api/submit and /api/forms/:id/submit
 */
async function processFormSubmission(res: express.Response, formId: string, answers: Record<string, any>) {
  try {
    const form = await storage.getForm(formId);
    if (!form) {
      return res.status(404).json({ message: 'Form not found' });
    }

    // Store response in our system - store each answer as individual response
    for (const [fieldName, value] of Object.entries(answers)) {
      await storage.createResponse({
        formId,
        questionId: fieldName, // Use field name as question ID for now
        value: Array.isArray(value) ? value.join(', ') : String(value)
      } as any);
    }

    // Get questions to properly map field names
    const questions = await storage.getQuestionsByFormId(formId);

    // Submit to Google Forms
    const formData = buildSubmissionFormData(answers, questions);

    console.log('=== GOOGLE FORMS SUBMISSION DEBUG ===');
    console.log('Form action URL:', form.action_url);
    console.log('Answers received:', JSON.stringify(answers, null, 2));
    console.log('Questions mapping:');
    questions.forEach(q => {
      console.log(`  - "${q.title}": (${q.type})`);
    });

    // Append hidden submission tokens if available
    try {
      const tokens = form.original_url ? formCache.get(form.original_url)?.hiddenTokens : undefined;
      if (tokens) {
        Object.entries(tokens).forEach(([k, v]) => {
          if (v !== undefined && v !== null) {
            formData.append(k, String(v));
          }
        });
        console.log('Included hidden tokens:', tokens);
      } else {
        console.log('No hidden tokens available for formId');
      }
    } catch (tokenErr) {
      console.warn('Hidden token append error:', tokenErr);
    }

    console.log('Submitting to Google Forms:', form.action_url);
    console.log('Form data being submitted:', Object.fromEntries(formData.entries()));

    // Security: Validate action_url before submission
    if (!form.action_url) {
      throw new Error('Form has no action URL');
    }

    let submitUrl;
    try {
      submitUrl = new URL(form.action_url);
    } catch {
      throw new Error('Invalid form action URL');
    }

    // Only allow HTTPS URLs from Google Forms domains
    const allowedHosts = ['docs.google.com'];
    if (submitUrl.protocol !== 'https:' || !allowedHosts.includes(submitUrl.hostname)) {
      throw new Error('Invalid form action URL - must be from docs.google.com');
    }

    // Ensure it's a form response endpoint
    if (!submitUrl.pathname.includes('/formResponse')) {
      throw new Error('Invalid form action URL - must be a formResponse endpoint');
    }

    // Enhanced headers to better mimic a real browser request
    const response = await fetch(form.action_url, {
      method: 'POST',
      body: formData,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        'Accept-Encoding': 'gzip, deflate, br',
        'Origin': 'https://docs.google.com',
        'Referer': (form.action_url || '').replace('/formResponse', '/viewform'),
        'Upgrade-Insecure-Requests': '1'
      },
      redirect: 'manual' // Don't follow redirects automatically
    });

    console.log('Google Forms response status:', response.status);
    console.log('Google Forms response headers:', Object.fromEntries(response.headers.entries()));

    if (response.status === 200 || response.status === 302 || response.status === 307) {
      console.log('Form submission appears successful');

      if (response.status === 200) {
        const responseText = await response.text();

        if (responseText.includes('There was an error') ||
          responseText.includes('Form not found') ||
          responseText.includes('Access denied') ||
          responseText.includes('Permission denied')) {
          console.error('Google Forms returned an error in HTML response');
          throw new Error('Google Forms submission failed - form may be restricted or invalid');
        }

        if (responseText.includes('<html') || responseText.includes('<!DOCTYPE')) {
          console.log('Confirmed: Google Forms returned HTML confirmation page (success)');
        } else {
          console.log('Google Forms returned non-HTML response, assuming success');
        }
      }
    } else if (response.status === 400) {
      const errorText = await response.text();
      console.error('Google Forms returned 400 - likely invalid field names or data');
      console.error('Error response:', errorText.substring(0, 500));
      throw new Error('Form submission failed - invalid field names or data format');
    } else {
      console.error(`Google Forms submission failed with status: ${response.status}`);
      const errorText = await response.text();
      console.error('Error response:', errorText.substring(0, 500));
      throw new Error(`Google Forms submission failed: ${response.status} - ${errorText.substring(0, 100)}`);
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Submit form error:', error);
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Invalid request data' });
    }
    res.status(500).json({
      message: error instanceof Error ? error.message : 'Failed to submit form'
    });
  }
}


export function registerRoutes(app: express.Application) {
  app.use(router);

  // Temporary route for RLS fix
  router.post('/api/admin/apply-rls', async (req, res) => {
    try {
      const { pool } = await import('./db');
      const fs = await import('fs');
      const path = await import('path');

      const sqlPath = path.join(process.cwd(), "database-migrations", "fix_rls_performance.sql");
      const sql = fs.readFileSync(sqlPath, "utf-8");

      console.log("Applying RLS performance fix via API...");
      await pool.query(sql);
      console.log("Migration applied successfully.");

      res.json({ success: true, message: "RLS fix applied" });
    } catch (error: any) {
      console.error("Migration failed:", error);
      res.status(500).json({ success: false, error: error.message, details: error.stack });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}

export default router;