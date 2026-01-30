import * as cheerio from 'cheerio';
import { QuestionType, Question, FormSection, ParsedQuestion } from '../shared/schema.js';
import { notifyTeam } from './utils/notify.js';

export class FormSchemaMismatchError extends Error {
  constructor(message: string, public context: Record<string, any> = {}) {
    super(message);
    this.name = 'FormSchemaMismatchError';
  }
}

export interface ParsedForm {
  title: string;
  description?: string;
  actionUrl: string;
  questions: ParsedQuestion[];
  sections?: FormSection[];
  requiresLogin: boolean;
  hiddenTokens: Record<string, string>;
}

export interface GoogleFormFieldInfo {
  entryId: string;
  type: QuestionType;
  required: boolean;
  text: string;
  description?: string;
  options?: { value: string; text: string; goToSectionId?: string }[];
  order: number;
  sectionId?: string;
}

/**
 * Comprehensive Google Forms parser supporting all input types and sections
 */
export class GoogleFormParser {
  private $: cheerio.CheerioAPI;
  private formId: string;
  private sections: FormSection[] = [];
  private currentSectionId: string = 'default';
  private questionOrder: number = 0;
  private jsFormData: any = null; // Store parsed JavaScript form data

  constructor(html: string, formId: string) {
    this.$ = cheerio.load(html);
    this.formId = formId;
    this.extractJavaScriptFormData(html);
  }

