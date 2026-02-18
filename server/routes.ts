import express from 'express';
import { createServer } from 'http';
import { z } from 'zod';
import { GoogleFormParser, extractFormId } from './form-parser.js';
import { buildSubmissionFormData } from './form-submitter.js';
import { log } from './vite.js';
import { formCache } from './cache.js';
import { storage } from './storage.js';
import { parseFormRequestSchema, submitFormRequestSchema, type Form } from '../shared/schema.js';
import { supabaseAuthMiddleware } from './supabaseAuth.js';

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
      
      // Ensure cached form is also saved to storage if not already there
      // Extract form ID from URL for storage operations
      const formId = extractFormId(url);
      if (formId) {
        const existingForm = await storage.getForm(formId);
        if (!existingForm) {
          await storage.createForm({
            originalUrl: url,
            title: cachedForm.title,
            description: cachedForm.description || undefined,
            actionUrl: cachedForm.actionUrl,
            totalQuestions: cachedForm.questions.length,
            theme: "indigo",
            sections: cachedForm.sections || undefined,
            requiresLogin: cachedForm.requiresLogin || false,
            introPage: undefined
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
      originalUrl: url,
      description: formWithIds.description || undefined,
      actionUrl: formWithIds.actionUrl,
      totalQuestions: formWithIds.questions.length,
      theme: "indigo",
      sections: formWithIds.sections || undefined,
      requiresLogin: false,
      introPage: undefined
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
        title: question.text || 'Untitled Question', // Map text to title
        description: question.description || undefined,
        type: question.type,
        required: question.required,
        options: question.options || undefined,
        orderIndex: question.order, // Map order to orderIndex
        sectionId: question.sectionId || undefined
      });
    }

    // Update the formWithIds to include the ID from storage (which should be the original formId)
    formWithIds.id = savedForm.id;

    log(`Successfully parsed form: ${parsedForm.title}`, 'routes');
    const totalQuestions = parsedForm.sections ? 
      parsedForm.sections.reduce((acc: number, section: any) => acc + section.questions.length, 0) :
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
 * Get form by ID (from database)
 */
router.get('/api/forms/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const form = await storage.getForm(id);
    
    if (!form) {
      // Try to find by beautified URL or other means if UUID lookup fails
      // implementation omitted for brevity as it's handled in logic elsewhere or simple ID lookup is sufficient
      return res.status(404).json({
        success: false,
        error: 'Form not found'
      });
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

  // Submit form response endpoint
  router.post('/api/submit', async (req, res) => {
    try {
      const { formId, answers } = submitFormRequestSchema.parse(req.body);
      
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
      
      // formData constructed via helper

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
      // Note: Content-Type is automatically set by fetch when using URLSearchParams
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
      
      // Google Forms returns different status codes on success:
      // - 200: Success with confirmation page (HTML content)
      // - 302: Redirect to confirmation page
      // - 307: Temporary redirect
      if (response.status === 200 || response.status === 302 || response.status === 307) {
        console.log('Form submission appears successful');
        
        // For status 200, Google Forms returns HTML confirmation page
        if (response.status === 200) {
          const responseText = await response.text();
          
          // Check for explicit error indicators in the HTML
          if (responseText.includes('There was an error') || 
              responseText.includes('Form not found') ||
              responseText.includes('Access denied') ||
              responseText.includes('Permission denied')) {
            console.error('Google Forms returned an error in HTML response');
            throw new Error('Google Forms submission failed - form may be restricted or invalid');
          }
          
          // If we get HTML content without error indicators, consider it successful
          // Google Forms typically returns HTML confirmation pages on successful submission
          if (responseText.includes('<html') || responseText.includes('<!DOCTYPE')) {
            console.log('Confirmed: Google Forms returned HTML confirmation page (success)');
          } else {
            console.log('Google Forms returned non-HTML response, assuming success');
          }
        }
      } else if (response.status === 400) {
        // Status 400 typically indicates invalid form data or field names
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
  });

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

      // Delegate by constructing a synthetic request body and reusing the same logic via fetch to local app
      // Instead of an internal HTTP call, inline the submission logic to avoid network overhead

      const form = await storage.getForm(validatedFormId);
      if (!form) {
        return res.status(404).json({ message: 'Form not found' });
      }

      // Store response in our system - store each answer as individual response
      for (const [fieldName, value] of Object.entries(validatedAnswers)) {
        await storage.createResponse({
          formId: validatedFormId,
          questionId: fieldName,
          value: Array.isArray(value) ? value.join(', ') : String(value)
        } as any);
      }

      const questions = await storage.getQuestionsByFormId(validatedFormId);

      const formData = buildSubmissionFormData(validatedAnswers, questions);
      console.log('=== GOOGLE FORMS SUBMISSION DEBUG (compat route) ===');
      console.log('Form action URL:', form.action_url);
      console.log('Answers received:', JSON.stringify(validatedAnswers, null, 2));
      console.log('Questions mapping:');
      questions.forEach(q => {
        console.log(`  - "${q.title}": (${q.type})`);
      });

      // formData constructed via helper

      // Append hidden submission tokens if available (compat route)
      try {
        const tokens = form.original_url ? formCache.get(form.original_url)?.hiddenTokens : undefined;
        if (tokens) {
          Object.entries(tokens).forEach(([k, v]) => {
            if (v !== undefined && v !== null) {
              formData.append(k, String(v));
            }
          });
          console.log('Included hidden tokens (compat route):', tokens);
        } else {
          console.log('No hidden tokens available for formId (compat route)');
        }
      } catch (tokenErr) {
        console.warn('Hidden token append error (compat route):', tokenErr);
      }

      if (!form.action_url) {
        throw new Error('Form has no action URL');
      }
      
      console.log('Submitting to Google Forms:', form.action_url);
      console.log('Form data being submitted:', Object.fromEntries(formData.entries()));

      let submitUrl;
      try {
        submitUrl = new URL(form.action_url);
      } catch {
        throw new Error('Invalid form action URL');
      }

      const allowedHosts = ['docs.google.com'];
      if (submitUrl.protocol !== 'https:' || !allowedHosts.includes(submitUrl.hostname)) {
        throw new Error('Invalid form action URL - must be from docs.google.com');
      }

      if (!submitUrl.pathname.includes('/formResponse')) {
        throw new Error('Invalid form action URL - must be a formResponse endpoint');
      }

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
        redirect: 'manual'
      });

      console.log('Google Forms response status:', response.status);
      console.log('Google Forms response headers:', Object.fromEntries(response.headers.entries()));

      if (response.status === 200 || response.status === 302 || response.status === 307) {
        if (response.status === 200) {
          const responseText = await response.text();
          if (responseText.includes('There was an error') || 
              responseText.includes('Form not found') ||
              responseText.includes('Access denied') ||
              responseText.includes('Permission denied')) {
            console.error('Google Forms returned an error in HTML response');
            throw new Error('Google Forms submission failed - form may be restricted or invalid');
          }
          console.log('Form submission appears successful (compat route)');
          console.log('Confirmed: Google Forms returned HTML confirmation page (success)');
        } else {
          console.log(`Form submission successful with redirect status: ${response.status} (compat route)`);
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
      console.error('Submit form (compat route) error:', error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Invalid request data' });
      }
      res.status(500).json({ 
        message: error instanceof Error ? error.message : 'Failed to submit form' 
      });
    }
  });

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