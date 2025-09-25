/**
 * Google Forms HTML parser utility
 * Extracts form structure, questions, and metadata from Google Forms HTML
 */

import { JSDOM } from 'jsdom';
import https from 'https';
import { URL } from 'url';

// Helper function to follow redirects using Node.js https module
function followRedirect(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(url);
    
    const options = {
      hostname: parsedUrl.hostname,
      path: parsedUrl.pathname + parsedUrl.search,
      method: 'HEAD',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; FormParser/1.0)'
      }
    };

    const req = https.request(options, (res) => {
      if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        // Follow redirect
        resolve(res.headers.location);
      } else {
        resolve(url);
      }
    });

    req.on('error', (err) => {
      reject(err);
    });

    req.end();
  });
}

export interface ParsedQuestion {
  text: string;
  description?: string;
  type: string;
  required: boolean;
  options?: Array<{ value: string; text: string }>;
  fieldName: string;
  order: number;
}

export interface ParsedForm {
  title: string;
  description?: string;
  actionUrl: string;
  totalQuestions: number;
  questions: ParsedQuestion[];
}

/**
 * Parses Google Forms HTML to extract form structure and questions
 * This is a client-side utility for validation and preview
 */
export async function parseGoogleFormHTML(html: string, formUrl?: string): Promise<ParsedForm> {
  // Create a DOM parser to work with the HTML
  let parser: DOMParser;
  let doc: Document;
  
  // Check if we're in a browser environment or Node.js
  if (typeof window !== 'undefined' && window.DOMParser) {
    parser = new DOMParser();
    doc = parser.parseFromString(html, 'text/html');
  } else {
    // Use JSDOM for server-side parsing
    const dom = new JSDOM(html);
    doc = dom.window.document;
  }
  
  // Check if the form requires login
  const loginRequired = html.includes('Sign in to continue') || 
                       html.includes('You need permission') ||
                       doc.querySelector('.freebirdFormviewerViewResponseLinksContainer');
  
  if (loginRequired) {
    throw new Error('This form requires login or permission to access');
  }
  
  // Extract form title
  const titleElement = doc.querySelector('div[role="heading"]') || 
                      doc.querySelector('.freebirdFormviewerViewHeaderTitle');
  const title = titleElement?.textContent?.trim() || 'Untitled Form';
  
  // Extract form description
  const descriptionElement = doc.querySelector('.freebirdFormviewerViewHeaderDescription');
  const description = descriptionElement?.textContent?.trim();
  
  // Extract form action URL
  const formElement = doc.querySelector('form');
  let actionUrl = formElement?.getAttribute('action');
  
  if (!actionUrl && formUrl) {
    // Construct action URL from the form URL
    const formId = extractFormId(formUrl);
    if (formId) {
      actionUrl = `https://docs.google.com/forms/d/${formId}/formResponse`;
    }
  }
  
  if (!actionUrl) {
    throw new Error('Could not determine form submission URL');
  }
  
  // Extract questions - Google Forms now uses data-params attributes
  const questions: ParsedQuestion[] = [];
  
  // Look for elements with data-params that contain question data
  const dataParamsElements = doc.querySelectorAll('[data-params]');
  
  console.log(`Found ${dataParamsElements.length} elements with data-params`);
  
  dataParamsElements.forEach((element, index) => {
    const dataParams = element.getAttribute('data-params');
    if (!dataParams) return;
    
    console.log(`Processing data-params ${index + 1}:`, dataParams.substring(0, 100) + '...');
    
    try {
      // The data-params format is: %.@.[id,question,null,type,...]
      // First, remove the %.@. prefix and decode HTML entities
      if (!dataParams.startsWith('%.@.[')) {
        console.log('Data-params does not start with %.@.[, skipping');
        return;
      }
      
      // Remove the %.@. prefix but keep the brackets for proper JSON parsing
      let jsonString = dataParams.substring(4); // Remove %.@. but keep the [
      
      // Decode HTML entities and unicode escape sequences
      jsonString = jsonString
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/\\u003c/g, '<')
        .replace(/\\u003e/g, '>')
        .replace(/\\u003d/g, '=')
        .replace(/\\&quot;/g, '"')
        .replace(/\\u([0-9a-fA-F]{4})/g, (match, code) => String.fromCharCode(parseInt(code, 16)));
      
      console.log('Decoded JSON string:', jsonString.substring(0, 200) + '...');
      
      // Find the end of the JSON array by counting brackets
      let bracketCount = 0;
      let jsonEndIndex = -1;
      for (let i = 0; i < jsonString.length; i++) {
        if (jsonString[i] === '[') bracketCount++;
        if (jsonString[i] === ']') bracketCount--;
        if (bracketCount === 0 && i > 0) {
          jsonEndIndex = i + 1;
          break;
        }
      }
      
      if (jsonEndIndex === -1) {
        console.log('Could not find complete JSON array');
        return;
      }
      
      const completeJsonString = jsonString.substring(0, jsonEndIndex);
      console.log('Complete JSON string:', completeJsonString.substring(0, 100) + '...');
      
      // Parse as JSON array
      const parsedData = JSON.parse(completeJsonString);
      
      if (!Array.isArray(parsedData) || parsedData.length < 2) return;
      
      const questionId = parsedData[0];
      const questionText = parsedData[1];
      const questionTypeNum = parsedData[3]; // Type is at index 3
      const questionData = parsedData[4]; // Options might be at index 4
      
      if (!questionText || typeof questionText !== 'string') return;
      
      // Clean up HTML tags from question text
      const cleanQuestionText = questionText
        .replace(/<[^>]*>/g, '')
        .replace(/&[^;]+;/g, '')
        .trim();
      
      if (!cleanQuestionText || cleanQuestionText.length < 2) return;
      
      let questionType = 'short_answer';
      const options: Array<{ value: string; text: string }> = [];
      
      // Map question type numbers to our types
      switch (questionTypeNum) {
        case 0:
          questionType = 'short_answer';
          break;
        case 1:
          questionType = 'paragraph';
          break;
        case 2:
          questionType = 'multiple_choice';
          break;
        case 3:
          questionType = 'dropdown';
          break;
        case 4:
          questionType = 'checkboxes';
          break;
        case 9:
          questionType = 'date';
          break;
        case 10:
          questionType = 'time';
          break;
      }
      
      // Extract options for choice questions if they exist
      if (Array.isArray(questionData) && questionData.length > 0) {
        // Options might be nested in the first element of questionData
        const optionsArray = questionData[0];
        if (Array.isArray(optionsArray) && optionsArray.length > 1) {
          const choicesArray = optionsArray[1];
          if (Array.isArray(choicesArray)) {
            choicesArray.forEach((choice) => {
              if (Array.isArray(choice) && choice[0]) {
                options.push({
                  value: choice[0],
                  text: choice[0]
                });
              }
            });
          }
        }
      }
      
      const fieldName = `entry.${questionId}`;
      // Check if required - this is typically in the question data structure
      const isRequired = Array.isArray(questionData) && 
                        Array.isArray(questionData[0]) && 
                        questionData[0][2] === true;
      
      console.log(`Extracted question:`, {
        text: cleanQuestionText,
        type: questionType,
        required: isRequired,
        optionsCount: options.length
      });
      
      questions.push({
        text: cleanQuestionText,
        description: undefined,
        type: questionType,
        required: isRequired,
        options: options.length > 0 ? options : undefined,
        fieldName,
        order: index
      });
      
    } catch (error) {
      console.warn('Failed to parse question data:', error);
      console.warn('Raw data-params:', dataParams.substring(0, 200) + '...');
    }
  });
  
  return {
    title,
    description,
    actionUrl,
    totalQuestions: questions.length,
    questions
  };
}