  /**
   * Normalize question text for deduplication
   * - Lowercase
   * - Remove asterisks and punctuation
   * - Collapse whitespace
   */
  private normalizeQuestionText(text: string): string {
    if (!text) return '';
    return text
      .toLowerCase()
      .replace(/[*]/g, '')
      .replace(/[\u00A0\s]+/g, ' ')
      .replace(/[:;,.!?\-–—()\[\]{}\"']/g, '')
      .trim();
  }

  /**
   * Parse the complete Google Form
   */
  public parse(): ParsedForm {
    // Check if login is required
    const requiresLogin = this.checkLoginRequired();
    if (requiresLogin) {
      throw new Error('This form requires Google login and cannot be parsed');
    }

    // Extract basic form information
    const title = this.extractTitle();
    const description = this.extractDescription();
    const actionUrl = this.extractActionUrl();
    const hiddenTokens = this.extractHiddenTokens();

    // Initialize sections array with default section
    this.sections = [{
      id: 'default',
      title: undefined,
      description: undefined,
      order: -1,
      questionIds: []
    }];

    // Try to parse questions from JavaScript data first (handles multi-section forms correctly)
    let questions = this.parseQuestionsFromJSData();

    // If JS parsing didn't find any questions, fall back to DOM parsing
    if (questions.length === 0) {
      console.log('[DEBUG] JS parsing found no questions, falling back to DOM parsing');
      this.parseSections();
      questions = this.parseQuestions();
    } else {
      console.log(`[DEBUG] JS parsing found ${questions.length} questions across ${this.sections.length} sections`);
    }

    if (questions.length === 0) {
      // Critical failure: neither JS nor DOM parsing found questions.
      // This likely means the Google Forms structure has changed significantly.
      const errorMsg = 'Failed to parse any questions from form';
      notifyTeam(errorMsg, { formId: this.formId });
      throw new FormSchemaMismatchError(errorMsg, { formId: this.formId });
    }

    return {
      title,
      description,
      actionUrl,
      questions,
      sections: this.sections.length > 1 ? this.sections : undefined,
      requiresLogin: false,
      hiddenTokens,
    };
  }

  /**
   * Check if the form requires login
   */
  private checkLoginRequired(): boolean {
    const loginIndicators = [
      'Sign in to continue',
      'You need permission',
      'Request access',
      'sign-in-required',
      'login-required'
    ];

    const bodyText = this.$('body').text().toLowerCase();
    return loginIndicators.some(indicator =>
      bodyText.includes(indicator.toLowerCase())
    );
  }

  /**
   * Extract JavaScript form data from the HTML
   */
  private extractCheckboxOptionsFromJS(questionText: string): { value: string; text: string }[] {
    if (!this.jsFormData) {
      console.log('[DEBUG] No JS form data available');
      return [];
    }

    try {
      console.log(`[DEBUG] Searching for checkbox options for question: "${questionText}"`);

      // Navigate through the nested structure to find questions
      // Based on our analysis, the structure is formData[1][1] for the questions array
      const questionsArray = this.jsFormData[1]?.[1];
      if (!Array.isArray(questionsArray)) {
        console.log(`[DEBUG] No questions array found in JS data`);
        return [];
      }

      console.log(`[DEBUG] Found ${questionsArray.length} questions in JS data`);

      // Find the question that matches our text
      for (let i = 0; i < questionsArray.length; i++) {
        const questionData = questionsArray[i];
        if (Array.isArray(questionData) && questionData.length > 1) {
          // The question text is typically at index 1
          const questionTitle = questionData[1];
          const normalizedSearchText = this.normalizeQuestionText(questionText);
          const normalizedTitle = typeof questionTitle === 'string' ? this.normalizeQuestionText(questionTitle) : '';

          console.log(`[DEBUG] Checking question ${i}: "${questionTitle}" (normalized: "${normalizedTitle}")`);
          console.log(`[DEBUG] Normalized search text: "${normalizedSearchText}"`);

          if (normalizedTitle && normalizedTitle === normalizedSearchText) {

            console.log(`[DEBUG] Found matching question in JS data at index ${i}`);

            // Look for options in the question data structure
            // For checkboxes, options are typically in questionData[4][0][1]
            const options: { value: string; text: string }[] = [];

            console.log(`[DEBUG] Question data structure:`, JSON.stringify(questionData[4], null, 2));

            if (questionData[4] && Array.isArray(questionData[4]) &&
              questionData[4][0] && Array.isArray(questionData[4][0]) &&
              questionData[4][0][1] && Array.isArray(questionData[4][0][1])) {

              const optionsArray = questionData[4][0][1];
              console.log(`[DEBUG] Found ${optionsArray.length} options in JS data`);

              for (const optionData of optionsArray) {
                if (Array.isArray(optionData) && optionData.length > 0) {
                  const optionText = optionData[0];
                  if (typeof optionText === 'string' && optionText.trim()) {
                    // Decode HTML entities
                    const decodedText = optionText
                      .replace(/&quot;/g, '"')
                      .replace(/&amp;/g, '&')
                      .replace(/&lt;/g, '<')
                      .replace(/&gt;/g, '>')
                      .replace(/&#39;/g, "'");

                    options.push({
                      value: decodedText,
                      text: decodedText
                    });

                    console.log(`[DEBUG] Added option: "${decodedText}"`);
                  }
                }
              }
            } else {
              console.log(`[DEBUG] Options structure not found at questionData[4][0][1]`);
            }

            console.log(`[DEBUG] Extracted ${options.length} options from JS data`);
            return options;
          }
        }
      }

      console.log(`[DEBUG] No matching question found in JS data`);
      return [];
    } catch (error) {
      console.error('[DEBUG] Error extracting checkbox options from JS:', error);
      return [];
    }
  }

  /**
   * Extract multiple-choice (radio) options from the JavaScript form data
   * Mirrors checkbox JS extraction, as Google Forms stores options similarly
   */
  private extractMultipleChoiceOptionsFromJS(questionText: string): { value: string; text: string }[] {
    if (!this.jsFormData) {
      console.log('[DEBUG] No JS form data available');
      return [];
    }

    try {
      console.log(`[DEBUG] Searching for multiple_choice options for question: "${questionText}"`);
      const questionsArray = this.jsFormData[1]?.[1];
      if (!Array.isArray(questionsArray)) {
        console.log('[DEBUG] No questions array found in JS data');
        return [];
      }

      console.log(`[DEBUG] Found ${questionsArray.length} questions in JS data`);

      for (let i = 0; i < questionsArray.length; i++) {
        const questionData = questionsArray[i];
        if (Array.isArray(questionData) && questionData.length > 1) {
          const questionTitle = questionData[1];
          const normalizedSearchText = this.normalizeQuestionText(questionText);
          const normalizedTitle = typeof questionTitle === 'string' ? this.normalizeQuestionText(questionTitle) : '';

          console.log(`[DEBUG] [MC] Checking question ${i}: "${questionTitle}" (normalized: "${normalizedTitle}")`);
          if (normalizedTitle && normalizedTitle === normalizedSearchText) {
            console.log(`[DEBUG] [MC] Found matching question in JS data at index ${i}`);

            const options: { value: string; text: string }[] = [];
            if (questionData[4] && Array.isArray(questionData[4]) &&
              questionData[4][0] && Array.isArray(questionData[4][0]) &&
              questionData[4][0][1] && Array.isArray(questionData[4][0][1])) {

              const optionsArray = questionData[4][0][1];
              console.log(`[DEBUG] [MC] Found ${optionsArray.length} options in JS data`);

              for (const optionData of optionsArray) {
                if (Array.isArray(optionData) && optionData.length > 0) {
                  const optionText = optionData[0];
                  if (typeof optionText === 'string' && optionText.trim()) {
                    const decodedText = optionText
                      .replace(/&quot;/g, '"')
                      .replace(/&amp;/g, '&')
                      .replace(/&lt;/g, '<')
                      .replace(/&gt;/g, '>')
                      .replace(/&#39;/g, "'");

                    options.push({ value: decodedText, text: decodedText });
                    console.log(`[DEBUG] [MC] Added option: "${decodedText}"`);
                  }
                }
              }
            } else {
              console.log('[DEBUG] [MC] Options structure not found at questionData[4][0][1]');
            }

            console.log(`[DEBUG] [MC] Extracted ${options.length} options from JS data`);
            return options;
          }
        }
      }

      console.log('[DEBUG] [MC] No matching question found in JS data');
      return [];
    } catch (error) {
      console.error('[DEBUG] Error extracting multiple_choice options from JS:', error);
      return [];
    }
  }

  /**
   * Extract base entry field (entry.xxxxx) for a question from the JavaScript form data
   * Tries to match by normalized question text and read the entry id from the configuration array.
   */
  private extractEntryFieldFromJS(questionText: string): string | null {
    if (!this.jsFormData) {
      return null;
    }

    try {
      const questionsArray = this.jsFormData[1]?.[1];
      if (!Array.isArray(questionsArray)) {
        return null;
      }

      const target = this.normalizeQuestionText(questionText);
      for (let i = 0; i < questionsArray.length; i++) {
        const questionData = questionsArray[i];
        if (!Array.isArray(questionData)) continue;
        const title = typeof questionData[1] === 'string' ? this.normalizeQuestionText(questionData[1]) : '';
        if (!title || title !== target) continue;

        // Heuristic: entry id commonly at questionData[4][0][0]
        const config = questionData[4];
        if (Array.isArray(config) && Array.isArray(config[0])) {
          const candidate = config[0][0];
          if ((typeof candidate === 'number' && Number.isFinite(candidate)) || (typeof candidate === 'string' && /^\d+$/.test(candidate))) {
            const idStr = String(candidate);
            return `entry.${idStr}`;
          }
        }

        // Fallback: deep-search for a numeric id within config that looks like an entry id
        const collectNumbers = (node: any, bucket: string[]) => {
          if (node == null) return;
          if (Array.isArray(node)) {
            for (const item of node) collectNumbers(item, bucket);
          } else if (typeof node === 'number') {
            const n = String(node);
            if (/^\d{6,}$/.test(n)) bucket.push(n);
          } else if (typeof node === 'string') {
            if (/^\d{6,}$/.test(node)) bucket.push(node);
          } else if (typeof node === 'object') {
            for (const key of Object.keys(node)) collectNumbers(node[key], bucket);
          }
        };

        const candidates: string[] = [];
        collectNumbers(config, candidates);
        if (candidates.length > 0) {
          // Prefer the first candidate; this matches most forms
          return `entry.${candidates[0]}`;
        }
      }
    } catch {
      // ignore parsing errors and fall back
    }

    return null;
  }

  private extractJavaScriptFormData(html: string): void {
    try {
      // Look for FB_PUBLIC_LOAD_DATA_ which contains the form structure
      const scriptMatch = html.match(/var FB_PUBLIC_LOAD_DATA_ = (\[[\s\S]*?\]);/);

      if (scriptMatch) {
        const jsonData = scriptMatch[1];
        this.jsFormData = JSON.parse(jsonData);
        console.log('[DEBUG] Successfully extracted JavaScript form data');
        console.log('[DEBUG] JS data structure:', this.jsFormData?.[1]?.[1]?.length, 'questions found');
      } else {
        console.log('[DEBUG] No FB_PUBLIC_LOAD_DATA_ found in HTML');
        // This is a strong indicator that Google changed their schema or the HTML structure.
        // We log this but don't throw immediately, letting DOM parsing attempt a fallback.
        // However, submission relies on this data, so it is high risk.
        notifyTeam('Missing FB_PUBLIC_LOAD_DATA_', { formId: this.formId });
      }
    } catch (error) {
      console.log('[DEBUG] Error parsing JavaScript form data:', error);
      this.jsFormData = null;
    }
  }

  /**
   * Parse ALL questions from JavaScript form data (includes all sections)
   * This is the primary method for multi-section forms since DOM parsing only gets the first section
   */
  private parseQuestionsFromJSData(): ParsedQuestion[] {
    if (!this.jsFormData) {
      console.log('[DEBUG] No JS form data available for full parsing');
      return [];
    }

    const questions: ParsedQuestion[] = [];
    const processedTexts = new Set<string>();

    try {
      // The form structure is at jsFormData[1][1] which contains all items (sections + questions)
      const allItems = this.jsFormData[1]?.[1];
      if (!Array.isArray(allItems)) {
        console.log('[DEBUG] No items array found in JS data');
        return [];
      }

      console.log(`[DEBUG] JS parsing: Found ${allItems.length} items in form data`);

      // Track current section as we iterate
      let currentSectionId = 'default';
      let sectionIndex = 0;

      for (let i = 0; i < allItems.length; i++) {
        const item = allItems[i];
        if (!Array.isArray(item)) continue;

        // Check if this is a section header (type 8 in Google Forms data)
        // Section headers have a specific structure: item[3] === 8
        const itemType = item[3];

        if (itemType === 8) {
          // This is a page break / section header
          const sectionTitle = item[1] || undefined;
          const sectionDescription = item[2] || undefined;

          // Update current section ID
          sectionIndex++;
          currentSectionId = `section_${sectionIndex - 1}`;

          // Add to sections if not already present
          if (!this.sections.find(s => s.id === currentSectionId)) {
            const googleId = String(item[0]);
            console.log(`[DEBUG] JS parsing: Found section "${sectionTitle}" with internal id ${currentSectionId} and Google ID ${googleId}`);
            console.log(`[DEBUG] Section item raw: ${JSON.stringify(item)}`);
            this.sections.push({
              id: currentSectionId,
              googleId: googleId, // Capture Google's internal Section ID
              title: sectionTitle,
              description: sectionDescription,
              order: sectionIndex - 1,
              questionIds: []
            });
          }

          console.log(`[DEBUG] JS parsing: Found section "${sectionTitle}" with id ${currentSectionId}`);
          continue;
        }

        // This is a question if it has a title at index 1 and entry ID at index 0
        const entryId = item[0];
        const questionText = item[1];

        if (typeof questionText !== 'string' || !questionText.trim()) {
          continue;
        }
        if (questionText.trim() === 'rggrgrrr') {
          console.log('[DEBUG] Grid raw item:', JSON.stringify(item));
        }

        // Skip duplicates
        const normalizedText = this.normalizeQuestionText(questionText);
        if (processedTexts.has(normalizedText)) {
          console.log(`[DEBUG] JS parsing: Skipping duplicate question "${questionText}"`);
          continue;
        }
        processedTexts.add(normalizedText);

        // Determine question type from item[3]
        // Google Forms types: 0=short, 1=paragraph, 2=choice, 3=dropdown, 4=checkbox, 5=scale, 7=grid, 9=date, 10=time
        const gfType = item[3];
        let type: QuestionType = 'short_answer';

        switch (gfType) {
          case 0: type = 'short_answer'; break;
          case 1: type = 'paragraph'; break;
          case 2: type = 'multiple_choice'; break;
          case 3: type = 'dropdown'; break;
          case 4: type = 'checkboxes'; break;
          case 5: type = 'linear_scale'; break;
          case 7: type = 'multiple_choice_grid'; break;
          case 8: type = 'checkbox_grid'; break;
          case 9: type = 'date'; break;
          case 10: type = 'time'; break;
          default: type = 'short_answer';
        }

        // Extract options from item[4]
        let options: any[] | undefined; // Allow flexible structure for Grids
        let gridColumns: { value: string; text: string }[] | undefined;

        if (gfType === 7 || gfType === 8) {
          const rowsConfig = Array.isArray(item[4]) ? item[4] : [];
          const rows = [];
          let columns: { value: string; text: string }[] = [];

          if (rowsConfig.length > 0) {
            const columnsArray = rowsConfig[0]?.[1];
            if (Array.isArray(columnsArray)) {
              columns = columnsArray
                .filter((c: any) => Array.isArray(c) && c[0])
                .map((c: any) => ({ value: String(c[0]), text: String(c[0]) }));
            }
          }

          for (const row of rowsConfig) {
            const rowEntryId = row?.[0];
            const rowLabelRaw = Array.isArray(row?.[3]) ? row?.[3]?.[0] : row?.[3];
            const rowLabel = rowLabelRaw !== undefined && rowLabelRaw !== null ? String(rowLabelRaw) : undefined;
            if (rowEntryId !== undefined && rowEntryId !== null && rowLabel) {
              rows.push({ value: rowLabel, text: rowLabel, entryId: String(rowEntryId) });
            }
          }

          if (rows.length > 0) {
            options = rows;
            gridColumns = columns;
          }
        } else if (item[4] && Array.isArray(item[4]) && item[4][0] && Array.isArray(item[4][0]) && item[4][0][1]) {
          const optionsArray = item[4][0][1];
          if (Array.isArray(optionsArray)) {
            options = [];
            for (const opt of optionsArray) {
              if (Array.isArray(opt) && opt[0]) {
                const optText = String(opt[0])
                  .replace(/&quot;/g, '"')
                  .replace(/&amp;/g, '&')
                  .replace(/&lt;/g, '<')
                  .replace(/&gt;/g, '>')
                  .replace(/&#39;/g, "'");

                // Extract Logic Jump (goToSectionId) from opt[2]
                // 0 or null = continue
                // -2 (or similar negative) = submit form? 
                // string/number = section ID
                const goToSectionId = (opt[2] !== null && opt[2] !== undefined) ? String(opt[2]) : undefined;

                options.push({ value: optText, text: optText, goToSectionId });
              }
            }
          }
        }

        // Check if required - usually at item[4][0][2]
        const required = item[4]?.[0]?.[2] === 1;

        // Build field name from entry ID
        const fieldName = entryId ? `entry.${entryId}` : undefined;

        const question: ParsedQuestion = {
          text: questionText,
          description: item[2] || undefined,
          type,
          required,
          options: options && options.length > 0 ? options : undefined,
          fieldName,
          order: questions.length,
          sectionId: currentSectionId,
          // Add extra properties for grid support (we'll need to update Question type or use 'any' for now)
          ...(gridColumns && gridColumns.length > 0 ? { gridColumns } : {})
        } as any; // Cast to any to bypass strict type check for now, we will fix schema next

        questions.push(question);
        console.log(`[DEBUG] JS parsing: Added question "${questionText}" (type: ${type}, section: ${currentSectionId})`);

        // Add to section's question list
        const section = this.sections.find(s => s.id === currentSectionId);
        if (section) {
          (section.questionIds ??= []).push(`question_${questions.length - 1}`);
        }
      }

      console.log(`[DEBUG] JS parsing: Total questions parsed: ${questions.length} across ${this.sections.length} sections`);

      // Post-process logic jumps
      this.resolveLogicJumps(questions);

      return questions;

    } catch (error) {
      console.error('[DEBUG] Error parsing questions from JS data:', error);
      return [];
    }
  }

  /**
   * Resolve Google Section IDs to internal section IDs for logic jumps
   */
  private resolveLogicJumps(questions: ParsedQuestion[]): void {
    const googleIdToSectionId = new Map<string, string>();
    this.sections.forEach(s => {
      if (s.googleId) {
        googleIdToSectionId.set(s.googleId, s.id);
      }
    });

    questions.forEach(q => {
      if (q.options && Array.isArray(q.options)) {
        q.options.forEach((opt: any) => {
          if (opt.goToSectionId) {
            // Check for Submit Codes (usually -1, -2, or certain large negatives)
            // But usually validation shows they are distinct from section IDs.
            // If it matches a section, map it. If not, assume Submit if negative? 
            // Let's assume anything not in map but present is 'submit' if it's negative or specific code.
            // Actually, let's look for exact match first.

            if (googleIdToSectionId.has(opt.goToSectionId)) {
              opt.goToSectionId = googleIdToSectionId.get(opt.goToSectionId);
            } else if (opt.goToSectionId === '-1' || opt.goToSectionId === '-2' || opt.goToSectionId === 'submit') {
              opt.goToSectionId = 'submit';
            } else {
              // Unknown logic jump - maybe to a section we didn't capture or "Submit" code we don't know.
              // For safety, if it looks like a big ID (positive) and we don't have it, we might have missed a section.
              // If it's 0 or null, it's "Continue" (which we filtered out mostly, but keep just in case)
              if (opt.goToSectionId === '0') {
                delete opt.goToSectionId;
              } else {
                // Map to 'submit' as fallback for unknown destinations to prevent broken flows?
                // Or keep raw to debug? Let's keep raw but log.
                console.log(`[DEBUG] Unresolved logic jump to: ${opt.goToSectionId}`);
                // Heuristic: If it's a negative number, it's likely a Submit action
                if (parseInt(opt.goToSectionId) < 0) {
                  opt.goToSectionId = 'submit';
                }
              }
            }
          }
        });
      }
    });
  }

  /**
   * Extract form title
   */
  private extractTitle(): string {
    const titleSelectors = [
      '[data-params*="title"]',
      '.freebirdFormviewerViewHeaderTitle',
      '.freebirdFormviewerViewHeaderTitleRow',
      'h1',
      '[role="heading"]',
      '.exportFormTitle'
    ];

    for (const selector of titleSelectors) {
      const element = this.$(selector).first();
      if (element.length && element.text().trim()) {
        return element.text().trim();
      }
    }

    return 'Untitled Form';
  }

  /**
   * Extract form description
   */
  private extractDescription(): string | undefined {
    const descriptionSelectors = [
      '.freebirdFormviewerViewHeaderDescription',
      '.freebirdFormviewerViewHeaderDescriptionText',
      '[data-params*="description"]',
      '.exportFormDescription'
    ];

    for (const selector of descriptionSelectors) {
      const element = this.$(selector).first();
      if (element.length && element.text().trim()) {
        return element.text().trim();
      }
    }

    return undefined;
  }

  /**
   * Extract form action URL for submission
   */
  private extractActionUrl(): string {
    // Try to find the form action URL
    // Look for a form that has an action attribute
    const forms = this.$('form');
    let bestAction = '';

    for (let i = 0; i < forms.length; i++) {
      const action = this.$(forms[i]).attr('action');
      if (action && action.includes('formResponse')) {
        bestAction = action;
        break;
      }
      // If we find one with viewform, keep it as a backup but prefer formResponse
      if (action && action.includes('viewform') && !bestAction) {
        bestAction = action;
      }
    }

    if (bestAction) {
      // Fix viewform -> formResponse if that's what we found
      if (bestAction.includes('/viewform')) {
        bestAction = bestAction.replace(/\/viewform.*/, '/formResponse');
      }
      return bestAction.startsWith('http') ? bestAction : `https://docs.google.com${bestAction}`;
    }

    // Fallback: construct from form ID
    return `https://docs.google.com/forms/d/e/${this.formId}/formResponse`;
  }

  /**
   * Extract hidden form tokens
   */
  private extractHiddenTokens(): Record<string, string> {
    const tokens: Record<string, string> = {};

    this.$('input[type="hidden"]').each((_, element) => {
      const name = this.$(element).attr('name');
      const value = this.$(element).attr('value');
      if (name && value) {
        tokens[name] = value;
      }
    });

    // Also include sentinel inputs even if they are not type="hidden"
    // Google Forms often includes entry.<id>_sentinel fields that should be submitted.
    this.$('[name*="entry."][name$="_sentinel"]').each((_, element) => {
      const name = this.$(element).attr('name');
      // Some sentinel inputs may not have a value attribute; default to empty string
      const value = this.$(element).attr('value') ?? '';
      if (name) {
        tokens[name] = value;
      }
    });

    // Try to capture ifkv from the action URL query params
    try {
      const action = this.extractActionUrl();
      if (action) {
        const submitUrl = new URL(action);
        const ifkv = submitUrl.searchParams.get('ifkv');
        if (ifkv && !tokens['ifkv']) {
          tokens['ifkv'] = ifkv;
        }
      }
    } catch {
      // ignore URL parsing errors
    }

    // Provide safe defaults for common tokens if missing
    // These are widely present on Google Forms and help avoid 400 errors.
    if (tokens['fvv'] === undefined) {
      tokens['fvv'] = '1';
    }
    if (tokens['pageHistory'] === undefined) {
      // Single-page forms typically use "0"; multi-page may use sequences like "0,1"
      tokens['pageHistory'] = '0';
    }

    return tokens;
  }

  /**
   * Parse form sections
   */
  private parseSections(): void {
    const sectionElements = this.$('.freebirdFormviewerViewItemSectionheader, .freebirdFormviewerComponentsSectionheaderRoot');

    if (sectionElements.length === 0) {
      // No sections found, create default section
      this.sections.push({
        id: 'default',
        title: undefined,
        description: undefined,
        order: 0,
        questionIds: []
      });
      return;
    }

    // Parse each section
    sectionElements.each((index, element) => {
      const $section = this.$(element);
      const title = $section.find('.freebirdFormviewerComponentsSectionheaderTitleText').text().trim() || undefined;
      const description = $section.find('.freebirdFormviewerComponentsSectionheaderDescriptionText').text().trim() || undefined;

      const sectionId = `section_${index}`;
      this.sections.push({
        id: sectionId,
        title,
        description,
        order: index,
        questionIds: []
      });
    });

    // If we have sections but no default, add one for questions before first section
    if (this.sections.length > 0 && !this.sections.find(s => s.id === 'default')) {
      this.sections.unshift({
        id: 'default',
        title: undefined,
        description: undefined,
        order: -1,
        questionIds: []
      });
    }
  }

  /**
   * Parse all questions from the form
   */
  private parseQuestions(): ParsedQuestion[] {
    const questions: ParsedQuestion[] = [];
    const processedTexts = new Set<string>(); // Track processed questions by normalized text to avoid duplicates
    const processedEntryIds = new Set<string>(); // Track processed questions by entry id to avoid duplicates
    this.questionOrder = 0;
    console.log('[DEBUG] Starting parseQuestions method');

    // First, try to find questions using listitem containers (for real Google Forms)
    const listItems = this.$('[role="listitem"]');
    console.log(`[DEBUG] Found ${listItems.length} listitem elements`);

    if (listItems.length > 0) {
      console.log('[DEBUG] Checking listitem elements for questions');
      // Track section headers as we iterate listitems
      const orderedSections = this.sections.filter(s => s.id !== 'default').sort((a, b) => a.order - b.order);
      let sectionPointer = -1; // before first section
      // Initialize to default section for questions before the first explicit section
      this.currentSectionId = this.sections.find(s => s.id === 'default')?.id || (orderedSections[0]?.id || 'default');

      listItems.each((index, element) => {
        const $listItem = this.$(element);

        console.log(`[DEBUG] Processing listitem ${index + 1}/${listItems.length}`);
        // If this listitem is a section header, advance currentSectionId and skip question parsing
        const sectionHeaderEl = $listItem.find('.freebirdFormviewerViewItemSectionheader, .freebirdFormviewerComponentsSectionheaderRoot');
        if (sectionHeaderEl.length > 0) {
          sectionPointer += 1;
          const nextSectionId = orderedSections[sectionPointer]?.id;
          if (nextSectionId) {
            this.currentSectionId = nextSectionId;
            console.log(`[DEBUG] Switched currentSectionId to ${this.currentSectionId} at listitem index ${index}`);
          } else {
            console.log('[DEBUG] Section header found but no matching section id; keeping currentSectionId');
          }
          return; // skip parsing this listitem as a question
        }

        // Check if this listitem contains a question heading
        const questionHeading = $listItem.find('[role="heading"]');

        console.log(`[DEBUG] Listitem ${index + 1}: found ${questionHeading.length} headings`);

        if (questionHeading.length > 0) {
          const questionText = questionHeading.text().trim();
          const normalizedText = this.normalizeQuestionText(questionText);
          console.log(`[DEBUG] Listitem ${index + 1} has heading: "${questionText}"`);
          console.log(`[DEBUG] Normalized heading: "${normalizedText}"`);
          console.log(`[DEBUG] Processed normalized texts so far:`, Array.from(processedTexts));

          // Skip if we've already processed this question text
          if (processedTexts.has(normalizedText)) {
            console.log(`[DEBUG] Skipping duplicate question by text: "${questionText}"`);
            return;
          }

          console.log(`[DEBUG] Question "${questionText}" is not a duplicate, proceeding with parsing`);

          // Check if this listitem contains a sentinel field (indicates it's a question with entry)
          const sentinelField = $listItem.find('[name*="entry."][name$="_sentinel"]');

          if (sentinelField.length > 0) {
            console.log(`[DEBUG] Listitem ${index + 1} has sentinel field, parsing as entry question`);
            const entryName = sentinelField.attr('name');
            console.log(`[DEBUG] Entry name: ${entryName}`);

            if (entryName) {
              // Check for duplicate by entry id before parsing heavy logic
              const entryMatch = entryName.match(/entry\.(\d+)_sentinel/);
              const entryId = entryMatch ? entryMatch[1] : undefined;
              if (entryId && processedEntryIds.has(entryId)) {
                console.log(`[DEBUG] Skipping duplicate question by entryId: ${entryId}`);
                return;
              }
              console.log(`[DEBUG] Calling parseQuestionFromEntry with entry: ${entryName}`);
              const question = this.parseQuestionFromEntry($listItem, entryName, index);
              console.log(`[DEBUG] parseQuestionFromEntry returned:`, question ? 'success' : 'null');

              if (question) {
                console.log(`[DEBUG] Successfully parsed question: ${question.text}`);
                questions.push(question);
                processedTexts.add(normalizedText); // Mark as processed by text
                if (entryId) {
                  processedEntryIds.add(entryId); // Mark as processed by entry id
                }

                // Add question to appropriate section
                const section = this.getCurrentSection(index);
                if (section) {
                  (section.questionIds ??= []).push(`question_${index}`);
                }
              } else {
                console.log(`[DEBUG] Failed to parse question for entry: ${entryName}`);
              }
            } else {
              console.log(`[DEBUG] No entry name found in sentinel field`);
            }
          } else {
            // No sentinel field, but has heading - try to parse as a different question type
            console.log(`[DEBUG] Listitem ${index + 1} has no sentinel field, parsing as non-entry question`);
            const question = this.parseQuestionFromListItem($listItem, index);

            if (question) {
              console.log(`[DEBUG] Successfully parsed non-entry question: ${question.text}`);
              questions.push(question);
              processedTexts.add(normalizedText); // Mark as processed by text

              // Add question to appropriate section
              const section = this.getCurrentSection(index);
              if (section) {
                (section.questionIds ??= []).push(`question_${index}`);
              }
            } else {
              console.log(`[DEBUG] Failed to parse non-entry question`);
            }
          }
        } else {
          console.log(`[DEBUG] Listitem ${index + 1} has no heading, skipping`);
        }
      });

      console.log(`[DEBUG] Listitem parsing completed. Found ${questions.length} questions`);

      if (questions.length > 0) {
        console.log(`[DEBUG] Total questions parsed: ${questions.length}`);
        return questions;
      }
    }

    console.log('[DEBUG] No listitem questions found, falling back to traditional selectors');
    // Fallback to old method for test forms
    // Find all question containers - try multiple selectors for different form layouts
    let questionElements = this.$('.freebirdFormviewerViewItemList .freebirdFormviewerViewNumberedItemContainer');
    console.log(`[DEBUG] Found ${questionElements.length} numbered item containers`);

    // Fallback for simpler test forms
    if (questionElements.length === 0) {
      questionElements = this.$('.freebirdFormviewerViewItemsItemItem');
      console.log(`[DEBUG] Found ${questionElements.length} item containers (fallback)`);
    }

    console.log(`[DEBUG] Using traditional parsing with ${questionElements.length} containers`);

    questionElements.each((index, element) => {
      const $question = this.$(element);
      console.log(`[DEBUG] Processing question ${index}`);
      const question = this.parseQuestion($question, index);
      if (question) {
        console.log(`[DEBUG] Successfully parsed question: ${question.text}`);
        questions.push(question);

        // Add question to appropriate section
        const section = this.getCurrentSection(index);
        if (section) {
          (section.questionIds ??= []).push(`question_${index}`);
        }
      } else {
        console.log(`[DEBUG] Failed to parse question at index ${index}`);
      }
    });

    console.log(`[DEBUG] Traditional parsing completed. Found ${questions.length} questions`);

    console.log(`[DEBUG] Total questions parsed: ${questions.length}`);
    return questions;
  }

  /**
   * Parse a question from an entry field (for real Google Forms)
   */
  private parseQuestionFromEntry($container: cheerio.Cheerio<any>, entryName: string, index: number): ParsedQuestion | null {
    try {
      console.log(`[DEBUG] Processing entry field: ${entryName}`);

      // Extract entry ID from name (e.g., "entry.1653218439_sentinel" -> "1653218439")
      const entryMatch = entryName.match(/entry\.(\d+)_sentinel/);
      if (!entryMatch) {
        console.log(`[DEBUG] Entry name doesn't match expected pattern: ${entryName}`);
        return null;
      }

      const entryId = entryMatch[1];
      const fieldName = `entry.${entryId}`;
      console.log(`[DEBUG] Extracted entry ID: ${entryId}`);

      // Look for the actual input field (not the sentinel)
      const $actualInput = this.$(`[name="entry.${entryId}"]`).not('[name$="_sentinel"]');
      console.log(`[DEBUG] Found actual input: ${$actualInput.length > 0 ? 'yes' : 'no'}`);

      // Derive a more accurate question context container around the real inputs
      const $radioInputsForEntry = this.$(`input[type="radio"][name="entry.${entryId}"]`);
      const candidateContexts: cheerio.Cheerio<any>[] = [
        $actualInput.closest('.freebirdFormviewerViewItemsItemItem'),
        $actualInput.closest('.freebirdFormviewerViewItemsLinearscaleLinearscaleContainer'),
        $actualInput.closest('.freebirdFormviewerComponentsQuestionScaleContainer'),
        $radioInputsForEntry.closest('.freebirdFormviewerViewItemsItemItem'),
        $radioInputsForEntry.closest('.freebirdFormviewerViewItemsLinearscaleLinearscaleContainer'),
        $radioInputsForEntry.closest('.freebirdFormviewerComponentsQuestionScaleContainer'),
        $container
      ];
      let $questionContext = $container;
      for (const ctx of candidateContexts) {
        if (ctx && ctx.length > 0) { $questionContext = ctx; break; }
      }
      console.log(`[DEBUG] Derived question context has length: ${$questionContext.length}`);

      // Try to find question text in various ways
      let text = '';

      // Look for text in the container or nearby elements
      const textSelectors = [
        '[role="heading"]',
        '.M7eMe',
        '.Xb9hP',
        '.freebirdFormviewerComponentsQuestionBaseTitle',
        '.exportItemTitle'
      ];

      for (const selector of textSelectors) {
        const foundText = $container.find(selector).first().text().trim();
        if (foundText) {
          text = foundText;
          console.log(`[DEBUG] Found question text with selector "${selector}": ${text}`);
          break;
        }
      }

      // If no text found in container, look in parent elements
      if (!text) {
        let $current = $container;
        for (let i = 0; i < 3; i++) {
          $current = $current.parent();
          if ($current.length === 0) break;

          for (const selector of textSelectors) {
            const foundText = $current.find(selector).first().text().trim();
            if (foundText) {
              text = foundText;
              console.log(`[DEBUG] Found question text in parent with selector "${selector}": ${text}`);
              break;
            }
          }
          if (text) break;
        }
      }

      // If still no text found, try looking for spans with meaningful text
      if (!text) {
        const questionTextSpans = $container.find('span').filter((i, el) => {
          const spanText = this.$(el).text().trim();
          return spanText.length > 5 && spanText.length < 200 &&
            !spanText.includes('Clear selection') &&
            !spanText.match(/^\d+\s*\d*\s*\d*\s*\d*\s*\d*$/); // Skip number sequences
        });

        if (questionTextSpans.length > 0) {
          text = this.$(questionTextSpans[0]).text().trim();
          console.log(`[DEBUG] Found question text from span filtering: ${text}`);
        }
      }

      if (!text) {
        console.log(`[DEBUG] No question text found for entry ${entryId}`);
        return null;
      }

      // Determine question type based on input element and role attributes
      let type: QuestionType = 'short_answer';

      // Declare radioGroup at function scope so it can be used later
      const radioGroup = $container.find('[role="radiogroup"]');
      console.log(`[DEBUG] Initial radioGroup search found ${radioGroup.length} elements`);

      // Check for checkboxes first
      const checkboxes = $container.find('[role="checkbox"]');
      console.log(`[DEBUG] Checkbox search found ${checkboxes.length} elements`);

      if (checkboxes.length > 0) {
        type = 'checkboxes';
        console.log(`[DEBUG] Found checkboxes, setting type to checkboxes`);
        console.log(`[DEBUG] Checkboxes HTML snippet: ${checkboxes.html()?.substring(0, 300)}...`);
      }
      // Check for radiogroup (multiple choice)
      else if (radioGroup.length > 0) {
        type = 'multiple_choice';
        console.log(`[DEBUG] Found radiogroup, setting type to multiple_choice`);
        console.log(`[DEBUG] Radiogroup HTML snippet: ${radioGroup.html()?.substring(0, 300)}...`);
      }
      // Check for combobox elements (dropdowns or date/time inputs)
      else if ($container.find('[role="combobox"]').length > 0) {
        console.log(`[DEBUG] Found combobox elements`);

        // Check if it's a date/time input based on context
        const containerText = $container.text().toLowerCase();
        if (containerText.includes('date') ||
          containerText.includes('birthday') ||
          containerText.includes('birth') ||
          containerText.includes('today')) {
          type = 'date';
        } else if (containerText.includes('time') &&
          !containerText.includes('date') &&
          !containerText.includes('datetime') &&
          !containerText.includes('today') &&
          !containerText.includes('birthday') &&
          !containerText.includes('birth')) {
          type = 'time';
        } else {
          type = 'dropdown';
        }

        console.log(`[DEBUG] Set question type to: ${type}`);
      }
      // Fallback to input element analysis
      else if ($actualInput.length > 0) {
        const inputType = $actualInput.attr('type');
        const tagName = $actualInput.prop('tagName')?.toLowerCase();

        console.log(`[DEBUG] Input type: ${inputType}, tag: ${tagName}`);

        if (tagName === 'textarea') {
          type = 'paragraph';
        } else if (inputType === 'email') {
          type = 'short_answer'; // Email is handled as short_answer
        } else if (inputType === 'url') {
          type = 'short_answer'; // URL is handled as short_answer
        } else if (inputType === 'tel') {
          type = 'short_answer'; // Phone is handled as short_answer
        } else if (inputType === 'number') {
          type = 'short_answer'; // Number is handled as short_answer
        } else if (inputType === 'radio') {
          type = 'multiple_choice';
        } else if (inputType === 'checkbox') {
          type = 'checkboxes';
        }
      }

      // If this entry has radio inputs with numeric values only, prefer linear_scale
      if ($radioInputsForEntry.length > 0) {
        const allNumeric = $radioInputsForEntry.toArray().every(el => {
          const val = (el as any).attribs?.value || '';
          return /^\d+$/.test(val);
        });
        if (allNumeric) {
          type = 'linear_scale';
          console.log('[DEBUG] Radio inputs for entry have numeric values only; setting type to linear_scale');
        }
      }

      // Refine type using shared detector to catch linear_scale and rating
      try {
        const refined = this.determineQuestionType($questionContext);
        if (refined && refined !== type && refined !== 'short_answer') {
          console.log(`[DEBUG] Refined question type from ${type} to ${refined}`);
          type = refined;
        }
      } catch (e) {
        console.log(`[DEBUG] determineQuestionType threw error, keeping type ${type}:`, e);
      }

      console.log(`[DEBUG] Determined question type: ${type}`);
      console.log(`[DEBUG] About to check for options extraction - type: ${type}, radioGroup.length: ${radioGroup.length}`);

      // Check if required (look for required attribute or aria-required)
      const required = $actualInput.attr('required') !== undefined ||
        $actualInput.attr('aria-required') === 'true' ||
        $container.find('[aria-required="true"]').length > 0;

      // Extract options using shared logic (supports linear_scale, rating, etc.)
      let options: { value: string; text: string }[] | undefined = this.extractQuestionOptions($questionContext, type, text);

      // For checkboxes, also try extracting from JavaScript data if HTML parsing failed
      if (type === 'checkboxes' && (!options || options.length === 0)) {
        console.log(`[DEBUG] Attempting to extract checkbox options from JS for: "${text}"`);
        const jsOptions = this.extractCheckboxOptionsFromJS(text);
        console.log(`[DEBUG] JS extraction returned ${jsOptions.length} options`);
        if (jsOptions.length > 0) {
          options = jsOptions;
        }
      }

      const result = {
        text,
        description: undefined, // Could be enhanced to find descriptions
        type,
        required,
        options,
        fieldName,
        order: this.questionOrder++, // Use consistent ordering
        sectionId: this.currentSectionId
      };

      console.log(`[DEBUG] Created question:`, JSON.stringify(result, null, 2));
      return result;
    } catch (error) {
      console.error(`[DEBUG] Error parsing question from entry ${entryName}:`, error);
      return null;
    }
  }

  /**
   * Parse a single question
   */
  private parseQuestion($element: cheerio.Cheerio<any>, index: number): ParsedQuestion | null {
    try {
      // Extract basic question info
      const text = this.extractQuestionText($element);
      const description = this.extractQuestionDescription($element);
      const required = this.isQuestionRequired($element);
      const fieldName = this.extractFieldName($element);
      const type = this.determineQuestionType($element);
      const options = this.extractQuestionOptions($element, type, text);

      if (!text || !fieldName) {
        return null;
      }

      return {
        text,
        description,
        type,
        required,
        options,
        fieldName,
        order: index,
        sectionId: this.currentSectionId
      };
    } catch (error) {
      console.warn(`Failed to parse question at index ${index}:`, error);
      return null;
    }
  }

  /**
   * Extract question text
   */
  private extractQuestionText($element: cheerio.Cheerio<any>): string {
    const textSelectors = [
      '.freebirdFormviewerComponentsQuestionBaseTitle',
      '.freebirdFormviewerViewItemsItemItemTitle',
      '[data-params*="title"]',
      '.exportItemTitle'
    ];

    for (const selector of textSelectors) {
      const text = $element.find(selector).first().text().trim();
      if (text) {
        return text;
      }
    }

    return '';
  }

  /**
   * Extract question description
   */
  private extractQuestionDescription($element: cheerio.Cheerio<any>): string | undefined {
    const descriptionSelectors = [
      '.freebirdFormviewerComponentsQuestionBaseDescription',
      '.freebirdFormviewerViewItemsItemItemHelpText',
      '.exportItemHelpText'
    ];

    for (const selector of descriptionSelectors) {
      const description = $element.find(selector).first().text().trim();
      if (description) {
        return description;
      }
    }

    return undefined;
  }

  /**
   * Check if question is required
   */
  private isQuestionRequired($element: cheerio.Cheerio<any>): boolean {
    return $element.find('.freebirdFormviewerComponentsQuestionBaseRequiredAsterisk, .freebirdFormviewerViewItemsItemRequiredAsterisk').length > 0;
  }

  /**
   * Extract field name (entry.xxxxx)
   */
  private extractFieldName($element: cheerio.Cheerio<any>): string {
    // Try multiple strategies to find the entry field name
    const strategies = [
      // Strategy 1: Look for data-params attribute
      () => {
        const dataParams = $element.find('[data-params]').first().attr('data-params');
        if (dataParams) {
          const match = dataParams.match(/entry\.(\d+)/);
          if (match) return `entry.${match[1]}`;
        }
        return null;
      },

      // Strategy 2: Look for name attribute in inputs (prefer base entry ID)
      () => {
        const nameAttr = $element.find('input, select, textarea').first().attr('name');
        if (nameAttr) {
          const idMatch = nameAttr.match(/entry\.(\d+)/);
          if (idMatch) {
            return `entry.${idMatch[1]}`;
          }
        }
        return null;
      },

      // Strategy 3: Look for data-name attribute (prefer base entry ID)
      () => {
        const dataName = $element.find('[data-name]').first().attr('data-name');
        if (dataName) {
          const idMatch = dataName.match(/entry\.(\d+)/);
          if (idMatch) {
            return `entry.${idMatch[1]}`;
          }
        }
        return null;
      },

      // Strategy 4: Extract from various data attributes
      () => {
        const dataValue = $element.find('[data-value]').first().attr('data-value');
        if (dataValue) {
          const match = dataValue.match(/entry\.(\d+)/);
          if (match) return `entry.${match[1]}`;
        }
        return null;
      },

      // Strategy 5: Scan all input/select/textarea names within the question
      () => {
        try {
          const elements = $element.find('input[name], select[name], textarea[name]').toArray();
          for (const el of elements) {
            const nameAttr = this.$(el).attr('name') || '';
            // Prefer exact entry.XXXXX or strip known suffixes
            const nameMatch = nameAttr.match(/entry\.(\d+)/);
            if (nameMatch) {
              return `entry.${nameMatch[1]}`;
            }
          }
        } catch { }
        return null;
      },

      // Strategy 6: Regex scan of inner HTML to capture entry IDs present anywhere
      () => {
        try {
          const html = $element.html() || '';
          const match = html.match(/entry\.(\d+)/);
          if (match) {
            return `entry.${match[1]}`;
          }
        } catch { }
        return null;
      }
    ];

    for (const strategy of strategies) {
      const result = strategy();
      if (result) return result;
    }

    // Fallback: generate based on order
    return `entry.${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Determine question type based on DOM structure
   */
  private determineQuestionType($element: cheerio.Cheerio<any>): QuestionType {
    // Check for specific input types and structures
    if ($element.find('textarea').length > 0) {
      return 'paragraph';
    }

    if ($element.find('input[type="text"]').length > 0) {
      return 'short_answer';
    }

    // Detect linear scale BEFORE generic radio detection
    // Match common Google Forms linear scale containers and numeric radio values
    const scaleContainerA = $element.find('.freebirdFormviewerComponentsQuestionScaleContainer').length;
    const scaleContainerB = $element.find('.freebirdFormviewerViewItemsLinearscaleLinearscaleContainer').length;
    const scaleContainerC = $element.find('.quantumWizTogglePaperradioRoot').length;
    const hasLinearScaleContainer = scaleContainerA > 0 || scaleContainerB > 0 || scaleContainerC > 0;
    if (hasLinearScaleContainer) {
      console.log(`[DEBUG] determineQuestionType: scale containers present A:${scaleContainerA} B:${scaleContainerB} C:${scaleContainerC}`);
    }
    if (hasLinearScaleContainer) {
      // Check for numeric values via [data-value] or input[value]
      const dataValueEls = $element.find('[data-value]');
      let numericDataValue = false;
      if (dataValueEls.length > 0) {
        const firstValue = dataValueEls.first().attr('data-value');
        numericDataValue = !!(firstValue && /^\d+$/.test(firstValue));
      }
      // Fallback: look for radio inputs with numeric "value"
      const radioInputs = $element.find('input[type="radio"][value]');
      const hasNumericRadioValues = radioInputs.length > 0 && radioInputs.toArray().every(el => {
        const val = (el as any).attribs?.value || '';
        return /^\d+$/.test(val);
      });
      console.log(`[DEBUG] determineQuestionType: dataValueEls=${dataValueEls.length}, numericDataValue=${numericDataValue}, radioInputs=${radioInputs.length}, hasNumericRadioValues=${hasNumericRadioValues}`);
      if (numericDataValue || hasNumericRadioValues) {
        return 'linear_scale';
      }
      // If container exists but values aren’t strictly numeric, treat as rating
      return 'rating';
    }

    // Fallback: detect numeric radio scale even without known containers
    const scaleFallbackRadioInputs = $element.find('input[type="radio"][value]');
    if (scaleFallbackRadioInputs.length >= 3) {
      const values = scaleFallbackRadioInputs.toArray().map(el => {
        const str = (el as any).attribs?.value || '';
        const num = parseInt(str, 10);
        return isNaN(num) ? NaN : num;
      });
      const allNumeric = values.every(v => !isNaN(v));
      const uniqueValues = Array.from(new Set(values)).sort((a, b) => a - b);
      const isMonotonicIncreasing = uniqueValues.every((v, i) => i === 0 || uniqueValues[i - 1] < v);
      if (allNumeric && isMonotonicIncreasing) {
        console.log(`[DEBUG] determineQuestionType: fallback numeric radio scale detected -> ${JSON.stringify(uniqueValues)}`);
        return 'linear_scale';
      }
    }

    if ($element.find('input[type="radio"]').length > 0) {
      return 'multiple_choice';
    }

    if ($element.find('input[type="checkbox"]').length > 0) {
      return 'checkboxes';
    }

    if ($element.find('select').length > 0) {
      return 'dropdown';
    }

    if ($element.find('input[type="date"]').length > 0) {
      return 'date';
    }

    if ($element.find('input[type="time"]').length > 0) {
      return 'time';
    }

    // Check for linear scale (rating with numbers)
    if ($element.find('.freebirdFormviewerComponentsQuestionScaleContainer, .quantumWizTogglePaperradioRoot').length > 0) {
      const scaleElements = $element.find('[data-value]');
      if (scaleElements.length > 0) {
        const firstValue = scaleElements.first().attr('data-value');
        if (firstValue && /^\d+$/.test(firstValue)) {
          return 'linear_scale';
        }
      }
      return 'rating';
    }

    // Check for grid types
    if ($element.find('.freebirdFormviewerComponentsQuestionGridContainer').length > 0) {
      if ($element.find('input[type="checkbox"]').length > 0) {
        return 'checkbox_grid';
      }
      return 'multiple_choice_grid';
    }

    // Check for file upload
    if ($element.find('input[type="file"]').length > 0) {
      return 'file_upload';
    }

    // Default to short answer
    return 'short_answer';
  }

  /**
   * Extract question options for choice-based questions
   */
  private extractQuestionOptions($element: cheerio.Cheerio<any>, type: QuestionType, questionTextOverride?: string): { value: string; text: string }[] | undefined {
    if (!['multiple_choice', 'checkboxes', 'dropdown', 'linear_scale', 'rating'].includes(type)) {
      return undefined;
    }

    const options: { value: string; text: string }[] = [];

    // Resolve question text for potential JS fallback matching
    let questionTextForJs = questionTextOverride || '';
    if (!questionTextForJs) {
      const textSelectors = [
        '[role="heading"]',
        '.freebirdFormviewerComponentsQuestionBaseTitle',
        '.exportItemTitle',
        '.M7eMe',
        '.Xb9hP'
      ];
      for (const selector of textSelectors) {
        const found = $element.find(selector).first().text().trim();
        if (found) { questionTextForJs = found; break; }
      }
    }

    // For dropdown options
    if (type === 'dropdown') {
      $element.find('option').each((_, option) => {
        const $option = this.$(option);
        const value = $option.attr('value') || $option.text().trim();
        const text = $option.text().trim();
        if (text && value !== '') {
          options.push({ value, text });
        }
      });
    }

    // For radio buttons and checkboxes
    else if (type === 'multiple_choice' || type === 'checkboxes') {
      // HTML-first: try Google Forms specific choice containers
      // Primary: Google Forms specific choice containers
      $element.find('.freebirdFormviewerComponentsQuestionRadioChoice, .freebirdFormviewerComponentsQuestionCheckboxChoice').each((_, choice) => {
        const $choice = this.$(choice);
        const text = ($choice.find('.freebirdFormviewerComponentsQuestionRadioLabel, .freebirdFormviewerComponentsQuestionCheckboxLabel').text().trim()) || $choice.text().trim();
        const value = $choice.find('input').attr('value') || $choice.attr('data-answer-value') || $choice.attr('data-value') || text;
        if (text) {
          options.push({ value, text });
        }
      });

      // Fallback: ARIA radiogroup/checkbox structures
      if (options.length === 0) {
        // Radiogroup with role="radio"
        const radios = $element.find('[role="radiogroup"] [role="radio"], [role="radio"]');
        radios.each((_, radio) => {
          const $radio = this.$(radio);
          const text = ($radio.text().trim()) || $radio.attr('aria-label') || '';
          const value = $radio.attr('data-value') || $radio.attr('value') || text;
          if (text) {
            options.push({ value, text });
          }
        });
      }

      // Fallback: actual input elements (radio/checkbox) with nearby labels
      if (options.length === 0) {
        const inputs = type === 'multiple_choice'
          ? $element.find('input[type="radio"]')
          : $element.find('input[type="checkbox"]');

        inputs.each((_, input) => {
          const $input = this.$(input);
          // Try associated label via closest label or parent text
          const $label = $input.closest('label');
          const labelText = ($label.length ? $label.text().trim() : '') || ($input.parent().text().trim());
          const text = labelText || $input.attr('aria-label') || '';
          const value = $input.attr('value') || text;
          if (text) {
            options.push({ value, text });
          }
        });
      }

      // Fallback: listitem structure with custom checkbox/radio elements
      if (options.length === 0) {
        const listItems = $element.find('listitem, [role="listitem"]');
        listItems.each((_, item) => {
          const $item = this.$(item);
          // Try multiple selectors used by Google Forms
          let $control = $item.find(type === 'multiple_choice' ? '[role="radio"], .quantumWizTogglePaperradioEl' : '[role="checkbox"], .quantumWizTogglePapercheckboxEl');
          if ($control.length === 0) {
            $control = $item.find('[data-answer-value], [data-value], input');
          }
          const optionText = $item.text().trim();
          const optionValue = $control.attr('data-answer-value') || $control.attr('data-value') || $control.attr('value') || optionText;
          if (optionText) {
            options.push({ value: optionValue, text: optionText });
          }
        });
      }

      // Final fallback: use JS form data only if HTML extraction yielded nothing
      if (options.length === 0 && questionTextForJs) {
        if (type === 'checkboxes') {
          const jsOptions = this.extractCheckboxOptionsFromJS(questionTextForJs);
          if (jsOptions.length > 0) {
            return jsOptions;
          }
        } else {
          const jsOptions = this.extractMultipleChoiceOptionsFromJS(questionTextForJs);
          if (jsOptions.length > 0) {
            return jsOptions;
          }
        }
      }
    }

    // For linear scale and rating
    else if (type === 'linear_scale' || type === 'rating') {
      // Prefer data-value elements when present
      const dataValueEls = $element.find('[data-value]');
      if (dataValueEls.length > 0) {
        dataValueEls.each((_, element) => {
          const $el = this.$(element);
          const value = $el.attr('data-value') || '';
          const text = $el.text().trim() || value;
          if (value) {
            options.push({ value, text });
          }
        });
      }

      // Fallback: handle simple radio inputs within linear scale containers
      if (options.length === 0) {
        const radioInputs = $element.find('input[type="radio"][value]');
        radioInputs.each((_, input) => {
          const $input = this.$(input);
          const value = $input.attr('value') || '';
          // Try to get visible label text near the input
          const labelText = $input.parent().text().trim();
          const text = labelText || value;
          if (value) {
            options.push({ value, text });
          }
        });
      }

      // For linear scale, attempt to capture endpoint labels
      if (type === 'linear_scale') {
        let startLabel: string | undefined;
        let endLabel: string | undefined;

        const leftSelectors = [
          '.freebirdFormviewerViewItemsLinearscaleLabelLeft',
          '.freebirdFormviewerViewItemsLinearscaleLabel',
          '.freebirdFormviewerComponentsQuestionLinearScaleLabelLeft'
        ];
        const rightSelectors = [
          '.freebirdFormviewerViewItemsLinearscaleLabelRight',
          '.freebirdFormviewerComponentsQuestionLinearScaleLabelRight'
        ];

        for (const sel of leftSelectors) {
          const txt = $element.find(sel).first().text().trim();
          if (txt) { startLabel = txt; break; }
        }
        for (const sel of rightSelectors) {
          const txt = $element.find(sel).first().text().trim();
          if (txt) { endLabel = txt; break; }
        }

        if (!startLabel || !endLabel) {
          // Try keyword-based hints
          const candidates: string[] = [];
          $element.find(':contains("Lowest"), :contains("Highest"), :contains("lowest"), :contains("highest")').each((_, el) => {
            const txt = this.$(el).text().trim();
            if (txt) candidates.push(txt);
          });
          const unique = Array.from(new Set(candidates));
          if (!startLabel && unique.length > 0) startLabel = unique[0];
          if (!endLabel && unique.length > 1) endLabel = unique[unique.length - 1];

          // Fallback: derive labels from numeric min/max if still missing
          if (!startLabel || !endLabel) {
            const numericValues = options
              .map(o => parseInt(o.value, 10))
              .filter(v => !isNaN(v))
              .sort((a, b) => a - b);
            if (numericValues.length >= 2) {
              const min = numericValues[0];
              const max = numericValues[numericValues.length - 1];
              startLabel = startLabel || `${min}`;
              endLabel = endLabel || `${max}`;
            }
          }
        }

        if (startLabel || endLabel) {
          const labelText = `${startLabel || ''} ... ${endLabel || ''}`.trim();
          options.push({ value: 'scale_labels', text: labelText });
        }
      }
    }

    return options.length > 0 ? options : undefined;
  }

  /**
   * Get current section for a question
   */
  private getCurrentSection(questionIndex: number): FormSection | undefined {
    // Prefer the section matching the currentSectionId
    const byCurrent = this.sections.find(s => s.id === this.currentSectionId);
    if (byCurrent) return byCurrent;
    // Fallbacks
    if (this.sections.length > 0) {
      const def = this.sections.find(s => s.id === 'default');
      return def || this.sections[0];
    }
    return undefined;
  }

  /**
   * Parse a question from a listitem that doesn't have a sentinel field
   */
  private parseQuestionFromListItem($listItem: cheerio.Cheerio<any>, index: number): ParsedQuestion | null {
    try {
      console.log(`[DEBUG] Parsing non-entry question from listitem ${index + 1}`);

      // Extract question text from heading
      const questionHeading = $listItem.find('[role="heading"]');
      const text = questionHeading.text().trim();

      if (!text) {
        console.log(`[DEBUG] No question text found in listitem ${index + 1}`);
        return null;
      }

      console.log(`[DEBUG] Question text: "${text}"`);

      // Determine question type based on form elements
      let type: QuestionType = 'short_answer';
      let fieldName = `question_${index}`;
      let options: { value: string; text: string }[] | undefined;

      // Check for different input types in Google Forms structure
      const textboxes = $listItem.find('input[type="text"], textarea, [role="textbox"]');
      const radioGroups = $listItem.find('[role="radiogroup"]');
      const listboxes = $listItem.find('[role="listbox"], select');
      const comboboxes = $listItem.find('[role="combobox"]');
      const groups = $listItem.find('[role="group"]');

      // Check for checkbox list structure (Google Forms uses custom elements)
      // First check if this listitem directly contains checkboxes
      const directCheckboxesInItem = $listItem.find('checkbox');

      // Look for nested list with checkbox elements (Google's custom structure)
      const checkboxList = $listItem.find('list').first();

      // Try multiple selectors for Google's custom checkbox elements
      let customCheckboxes = checkboxList.find('[role="checkbox"]');
      if (customCheckboxes.length === 0) {
        customCheckboxes = checkboxList.find('checkbox');
      }
      if (customCheckboxes.length === 0) {
        customCheckboxes = checkboxList.find('[data-value]'); // Google Forms often uses data-value for options
      }
      // Also check for div elements with role="checkbox" which is what Google Forms actually uses
      if (customCheckboxes.length === 0) {
        customCheckboxes = checkboxList.find('div[role="checkbox"]');
      }
      // Check for elements with data-answer-value attribute (Google Forms specific)
      if (customCheckboxes.length === 0) {
        customCheckboxes = checkboxList.find('[data-answer-value]');
      }

      // Check if listitems in the nested list contain checkboxes
      if (customCheckboxes.length === 0 && checkboxList.length > 0) {
        const listItems = checkboxList.find('listitem');
        let checkboxesInItems = listItems.find('checkbox');
        if (checkboxesInItems.length === 0) {
          checkboxesInItems = listItems.find('div[role="checkbox"]');
        }
        if (checkboxesInItems.length === 0) {
          checkboxesInItems = listItems.find('[data-answer-value]');
        }
        if (checkboxesInItems.length > 0) {
          customCheckboxes = checkboxesInItems;
        }
      }

      // Additional check: if we found a list but no checkboxes, check if the list itself has checkbox role
      if (customCheckboxes.length === 0 && checkboxList.length > 0) {
        // Check if the list contains elements that look like checkboxes based on the structure
        const potentialCheckboxes = checkboxList.find('listitem').filter((i, el) => {
          const $el = this.$(el);
          return $el.find('checkbox').length > 0 || $el.text().trim().length > 0;
        });
        if (potentialCheckboxes.length > 0) {
          customCheckboxes = potentialCheckboxes;
        }
      }

      // Check if the list itself is a checkbox list (has role or contains checkboxes)
      const isCheckboxList = checkboxList.length > 0 && (
        checkboxList.attr('role') === 'checkbox' ||
        checkboxList.find('checkbox').length > 0 ||
        checkboxList.find('div[role="checkbox"]').length > 0 ||
        checkboxList.find('[data-answer-value]').length > 0 ||
        checkboxList.find('listitem checkbox').length > 0 ||
        checkboxList.find('listitem div[role="checkbox"]').length > 0 ||
        checkboxList.find('listitem [data-answer-value]').length > 0
      );

      const hasCheckboxes = customCheckboxes.length > 0 || directCheckboxesInItem.length > 0 || isCheckboxList;

      // Also check for direct checkbox inputs in the listitem (standard HTML)
      const directCheckboxes = $listItem.find('[type="checkbox"]');
      const hasDirectCheckboxes = directCheckboxes.length > 0;

      // Improved date/time detection - check question text and placeholders
      const questionTextLower = text.toLowerCase();
      const isDateQuestion = questionTextLower.includes('date') ||
        questionTextLower.includes('birthday') ||
        questionTextLower.includes('birth') ||
        questionTextLower.includes('today') ||
        $listItem.find('[placeholder*="date"], [placeholder*="Date"], [placeholder*="MM/DD/YYYY"], [placeholder*="DD/MM/YYYY"]').length > 0;

      const isTimeQuestion = (questionTextLower.includes('time') &&
        !questionTextLower.includes('date') &&
        !questionTextLower.includes('datetime') &&
        !questionTextLower.includes('today') &&
        !questionTextLower.includes('birthday') &&
        !questionTextLower.includes('birth')) ||
        (comboboxes.length > 1 && !isDateQuestion) || // Multiple comboboxes usually indicate time (hour/minute), but not if it's a date question
        (groups.length > 0 && !isDateQuestion); // Time questions often have a group wrapper, but not if it's a date question

      const dateInputs = $listItem.find('input[type="date"]');
      const timeInputs = $listItem.find('input[type="time"]');

      console.log(`[DEBUG] Found elements - textboxes: ${textboxes.length}, radiogroups: ${radioGroups.length}, hasCheckboxes: ${hasCheckboxes}, hasDirectCheckboxes: ${hasDirectCheckboxes}, listboxes: ${listboxes.length}, comboboxes: ${comboboxes.length}, groups: ${groups.length}, dateInputs: ${dateInputs.length}, timeInputs: ${timeInputs.length}`);

      // Debug logging for checkbox detection
      console.log(`\n=== CHECKBOX DEBUG for question: "${text}" ===`);
      console.log(`checkboxList found: ${checkboxList.length > 0}`);
      console.log(`customCheckboxes count: ${customCheckboxes.length}`);
      console.log(`directCheckboxes count: ${directCheckboxes.length}`);
      console.log(`hasCheckboxes: ${hasCheckboxes}`);
      console.log(`hasDirectCheckboxes: ${hasDirectCheckboxes}`);

      // Debug: Log the HTML structure for the first question
      if (index === 0) {
        console.log('First question HTML structure:');
        console.log($listItem.html()?.substring(0, 1000) + '...');

        // Check what elements are found
        const allDivs = $listItem.find('div');
        console.log(`Total divs found: ${allDivs.length}`);

        const roleCheckboxes = $listItem.find('[role="checkbox"]');
        console.log(`Elements with role="checkbox": ${roleCheckboxes.length}`);

        const dataAnswerElements = $listItem.find('[data-answer-value]');
        console.log(`Elements with data-answer-value: ${dataAnswerElements.length}`);

        const lists = $listItem.find('list');
        console.log(`List elements found: ${lists.length}`);

        const listitems = $listItem.find('listitem');
        console.log(`Listitem elements found: ${listitems.length}`);
      }
      if (checkboxList.length > 0) {
        console.log(`checkboxList HTML: ${checkboxList.html()?.substring(0, 200)}...`);
      }
      if (customCheckboxes.length > 0) {
        console.log(`customCheckboxes HTML: ${customCheckboxes.first().html()?.substring(0, 200)}...`);
      }
      console.log(`=== END CHECKBOX DEBUG ===\n`);

      console.log(`[DEBUG] Question text: "${text}"`);
      console.log(`[DEBUG] Question text lowercase: "${questionTextLower}"`);
      console.log(`[DEBUG] Question analysis - isDateQuestion: ${isDateQuestion}, isTimeQuestion: ${isTimeQuestion}`);
      console.log(`[DEBUG] Date checks - includes 'date': ${questionTextLower.includes('date')}, includes 'today': ${questionTextLower.includes('today')}, includes 'birthday': ${questionTextLower.includes('birthday')}, includes 'birth': ${questionTextLower.includes('birth')}`);
      console.log(`[DEBUG] Time checks - includes 'time': ${questionTextLower.includes('time')}, excludes date terms: ${!questionTextLower.includes('date') && !questionTextLower.includes('datetime') && !questionTextLower.includes('today') && !questionTextLower.includes('birthday') && !questionTextLower.includes('birth')}`);
      console.log(`[DEBUG] Multiple comboboxes: ${comboboxes.length > 1}, groups: ${groups.length > 0}`);
      console.log(`[DEBUG] Checkbox list HTML:`, checkboxList.html());
      console.log(`[DEBUG] Direct checkboxes HTML:`, directCheckboxes.html());

      if ((hasCheckboxes || hasDirectCheckboxes) && !radioGroups.length) {
        type = 'checkboxes';
        console.log(`[DEBUG] Detected as checkboxes due to checkbox list structure or direct checkboxes`);

        // First try to extract options from JavaScript data if available
        let checkboxOptions: { value: string; text: string }[] = [];

        if (this.jsFormData) {
          checkboxOptions = this.extractCheckboxOptionsFromJS(text);
          console.log(`[DEBUG] Extracted ${checkboxOptions.length} options from JavaScript data`);
        }

        // If no options found in JS data, fall back to HTML parsing
        if (checkboxOptions.length === 0) {
          console.log(`[DEBUG] Falling back to HTML parsing for checkbox options`);

          if (hasCheckboxes) {
            // Extract from checkbox list structure - Google Forms uses custom checkbox elements
            const checkboxItems = checkboxList.find('listitem');

            checkboxItems.each((_, item) => {
              const $item = this.$(item);
              // Look for Google's custom checkbox element - try multiple selectors
              let checkbox = $item.find('checkbox');
              if (checkbox.length === 0) {
                checkbox = $item.find('div[role="checkbox"]');
              }
              if (checkbox.length === 0) {
                checkbox = $item.find('[data-answer-value]');
              }

              if (checkbox.length > 0) {
                // Get the text from the listitem, excluding the checkbox element itself
                const optionText = $item.text().trim();
                const optionValue = checkbox.attr('data-answer-value') || checkbox.attr('data-value') || checkbox.attr('value') || optionText;

                if (optionText) {
                  checkboxOptions.push({ value: optionValue, text: optionText });
                }
              }
            });
          } else if (hasDirectCheckboxes) {
            // Extract from direct checkboxes
            directCheckboxes.each((_, checkbox) => {
              const $checkbox = this.$(checkbox);
              const $parent = $checkbox.closest('listitem');
              if ($parent.length > 0) {
                const optionText = $parent.text().trim();
                const optionValue = $checkbox.attr('value') || optionText;

                if (optionText) {
                  checkboxOptions.push({ value: optionValue, text: optionText });
                }
              }
            });
          }
        }

        if (checkboxOptions.length > 0) {
          options = checkboxOptions;
          console.log(`[DEBUG] Extracted ${checkboxOptions.length} checkbox options`);
        }
      } else if (radioGroups.length > 0) {
        // Extract options from radio group first to determine type
        const radioOptions: { value: string; text: string }[] = [];
        radioGroups.each((_, radioGroup) => {
          const $radioGroup = this.$(radioGroup);
          const radios = $radioGroup.find('[role="radio"]');

          radios.each((_, radio) => {
            const $radio = this.$(radio);
            const optionText = $radio.text().trim() || $radio.attr('aria-label') || '';
            const optionValue = $radio.attr('data-value') || optionText;

            if (optionText) {
              radioOptions.push({ value: optionValue, text: optionText });
            }
          });

          // Fallback: handle simple radio inputs with numeric values
          if (radioOptions.length === 0) {
            const radioInputs = $radioGroup.find('input[type="radio"][value]');
            radioInputs.each((_, input) => {
              const $input = this.$(input);
              const value = $input.attr('value') || '';
              const labelText = $input.parent().text().trim();
              const textVal = labelText || value;
              if (value) {
                radioOptions.push({ value, text: textVal });
              }
            });
            console.log(`[DEBUG] Fallback radio inputs extracted: ${radioOptions.length}`);
          }
        });

        // Check for scale container presence
        const hasScaleContainer = $listItem.find('.freebirdFormviewerViewItemsLinearscaleLinearscaleContainer, .freebirdFormviewerComponentsQuestionScaleContainer').length > 0;

        // Check if this is a linear scale or rating question
        const isNumericScale = radioOptions.length > 0 && radioOptions.every(option =>
          /^\d+$/.test(option.text.trim()) || /^\d+$/.test(option.value.trim())
        );

        const questionTextLowerForScale = text.toLowerCase();
        const isScaleQuestion = questionTextLowerForScale.includes('scale') ||
          questionTextLowerForScale.includes('rate') ||
          questionTextLowerForScale.includes('rating') ||
          questionTextLowerForScale.includes('1–5') ||
          questionTextLowerForScale.includes('1-5') ||
          questionTextLowerForScale.includes('experience') ||
          (isNumericScale && radioOptions.length <= 10); // Numeric options with reasonable scale size

        // Also check for scale indicators in the surrounding text (like "Lowest" and "Highest")
        const hasScaleLabels = $listItem.find(':contains("Lowest"), :contains("Highest"), :contains("lowest"), :contains("highest")').length > 0;

        console.log(`[DEBUG] Scale detection - hasScaleContainer: ${hasScaleContainer}, isNumericScale: ${isNumericScale}, isScaleQuestion: ${isScaleQuestion}, hasScaleLabels: ${hasScaleLabels}`);
        console.log(`[DEBUG] Options for scale check:`, radioOptions.map(opt => `"${opt.text}"`));
        console.log(`[DEBUG] Question text for scale: "${questionTextLowerForScale}"`);

        if (isNumericScale && (isScaleQuestion || hasScaleLabels || hasScaleContainer)) {
          type = 'linear_scale';
          console.log(`[DEBUG] Detected as linear_scale due to numeric radiogroup with scale indicators/containers`);
        } else {
          type = 'multiple_choice';
          console.log(`[DEBUG] Detected as multiple_choice due to radiogroup`);
        }

        // Prefer enriched extraction for linear scale to capture endpoint labels
        if (type === 'linear_scale') {
          const enriched = this.extractQuestionOptions($listItem, 'linear_scale');
          if (enriched && enriched.length > 0) {
            options = enriched;
            console.log(`[DEBUG] Enriched linear_scale options extracted: ${enriched.length}`);
          } else if (radioOptions.length > 0) {
            options = radioOptions;
            console.log(`[DEBUG] Fallback radio options used for linear_scale: ${radioOptions.length}`);
          }
        } else if (radioOptions.length > 0) {
          options = radioOptions;
          console.log(`[DEBUG] Extracted ${radioOptions.length} radio options`);
        }
        // JS fallback for multiple_choice when no options extracted from HTML
        if (type === 'multiple_choice' && (!options || options.length === 0)) {
          // Use the local question text value for matching in JS data
          const jsOptions = this.extractMultipleChoiceOptionsFromJS(text);
          console.log(`[DEBUG] JS fallback for multiple_choice returned ${jsOptions.length} options`);
          if (jsOptions.length > 0) {
            options = jsOptions;
          }
        }
      } else if (isDateQuestion || dateInputs.length > 0) {
        // Check date BEFORE listbox - date questions may use comboboxes
        type = 'date';
        console.log(`[DEBUG] Detected as date input`);
      } else if (isTimeQuestion || timeInputs.length > 0) {
        // Check time BEFORE listbox - time questions use comboboxes for hour/minute/AM-PM
        type = 'time';
        console.log(`[DEBUG] Detected as time input`);
      } else if (comboboxes.length >= 2 || (comboboxes.length > 0 && groups.length > 0)) {
        // Multiple comboboxes or combobox with groups typically indicate time picker
        // (hour, minute, and optionally AM/PM)
        type = 'time';
        console.log(`[DEBUG] Detected as time due to multiple comboboxes (${comboboxes.length}) or combobox+groups`);
      } else if (listboxes.length > 0) {
        type = 'dropdown';
        console.log(`[DEBUG] Detected as dropdown due to listbox`);

        // Extract options from listbox - Google Forms uses custom structure
        const dropdownOptions: { value: string; text: string }[] = [];
        listboxes.each((_, listbox) => {
          const $listbox = this.$(listbox);

          // Google Forms uses div elements with role="option" and data-value attributes
          const optionElements = $listbox.find('[role="option"]');

          optionElements.each((_, option) => {
            const $option = this.$(option);
            const optionText = $option.text().trim();
            const optionValue = $option.attr('data-value') || optionText;

            // Skip the default "Choose" option and empty values
            if (optionText && optionText !== 'Choose' && optionText !== '' && optionValue !== '') {
              dropdownOptions.push({ value: optionValue, text: optionText });
            }
          });
        });

        if (dropdownOptions.length > 0) {
          options = dropdownOptions;
          console.log(`[DEBUG] Extracted ${dropdownOptions.length} dropdown options`);
        } else {
          console.log(`[DEBUG] No dropdown options found, keeping as dropdown without options`);
        }
      } else if (textboxes.length > 0) {
        // Check if it's a paragraph (multiline) or short answer
        const isTextarea = textboxes.is('textarea') || textboxes.attr('rows') || textboxes.attr('aria-multiline') === 'true';
        type = isTextarea ? 'paragraph' : 'short_answer';
        console.log(`[DEBUG] Detected as ${type} due to textbox`);
      }

      // Try to find a base entry ID from any inputs, sentinel fields, JS data, or global matching
      const inputElements = $listItem.find('input, textarea, select');
      let baseEntry: string | null = null;

      // Scan all input/select/textarea names for entry IDs
      inputElements.each((_, el) => {
        const nameAttr = this.$(el).attr('name') || '';
        const idMatch = nameAttr.match(/entry\.(\d+)/);
        if (idMatch) {
          baseEntry = `entry.${idMatch[1]}`;
          return false; // break
        }
      });

      // If not found, check sentinel fields specifically inside the list item
      if (!baseEntry) {
        const sentinel = $listItem.find('[name*="entry."][name$="_sentinel"]').first().attr('name') || '';
        const sMatch = sentinel.match(/entry\.(\d+)/);
        if (sMatch) {
          baseEntry = `entry.${sMatch[1]}`;
        }
      }

      // Fallback: scan ANY element with name attribute inside the listitem
      if (!baseEntry) {
        const allNamed = $listItem.find('[name]');
        allNamed.each((_, el) => {
          const nameAttr = this.$(el).attr('name') || '';
          const idMatch = nameAttr.match(/entry\.(\d+)/);
          if (idMatch) {
            baseEntry = `entry.${idMatch[1]}`;
            return false; // break
          }
        });
      }

      // Fallback: scan inner HTML for entry IDs
      if (!baseEntry) {
        const html = $listItem.html() || '';
        const htmlMatch = html.match(/entry\.(\d+)/);
        if (htmlMatch) {
          baseEntry = `entry.${htmlMatch[1]}`;
        }
      }

      // Specialized global detection for time/date composite fields
      if (!baseEntry && (isTimeQuestion || isDateQuestion)) {
        const normalizedText = this.normalizeQuestionText(text);

        if (isTimeQuestion) {
          const timeParts = this.$('[name$="_hour"], [name$="_minute"], [name$="_ampm"]').toArray();
          for (const el of timeParts) {
            const nameAttr = this.$(el).attr('name') || '';
            const idMatch = nameAttr.match(/entry\.(\d+)/);
            if (!idMatch) continue;
            const $ctx = this.$(el).closest('.freebirdFormviewerViewItemsItemItem, [role="listitem"]');
            const sHeading = $ctx.find('[role="heading"], .freebirdFormviewerComponentsQuestionBaseTitle, .exportItemTitle').first().text().trim();
            const sNorm = this.normalizeQuestionText(sHeading);
            if (sNorm && sNorm === normalizedText) {
              baseEntry = `entry.${idMatch[1]}`;
              break;
            }
          }
        }

        if (!baseEntry && isDateQuestion) {
          const dateParts = this.$('[name$="_year"], [name$="_month"], [name$="_day"], select[name*="entry."]').toArray();
          for (const el of dateParts) {
            const nameAttr = this.$(el).attr('name') || '';
            const idMatch = nameAttr.match(/entry\.(\d+)/);
            if (!idMatch) continue;
            const $ctx = this.$(el).closest('.freebirdFormviewerViewItemsItemItem, [role="listitem"]');
            const sHeading = $ctx.find('[role="heading"], .freebirdFormviewerComponentsQuestionBaseTitle, .exportItemTitle').first().text().trim();
            const sNorm = this.normalizeQuestionText(sHeading);
            if (sNorm && sNorm === normalizedText) {
              baseEntry = `entry.${idMatch[1]}`;
              break;
            }
          }
        }
      }

      // JS data fallback: derive entry id from FB_PUBLIC_LOAD_DATA by matching title
      if (!baseEntry) {
        const jsEntry = this.extractEntryFieldFromJS(text);
        if (jsEntry) {
          baseEntry = jsEntry;
        }
      }

      // Global fallback: find sentinel inputs across the document and match by heading text
      if (!baseEntry) {
        const normalizedText = this.normalizeQuestionText(text);
        const globalSentinels = this.$('[name*="entry."][name$="_sentinel"]');
        globalSentinels.each((_, el) => {
          const sName = this.$(el).attr('name') || '';
          const sMatch = sName.match(/entry\.(\d+)_sentinel/);
          if (!sMatch) return;

          // Find the closest question container for this sentinel
          const $sContainer = this.$(el).closest('.freebirdFormviewerViewItemsItemItem, [role="listitem"]');
          if ($sContainer && $sContainer.length > 0) {
            // Extract heading text from sentinel container
            const sHeading = $sContainer.find('[role="heading"], .freebirdFormviewerComponentsQuestionBaseTitle, .exportItemTitle').first().text().trim();
            const sNorm = this.normalizeQuestionText(sHeading);
            if (sNorm && sNorm === normalizedText) {
              baseEntry = `entry.${sMatch[1]}`;
              return false; // break
            }
          }
        });
      }

      if (baseEntry) {
        fieldName = baseEntry;
        console.log(`[DEBUG] Derived base entry field: ${fieldName}`);
      } else if (inputElements.length > 0) {
        // Final fallback to the first name attribute if present
        const nameAttr = inputElements.first().attr('name');
        if (nameAttr) {
          fieldName = nameAttr;
          console.log(`[DEBUG] Fallback field name: ${fieldName}`);
        }
      }

      const question: ParsedQuestion = {
        text,
        type,
        required: false, // Default to not required for non-entry questions
        options,
        fieldName,
        order: this.questionOrder++,
        sectionId: this.currentSectionId
      };

      console.log(`[DEBUG] Successfully created question:`, question);
      return question;

    } catch (error) {
      console.error(`[DEBUG] Error parsing listitem question:`, error);
      return null;
    }
  }
}

/**
 * Normalize Google Forms URL for parsing (viewform)
 */
export function normalizeToViewformUrl(url: string): string {
  try {
    const urlObj = new URL(url);

    // Handle forms.gle short URLs
    if (urlObj.hostname === 'forms.gle') {
      const formId = urlObj.pathname.slice(1);
      return `https://docs.google.com/forms/d/e/${formId}/viewform`;
    }

    // Handle docs.google.com URLs
    if (urlObj.hostname === 'docs.google.com') {
      // Handle /forms/d/e/FORM_ID/viewform pattern (already normalized)
      const ePathMatch = urlObj.pathname.match(/\/forms\/d\/e\/([a-zA-Z0-9-_]+)\/viewform/);
      if (ePathMatch) {
        // URL is already in the correct format, just remove query params except usp
        const formId = ePathMatch[1];
        return `https://docs.google.com/forms/d/e/${formId}/viewform`;
      }

      // Handle /forms/d/FORM_ID pattern (needs normalization)
      const dPathMatch = urlObj.pathname.match(/\/forms\/d\/([a-zA-Z0-9-_]+)/);
      if (dPathMatch) {
        const formId = dPathMatch[1];
        return `https://docs.google.com/forms/d/e/${formId}/viewform`;
      }
    }

    // Handle localhost URLs for testing
    if (urlObj.hostname === 'localhost' || urlObj.hostname === '127.0.0.1') {
      return url;
    }


    return url;
  } catch {
    throw new Error('Invalid URL format');
  }
}

/**
 * Normalize Google Forms URL for submission (formResponse)
 */
export function normalizeToFormResponseUrl(url: string): string {
  try {
    const urlObj = new URL(url);

    // Handle forms.gle short URLs
    if (urlObj.hostname === 'forms.gle') {
      const formId = urlObj.pathname.slice(1);
      return `https://docs.google.com/forms/d/e/${formId}/formResponse`;
    }

    // Handle docs.google.com URLs
    if (urlObj.hostname === 'docs.google.com') {
      const pathMatch = urlObj.pathname.match(/\/forms\/d\/([a-zA-Z0-9-_]+)/);
      if (pathMatch) {
        const formId = pathMatch[1];
        return `https://docs.google.com/forms/d/e/${formId}/formResponse`;
      }
    }

    // Handle localhost URLs for testing
    if (urlObj.hostname === 'localhost' || urlObj.hostname === '127.0.0.1') {
      return url;
    }


    return url.replace('/viewform', '/formResponse');
  } catch {
    throw new Error('Invalid URL format');
  }
}

/**
 * Extract form ID from URL
 */
export function extractFormId(url: string): string {
  try {
    const urlObj = new URL(url);

    // Handle forms.gle short URLs
    if (urlObj.hostname === 'forms.gle') {
      return urlObj.pathname.slice(1);
    }

    // Handle docs.google.com URLs
    if (urlObj.hostname === 'docs.google.com') {
      // Handle both /forms/d/{id} and /forms/d/e/{id} patterns
      const pathMatch = urlObj.pathname.match(/\/forms\/d\/(?:e\/)?([a-zA-Z0-9-_]+)/);
      if (pathMatch) {
        return pathMatch[1];
      }
    }

    // Handle localhost URLs for testing
    if (urlObj.hostname === 'localhost' || urlObj.hostname === '127.0.0.1') {
      return 'test-form';
    }

    throw new Error('Could not extract form ID from URL');
  } catch {
    throw new Error('Invalid URL format');
  }
}
