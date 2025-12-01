import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { 
  parseFormRequestSchema, 
  submitFormRequestSchema, 
  updateFormThemeRequestSchema,
  insertFormSchema,
  insertQuestionSchema 
} from "@shared/schema";
import { z } from "zod";
import { normalizeToViewformUrl, normalizeToFormResponseUrl, buildSubmissionFormData } from "./utils";
import { getCachedForm, setCachedForm, getCacheStats, setSubmissionTokens, getSubmissionTokens } from "./cache";
import { nanoid } from "nanoid";
import type { Form } from "@shared/schema";

// Placeholder for parseGoogleForm - import from form parser if available
async function parseGoogleForm(url: string) {
  try {
    const cheerio = await import('cheerio');
    const response = await fetch(normalizeToViewformUrl(url), {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      }
    });
    if (!response.ok) throw new Error(`Failed to fetch form: ${response.status}`);
    const html = await response.text();
    const $ = cheerio.load(html);
    
    // Basic form parsing
    const title = $('div[role="heading"]').first().text().trim() || 'Untitled Form';
    const description = $('.freebirdFormviewerViewHeaderDescription').first().text().trim() || '';
    
    // Return placeholder structure
    return {
      title,
      description,
      questions: [],
      sections: null,
      actionUrl: '',
      formId: extractFormId(url) || nanoid(),
      totalQuestions: 0
    };
  } catch (error) {
    throw new Error('Failed to parse Google Form');
  }
}

