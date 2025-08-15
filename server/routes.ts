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
    
    // Extract form title - try multiple selectors for modern Google Forms
    const title = $('div[role="heading"]').first().text().trim() || 
                 $('.freebirdFormviewerViewHeaderTitle').text().trim() ||
                 $('h1').first().text().trim() ||
                 $('.Qr7Oae').text().trim() ||
                 'Untitled Form';
    
    // Extract form description
    const description = $('.freebirdFormviewerViewHeaderDescription').text().trim() ||
                       $('.M7eMe').text().trim();
    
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
    
    // Extract questions using multiple selector strategies
    const questions: any[] = [];
    let questionOrder = 0;
    
    // Modern Google Forms question containers
    const questionSelectors = [
      '.freebirdFormviewerViewNumberedItemContainer',
      '[data-params]',
      '.Qr7Oae[role="listitem"]',
      '.geS5n'
    ];
    
    let $questionContainers = $();
    for (const selector of questionSelectors) {
      const containers = $(selector);
      if (containers.length > 0) {
        $questionContainers = containers;
        break;
      }
    }
    
    $questionContainers.each((index, element) => {
      const $question = $(element);
      
      // Extract question text using multiple selectors
      const questionTextSelectors = [
        '.freebirdFormviewerComponentsQuestionBaseTitle',
        '.M7eMe',
        '.Qr7Oae[role="heading"]',
        '.geS5n .M7eMe',
        'span[jsname="YS01Ce"]'
      ];
      
      let questionText = '';
      for (const selector of questionTextSelectors) {
        const text = $question.find(selector).first().text().trim();
        if (text) {
          questionText = text;
          break;
        }
      }
      
      if (!questionText) return;
      
      // Extract question description
      const questionDescription = $question.find('.freebirdFormviewerComponentsQuestionBaseDescription, .edhGSc').text().trim();
      
      // Check if required using multiple selectors
      const requiredSelectors = [
        '.freebirdFormviewerComponentsQuestionBaseRequiredAsterisk',
        '.vnumgf',
        '[aria-required="true"]'
      ];
      let isRequired = false;
      for (const selector of requiredSelectors) {
        if ($question.find(selector).length > 0) {
          isRequired = true;
          break;
        }
      }
      
      // Extract field name (entry.xxxxx)
      let fieldName = '';
      const inputElement = $question.find('input, select, textarea').first();
      if (inputElement.length > 0) {
        fieldName = inputElement.attr('name') || inputElement.attr('data-name') || '';
      }
      
      // If no fieldName found, try to extract from data attributes
      if (!fieldName) {
        const dataParams = $question.attr('data-params');
        if (dataParams) {
          const match = dataParams.match(/entry\.(\d+)/);
          if (match) {
            fieldName = `entry.${match[1]}`;
          }
        }
      }
      
      // Determine question type and extract options
      let questionType = 'short_answer';
      let options: any[] = [];
      
      // Check for textarea (paragraph)
      if ($question.find('textarea').length > 0) {
        questionType = 'paragraph';
      }
      // Check for radio buttons (multiple choice)
      else if ($question.find('input[type="radio"]').length > 0 || $question.find('[role="radio"]').length > 0) {
        questionType = 'multiple_choice';
        const radioElements = $question.find('input[type="radio"], [role="radio"]');
        radioElements.each((i, radio) => {
          const $radio = $(radio);
          let optionText = '';
          
          // Try multiple ways to get option text
          if ($radio.is('input')) {
            // Look for label text in various ways
            const $container = $radio.closest('div[role="radio"], .freebirdFormviewerComponentsQuestionRadioChoice');
            optionText = $container.find('span').not('[aria-hidden="true"]').text().trim() ||
                        $radio.closest('label').text().trim() ||
                        $radio.parent().find('span').text().trim() ||
                        $radio.siblings('span').text().trim();
          } else {
            optionText = $radio.text().trim() || 
                        $radio.find('span').not('[aria-hidden="true"]').text().trim() ||
                        $radio.closest('[role="radio"]').find('span').text().trim();
          }
          
          if (optionText) {
            options.push({
              value: $radio.attr('value') || $radio.attr('data-value') || optionText,
              text: optionText
            });
          }
        });
        
        // Fallback: look for any text content in radio choice containers
        if (options.length === 0) {
          $question.find('[role="radio"], .freebirdFormviewerComponentsQuestionRadioChoice').each((i, elem) => {
            const text = $(elem).text().trim();
            if (text && text.length < 200) { // reasonable option length
              options.push({
                value: text,
                text: text
              });
            }
          });
        }
      }
      // Check for checkboxes
      else if ($question.find('input[type="checkbox"]').length > 0 || $question.find('[role="checkbox"]').length > 0) {
        questionType = 'checkboxes';
        const checkboxElements = $question.find('input[type="checkbox"], [role="checkbox"]');
        checkboxElements.each((i, checkbox) => {
          const $checkbox = $(checkbox);
          let optionText = '';
          
          if ($checkbox.is('input')) {
            const $container = $checkbox.closest('div[role="checkbox"], .freebirdFormviewerComponentsQuestionCheckboxChoice');
            optionText = $container.find('span').not('[aria-hidden="true"]').text().trim() ||
                        $checkbox.closest('label').text().trim() ||
                        $checkbox.parent().find('span').text().trim() ||
                        $checkbox.siblings('span').text().trim();
          } else {
            optionText = $checkbox.text().trim() || 
                        $checkbox.find('span').not('[aria-hidden="true"]').text().trim() ||
                        $checkbox.closest('[role="checkbox"]').find('span').text().trim();
          }
          
          if (optionText) {
            options.push({
              value: $checkbox.attr('value') || $checkbox.attr('data-value') || optionText,
              text: optionText
            });
          }
        });
        
        // Fallback: look for any text content in checkbox choice containers
        if (options.length === 0) {
          $question.find('[role="checkbox"], .freebirdFormviewerComponentsQuestionCheckboxChoice').each((i, elem) => {
            const text = $(elem).text().trim();
            if (text && text.length < 200) {
              options.push({
                value: text,
                text: text
              });
            }
          });
        }
      }
      // Check for dropdown/select
      else if ($question.find('select').length > 0) {
        questionType = 'dropdown';
        $question.find('select option').each((i, option) => {
          const optionText = $(option).text().trim();
          const optionValue = $(option).attr('value');
          if (optionText && optionValue && optionValue !== '') {
            options.push({
              value: optionValue,
              text: optionText
            });
          }
        });
      }
      // Check for linear scale (star rating)
      else if ($question.find('[role="radiogroup"]').length > 0 && $question.find('[data-value]').length > 1) {
        questionType = 'linear_scale';
        const scaleElements = $question.find('[data-value]');
        scaleElements.each((i, element) => {
          const value = $(element).attr('data-value');
          if (value) {
            options.push({
              value: value,
              text: value
            });
          }
        });
        
        // Fallback: if no data-value found, look for scale numbers
        if (options.length === 0) {
          // Look for typical scale patterns (1-5, 1-10, etc.)
          $question.find('[role="radio"]').each((i, elem) => {
            const text = $(elem).text().trim();
            if (/^\d+$/.test(text)) {
              options.push({
                value: text,
                text: text
              });
            }
          });
        }
      }
      // Check for date input
      else if ($question.find('input[type="date"]').length > 0) {
        questionType = 'date';
      }
      // Check for time input  
      else if ($question.find('input[type="time"]').length > 0) {
        questionType = 'time';
      }
      
      // Generate fallback fieldName if still empty
      if (!fieldName) {
        fieldName = `entry.${Date.now()}_${questionOrder}`;
      }
      
      questions.push({
        text: questionText,
        description: questionDescription || undefined,
        type: questionType,
        required: isRequired,
        options: options.length > 0 ? options : undefined,
        fieldName,
        order: questionOrder++
      });
    });
    
    // Debug logging
    console.log('Parsed form data:');
    console.log('- Title:', title);
    console.log('- Description:', description);
    console.log('- Action URL:', actionUrl);
    console.log('- Total questions found:', questions.length);
    console.log('- Questions:', questions.map(q => ({
      text: q.text,
      type: q.type,
      fieldName: q.fieldName,
      optionsCount: q.options?.length || 0
    })));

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
