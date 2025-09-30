/**
 * Google Forms HTML parser utility
 * Extracts form structure, questions, and metadata from Google Forms HTML
 */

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
 * Parses Google Form HTML and extracts form structure
 * This is a client-side utility for validation and preview
 */
export async function parseGoogleFormHTML(html: string): Promise<ParsedForm> {
  // Create a DOM parser to work with the HTML
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  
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
  
  if (!actionUrl) {
    // Fallback: try to extract from the current URL or construct it
    const urlMatch = window.location.href.match(/\/forms\/d\/([a-zA-Z0-9-_]+)/);
    if (urlMatch) {
      actionUrl = `https://docs.google.com/forms/d/${urlMatch[1]}/formResponse`;
    } else {
      throw new Error('Could not determine form submission URL');
    }
  }
  
  // Extract questions
  const questions: ParsedQuestion[] = [];
  const questionContainers = doc.querySelectorAll('.freebirdFormviewerViewNumberedItemContainer');
  
  questionContainers.forEach((container, index) => {
    // Extract question text
    const questionTextElement = container.querySelector('.freebirdFormviewerComponentsQuestionBaseTitle');
    const questionText = questionTextElement?.textContent?.trim();
    
    if (!questionText) return;
    
    // Extract question description
    const descriptionElement = container.querySelector('.freebirdFormviewerComponentsQuestionBaseDescription');
    const questionDescription = descriptionElement?.textContent?.trim();
    
    // Check if required
    const requiredElement = container.querySelector('.freebirdFormviewerComponentsQuestionBaseRequiredAsterisk');
    const isRequired = !!requiredElement;
    
    // Extract field name (entry.xxxxx)
    const inputElement = container.querySelector('input, select, textarea');
    const fieldName = inputElement?.getAttribute('name') || `entry.${Date.now()}_${index}`;
    
    // Determine question type and extract options
    let questionType = 'short_answer';
    const options: Array<{ value: string; text: string }> = [];
    
    // Check for different input types
    const textareaElement = container.querySelector('textarea');
    const radioElements = container.querySelectorAll('input[type="radio"]');
    const checkboxElements = container.querySelectorAll('input[type="checkbox"]');
    const selectElement = container.querySelector('select');
    const dateElement = container.querySelector('input[type="date"]');
    const timeElement = container.querySelector('input[type="time"]');
    
    if (textareaElement) {
      questionType = 'paragraph';
    } else if (radioElements.length > 0) {
      questionType = 'multiple_choice';
      radioElements.forEach((radio) => {
        const label = radio.closest('label') || radio.parentElement;
        const optionText = label?.textContent?.trim() || 
                          label?.querySelector('.freebirdFormviewerComponentsQuestionRadioLabel')?.textContent?.trim();
        if (optionText) {
          options.push({
            value: radio.getAttribute('value') || optionText,
            text: optionText
          });
        }
      });
    } else if (checkboxElements.length > 0) {
      questionType = 'checkboxes';
      checkboxElements.forEach((checkbox) => {
        const label = checkbox.closest('label') || checkbox.parentElement;
        const optionText = label?.textContent?.trim() ||
                          label?.querySelector('.freebirdFormviewerComponentsQuestionCheckboxLabel')?.textContent?.trim();
        if (optionText) {
          options.push({
            value: checkbox.getAttribute('value') || optionText,
            text: optionText
          });
        }
      });
    } else if (selectElement) {
      questionType = 'dropdown';
      const optionElements = selectElement.querySelectorAll('option');
      optionElements.forEach((option) => {
        const optionText = option.textContent?.trim();
        const optionValue = option.getAttribute('value');
        if (optionText && optionValue && optionValue !== '') {
          options.push({
            value: optionValue,
            text: optionText
          });
        }
      });
    } else if (dateElement) {
      questionType = 'date';
    } else if (timeElement) {
      questionType = 'time';
    }
    
    questions.push({
      text: questionText,
      description: questionDescription,
      type: questionType,
      required: isRequired,
      options: options.length > 0 ? options : undefined,
      fieldName,
      order: index
    });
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
    return urlObj.hostname === 'docs.google.com' && 
           urlObj.pathname.includes('/forms/d/');
  } catch {
    return false;
  }
}

/**
 * Extracts form ID from Google Forms URL
 */
export function extractFormId(url: string): string | null {
  const match = url.match(/\/forms\/d\/([a-zA-Z0-9-_]+)/);
  return match ? match[1] : null;
}

/**
 * Converts a Google Forms sharing URL to the viewform URL needed for parsing
 */
export function normalizeGoogleFormURL(url: string): string {
  const formId = extractFormId(url);
  if (!formId) {
    throw new Error('Invalid Google Forms URL');
  }
  
  // Return the viewform URL which contains the full HTML structure
  return `https://docs.google.com/forms/d/${formId}/viewform`;
}
