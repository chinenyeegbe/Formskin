import { type Express } from "express";
import { createServer } from "http";
import { randomUUID } from "crypto";
import { parseGoogleFormHTML, isValidGoogleFormURL, normalizeGoogleFormURL } from "../client/src/lib/form-parser";
import { storage } from "./storage";
import { setCachedForm, getCachedForm, clearAllCache, clearCachedForm, getCacheStats } from "./cache";

export function registerRoutes(app: Express) {
  const server = createServer(app);

  // Parse Google Form endpoint
  app.post('/api/parse', async (req, res) => {
    try {
      const { url } = req.body;
      
      // Validate URL
      if (!url || typeof url !== 'string') {
        return res.status(400).json({ message: 'Invalid request data' });
      }
      
      if (!isValidGoogleFormURL(url)) {
        return res.status(400).json({ message: 'Invalid Google Forms URL' });
      }
      
      // Skip cache for now to test the updated parser
      // const cachedForm = getCachedForm(url);
      // if (cachedForm) {
      //   const tempFormId = randomUUID();
      //   return res.json({ 
      //     form: {
      //       id: tempFormId,
      //       title: cachedForm.title,
      //       description: cachedForm.description,
      //       actionUrl: cachedForm.actionUrl,
      //       totalQuestions: cachedForm.questions.length,
      //       requiresLogin: false,
      //       isTemporary: true,
      //       createdAt: new Date(),
      //     },
      //     questions: cachedForm.questions.map((q, index) => ({
      //       ...q,
      //       id: randomUUID(),
      //       formId: tempFormId,
      //       order: index
      //     }))
      //   });
      // }
      
      // Normalize URL to viewform format
      const normalizedUrl = await normalizeGoogleFormURL(url);
      
      // Fetch and parse the form with proper headers to avoid authentication
      const response = await fetch(normalizedUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
          'Accept-Language': 'en-US,en;q=0.9',
          'Accept-Encoding': 'gzip, deflate, br',
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache',
          'Sec-Ch-Ua': '"Not_A Brand";v="8", "Chromium";v="120", "Google Chrome";v="120"',
          'Sec-Ch-Ua-Mobile': '?0',
          'Sec-Ch-Ua-Platform': '"Windows"',
          'Sec-Fetch-Dest': 'document',
          'Sec-Fetch-Mode': 'navigate',
          'Sec-Fetch-Site': 'none',
          'Sec-Fetch-User': '?1',
          'Upgrade-Insecure-Requests': '1',
          'Referer': 'https://www.google.com/',
        }
      });
      if (!response.ok) {
        throw new Error(`Failed to fetch form: ${response.status}`);
      }
      
      const html = await response.text();
      const parsedForm = await parseGoogleFormHTML(html, normalizedUrl);
      
      // Generate temporary form ID
      const tempFormId = randomUUID();
      
      // Cache the parsed form
      setCachedForm(url, {
        title: parsedForm.title,
        description: parsedForm.description || "",
        questions: parsedForm.questions,
        sections: [],
        actionUrl: parsedForm.actionUrl,
        formId: tempFormId
      });
      
      res.json({ 
        form: {
          id: tempFormId,
          title: parsedForm.title,
          description: parsedForm.description,
          actionUrl: parsedForm.actionUrl,
          totalQuestions: parsedForm.questions.length,
          requiresLogin: false,
          isTemporary: true,
          createdAt: new Date(),
        },
        questions: parsedForm.questions.map((q, index) => ({
          ...q,
          id: randomUUID(),
          formId: tempFormId,
          order: index
        }))
      });
    } catch (error) {
      console.error('Parse form error:', error);
      
      if (error instanceof Error) {
        if (error.message?.includes('Invalid Google Forms URL')) {
          return res.status(400).json({ message: 'Invalid Google Forms URL' });
        }
        
        if (error.message?.includes('login required')) {
          return res.status(403).json({ message: 'This form requires login to access' });
        }
      }
      
      res.status(500).json({ message: 'Failed to parse form' });
    }
  });

  // Get form by ID (check cache first, then storage)
  app.get('/api/forms/:id', async (req, res) => {
    try {
      const { id } = req.params;
      
      // First check cache for temporary forms
      const cachedForms = getCacheStats().entries;
      for (const [url, cachedForm] of cachedForms) {
        if (cachedForm.formId === id) {
          return res.json({ 
            form: { 
              id: cachedForm.formId,
              title: cachedForm.title,
              description: cachedForm.description,
              actionUrl: cachedForm.actionUrl,
              totalQuestions: cachedForm.questions.length,
              requiresLogin: false,
              isTemporary: true,
              createdAt: cachedForm.cachedAt,
            }, 
            questions: cachedForm.questions.map((q: any, index: number) => ({
              ...q,
              id: randomUUID(),
              formId: id,
              order: index
            }))
          });
        }
      }
      
      // Then check storage for permanent forms
      try {
        const form = await storage.getForm(id);
        if (form) {
          const questions = await storage.getQuestionsByFormId(id);
          return res.json({ 
            form: { ...form, isTemporary: false }, 
            questions 
          });
        }
      } catch (dbError) {
        console.warn('Database unavailable, checking cache only:', dbError);
      }
      
      return res.status(404).json({ message: 'Form not found' });
    } catch (error) {
      console.error('Get form error:', error);
      res.status(500).json({ message: 'Failed to get form' });
    }
  });

  // New endpoint to share a form (store it permanently)
  app.post('/api/forms/:id/share', async (req, res) => {
    try {
      const { id } = req.params;
      
      // Check if it's already in storage
      const existingForm = await storage.getForm(id);
      if (existingForm) {
        const questions = await storage.getQuestionsByFormId(id);
        return res.json({ form: existingForm, questions, isNew: false });
      }
      
      return res.status(404).json({ message: 'Form not found' });
    } catch (error) {
      console.error('Share form error:', error);
      res.status(500).json({ message: 'Failed to share form' });
    }
  });

  // Update form theme
  app.patch('/api/forms/:id/customize', async (req, res) => {
    try {
      const { id } = req.params;
      const { theme } = req.body;
      
      // Check if form exists in storage
      const form = await storage.getForm(id);
      if (!form) {
        return res.status(404).json({ message: 'Form not found' });
      }
      
      // Update theme
      const updatedForm = await storage.updateFormTheme(id, theme);
      res.json({ form: updatedForm });
    } catch (error) {
      console.error('Update form error:', error);
      res.status(500).json({ message: 'Failed to update form' });
    }
  });

  // Submit form response
  app.post('/api/forms/:id/submit', async (req, res) => {
    try {
      const { id } = req.params;
      const { answers } = req.body;
      
      // Get form to validate it exists
      const form = await storage.getForm(id);
      if (!form) {
        return res.status(404).json({ message: 'Form not found' });
      }
      
      // Store response
      const response = await storage.createResponse({
        formId: id,
        answers
      });
      
      res.json({ response });
    } catch (error) {
      console.error('Submit form error:', error);
      res.status(500).json({ message: 'Failed to submit form' });
    }
  });

  // Cache management endpoints
  app.delete('/api/cache', (req, res) => {
    try {
      clearAllCache();
      res.json({ message: 'All cache cleared successfully' });
    } catch (error) {
      console.error('Clear cache error:', error);
      res.status(500).json({ message: 'Failed to clear cache' });
    }
  });

  app.delete('/api/cache/:url', (req, res) => {
    try {
      const { url } = req.params;
      const decodedUrl = decodeURIComponent(url);
      clearCachedForm(decodedUrl);
      res.json({ message: `Cache cleared for URL: ${decodedUrl}` });
    } catch (error) {
      console.error('Clear specific cache error:', error);
      res.status(500).json({ message: 'Failed to clear cache for URL' });
    }
  });

  app.get('/api/cache/stats', (req, res) => {
    try {
      const stats = getCacheStats();
      res.json(stats);
    } catch (error) {
      console.error('Get cache stats error:', error);
      res.status(500).json({ message: 'Failed to get cache stats' });
    }
  });

  return server;
}
