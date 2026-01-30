import express, { type Express } from 'express';
import { createServer, type Server } from 'http';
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

const router = express.Router();

export async function registerRoutes(app: Express): Promise<Server> {
  // Mount all routes on the app
  app.use(router);

  /**
   * Parse Google Form URL and extract form structure
   */
  router.post('/api/parse', async (req, res) => {
    try {
      // Validate request body
      const parseRequest = parseFormRequestSchema.parse(req.body);
      const { url } = parseRequest;
      const clearCache = (req.body as any).clearCache;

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

        // Ensure cached form is also saved to storage if not already there
        // Extract form ID from URL for storage operations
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

        return res.json({
          success: true,
          data: cachedForm
        });
      }

      // Fetch the form HTML (mimic browser to avoid 403)
      const response = await fetch(url, {
        headers: {
          // Common browser headers to reduce likelihood of anti-bot blocking
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache',
          'Upgrade-Insecure-Requests': '1',
          'Sec-Fetch-Dest': 'document',
          'Sec-Fetch-Mode': 'navigate',
          'Sec-Fetch-Site': 'none',
          'Sec-Fetch-User': '?1'
        }
      });
      if (!response.ok) {
        throw new Error(`Failed to fetch form: ${response.status} ${response.statusText}`);
      }

      const html = await response.text();

      // Extract form ID from URL
      const formId = extractFormId(url);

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

      // Cache the result by URL and by formId for flexible lookups
      formCache.set(cacheKey, formWithIds);
      if (formId) {
        formCache.set(formId, formWithIds);
      }

      // Save form to storage using the original Google Form ID
      const savedForm = await storage.createForm({
        title: formWithIds.title,
        description: formWithIds.description || undefined,
        actionUrl: formWithIds.actionUrl,
        totalQuestions: formWithIds.questions.length,
        theme: "indigo",
        sections: formWithIds.sections || null,
        requiresLogin: false,
        originalUrl: url
      }, formId); // Pass the original Google Form ID as customId

      // If clearCache is set, remove existing questions for this form before saving
      if (clearCache) {
        try {
          await storage.deleteQuestionsByFormId(savedForm.id);
        } catch (delErr) {
          console.warn('Failed to delete existing questions for form before re-saving:', delErr);
        }
      }

      // Save questions to storage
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

      // Update the formWithIds to include the ID from storage (which should be the original formId)
      formWithIds.id = savedForm.id;

      log(`Successfully parsed form: ${parsedForm.title}`, 'routes');
      const totalQuestions = parsedForm.sections ?
        parsedForm.sections.reduce((acc: number, section: any) => acc + (section.questionIds?.length || 0), 0) :
        parsedForm.questions.length;
      log(`Found ${parsedForm.sections?.length || 0} sections with ${totalQuestions} total questions`, 'routes');

      res.json({
        success: true,
        data: formWithIds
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
   * Submit form response to Google Forms
   */
  router.post('/api/submit', async (req, res) => {
    try {
      const { formUrl, formId, answers, skippedSectionIds, skippedFieldNames } = req.body;

      if ((!formUrl && !formId) || !answers) {
        return res.status(400).json({
          success: false,
          error: 'Missing formUrl or formId, or answers'
        });
      }

      log(`Submitting form response to: ${formUrl || formId}`, 'routes');
      log(`Answers keys: ${Object.keys(answers).join(', ')}`, 'routes');
      log(`Skipped Sections: ${JSON.stringify(skippedSectionIds)}`, 'routes');
      log(`Skipped Fields: ${JSON.stringify(skippedFieldNames)}`, 'routes');

      // Get cached form data for validation, support lookup by URL or ID
      const cacheKey = formUrl || formId;
      const cachedForm = cacheKey ? formCache.get(cacheKey) : null;

      // Normalize and map incoming answers (which might be keyed by question text) to entry IDs
      const debugEnabled = process.env.DEBUG_FORM_SUBMIT === 'true' || process.env.DEBUG_FORM_SUBMIT === '1';

      // Helper: normalize question label keys for mapping
      const normalizeLabelKey = (s: string) => {
        try {
          return (s || '')
            .toLowerCase()
            .replace(/\s+/g, ' ')
            .trim()
            .replace(/["'`’“”\(\)\[\]\{\}:;,.!?]/g, '')
            .replace(/\s+/g, ' ');
        } catch {
          return s;
        }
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

      // Helper: map answers using available questions with text and fieldName
      const mapAnswersToEntryIds = (
        inputAnswers: Record<string, string | string[]>,
        questionsForMapping: Array<{ text: string; fieldName: string }>
      ): Record<string, string | string[]> => {
        if (!inputAnswers) return {};
        const mapped: Record<string, string | string[]> = {};

        // Build lookup from normalized text -> fieldName
        const byText = new Map<string, string>();
        for (const q of questionsForMapping) {
          const norm = normalizeLabelKey(q.text);
          if (norm) {
            byText.set(norm, q.fieldName);
          }
        }

        for (const [key, value] of Object.entries(inputAnswers)) {
          // If already an entry field, normalize and keep
          if (isValidEntryFieldName(key)) {
            mapped[normalizeEntryFieldName(key)] = value;
            continue;
          }

          // Try to map by normalized question text
          const candidate = byText.get(normalizeLabelKey(key));
          if (candidate) {
            mapped[candidate] = value;
            debugLog(`[DEBUG] Mapped answer key "${key}" -> ${candidate}`, 'routes');
            continue;
          }

          // Fallback: keep original key (submitter may still handle some variants)
          mapped[key] = value;
        }

        debugLog(`[DEBUG] Mapped answers keys: ${JSON.stringify(Object.keys(mapped))}`, 'routes');
        return mapped;
      };

      let result;
      if (cachedForm) {
        // Submit using cached parsed data (preferred: includes hidden tokens)
        const submitQuestions = expandSubmitQuestions(cachedForm.questions.filter(q => q.fieldName));
        const submitter = new GoogleFormSubmitter(
          cachedForm.actionUrl,
          cachedForm.hiddenTokens,
          submitQuestions,
          skippedSectionIds,
          skippedFieldNames
        );
        // Map answers using cached questions (have text + fieldName)
        const mappedAnswers = mapAnswersToEntryIds(answers, cachedForm.questions.filter(q => q.text && q.fieldName).map(q => ({ text: q.text!, fieldName: q.fieldName! })));
        const expandedAnswers = expandGridAnswers(mappedAnswers, cachedForm.questions);
        result = await submitter.submit(expandedAnswers);
      } else if (formId) {
        // Fallback: build from storage when cache is missing
        let resolvedFormId = formId;
        let form = await storage.getForm(formId);
        if (!form) {
          form = await storage.getFormByBeautifiedUrl(`/f/${formId}`) || await storage.getFormByBeautifiedUrl(`/form/${formId}`);
          if (form) {
            resolvedFormId = form.id;
          }
        }
        if (!form) {
          return res.status(400).json({
            success: false,
            error: 'Form not found. Please parse the form first.'
          });
        }
        let questions = await storage.getQuestionsByFormId(resolvedFormId);
        // Lightweight questions used for submission only
        let submitQuestions = expandSubmitQuestions(questions.filter(q => q.fieldName).map(q => ({
          fieldName: q.fieldName!,
          type: q.type as any,
          required: q.required,
          sectionId: q.sectionId || q.section_id || null,
          options: (q as any).options
        })));
        // Attempt to fetch live form to extract hidden tokens, confirm actionUrl, and refresh questions
        let hiddenTokens: Record<string, string> = {};
        let actionUrl = form.actionUrl;

        // Prefer these for mapping (include text)
        let mappingQuestions: Array<{ text: string; fieldName: string }> = questions.filter(q => q.text && q.fieldName).map(q => ({ text: q.text!, fieldName: q.fieldName! }));
        let expansionQuestions: Array<any> = questions.filter(q => q.fieldName);

        try {
          // Derive a view URL from the stored actionUrl or formId
          let viewUrl = form.actionUrl ? form.actionUrl.replace(/\/formResponse(?:\?.*)?$/, '/viewform') : '';
          if (viewUrl === form.actionUrl) {
            viewUrl = `https://docs.google.com/forms/d/e/${resolvedFormId}/viewform`;
          }

          const response = await fetch(viewUrl, {
            headers: {
              'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.0.0 Safari/537.36',
              'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
              'Accept-Language': 'en-US,en;q=0.9',
              'Cache-Control': 'no-cache',
              'Pragma': 'no-cache',
              'Upgrade-Insecure-Requests': '1',
              'Sec-Fetch-Dest': 'document',
              'Sec-Fetch-Mode': 'navigate',
              'Sec-Fetch-Site': 'none',
              'Sec-Fetch-User': '?1'
            }
          });

          if (response.ok) {
            const html = await response.text();
            // Prefer extracting formId from the view URL when possible
            let parsedFormId = resolvedFormId;
            try {
              parsedFormId = extractFormId(viewUrl);
            } catch { }
            const parser = new GoogleFormParser(html, parsedFormId);
            const parsedForm = parser.parse();
            hiddenTokens = parsedForm.hiddenTokens || {};
            actionUrl = parsedForm.actionUrl || form.actionUrl;
            // Replace submission questions with live parsed versions to ensure accurate field names and required flags
            submitQuestions = expandSubmitQuestions(parsedForm.questions.filter(q => q.fieldName));
            // Use parsed questions for mapping by text
            mappingQuestions = parsedForm.questions.filter(q => q.text && q.fieldName).map(q => ({ text: q.text!, fieldName: q.fieldName! }));
            expansionQuestions = parsedForm.questions.filter(q => q.fieldName);
          } else {
            console.warn('Failed to fetch live form for hidden tokens:', response.status, response.statusText);
            notifyTeam('Failed to fetch live form for hidden tokens', {
              status: response.status,
              formId: resolvedFormId
            });
          }
        } catch (tokenErr) {
          console.warn('Error retrieving hidden tokens from live form:', tokenErr);

          // Critical: If we can't parse the live form for tokens, submission will likely fail.
          // We might need to fallback to the user.
          notifyTeam('Schema/Token extraction failed during submission', {
            formId: resolvedFormId,
            error: tokenErr instanceof Error ? tokenErr.message : String(tokenErr)
          });

          // If it's a schema mismatch, we should tell the client to redirect
          if (tokenErr instanceof FormSchemaMismatchError ||
            (tokenErr instanceof Error && tokenErr.message.includes('parse'))) {
            return res.status(422).json({
              success: false,
              error: 'Google Form schema mismatch',
              code: 'FALLBACK_REQUIRED',
              googleFormUrl: form.actionUrl ? form.actionUrl.replace(/\/formResponse(?:\?.*)?$/, '/viewform') : ''
            });
          }
        }

        const submitter = new GoogleFormSubmitter(
          actionUrl || '',
          hiddenTokens,
          submitQuestions,
          skippedSectionIds,
          skippedFieldNames
        );
        // Map answers using available questions (parsed preferred, else storage)
        const mappedAnswers = mapAnswersToEntryIds(answers, mappingQuestions);
        const expandedAnswers = expandGridAnswers(mappedAnswers, expansionQuestions as any);
        result = await submitter.submit(expandedAnswers);
      } else {
        return res.status(400).json({
          success: false,
          error: 'Form not found in cache. Please parse the form first.'
        });
      }

      if (result.success) {
        log('Form submitted successfully', 'routes');

        res.json({
          success: true,
          message: 'Form submitted successfully',
          redirectUrl: result.googleResponse?.redirectUrl
        });
      } else {
        console.error('Form submission failed:', result.error);
        res.status(400).json({
          success: false,
          error: result.error || 'Form submission failed'
        });
      }

    } catch (error) {
      console.error('Error submitting form:', error);

      if (error instanceof Error) {
        return res.status(500).json({
          success: false,
          error: error.message
        });
      }

      res.status(500).json({
        success: false,
        error: 'Failed to submit form'
      });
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
        form = await storage.getFormByBeautifiedUrl(`/f/${id}`) || await storage.getFormByBeautifiedUrl(`/form/${id}`);
      }

      if (!form) {
        return res.status(404).json({
          success: false,
          error: 'Form not found'
        });
      }

      // Get questions for this form
      const questions = await storage.getQuestionsByFormId(form.id);

      res.json({
        success: true,
        data: {
          form,
          questions
        }
      });

    } catch (error) {
      console.error('Error getting form:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get form'
      });
    }
  });

  /**
   * Update form theme
   */
  router.patch('/api/forms/:id/theme', async (req, res) => {
    try {
      const { id } = req.params;
      const { theme } = req.body;

      if (!theme) {
        return res.status(400).json({
          success: false,
          error: 'Missing theme data'
        });
      }

      const updatedForm = await storage.updateFormTheme(id, theme);

      if (!updatedForm) {
        return res.status(404).json({
          success: false,
          error: 'Form not found'
        });
      }

      res.json({
        success: true,
        data: updatedForm
      });

    } catch (error) {
      console.error('Error updating form theme:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to update form theme'
      });
    }
  });

  /**
   * Customize form (theme, intro page, title, description)
   * This is the main endpoint for form customization updates
   */
  router.patch('/api/forms/:id/customize', async (req, res) => {
    try {
      const { id } = req.params;
      const { theme, introPage, title, description } = req.body;

      const form = await storage.getForm(id);

      if (!form) {
        return res.status(404).json({
          success: false,
          error: 'Form not found'
        });
      }

      // Build updated form object
      const updatedForm = {
        ...form,
        theme: theme !== undefined ? theme : form.theme,
        intro_page: introPage !== undefined ? introPage : form.intro_page,
        title: title !== undefined ? title : form.title,
        description: description !== undefined ? description : form.description,
        updated_at: new Date().toISOString()
      };

      const savedForm = await storage.updateForm(id, updatedForm);

      if (!savedForm) {
        return res.status(500).json({
          success: false,
          error: 'Failed to update form'
        });
      }

      // Note: We don't update formCache here because it stores the parsed structure from Google,
      // not customization data. Storage is the source of truth for theme, introPage, etc.

      log(`Form ${id} customization updated`, 'routes');

      res.json({
        success: true,
        data: savedForm
      });

    } catch (error) {
      console.error('Error updating form customization:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to update form customization'
      });
    }
  });

  /**
   * Create guest link for form
   */
  router.post('/api/forms/:id/guest-link', async (req, res) => {
    try {
      const { id } = req.params;

      const form = await storage.getForm(id);
      if (!form) {
        return res.status(404).json({
          success: false,
          error: 'Form not found'
        });
      }

      const guestLink = await storage.createGuestLink({
        formId: id,
        token: `guest_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
      });

      res.json({
        success: true,
        data: guestLink
      });

    } catch (error) {
      console.error('Error creating guest link:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to create guest link'
      });
    }
  });

  /**
   * Get form by guest token
   */
  router.get('/api/guest/:token', async (req, res) => {
    try {
      const { token } = req.params;

      const guestLink = await storage.getGuestLink(token);

      if (!guestLink) {
        return res.status(404).json({
          success: false,
          error: 'Invalid or expired guest link'
        });
      }

      const form = await storage.getForm(guestLink.formId);

      if (!form) {
        return res.status(404).json({
          success: false,
          error: 'Form not found'
        });
      }

      res.json({
        success: true,
        data: form
      });

    } catch (error) {
      console.error('Error getting form by guest token:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get form'
      });
    }
  });

  /**
   * Get form responses
   */
  router.get('/api/forms/:id/responses', async (req, res) => {
    try {
      const { id } = req.params;

      const responses = await storage.getResponsesByFormId(id);

      res.json({
        success: true,
        data: responses
      });

    } catch (error) {
      console.error('Error getting form responses:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get form responses'
      });
    }
  });

  /**
   * Analytics endpoint
   */
  router.post('/api/analytics', async (req, res) => {
    try {
      if (Array.isArray(req.body?.events)) {
        const sessionId = req.body.sessionId || 'unknown';
        const created = await Promise.all(req.body.events.map((evt: any) => {
          const properties = evt.properties || evt.data || {};
          return storage.createAnalyticsEvent({
            formId: properties.formId || req.body.formId || 'unknown',
            sessionId,
            eventType: evt.event || evt.eventType || req.body.event,
            stepIndex: properties.stepIndex,
            questionId: properties.questionId,
            metadata: properties
          });
        }));

        res.json({
          success: true,
          message: 'Analytics events recorded',
          count: created.length
        });
        return;
      }

      const { event, data, formId, sessionId, stepIndex, questionId } = req.body;

      const analyticsEvent = await storage.createAnalyticsEvent({
        formId: formId || (data?.formId) || 'unknown',
        sessionId: sessionId || (data?.sessionId) || 'unknown',
        eventType: event,
        stepIndex: stepIndex !== undefined ? stepIndex : (data?.stepIndex),
        questionId: questionId || (data?.questionId),
        metadata: data
      });

      res.json({
        success: true,
        message: 'Analytics event recorded',
        id: analyticsEvent.id
      });

    } catch (error) {
      console.error('Error recording analytics:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to record analytics'
      });
    }
  });

  router.get('/api/forms/:id/analytics', async (req, res) => {
    try {
      const { id } = req.params;
      const events = await storage.getAnalyticsEvents(id);
      res.json({
        success: true,
        data: events
      });
    } catch (error) {
      console.error('Error fetching analytics:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch analytics'
      });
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
        title: parsedForm.title,
        description: parsedForm.description || undefined,
        actionUrl: parsedForm.actionUrl,
        totalQuestions: parsedForm.questions.length,
        theme: 'indigo',
        sections: parsedForm.sections || null,
        requiresLogin: parsedForm.requiresLogin || false,
        introPage: null,
        originalUrl: `file://test-form.html`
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
          text: q.text,
          description: q.description || null,
          type: q.type,
          required: q.required,
          options: q.options || null,
          order: order++,
          sectionId: q.sectionId || null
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

  const httpServer = createServer(app);
  return httpServer;
}
