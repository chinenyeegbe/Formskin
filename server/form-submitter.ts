import { QuestionType, Question } from '../shared/schema.js';
import { normalizeEntryFieldName, isValidEntryFieldName } from './utils/entries.js';
import { debugLog } from './utils/log.js';

export function buildSubmissionFormData(
  answers: Record<string, string | string[]>,
  questions: Question[]
): URLSearchParams {
  const formData = new URLSearchParams();

  for (const [key, value] of Object.entries(answers)) {
    // Find the question corresponding to this key
    // We check both fieldName (Google Entry ID) and id (our internal ID)
    const question = questions.find(q => q.fieldName === key || q.id === key);

    if (question && question.fieldName) {
      if (Array.isArray(value)) {
        value.forEach(v => formData.append(question.fieldName!, v));
      } else {
        formData.append(question.fieldName!, String(value));
      }
    }
  }

  return formData;
}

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
  private questions: Array<{ fieldName: string; type: QuestionType; required: boolean; sectionId?: string | null }>;
  private cookieHeader?: string;

  constructor(
    actionUrl: string,
    hiddenTokens: Record<string, string> = {},
    questions: Array<{ fieldName: string; type: QuestionType; required: boolean; sectionId?: string | null }> = [],
    public skippedSectionIds: Set<string> = new Set(),
    public skippedFieldNames: Set<string> = new Set(),
    sections: any[] = []
  ) {
    this.actionUrl = actionUrl;
    this.hiddenTokens = hiddenTokens;
    this.questions = questions;
    // Store these if needed for future logic, currently unused but kept for compatibility
    // with Hono route calls
  }

  /**
   * Submit form data to Google Forms
   */
  async submit(answers: Record<string, string | string[]>): Promise<SubmissionResult> {
    try {
      // Attempt to ensure required tokens (like ifkv) are present
      await this.ensureIfkv();
      const validation = this.validateAnswers(answers);
      if (!validation.valid) {
        return {
          success: false,
          error: `Missing required fields: ${validation.missingFields.join(', ')} (Debug skipped: ${validation.skippedMissingFields.join(', ')})`
        };
      }

      // Build form data
      const formData = this.buildFormData(answers);
      // Debug logging for payload when enabled
      try {
        const entries = Array.from(formData.entries());
        const keys = Array.from(new Set(entries.map(([k]) => k)));
        debugLog(`[DEBUG] Submitting to actionUrl: ${this.actionUrl}`, 'submitter');
        debugLog(`[DEBUG] Hidden token keys: ${JSON.stringify(Object.keys(this.hiddenTokens))}`, 'submitter');
        debugLog(`[DEBUG] FormData keys: ${JSON.stringify(keys)}`, 'submitter');
        debugLog(`[DEBUG] FormData object: ${JSON.stringify(Object.fromEntries(entries))}`, 'submitter');
        debugLog(`[DEBUG] Sample FormData entries: ${JSON.stringify(entries.slice(0, 10))}`, 'submitter');
      } catch { }

      // Submit to Google Forms
      // Derive a reasonable Referer from the action URL (helps Google Forms accept submissions)
      let referer = this.actionUrl;
      try {
        const urlObj = new URL(this.actionUrl);
        // If the action ends with /formResponse, use the corresponding /viewform
        if (urlObj.pathname.endsWith('/formResponse')) {
          urlObj.pathname = urlObj.pathname.replace('/formResponse', '/viewform');
          referer = urlObj.toString();
        }
      } catch { }

      const response = await fetch(this.actionUrl, {
        method: 'POST',
        body: formData,
        headers: {
          // Explicit content type for URL-encoded payloads
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          // Provide realistic headers commonly seen in browser submissions
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Origin': 'https://docs.google.com',
          'Referer': referer,
          'Upgrade-Insecure-Requests': '1',
          'Sec-Fetch-Dest': 'document',
          'Sec-Fetch-Mode': 'navigate',
          'Sec-Fetch-Site': 'same-origin',
          ...(this.cookieHeader ? { 'Cookie': this.cookieHeader } : {})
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
    skippedMissingFields: string[];
  } {
    const missingFields: string[] = [];
    const skippedMissingFields: string[] = [];

    // Helper to check if an answer value is non-empty
    const hasValue = (val: string | string[] | undefined): boolean => {
      if (!val) return false;
      if (Array.isArray(val)) return val.length > 0 && val.some(v => v && v.trim());
      return typeof val === 'string' ? val.trim().length > 0 : false;
    };

    // Helper to check presence using normalized keys and common suffix variants
    const hasAnswerForField = (baseField: string, originalField: string, type: QuestionType): boolean => {
      // Direct matches
      if (hasValue(answers[originalField]) || hasValue(answers[baseField])) return true;

      // Check time/datetime composite fields
      if (type === 'time' || type === 'datetime') {
        const hour = answers[`${baseField}_hour`];
        const minute = answers[`${baseField}_minute`];
        const ampm = answers[`${baseField}_ampm`];
        if (hasValue(hour) && hasValue(minute)) return true;
        if (hasValue(ampm) && hasValue(minute)) return true;
      }

      // Check presence of any keys that start with the base (covers some grid/variants)
      const basePrefix = `${baseField}_`;
      for (const key of Object.keys(answers)) {
        if (key === baseField || key === originalField) continue;
        if (key.startsWith(basePrefix)) {
          if (hasValue(answers[key])) return true;
        }
      }

      return false;
    };

    for (const question of this.questions) {
      const normalizedField = normalizeEntryFieldName(question.fieldName);
      const fieldIsValid = isValidEntryFieldName(normalizedField);

      if (question.required && !fieldIsValid) {
        missingFields.push(question.fieldName);
        continue;
      }

      if (question.required) {
        const sectionIdStr = question.sectionId ? String(question.sectionId) : undefined;
        let isSkipped = false;

        if (sectionIdStr) {
          isSkipped = this.skippedSectionIds instanceof Set
            ? this.skippedSectionIds.has(sectionIdStr)
            : Array.isArray(this.skippedSectionIds) && (this.skippedSectionIds as string[]).includes(sectionIdStr);
        }

        const isFieldSkipped = this.skippedFieldNames instanceof Set
          ? this.skippedFieldNames.has(question.fieldName)
          : Array.isArray(this.skippedFieldNames) && (this.skippedFieldNames as string[]).includes(question.fieldName);

        isSkipped = isSkipped || isFieldSkipped;

        const present = hasAnswerForField(normalizedField, question.fieldName, question.type);
        if (!present) {
          if (isSkipped) {
            skippedMissingFields.push(question.fieldName);
          } else {
            missingFields.push(question.fieldName);
          }
        }
      }
    }

    return {
      valid: missingFields.length === 0,
      missingFields,
      skippedMissingFields
    };
  }

  /**
   * Build URLSearchParams for Google Forms submission
   */
  private buildFormData(answers: Record<string, string | string[]>): URLSearchParams {
    const formData = new URLSearchParams();

    // Add hidden tokens first, excluding volatile ones that commonly cause 400s when stale
    for (const [key, value] of Object.entries(this.hiddenTokens)) {
      // Append all hidden tokens as-is (including partialResponse/draftResponse if present)
      if (value === undefined || value === null) continue;
      try {
        const trimmed = typeof value === 'string' ? value.trim() : String(value);
        // Append even if empty string to preserve sentinel fields
        formData.append(key, trimmed);
      } catch {
        // Fallback to raw value
        formData.append(key, String(value));
      }
    }

    // Fallback tokens: some Google Forms expect these even when not parsed
    // Only add if not already present
    try {
      // fvv often appears and defaults to 1
      if (!formData.has('fvv')) {
        formData.append('fvv', '1');
      }
      // pageHistory indicates page progression; single-page forms typically use "0"
      if (!formData.has('pageHistory')) {
        formData.append('pageHistory', '0');
      }
      // Do not append a draftResponse placeholder; Google may reject stale placeholders
    } catch { }

    // Ensure critical actionUrl query tokens are present (notably ifkv)
    try {
      const urlObj = new URL(this.actionUrl);
      const ifkv = urlObj.searchParams.get('ifkv');
      if (ifkv && !formData.has('ifkv')) {
        formData.append('ifkv', ifkv);
      }
    } catch { }

    // Process each answer based on question type
    for (const [fieldName, answer] of Object.entries(answers)) {
      const question = this.questions.find(q => q.fieldName === fieldName);
      const questionType = question?.type || 'short_answer';

      this.appendAnswerToFormData(formData, fieldName, answer, questionType);
    }

    return formData;
  }

  /**
   * Best-effort retrieval of 'ifkv' token when missing.
   * Some forms require an ifkv present in the submission; it can often be
   * found embedded in the viewform HTML or action URL.
   */
  private async ensureIfkv(): Promise<void> {
    try {
      if (this.hiddenTokens['ifkv']) return;
      let referer = this.actionUrl;
      try {
        const urlObj = new URL(this.actionUrl);
        if (urlObj.pathname.endsWith('/formResponse')) {
          urlObj.pathname = urlObj.pathname.replace('/formResponse', '/viewform');
          referer = urlObj.toString();
        }
      } catch { }

      const res = await fetch(referer, {
        method: 'GET',
        headers: {
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Upgrade-Insecure-Requests': '1'
        }
      });
      // Capture cookies to re-use on submission
      try {
        const setCookie = res.headers.get('set-cookie');
        if (setCookie) {
          // Use only cookie pairs and drop attributes
          const cookiePairs = setCookie
            .split(/,(?=[^;]+;)/) // split multiple cookies conservatively
            .map(c => c.split(';')[0].trim())
            .filter(Boolean)
            .join('; ');
          if (cookiePairs) this.cookieHeader = cookiePairs;
        }
      } catch { }
      const html = await res.text();
      // Try common patterns
      const matchQuery = html.match(/[?&]ifkv=([^&"'\s]+)/);
      const matchJson = html.match(/"ifkv"\s*:\s*"([^"]+)"/);
      const matchAttr = html.match(/action="[^"]*ifkv=([^&"'\s]+)[^"]*"/);
      const token = (matchQuery?.[1] || matchJson?.[1] || matchAttr?.[1])?.trim();
      if (token && !this.hiddenTokens['ifkv']) {
        this.hiddenTokens['ifkv'] = token;
      }
    } catch { }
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
          this.appendDateToFormData(formData, targetFieldName, answer.trim());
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
            this.appendDateToFormData(formData, targetFieldName, datePart);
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
   * Append date fields to form data (Google Forms often uses separate year/month/day fields)
   */
  private appendDateToFormData(formData: URLSearchParams, baseFieldName: string, dateString: string): void {
    try {
      const normalizedBase = normalizeEntryFieldName(baseFieldName);

      // Accept formats: YYYY-MM-DD, MM/DD/YYYY, DD/MM/YYYY
      let year: number | null = null;
      let month: number | null = null;
      let day: number | null = null;

      const trimmed = dateString.trim();
      if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(trimmed)) {
        const [y, m, d] = trimmed.split('-').map(v => parseInt(v, 10));
        year = y; month = m; day = d;
      } else if (/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(trimmed)) {
        const [a, b, c] = trimmed.split('/').map(v => parseInt(v, 10));
        // Heuristic: if year is 2 digits or >31, treat c as year
        if (c >= 32 || c >= 100) {
          month = a; day = b; year = c;
        } else {
          // Ambiguous; default to MM/DD/YY
          month = a; day = b; year = c + (c < 100 ? 2000 : 0);
        }
      } else {
        const d = new Date(trimmed);
        if (!isNaN(d.getTime())) {
          year = d.getFullYear();
          month = d.getMonth() + 1;
          day = d.getDate();
        }
      }

      if (year && month && day) {
        // Google Forms expects date components; avoid sending combined base value
        formData.append(`${normalizedBase}_year`, String(year));
        formData.append(`${normalizedBase}_month`, String(month));
        formData.append(`${normalizedBase}_day`, String(day));
      } else {
        // Fallback: append raw value
        formData.append(normalizedBase, trimmed);
      }
    } catch {
      formData.append(normalizeEntryFieldName(baseFieldName), dateString);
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
      const normalizedBase = normalizeEntryFieldName(baseFieldName);

      // Accept formats: HH:MM, HH:MM:SS, HH:MM AM/PM, H:MMam
      const trimmed = timeString.trim();
      // Append the combined time value for the base field
      formData.append(normalizedBase, trimmed);
      const ampmMatch = trimmed.match(/\b(AM|PM)\b/i);
      const hasAmPm = !!ampmMatch;
      const ampmToken = ampmMatch ? ampmMatch[1].toUpperCase() : undefined;

      // Strip non-time suffixes (like AM/PM) before numeric parsing
      const mainPart = trimmed.replace(/\s*(AM|PM)\s*$/i, '');
      const parts = mainPart.split(':');
      if (parts.length < 2) {
        return;
      }

      const hoursRaw = parseInt(parts[0], 10);
      const minutes = parseInt(parts[1], 10);
      if (isNaN(hoursRaw) || isNaN(minutes)) {
        formData.append(normalizedBase, timeString);
        return;
      }

      if (hasAmPm && ampmToken) {
        // 12-hour mode
        let hours12 = hoursRaw;
        if (hours12 === 0) hours12 = 12;
        if (hours12 > 12) hours12 = hours12 - 12;

        formData.append(`${normalizedBase}_hour`, String(hours12));
        formData.append(`${normalizedBase}_minute`, String(minutes).padStart(2, '0'));
        formData.append(`${normalizedBase}_ampm`, ampmToken);
      } else {
        // 24-hour mode (no AM/PM field)
        const hours24 = Math.min(Math.max(hoursRaw, 0), 23);
        formData.append(`${normalizedBase}_hour`, String(hours24));
        formData.append(`${normalizedBase}_minute`, String(minutes).padStart(2, '0'));
        // Intentionally do not append `${normalizedBase}_ampm`
      }
    } catch {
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

    if (status === 200 || status === 302 || status === 303 || status === 307) {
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
// moved to server/utils/entries.ts