/**
 * Validates if a URL is a valid Google Forms URL
 */
export function isValidGoogleFormURL(url: string): boolean {
  try {
    const urlObj = new URL(url);
    // Support both full URLs and shortened forms.gle URLs
    return (urlObj.hostname === 'docs.google.com' && urlObj.pathname.includes('/forms/d/')) ||
           (urlObj.hostname === 'forms.gle');
  } catch {
    return false;
  }
}

/**
 * Extracts form ID from Google Forms URL
 */
export function extractFormId(url: string): string | null {
  // Handle shortened forms.gle URLs
  if (url.includes('forms.gle/')) {
    const match = url.match(/forms\.gle\/([a-zA-Z0-9-_]+)/);
    return match ? match[1] : null;
  }
  
  // Handle full docs.google.com URLs with /e/ format (from redirects)
  let match = url.match(/\/forms\/d\/e\/([^\/\?]+)/);
  if (match) {
    return match[1];
  }
  
  // Handle full docs.google.com URLs with /d/ format
  match = url.match(/\/forms\/d\/([^\/\?]+)/);
  return match ? match[1] : null;
}

/**
 * Converts a Google Forms sharing URL to the viewform URL needed for parsing
 */
export async function normalizeGoogleFormURL(url: string): Promise<string> {
  console.log('Normalizing URL:', url);
  
  // Handle shortened forms.gle URLs by following redirects
  if (url.includes('forms.gle/')) {
    try {
      const redirectedUrl = await followRedirect(url);
      console.log('Redirected URL:', redirectedUrl);
      
      // Extract form ID from the redirected URL
      const formId = extractFormId(redirectedUrl);
      console.log('Extracted form ID from redirect:', formId);
      
      if (formId) {
        // Preserve the /d/e/ format if the redirected URL uses it
        let normalizedUrl;
        if (redirectedUrl.includes('/forms/d/e/')) {
          normalizedUrl = `https://docs.google.com/forms/d/e/${formId}/viewform`;
        } else {
          normalizedUrl = `https://docs.google.com/forms/d/${formId}/viewform`;
        }
        console.log('Normalized URL:', normalizedUrl);
        return normalizedUrl;
      } else {
        throw new Error('Could not extract form ID from redirected URL');
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      throw new Error(`Failed to resolve shortened URL: ${errorMessage}`);
    }
  }
  
  // Handle full docs.google.com URLs
  const formId = extractFormId(url);
  if (!formId) {
    throw new Error('Invalid Google Forms URL');
  }
  
  // Preserve the original format (/d/ vs /d/e/)
  if (url.includes('/forms/d/e/')) {
    return `https://docs.google.com/forms/d/e/${formId}/viewform`;
  } else {
    return `https://docs.google.com/forms/d/${formId}/viewform`;
  }
}