function extractFormId(url: string): string | null {
  const match = url.match(/\/forms\/d\/([a-zA-Z0-9-_]+)/);
  return match ? match[1] : null;
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Placeholder for supabaseAuthMiddleware
  const supabaseAuthMiddleware = (req: any, res: any, next: any) => next();
  
  // Auth routes  
  app.get('/api/auth/user', supabaseAuthMiddleware, async (req: any, res) => {
    try {
      const userId = req.user?.id;
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });
  
  // Parse Google Form endpoint
  app.post('/api/parse', async (req, res) => {
    try {
      const parseResult = parseFormRequestSchema.safeParse(req.body);
      
      if (!parseResult.success) {
        console.error('Schema validation error:', parseResult.error.errors);
        return res.status(400).json({ 
          message: 'Invalid request data. Please provide a valid Google Forms URL.',
          details: parseResult.error.errors.map(e => e.message)
        });
      }
      
      const { url } = parseResult.data;
      
      // Validate that it's a Google Forms URL (allow both docs.google.com/forms and forms.gle)
      if (!url.includes('docs.google.com/forms') && !url.includes('forms.gle')) {
        return res.status(400).json({ 
          message: 'Invalid URL. Please provide a valid Google Forms URL (docs.google.com/forms or forms.gle).' 
        });
      }
      
      // Parse the form
      const formData = await parseGoogleForm(url);
      
      // Add originalUrl to formData for storage
      const formDataWithUrl = {
        ...formData,
        originalUrl: url
      };
      
      // Create form in storage
      const form = await storage.createForm(insertFormSchema.parse(formDataWithUrl));
      
      // Create questions in storage
      const questions = await Promise.all(
        formData.questions.map(questionData => 
          storage.createQuestion(insertQuestionSchema.parse({
            ...questionData,
            formId: form.id
          }))
        )
      );

      // Associate hidden tokens from cache with created form id
      try {
        const cached = getCachedForm(url);
        const tokens = cached?.hiddenParams;
        if (tokens && Object.keys(tokens).length > 0) {
          setSubmissionTokens(form.id, tokens);
          console.log('Associated hidden tokens with form id:', form.id);
        } else {
          console.log('No hidden tokens found in cache for URL');
        }
      } catch (tokenErr) {
        console.warn('Failed to associate hidden tokens:', tokenErr);
      }
      
      res.json({
        form,
        questions
      });
    } catch (error) {
      console.error('Parse form error:', error);
      
      // Handle login/authentication required errors specifically
      if (error instanceof Error && (error.message === 'LOGIN_REQUIRED' || error.message === 'AUTHENTICATION_REQUIRED')) {
        return res.status(403).json({ 
          message: 'This Google Form requires sign-in or authentication to access. To make your form accessible, please change the sharing settings in Google Forms.',
          type: 'AUTHENTICATION_REQUIRED',
          instructions: [
            'Open your Google Form in edit mode',
            'Click the "Send" button in the top right',
            'In the sharing settings, change "Restricted" to "Anyone with the link"',
            'Or ensure "Anyone can respond" is selected in the form settings'
          ]
        });
      }
      
      res.status(500).json({ 
        message: error instanceof Error ? error.message : 'Failed to parse form' 
      });
    }
  });
  
  // Get form and questions endpoint
  app.get('/api/forms/:id', async (req, res) => {
    try {
      const { id } = req.params;
      
      const form = await storage.getForm(id);
      if (!form) {
        return res.status(404).json({ message: 'Form not found' });
      }
      
      const questions = await storage.getQuestionsByFormId(id);
      
      res.json({
        form,
        questions
      });
    } catch (error) {
      console.error('Get form error:', error);
      res.status(500).json({ message: 'Failed to get form' });
    }
  });
  
  // Update form theme endpoint
  app.patch('/api/forms/:id/theme', async (req, res) => {
    try {
      const { id } = req.params;
      const { theme } = updateFormThemeRequestSchema.parse({ formId: id, ...req.body });
      
      const updatedForm = await storage.updateFormTheme(id, theme);
      if (!updatedForm) {
        return res.status(404).json({ message: 'Form not found' });
      }
      
      res.json(updatedForm);
    } catch (error) {
      console.error('Update theme error:', error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Invalid request data' });
      }
      res.status(500).json({ message: 'Failed to update theme' });
    }
  });

  // Update form customization (theme + intro page + form details)
  app.patch('/api/forms/:id/customize', async (req, res) => {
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

  // Create guest link for form sharing (24-hour expiry)
  app.post('/api/forms/:id/guest-link', async (req, res) => {
    try {
      const { id } = req.params;
      
      // Check if form exists
      const form = await storage.getForm(id);
      if (!form) {
        return res.status(404).json({ message: 'Form not found' });
      }
      
      // Generate unique token and set expiry to 24 hours from now
      const token = nanoid(32);
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
      
      const guestLink = await storage.createGuestLink({
        formId: id,
        token,
        expiresAt,
      });
      
      res.json({
        token: guestLink.token,
        expiresAt: guestLink.expiresAt,
        url: `${req.protocol}://${req.get('host')}/guest/${guestLink.token}`
      });
    } catch (error) {
      console.error('Create guest link error:', error);
      res.status(500).json({ message: 'Failed to create guest link' });
    }
  });

  // Access form via guest link
  app.get('/api/guest/:token', async (req, res) => {
    try {
      const { token } = req.params;
      
      // Get guest link (this will also check if expired and clean up)
      const guestLink = await storage.getGuestLink(token);
      if (!guestLink) {
        return res.status(404).json({ 
          message: 'Guest link not found or expired',
          expired: true
        });
      }
      
      // Get form and questions
      const form = await storage.getForm(guestLink.formId);
      if (!form) {
        return res.status(404).json({ message: 'Form not found' });
      }
      
      const questions = await storage.getQuestionsByFormId(guestLink.formId);
      
      res.json({
        form,
        questions,
        expiresAt: guestLink.expiresAt
      });
    } catch (error) {
      console.error('Get guest link error:', error);
      res.status(500).json({ message: 'Failed to access guest link' });
    }
  });

  // Basic analytics endpoint
  app.post('/api/analytics', async (req, res) => {
    try {
      const { sessionId, events } = req.body;
      
      // Validate request
      if (!sessionId || !Array.isArray(events)) {
        return res.status(400).json({ message: 'Invalid analytics data' });
      }
      
      // Basic logging for now (could be enhanced with proper analytics storage)
      console.log(`Analytics [${sessionId}]: ${events.length} events`);
      events.forEach(event => {
        console.log(`  - ${event.event} at ${event.page}`);
      });
      
      res.json({ success: true, processed: events.length });
    } catch (error) {
      console.error('Analytics error:', error);
      res.status(500).json({ message: 'Analytics processing failed' });
    }
  });

  // Fetch stored responses for a form
  app.get('/api/forms/:id/responses', async (req, res) => {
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
  app.get('/embed.js', (req, res) => {
    res.setHeader('Content-Type', 'application/javascript');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'public, max-age=3600'); // Cache for 1 hour
    res.sendFile('embed.js', { root: './client/public' });
  });

  // Submit form response endpoint
  app.post('/api/submit', async (req, res) => {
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
        const tokens = getSubmissionTokens(formId);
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
  app.post('/api/forms/:id/submit', async (req, res) => {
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
        const tokens = getSubmissionTokens(validatedFormId);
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

  const httpServer = createServer(app);
  return httpServer;

}
