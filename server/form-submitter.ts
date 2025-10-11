import { QuestionType } from '../shared/schema.js';

export interface SubmissionData {
  formId: string;
  answers: Record<string, string | string[]>;
}

export interface SubmissionResult {
  success: boolean;
  error?: string;
  googleResponse?: {
    status: number;
    statusText: string;
    redirectUrl?: string;
  };
}

/**
 * Comprehensive Google Forms submission handler
 */
export class GoogleFormSubmitter {
  private actionUrl: string;
  private hiddenTokens: Record<string, string>;
  private questions: Array<{ fieldName: string; type: QuestionType; required: boolean }>;

  constructor(
    actionUrl: string,
    hiddenTokens: Record<string, string> = {},
    questions: Array<{ fieldName: string; type: QuestionType; required: boolean }> = []
  ) {
    this.actionUrl = actionUrl;
    this.hiddenTokens = hiddenTokens;
    this.questions = questions;
  }

  /**
   * Submit form data to Google Forms
   */
  async submit(answers: Record<string, string | string[]>): Promise<SubmissionResult> {
    try {
      // Validate required fields
      const validation = this.validateAnswers(answers);
      if (!validation.valid) {
        return {
          success: false,
          error: `Missing required fields: ${validation.missingFields.join(', ')}`
        };
      }

      // Build form data
      const formData = this.buildFormData(answers);
      // Debug logging for payload when enabled
      try {
        const debugEnabled = process.env.DEBUG_FORM_SUBMIT === 'true' || process.env.DEBUG_FORM_SUBMIT === '1';
        if (debugEnabled) {
          const entries = Array.from(formData.entries());
          const keys = Array.from(new Set(entries.map(([k]) => k)));
          console.log('[DEBUG] Submitting to actionUrl:', this.actionUrl);
          console.log('[DEBUG] Hidden token keys:', Object.keys(this.hiddenTokens));
          console.log('[DEBUG] FormData keys:', keys);
          console.log('[DEBUG] Sample FormData entries:', entries.slice(0, 10));
        }
      } catch {}
      
      // Submit to Google Forms
      const response = await fetch(this.actionUrl, {
        method: 'POST',
        body: formData,
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'Mozilla/5.0 (compatible; Formskin/1.0)',
        },
        redirect: 'manual' // Don't follow redirects automatically
      });

      // Handle response
      return this.handleResponse(response);
    } catch (error) {
      console.error('Form submission error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown submission error'
      };
    }
  }

  /**
   * Validate answers against required fields
   */
  private validateAnswers(answers: Record<string, string | string[]>): {
    valid: boolean;
    missingFields: string[];
  } {
    const missingFields: string[] = [];

    for (const question of this.questions) {
      // Ensure the field name itself looks valid for required questions
      const normalizedField = normalizeEntryFieldName(question.fieldName);
      const fieldIsValid = isValidEntryFieldName(normalizedField);

      if (question.required && !fieldIsValid) {
        missingFields.push(question.fieldName);
        continue;
      }

      if (question.required) {
        const answer = answers[question.fieldName];
        if (!answer || (Array.isArray(answer) && answer.length === 0) ||
            (typeof answer === 'string' && answer.trim() === '')) {
          missingFields.push(question.fieldName);
        }
      }
    }

    return {
      valid: missingFields.length === 0,
      missingFields
    };
  }

  /**
   * Build URLSearchParams for Google Forms submission
   */
  private buildFormData(answers: Record<string, string | string[]>): URLSearchParams {
    const formData = new URLSearchParams();

    // Add hidden tokens first
    for (const [key, value] of Object.entries(this.hiddenTokens)) {
      if (value && value.trim()) {
        formData.append(key, value.trim());
      }
    }

    // Process each answer based on question type
    for (const [fieldName, answer] of Object.entries(answers)) {
      const question = this.questions.find(q => q.fieldName === fieldName);
      const questionType = question?.type || 'short_answer';

      this.appendAnswerToFormData(formData, fieldName, answer, questionType);
    }

    return formData;
  }

  /**
   * Append answer to form data with proper formatting for each question type
   */
  private appendAnswerToFormData(
    formData: URLSearchParams,
    fieldName: string,
    answer: string | string[],
    questionType: QuestionType
  ): void {
    if (!answer) return;

    // Normalize entry field name to ensure it matches Google Forms expectations
    const targetFieldName = normalizeEntryFieldName(fieldName);

    switch (questionType) {
      case 'short_answer':
      case 'paragraph':
        if (typeof answer === 'string' && answer.trim()) {
          formData.append(targetFieldName, answer.trim());
        }
        break;

      case 'multiple_choice':
      case 'dropdown':
      case 'linear_scale':
      case 'rating':
        if (typeof answer === 'string' && answer.trim()) {
          formData.append(targetFieldName, answer.trim());
        } else if (Array.isArray(answer) && answer.length > 0) {
          // Take first value for single-choice questions
          formData.append(targetFieldName, answer[0].trim());
        }
        break;

      case 'checkboxes':
        if (Array.isArray(answer)) {
          // Append each checkbox value separately
          answer.forEach(value => {
            if (value && value.trim()) {
              formData.append(targetFieldName, value.trim());
            }
          });
        } else if (typeof answer === 'string' && answer.trim()) {
          formData.append(targetFieldName, answer.trim());
        }
        break;

      case 'date':
        if (typeof answer === 'string' && answer.trim()) {
          const formattedDate = this.formatDateForGoogle(answer.trim());
          formData.append(targetFieldName, formattedDate);
        }
        break;

      case 'time':
        if (typeof answer === 'string' && answer.trim()) {
          this.appendTimeToFormData(formData, targetFieldName, answer.trim());
        }
        break;

      case 'datetime':
        if (typeof answer === 'string' && answer.trim()) {
          const [datePart, timePart] = answer.trim().split('T');
          if (datePart) {
            const formattedDate = this.formatDateForGoogle(datePart);
            formData.append(targetFieldName, formattedDate);
          }
          if (timePart) {
            this.appendTimeToFormData(formData, targetFieldName, timePart);
          }
        }
        break;

      case 'multiple_choice_grid':
      case 'checkbox_grid':
        // Grid questions typically have complex field names
        if (typeof answer === 'string' && answer.trim()) {
          formData.append(targetFieldName, answer.trim());
        } else if (Array.isArray(answer)) {
          answer.forEach(value => {
            if (value && value.trim()) {
              formData.append(targetFieldName, value.trim());
            }
          });
        }
        break;

      case 'file_upload':
        // File uploads are typically handled differently
        // For now, just append as string (would need special handling for actual files)
        if (typeof answer === 'string' && answer.trim()) {
          formData.append(targetFieldName, answer.trim());
        }
        break;

      default:
        // Default handling for unknown types
        if (typeof answer === 'string' && answer.trim()) {
          formData.append(targetFieldName, answer.trim());
        } else if (Array.isArray(answer) && answer.length > 0) {
          formData.append(targetFieldName, answer[0].trim());
        }
        break;
    }
  }

  /**
   * Format date for Google Forms (MM/DD/YYYY format)
   */
  private formatDateForGoogle(dateString: string): string {
    try {
      // Handle various input formats
      let date: Date;
      
      if (dateString.includes('-')) {
        // Handle YYYY-MM-DD format
        const [year, month, day] = dateString.split('-');
        date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
      } else if (dateString.includes('/')) {
        // Handle MM/DD/YYYY or DD/MM/YYYY format
        date = new Date(dateString);
      } else {
        // Try to parse as-is
        date = new Date(dateString);
      }

      if (isNaN(date.getTime())) {
        return dateString; // Return original if parsing fails
      }

      // Format as MM/DD/YYYY
      const month = (date.getMonth() + 1).toString().padStart(2, '0');
      const day = date.getDate().toString().padStart(2, '0');
      const year = date.getFullYear();
      
      return `${month}/${day}/${year}`;
    } catch {
      return dateString; // Return original if any error occurs
    }
  }

  /**
   * Append time fields to form data (Google Forms uses separate hour/minute/ampm fields)
   */
  private appendTimeToFormData(formData: URLSearchParams, baseFieldName: string, timeString: string): void {
    try {
      // Normalize base field name to match Google Forms input naming
      const normalizedBase = normalizeEntryFieldName(baseFieldName);

      // Parse time string (HH:MM or HH:MM:SS format)
      const timeParts = timeString.split(':');
      if (timeParts.length < 2) {
        formData.append(normalizedBase, timeString);
        return;
      }

      let hours = parseInt(timeParts[0]);
      const minutes = parseInt(timeParts[1]);
      
      if (isNaN(hours) || isNaN(minutes)) {
        formData.append(normalizedBase, timeString);
        return;
      }

      // Determine AM/PM
      let ampm = 'AM';
      if (hours >= 12) {
        ampm = 'PM';
        if (hours > 12) {
          hours -= 12;
        }
      } else if (hours === 0) {
        hours = 12;
      }

      // Append time components
      formData.append(`${normalizedBase}_hour`, hours.toString());
      formData.append(`${normalizedBase}_minute`, minutes.toString().padStart(2, '0'));
      formData.append(`${normalizedBase}_ampm`, ampm);
    } catch {
      // Fallback: append as-is
      formData.append(normalizeEntryFieldName(baseFieldName), timeString);
    }
  }

  /**
   * Handle Google Forms response
   */
  private async handleResponse(response: Response): Promise<SubmissionResult> {
    const status = response.status;
    const statusText = response.statusText;

    // Google Forms typically returns:
    // - 200: Success (rare)
    // - 302/303: Redirect to confirmation page (success)
    // - 400: Bad request (validation error)
    // - 404: Form not found
    // - 500: Server error

    if (status === 200 || status === 302 || status === 303) {
      const redirectUrl = response.headers.get('location');
      return {
        success: true,
        googleResponse: {
          status,
          statusText,
          redirectUrl: redirectUrl || undefined
        }
      };
    }

    // Handle error responses
    let errorMessage = `Submission failed with status ${status}`;
    
    try {
      const responseText = await response.text();
      if (responseText) {
        // Extract meaningful error from response
        if (responseText.includes('required')) {
          errorMessage = 'Some required fields are missing';
        } else if (responseText.includes('invalid')) {
          errorMessage = 'Some field values are invalid';
        } else if (responseText.includes('not found')) {
          errorMessage = 'Form not found or no longer accepting responses';
        } else {
          // Include truncated response for debugging
          const truncated = responseText.substring(0, 200);
          errorMessage = `${errorMessage}: ${truncated}${responseText.length > 200 ? '...' : ''}`;
        }
      }
    } catch {
      // Ignore response text parsing errors
    }

    return {
      success: false,
      error: errorMessage,
      googleResponse: {
        status,
        statusText
      }
    };
  }
}

/**
 * Validate field name format
 */
export function isValidEntryFieldName(fieldName: string): boolean {
  if (!fieldName || typeof fieldName !== 'string') {
    return false;
  }

  // Remove common suffixes for time fields
  const cleanFieldName = fieldName.replace(/_(hour|minute|ampm|sentinel)$/, '');
  
  // Check if it matches entry.xxxxx pattern
  return /^entry\.\d+$/.test(cleanFieldName);
}

/**
 * Normalize entry field name
 */
export function normalizeEntryFieldName(fieldName: string): string {
  if (!fieldName || typeof fieldName !== 'string') {
    return fieldName;
  }

  // Remove common Google time and sentinel suffixes if present
  let normalized = fieldName
    .replace(/_(hour|minute|ampm|sentinel)$/, '')
    .trim();
  
  // Remove trailing numeric variants (e.g., entry.123456_1 -> entry.123456)
  normalized = normalized.replace(/_\d+$/, '');
  
  return normalized;
}