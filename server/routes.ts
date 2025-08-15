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

// Google Form parser using cheerio
async function parseGoogleForm(url: string) {
  try {
    // Import cheerio dynamically since it's not in package.json yet
    const cheerio = await import('cheerio');
    const response = await fetch(url);
    
    if (!response.ok) {
      throw new Error(`Failed to fetch form: ${response.status}`);
    }
    
    const html = await response.text();
    const $ = cheerio.load(html);
    
    // Extract form title
    const title = $('div[role="heading"]').first().text().trim() || 
                 $('.freebirdFormviewerViewHeaderTitle').text().trim() || 
                 'Untitled Form';
    
    // Extract form description
    const description = $('.freebirdFormviewerViewHeaderDescription').text().trim();
    
    // Extract form action URL (for submission)
    let actionUrl = $('form').attr('action');
    if (!actionUrl) {
      // Fallback: construct action URL from form ID
      const formIdMatch = url.match(/\/forms\/d\/([a-zA-Z0-9-_]+)/);
      if (formIdMatch) {
        actionUrl = `https://docs.google.com/forms/d/${formIdMatch[1]}/formResponse`;
      } else {
        throw new Error('Could not extract form action URL');
      }
    }
    
    // Extract questions
    const questions: any[] = [];
    let questionOrder = 0;
    
    // Look for question containers
    $('.freebirdFormviewerViewNumberedItemContainer').each((index, element) => {
      const $question = $(element);
      
      // Extract question text
      const questionText = $question.find('.freebirdFormviewerComponentsQuestionBaseTitle').text().trim();
      if (!questionText) return;
      
      // Extract question description
      const questionDescription = $question.find('.freebirdFormviewerComponentsQuestionBaseDescription').text().trim();
      
      // Check if required
      const isRequired = $question.find('.freebirdFormviewerComponentsQuestionBaseRequiredAsterisk').length > 0;
      
      // Extract field name (entry.xxxxx)
      let fieldName = '';
      const nameAttr = $question.find('input, select, textarea').first().attr('name');
      if (nameAttr) {
        fieldName = nameAttr;
      }
      
      // Determine question type and extract options
      let questionType = 'short_answer';
      let options: any[] = [];
      
      // Check for different question types
      if ($question.find('textarea').length > 0) {
        questionType = 'paragraph';
      } else if ($question.find('input[type="radio"]').length > 0) {
        questionType = 'multiple_choice';
        $question.find('input[type="radio"]').each((i, radio) => {
          const optionText = $(radio).parent().find('.freebirdFormviewerComponentsQuestionRadioLabel').text().trim();
          if (optionText) {
            options.push({
              value: $(radio).attr('value') || optionText,
              text: optionText
            });
          }
        });
      } else if ($question.find('input[type="checkbox"]').length > 0) {
        questionType = 'checkboxes';
        $question.find('input[type="checkbox"]').each((i, checkbox) => {
          const optionText = $(checkbox).parent().find('.freebirdFormviewerComponentsQuestionCheckboxLabel').text().trim();
          if (optionText) {
            options.push({
              value: $(checkbox).attr('value') || optionText,
              text: optionText
            });
          }
        });
      } else if ($question.find('select').length > 0) {
        questionType = 'dropdown';
        $question.find('select option').each((i, option) => {
          const optionText = $(option).text().trim();
          const optionValue = $(option).attr('value');
          if (optionText && optionValue) {
            options.push({
              value: optionValue,
              text: optionText
            });
          }
        });
      } else if ($question.find('input[type="date"]').length > 0) {
        questionType = 'date';
      } else if ($question.find('input[type="time"]').length > 0) {
        questionType = 'time';
      }
      
      if (fieldName) {
        questions.push({
          text: questionText,
          description: questionDescription || undefined,
          type: questionType,
          required: isRequired,
          options: options.length > 0 ? options : undefined,
          fieldName,
          order: questionOrder++
        });
      }
    });
    
    return {
      title,
      description: description || undefined,
      actionUrl: actionUrl!,
      totalQuestions: questions.length,
      questions
    };
  } catch (error) {
    console.error('Error parsing Google Form:', error);
    throw new Error('Failed to parse Google Form. Please check the URL and try again.');
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  
  // Parse Google Form endpoint
  app.post('/api/parse', async (req, res) => {
    try {
      const { url } = parseFormRequestSchema.parse(req.body);
      
      // Validate that it's a Google Forms URL
      if (!url.includes('docs.google.com/forms')) {
        return res.status(400).json({ 
          message: 'Invalid URL. Please provide a valid Google Forms URL.' 
        });
      }
      
      // Parse the form
      const formData = await parseGoogleForm(url);
      
      // Create form in storage
      const form = await storage.createForm(insertFormSchema.parse(formData));
      
      // Create questions in storage
      const questions = await Promise.all(
        formData.questions.map(questionData => 
          storage.createQuestion(insertQuestionSchema.parse({
            ...questionData,
            formId: form.id
          }))
        )
      );
      
      res.json({
        form,
        questions
      });
    } catch (error) {
      console.error('Parse form error:', error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Invalid request data' });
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
  
  // Submit form response endpoint
  app.post('/api/submit', async (req, res) => {
    try {
      const { formId, answers } = submitFormRequestSchema.parse(req.body);
      
      const form = await storage.getForm(formId);
      if (!form) {
        return res.status(404).json({ message: 'Form not found' });
      }
      
      // Store response in our system
      await storage.createResponse({
        formId,
        answers
      });
      
      // Submit to Google Forms
      const formData = new URLSearchParams();
      Object.entries(answers).forEach(([fieldName, value]) => {
        if (Array.isArray(value)) {
          value.forEach(v => formData.append(fieldName, v));
        } else {
          formData.append(fieldName, value);
        }
      });
      
      const response = await fetch(form.actionUrl, {
        method: 'POST',
        body: formData,
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      });
      
      if (!response.ok) {
        throw new Error(`Google Forms submission failed: ${response.status}`);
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

  const httpServer = createServer(app);
  return httpServer;
}
