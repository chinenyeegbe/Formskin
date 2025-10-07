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
import { getCachedForm, setCachedForm, getCacheStats, setSubmissionTokens, getSubmissionTokens } from "./cache";
import { nanoid } from "nanoid";
import type { Form } from "@shared/schema";

// Helper: normalize and validate Google Forms entry field names
function normalizeEntryFieldName(fieldName: string): string {
  if (!fieldName) return '';
  // Strip common sentinel suffix used in modern Google Forms metadata
  if (fieldName.includes('_sentinel')) {
    fieldName = fieldName.replace('_sentinel', '');
  }
  // If field has trailing numeric segment like entry.12345_1, drop it
  // Preserve date/time components (non-numeric suffixes)
  if (/^entry\.\d+_\d+$/.test(fieldName)) {
    fieldName = fieldName.replace(/_\d+$/, '');
  }
  return fieldName;
}

function isValidEntryFieldName(fieldName: string): boolean {
  // Accept plain entry IDs and date/time components
  return /^entry\.\d+(_year|_month|_day|_hour|_minute|_ampm)?$/.test(fieldName);
}

// Normalize a Google Form URL into a consistent "viewform" URL
function normalizeGoogleFormUrl(url: string): string {
  try {
    const parsedUrl = new URL(url);
    const allowedHosts = ["docs.google.com", "forms.gle"];
    if (!allowedHosts.includes(parsedUrl.hostname)) {
      return url; // downstream validation will handle
    }

    if (parsedUrl.hostname === "forms.gle") {
      // Keep short links; let redirects happen
      return url;
    }

    if (url.includes('/edit') || url.includes('/preview')) {
      return url.replace(/\/(edit|preview).*$/, '/viewform');
    }
    if (!url.includes('/viewform') && !url.includes('/formResponse')) {
      return url.replace(/\/$/, '') + '/viewform';
    }
    return url;
  } catch {
    return url;
  }
}

// Build Google Forms submission payload from answers and questions
function buildSubmissionFormData(
  answers: Record<string, string | string[]>,
  questions: Array<{ fieldName: string; type?: string; text?: string }>
): URLSearchParams {
  const formData = new URLSearchParams();

  Object.entries(answers).forEach(([rawFieldName, value]) => {
    const fieldName = normalizeEntryFieldName(rawFieldName);
    const question = questions.find((q) => q.fieldName === fieldName);

    // Validate entry field format
    if (!isValidEntryFieldName(fieldName)) {
      return;
    }

    if (Array.isArray(value)) {
      value.forEach((v) => {
        const trimmed = (v ?? '').toString().trim();
        if (trimmed) formData.append(fieldName, trimmed);
      });
      return;
    }

    const stringValue = value?.toString().trim();
    if (!stringValue) return;

    // Base value
    formData.append(fieldName, stringValue);

    if (question?.type === 'date') {
      const match = stringValue.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (match) {
        const [, yyyy, mm, dd] = match;
        const usFormat = `${mm}/${dd}/${yyyy}`;
        formData.delete(fieldName);
        formData.append(fieldName, usFormat);
      }
    } else if (question?.type === 'time') {
      const match = stringValue.match(/^(\d{2}):(\d{2})$/);
      if (match) {
        const [, hhStr, mmStr] = match;
        const hh = parseInt(hhStr, 10);
        const hour12 = hh % 12 || 12;
        const ampm = hh >= 12 ? 'PM' : 'AM';
        formData.append(`${fieldName}_hour`, String(hour12));
        formData.append(`${fieldName}_minute`, mmStr);
        formData.append(`${fieldName}_ampm`, ampm);
      }
    }
  });

  return formData;
}

// Google Form parser using cheerio
async function parseGoogleForm(url: string) {
  // Check cache first
  const cachedData = getCachedForm(url);
  if (cachedData) {
    return {
      title: cachedData.title,
      description: cachedData.description,
      questions: cachedData.questions,
      sections: cachedData.sections,
      actionUrl: cachedData.actionUrl,
      formId: cachedData.formId,
      totalQuestions: cachedData.totalQuestions
    };
  }

  try {
    // Import cheerio dynamically since it's not in package.json yet
    const cheerio = await import('cheerio');
    
    // Security: Validate URL to prevent SSRF attacks
    let parsedUrl;
    try {
      parsedUrl = new URL(url);
    } catch {
      throw new Error('Invalid URL format');
    }
    
    // Only allow HTTPS URLs from Google Forms domains
    const allowedHosts = ['docs.google.com', 'forms.gle'];
    if (parsedUrl.protocol !== 'https:' || !allowedHosts.includes(parsedUrl.hostname)) {
      console.log(`Invalid URL: protocol=${parsedUrl.protocol}, hostname=${parsedUrl.hostname}`);
      throw new Error('Only Google Forms URLs (docs.google.com/forms or forms.gle) are allowed');
    }
    
    console.log(`Valid URL detected: ${parsedUrl.hostname}`);
    
    // Ensure it's a forms URL (but allow forms.gle short links)
    if (parsedUrl.hostname === 'docs.google.com' && !parsedUrl.pathname.includes('/forms/')) {
      throw new Error('URL must be a valid Google Forms URL');
    }
    // forms.gle URLs are short links that redirect to docs.google.com, so allow them without /forms/ check
    
    // Normalize the URL using helper
    const normalizedUrl = normalizeGoogleFormUrl(url);
    
    console.log(`Fetching form from: ${normalizedUrl}`);
    
    // Fetch with timeout and size limits
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout
    
    const response = await fetch(normalizedUrl, {
      signal: controller.signal,
      redirect: 'follow',  // Important for forms.gle URLs
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5'
      }
    });
    
    console.log(`Response status: ${response.status}, Final URL: ${response.url}`);
    
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      // Provide specific error messages based on status code
      if (response.status === 401 || response.status === 403) {
        throw new Error('AUTHENTICATION_REQUIRED');
      }
      throw new Error(`Failed to fetch form: ${response.status}`);
    }
    
    const html = await response.text();
    const $ = cheerio.load(html);
    
    // Check if form requires login - only trigger on actual permission barriers
    const requiresLogin = 
      html.includes('You need permission to access this form') ||
      html.includes('Request access to this form') ||
      html.includes('This form can only be viewed by users in the owner') ||
      ($('div:contains("You need permission")').length > 0 && $('div:contains("Request access")').length > 0);
    
    if (requiresLogin) {
      throw new Error('LOGIN_REQUIRED');
    }
    
    // Extract form title - try multiple selectors for modern Google Forms
    const title = $('div[role="heading"]').first().text().trim() || 
                 $('.freebirdFormviewerViewHeaderTitle').text().trim() ||
                 $('h1').first().text().trim() ||
                 $('.Qr7Oae').text().trim() ||
                 'Untitled Form';
    
    // Extract form description - prefer explicit header description
    const headerContainer = $('.freebirdFormviewerViewHeader, .freebirdFormviewerViewHeaderHeader');
    let description = headerContainer.find('.freebirdFormviewerViewHeaderDescription').first().text().trim();
    if (!description) {
      description = headerContainer.find('div[jsname="F0H1gb"], div[jsname="haAclf"]').first().text().trim();
    }
    if (!description) {
      const siblingDesc = headerContainer.find('[role="heading"]').first().parent().children().not('[role="heading"]').text().trim();
      if (siblingDesc) description = siblingDesc;
    }
    if (!description) {
      const globalHeaderDesc = $('.freebirdFormviewerViewHeaderDescription').first().text().trim();
      description = globalHeaderDesc || '';
    }
    if (!description) {
      const globalJsDesc = $('div[jsname="haAclf"], div[jsname="F0H1gb"]').first().text().trim();
      if (globalJsDesc) description = globalJsDesc;
    }
    if (description) {
      const cleaned = description.replace(/\*\s*Indicates required question\s*/i, '').trim();
      description = cleaned || '';
    }
    // Robust fallback: extract description from embedded Google Forms data script (FB_PUBLIC_LOAD_DATA_)
    if (!description) {
      try {
        const scripts = $('script').map((i, el) => $(el).html() || '').get();
        const fbScript = scripts.find((txt: string) => txt.includes('FB_PUBLIC_LOAD_DATA_'));
        if (fbScript) {
          // Attempt to capture the array assigned to FB_PUBLIC_LOAD_DATA_
          // Capture the array assigned to FB_PUBLIC_LOAD_DATA_. Use [\s\S] for dotall compatibility.
          const match = fbScript.match(/FB_PUBLIC_LOAD_DATA_\s*=\s*(\[[\s\S]*?\]);/);
          if (match) {
            // Parse JSON-like array
            const rawArray = match[1];
            // Heuristic 1: Look near the last occurrence of the title for a preceding [null, "..."] pair
            const titleIndex = fbScript.lastIndexOf(title);
            if (titleIndex !== -1) {
              const windowStart = Math.max(0, titleIndex - 2000);
              const region = fbScript.slice(windowStart, titleIndex);
              // Google often encodes description like [null, "..."]. Allow possible unicode escapes and line breaks
              const dm = region.match(/\[null,\s*"([\s\S]*?)"\]/);
              if (dm && dm[1]) {
                // Decode JS string escapes like \uXXXX
                try {
                  const decoded = JSON.parse(`"${dm[1]}"`);
                  description = decoded.trim();
                } catch {
                  description = dm[1].trim();
                }
              }
            }
            // Heuristic 2: If still missing, parse the array and pick a strong candidate string
            if (!description) {
              try {
                const data = JSON.parse(rawArray);
                const strings: string[] = [];
                const collect = (node: any) => {
                  if (typeof node === 'string') {
                    strings.push(node);
                  } else if (Array.isArray(node)) {
                    for (const n of node) collect(n);
                  } else if (node && typeof node === 'object') {
                    for (const v of Object.values(node)) collect(v);
                  }
                };
                collect(data);
                // Choose a candidate: reasonably long, not equal to title, single block of text
                const candidates = strings.filter(s => {
                  const t = s.trim();
                  if (!t) return false;
                  if (t === title) return false;
                  if (t.length < 30 || t.length > 800) return false;
                  // Avoid common non-description strings
                  if (/Indicates required question|Google Forms/i.test(t)) return false;
                  // Avoid capturing option texts or section labels with trailing colon
                  if (/^(Section|Page)\b.*:/.test(t)) return false;
                  // Prefer multi-sentence text
                  const sentenceCount = (t.match(/\./g) || []).length;
                  if (sentenceCount === 0 && t.split(/\s+/).length < 8) return false;
                  return true;
                });
                // Prefer the longest candidate (descriptions tend to be full sentences)
                candidates.sort((a, b) => b.length - a.length);
                if (candidates.length) {
                  description = candidates[0].trim();
                }
              } catch {
                // ignore parse errors
              }
            }
            // Heuristic 3: Try well-known indices in FB data structure (meta array often at data[1])
            if (!description) {
              try {
                const data = JSON.parse(rawArray);
                const meta = Array.isArray(data[1]) ? data[1] : null;
                if (meta) {
                  // Try a few indices that commonly store title/desc
                  const possible = [8, 0, 1, 6, 7].map(i => meta[i]).filter(v => typeof v === 'string');
                  const pick = possible.find(s => s && s !== title && s.length >= 20);
                  if (pick) description = pick.trim();
                }
              } catch {
                // ignore
              }
            }
          }
        }
      } catch {
        // ignore script extraction errors
      }
    }
    
    // Extract form action URL (for submission)
    let actionUrl = $('form').attr('action');
    if (!actionUrl) {
      // Fallback: construct action URL from form ID (handle both /d/{id} and /d/e/{id} formats)
      const formIdMatch = normalizedUrl.match(/\/forms\/d\/(?:e\/)?([a-zA-Z0-9-_]+)/);
      if (formIdMatch) {
        actionUrl = `https://docs.google.com/forms/d/e/${formIdMatch[1]}/formResponse`;
      } else {
        throw new Error('Could not extract form action URL');
      }
    }

    // Extract hidden submission tokens commonly required by Google Forms
    const hiddenParams: Record<string, string> = {};
    try {
      $('input[type="hidden"]').each((_, el) => {
        const nameRaw = $(el).attr('name') || '';
        const value = $(el).attr('value') || '';
        const lower = nameRaw.toLowerCase();
        let name = nameRaw;
        if (lower === 'pagehistory') name = 'pageHistory';
        if (lower === 'draftresponse') name = 'draftResponse';
        // Only keep known tokens
        const keep = ['fbzx','fvv','pagehistory','pageHistory','draftresponse','draftResponse','continue','ifkv'];
        if (keep.includes(lower) || keep.includes(name)) {
          if (value) hiddenParams[name] = value;
        }
      });
      // Try to capture fbzx from HTML as fallback
      const htmlText = $.root().html() || '';
      const fbzxMatch = htmlText.match(/[?&]fbzx=([\w-]+)/) || htmlText.match(/name=\"fbzx\"[^>]*value=\"([\w-]+)\"/);
      if (fbzxMatch && !hiddenParams['fbzx']) {
        hiddenParams['fbzx'] = fbzxMatch[1];
      }
      // Also try to capture ifkv from the action URL query params
      try {
        if (actionUrl) {
          const submitUrl = new URL(actionUrl);
          const ifkv = submitUrl.searchParams.get('ifkv');
          if (ifkv && !hiddenParams['ifkv']) {
            hiddenParams['ifkv'] = ifkv;
          }
        }
      } catch {
        // ignore URL parsing errors
      }
      // Default fvv=1 if not present
      if (!('fvv' in hiddenParams)) {
        hiddenParams['fvv'] = '1';
      }
      // Default pageHistory=0 if not present
      if (!('pageHistory' in hiddenParams)) {
        hiddenParams['pageHistory'] = '0';
      }
    } catch (tokenErr) {
      console.warn('Hidden token extraction error:', tokenErr);
    }
    
    // Extract sections first - Google Forms may have section breaks
    const sections: any[] = [];
    const sectionSelectors = [
      '.freebirdFormviewerViewItemsSectionheaderContainer',
      '.freebirdFormviewerComponentsQuestionSectionheaderRoot',
      '[role="heading"][aria-level="2"]',
      '.geS5n[data-section-header="true"]',
      // Additional selectors for different Google Forms layouts
      '.freebirdFormviewerViewItemsPagebreakContainer',
      '.M7eMe:has(+ .edhGSc)',
      'div:contains("Section"):has([role="heading"])',
      '.Qr7Oae:contains("Section")',
      // Try to find any heading-like elements that might be sections
      'div[jscontroller]:has(.M7eMe)',
      'div[data-params]:has(.M7eMe):not(:has(input)):not(:has(textarea)):not(:has(select))'
    ];
    
    let sectionOrder = 0;
    let currentSectionId: string | null = null;
    
    // Create a map to track section headers by their position in the DOM
    const sectionHeaders = new Map<number, {id: string, title: string, description?: string}>();
    
    // Look for section headers and record their positions
    for (const selector of sectionSelectors) {
      $(selector).each((index, element) => {
        const $section = $(element);
        // Try multiple ways to extract section title
        let sectionTitle = $section.find('.freebirdFormviewerComponentsQuestionSectionheaderTitle').text().trim() ||
                          $section.find('.M7eMe').first().text().trim() ||
                          $section.find('h2').text().trim() ||
                          $section.find('[role="heading"]').text().trim() ||
                          $section.text().trim();
        
        // Clean up section title - remove common question indicators
        if (sectionTitle && !sectionTitle.match(/^\d+\./)) {
          // Additional heuristics to identify if this is really a section header
          const isLikelySection = sectionTitle.length < 100 && 
                                 !sectionTitle.includes('?') &&
                                 !$section.find('input, textarea, select').length;
          if (!isLikelySection) {
            sectionTitle = '';
          }
        }
        
        const sectionDescription = $section.find('.freebirdFormviewerComponentsQuestionSectionheaderDescription, .edhGSc').text().trim();
        
        if (sectionTitle) {
          const sectionId = `section_${sectionOrder++}`;
          // Get the position of this section header relative to all elements
          const position = Array.from($('*')).indexOf(element);
          sectionHeaders.set(position, {
            id: sectionId,
            title: sectionTitle,
            description: sectionDescription || undefined
          });
          console.log(`Found section at position ${position}: "${sectionTitle}"`);
        }
      });
      
    }
    
    // Convert section headers to ordered sections array
    const sortedSectionPositions = Array.from(sectionHeaders.keys()).sort((a, b) => a - b);
    sortedSectionPositions.forEach((position, index) => {
      const sectionData = sectionHeaders.get(position)!;
      sections.push({
        id: sectionData.id,
        title: sectionData.title,
        description: sectionData.description,
        order: index,
        questionIds: []
      });
    });
    
    console.log(`Section detection: Found ${sectionHeaders.size} section headers`);
    console.log('Section positions:', sortedSectionPositions);
    console.log('Sections created:', sections.map(s => ({id: s.id, title: s.title})));
    
    // If no sections found, create a default section
    if (sections.length === 0) {
      sections.push({
        id: 'section_0',
        title: undefined,
        description: undefined,
        order: 0,
        questionIds: []
      });
      console.log('No sections detected, created default section');
    } else {
      console.log(`Detected ${sections.length} sections:`, sections.map(s => s.title || s.id));
    }
    
    // Extract questions using multiple selector strategies
    const questions: any[] = [];
    let questionOrder = 0;
    let currentSectionIndex = 0;
    const usedEntryIds = new Set<string>(); // Track used entry IDs to prevent duplicates
    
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
      
      // Determine which section this question belongs to
      let assignedSectionId = 'section_0'; // Default to first section
      
      if (sectionHeaders.size > 0) {
        const questionPosition = Array.from($('*')).indexOf(element);
        
        // Find the most recent section header before this question
        for (const sectionPosition of sortedSectionPositions) {
          if (sectionPosition < questionPosition) {
            const sectionData = sectionHeaders.get(sectionPosition)!;
            assignedSectionId = sectionData.id;
          } else {
            break;
          }
        }
      }
      
      currentSectionId = assignedSectionId;
      

      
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
      
      // First, try to identify question type from HTML structure with better specificity
      const hasRadioElements = $question.find('input[type="radio"], [role="radiogroup"]').length > 0;
      const hasCheckboxElements = $question.find('input[type="checkbox"]').length > 0;
      const hasTextarea = $question.find('textarea').length > 0;
      const hasSelect = $question.find('select').length > 0;
      const hasFileInput = $question.find('input[type="file"]').length > 0;
      const hasDateInput = $question.find('input[type="date"]').length > 0;
      const hasTimeInput = $question.find('input[type="time"]').length > 0;
      
      // Better detection for Google Forms specific patterns
      const hasRadioPattern = $question.find('[role="radiogroup"], .freebirdFormviewerComponentsQuestionRadioRoot').length > 0;
      const hasCheckboxPattern = $question.find('[role="group"]:has([role="checkbox"]), .freebirdFormviewerComponentsQuestionCheckboxRoot, [role="checkbox"]').length > 0;
      
      // Enhanced dropdown detection for modern Google Forms
      const hasDropdownPattern = $question.find('[role="listbox"], .freebirdFormviewerComponentsQuestionDropdownRoot, [aria-haspopup="listbox"]').length > 0;
      
      // Debug logging for type detection
      console.log(`Question: "${questionText}"`);
      console.log(`Detection results: radio=${hasRadioElements}, checkbox=${hasCheckboxElements}, dropdown=${hasDropdownPattern}, radioPattern=${hasRadioPattern}, checkboxPattern=${hasCheckboxPattern}`);
      
      // Extract field name (entry.xxxxx) - try multiple approaches
      let fieldName = '';
      
      // Method 1: Look for input elements with name attributes
      const inputElement = $question.find('input[name*="entry."], select[name*="entry."], textarea[name*="entry."]').first();
      if (inputElement.length > 0) {
        fieldName = inputElement.attr('name') || '';
      }
      
      // Method 2: Look for hidden inputs that contain sentinel values
      if (!fieldName) {
        const hiddenInput = $question.find('input[type="hidden"][name*="entry."]').first();
        if (hiddenInput.length > 0) {
          fieldName = hiddenInput.attr('name') || '';
        }
      }
      
      // Method 3: Extract from data-params attribute (PRIMARY method for modern forms)
      // Modern Google Forms store entry IDs in escaped JSON: [[\"1653218439_sentinel\",…]]
      if (!fieldName) {
        const dataParams = $question.attr('data-params');
        if (dataParams) {
          try {
            // HTML-unescape the data-params value
            const unescapedParams = dataParams
              .replace(/&quot;/g, '"')
              .replace(/&#39;/g, "'")
              .replace(/&amp;/g, '&')
              .replace(/&lt;/g, '<')
              .replace(/&gt;/g, '>');
            
            // Parse as JSON array
            const parsedParams = JSON.parse(unescapedParams);
            
            // Collect all potential entry IDs from the JSON structure
            const candidateIds: string[] = [];
            
            if (Array.isArray(parsedParams)) {
              // Walk through the nested array structure to find all entry IDs
              const walkArray = (arr: any) => {
                if (!Array.isArray(arr)) return;
                for (const item of arr) {
                  if (typeof item === 'string') {
                    // Extract entry ID from string like "1653218439_sentinel" or "entry.1653218439"
                    const entryMatch = item.match(/(\d+)(?:_sentinel)?/) || item.match(/entry\.(\d+)/);
                    if (entryMatch && entryMatch[1]) {
                      candidateIds.push(`entry.${entryMatch[1]}`);
                    }
                  } else if (Array.isArray(item)) {
                    walkArray(item);
                  }
                }
              };
              walkArray(parsedParams);
            }
            
            // Find first entry ID that hasn't been used yet
            for (const candidate of candidateIds) {
              if (!usedEntryIds.has(candidate)) {
                fieldName = candidate;
                console.log(`[Method 3] Found unused entry ID in data-params: ${fieldName}`);
                break;
              } else {
                console.log(`[Method 3] Skipping already-used entry ID: ${candidate}`);
              }
            }
          } catch (e) {
            // If JSON parsing fails, fall back to regex on raw data-params
            console.warn(`Failed to parse data-params as JSON for question "${questionText.substring(0, 50)}...":`, e);
            const matches = dataParams.match(/(\d+)(?:_sentinel)?/g);
            if (matches) {
              for (const match of matches) {
                const entryMatch = match.match(/(\d+)/);
                if (entryMatch) {
                  const candidate = `entry.${entryMatch[1]}`;
                  if (!usedEntryIds.has(candidate)) {
                    fieldName = candidate;
                    console.log(`[Method 3 Regex Fallback] Found unused entry ID: ${fieldName}`);
                    break;
                  }
                }
              }
            }
          }
        }
      }
      
      // Method 4: Look for radio buttons or checkboxes with actual entry names
      if (!fieldName && (hasRadioElements || hasCheckboxElements)) {
        const radioCheckboxInput = $question.find('input[type="radio"][name*="entry."], input[type="checkbox"][name*="entry."]').first();
        if (radioCheckboxInput.length > 0) {
          fieldName = radioCheckboxInput.attr('name') || '';
        }
      }
      
      // Method 5: Extract from any element containing 'entry.' in attributes
      // ONLY use if not already found by previous methods, and skip already-used IDs
      if (!fieldName) {
        $question.find('*').each((i, elem) => {
          const $elem = $(elem);
          // Check all attributes for entry patterns
          const attributes = elem.attributes;
          for (let i = 0; i < attributes.length; i++) {
            const attr = attributes[i];
            if (attr.value && attr.value.includes('entry.')) {
              const match = attr.value.match(/entry\.(\d+)/);
              if (match) {
                const candidateField = `entry.${match[1]}`;
                // Skip if this entry ID is already used by another question
                if (!usedEntryIds.has(candidateField)) {
                  fieldName = candidateField;
                  console.log(`[Method 5] Found unused entry ID in attributes: ${fieldName}`);
                  return false; // Break out of each loop
                }
              }
            }
          }
        });
      }
      
      // Method 6: Enhanced HTML content analysis for entry IDs (skip already-used IDs)
      if (!fieldName) {
        const htmlContent = $question.html();
        if (htmlContent) {
          // Try multiple regex patterns to find entry IDs
          const entryPatterns = [
            /entry\.(\d+)/g,
            /(\d+)_sentinel/g,  // Modern forms use _sentinel suffix
            /entry["']:(\d+)/g,
            /entry[.,](\d+)/g,
            /entry_id["']?[:\s]+(\d+)/g
          ];
          
          for (const pattern of entryPatterns) {
            let match;
            const candidates: string[] = [];
            while ((match = pattern.exec(htmlContent)) !== null) {
              candidates.push(`entry.${match[1]}`);
            }
            
            // Find first unused candidate
            for (const candidate of candidates) {
              if (!usedEntryIds.has(candidate)) {
                fieldName = candidate;
                console.log(`[Method 6] Found unused entry ID using pattern ${pattern}: ${fieldName}`);
                break;
              }
            }
            if (fieldName) break;
          }
        }
      }
      
      // Method 7: Search parent containers for entry IDs (skip already-used IDs)
      if (!fieldName) {
        let $container = $question;
        for (let i = 0; i < 3; i++) { // Check up to 3 levels up
          const containerHtml = $container.html() || '';
          const entryMatches = containerHtml.match(/entry\.(\d+)/g) || [];
          
          // Try each match until we find an unused one
          for (const matchStr of entryMatches) {
            const idMatch = matchStr.match(/entry\.(\d+)/);
            if (idMatch) {
              const candidateField = `entry.${idMatch[1]}`;
              if (!usedEntryIds.has(candidateField)) {
                fieldName = candidateField;
                console.log(`[Method 7] Found unused entry ID in parent container level ${i}: ${fieldName}`);
                break;
              }
            }
          }
          if (fieldName) break;
          
          $container = $container.parent();
          if ($container.length === 0) break;
        }
      }
      
      // Method 8: Enhanced global entry ID extraction with deduplication
      if (!fieldName) {
        // Get all entry IDs from the entire form HTML
        const allEntryIds = new Set<string>();
        const formHtml = $.html();
        
        // Extract all entry IDs from the entire form
        const entryMatches = formHtml.match(/entry\.(\d+)/g) || [];
        entryMatches.forEach(match => {
          const idMatch = match.match(/entry\.(\d+)/);
          if (idMatch) {
            allEntryIds.add(`entry.${idMatch[1]}`);
          }
        });
        
        // Also check for _sentinel patterns
        const sentinelMatches = formHtml.match(/(\d+)_sentinel/g) || [];
        sentinelMatches.forEach(match => {
          const idMatch = match.match(/(\d+)/);
          if (idMatch) {
            allEntryIds.add(`entry.${idMatch[1]}`);
          }
        });
        
        console.log(`[Method 8] Found ${allEntryIds.size} total entry IDs in form: ${Array.from(allEntryIds).join(', ')}`);
        console.log(`[Method 8] Already used entry IDs: ${Array.from(usedEntryIds).join(', ')}`);
        
        // Find the first unused entry ID
        for (const entryId of Array.from(allEntryIds).sort()) {
          if (!usedEntryIds.has(entryId)) {
            fieldName = entryId;
            console.log(`[Method 8] Assigned unused entry ID: ${fieldName} to question: "${questionText}"`);
            break;
          }
        }
      }
      
      // Normalize field names: strip _sentinel suffix (common in modern Google Forms)
      if (fieldName && fieldName.includes('_sentinel')) {
        const normalized = fieldName.replace('_sentinel', '');
        console.log(`Normalized field name from "${fieldName}" to "${normalized}"`);
        fieldName = normalized;
      }
      
      // Strict validation: Only accept valid Google Forms entry IDs
      if (fieldName && !/^entry\.\d+$/.test(fieldName)) {
        console.warn(`Invalid field name format detected: "${fieldName}" for question: "${questionText}". Setting to empty.`);
        fieldName = '';
      }
      
      // Log the result of field name extraction
      if (fieldName) {
        console.log(`✓ Valid entry ID found: ${fieldName} for question: "${questionText}"`);
      } else {
        console.warn(`✗ No valid entry ID found for question: "${questionText}". This question will be marked as unsupported.`);
      }
      
      // Determine question type and extract options
      let questionType = 'short_answer';
      let options: any[] = [];
      
      // Enhanced universal option extraction strategy for modern Google Forms
      const extractPotentialOptions = () => {
        const potentialOptions: any[] = [];
        const seenTexts = new Set(); // Prevent duplicates
        
        console.log(`[Options Extraction] Starting extraction for question: "${questionText}"`);
        
        // Strategy 1: Look for elements with data-value attribute (most reliable)
        $question.find('[data-value]').each((i, elem) => {
          const $elem = $(elem);
          const dataValue = $elem.attr('data-value');
          const text = $elem.text().trim();
          
          if (dataValue && text && !seenTexts.has(text.toLowerCase())) {
            console.log(`[Strategy 1] Found option via data-value: "${text}" = "${dataValue}"`);
            seenTexts.add(text.toLowerCase());
            potentialOptions.push({ value: dataValue, text: text, method: 'data-value' });
          }
        });
        
        if (potentialOptions.length > 0) {
          console.log(`[Strategy 1] Success: Found ${potentialOptions.length} options via data-value`);
          return potentialOptions;
        }
        
        // Strategy 2: Look for role-based elements (radio/checkbox)
        const roleSelectors = [
          '[role="radio"]',
          '[role="checkbox"]',
          'div[role="radio"]',
          'div[role="checkbox"]',
          'span[role="radio"]',
          'span[role="checkbox"]'
        ];
        
        for (const selector of roleSelectors) {
          $question.find(selector).each((i, elem) => {
            const $elem = $(elem);
            // Get all text but prefer direct children
            let text = $elem.clone().children().remove().end().text().trim();
            if (!text || text.length === 0) {
              text = $elem.find('span').first().text().trim();
            }
            if (!text || text.length === 0) {
              text = $elem.text().trim();
            }
            
            const dataValue = $elem.attr('data-value') || $elem.find('[data-value]').attr('data-value');
            
            if (text && text.length > 0 && text.length < 150 && 
                text !== questionText &&
                !text.toLowerCase().includes('required question') &&
                !seenTexts.has(text.toLowerCase())) {
              console.log(`[Strategy 2] Found option via ${selector}: "${text}"`);
              seenTexts.add(text.toLowerCase());
              potentialOptions.push({ value: dataValue || text, text: text, method: 'role-based' });
            }
          });
          
          if (potentialOptions.length > 0) {
            console.log(`[Strategy 2] Success: Found ${potentialOptions.length} options via ${selector}`);
            break;
          }
        }
        
        if (potentialOptions.length > 0) return potentialOptions;
        
        // Strategy 3: Look for label elements (traditional forms)
        $question.find('label').each((i, elem) => {
          const $elem = $(elem);
          const text = $elem.clone().children('input, select').remove().end().text().trim();
          const input = $elem.find('input[type="radio"], input[type="checkbox"]').first();
          const value = input.attr('value') || input.attr('data-value') || text;
          
          if (text && text.length > 0 && text.length < 150 &&
              text !== questionText &&
              !seenTexts.has(text.toLowerCase())) {
            console.log(`[Strategy 3] Found option via label: "${text}"`);
            seenTexts.add(text.toLowerCase());
            potentialOptions.push({ value: value, text: text, method: 'label' });
          }
        });
        
        if (potentialOptions.length > 0) {
          console.log(`[Strategy 3] Success: Found ${potentialOptions.length} options via labels`);
          return potentialOptions;
        }
        
        // Strategy 4: Generic div/span search within question container
        // Look for divs that might contain option text
        const $children = $question.children('div, [role="radiogroup"], [role="group"]').first().children('div');
        $children.each((i, elem) => {
          const $elem = $(elem);
          // Get direct text content
          const text = $elem.clone().children().remove().end().text().trim();
          
          if (text && 
              text.length > 0 && 
              text.length < 150 && 
              text !== questionText &&
              !text.toLowerCase().includes('required') &&
              !text.toLowerCase().includes('optional') &&
              !seenTexts.has(text.toLowerCase())) {
            console.log(`[Strategy 4] Found option via generic div: "${text}"`);
            seenTexts.add(text.toLowerCase());
            potentialOptions.push({ value: text, text: text, method: 'generic-div' });
          }
        });
        
        if (potentialOptions.length > 0) {
          console.log(`[Strategy 4] Success: Found ${potentialOptions.length} options via generic divs`);
          return potentialOptions;
        }
        
        // Strategy 5: Look for common Google Forms class patterns
        const classSelectors = [
          '.freebirdFormviewerComponentsQuestionRadioLabel',
          '.freebirdFormviewerComponentsQuestionCheckboxLabel',
          '.exportLabel',
          '.freebirdFormviewerComponentsQuestionRadioChoice',
          '.freebirdFormviewerComponentsQuestionCheckboxChoice'
        ];
        
        for (const selector of classSelectors) {
          $question.find(selector).each((i, elem) => {
            const $elem = $(elem);
            const text = $elem.find('span').first().text().trim() || $elem.text().trim();
            
            if (text && text.length > 0 && text.length < 150 &&
                text !== questionText &&
                !seenTexts.has(text.toLowerCase())) {
              console.log(`[Strategy 5] Found option via class ${selector}: "${text}"`);
              seenTexts.add(text.toLowerCase());
              potentialOptions.push({ value: text, text: text, method: 'class-based' });
            }
          });
          
          if (potentialOptions.length > 0) {
            console.log(`[Strategy 5] Success: Found ${potentialOptions.length} options via ${selector}`);
            break;
          }
        }
        
        console.log(`[Options Extraction] Final result: ${potentialOptions.length} options found`);
        return potentialOptions;
      };

      // IMPORTANT: Check structural elements FIRST (checkbox, radio, dropdown) before text-pattern matching (date, time)
      // This prevents false positives from text patterns like "when", "time", "date" in question text
      
      const questionTextLower = questionText.toLowerCase();
      
      // Check for textarea (paragraph) - structural element
      if (hasTextarea) {
        questionType = 'paragraph';
      }
      // Check for dropdown - structural element
      else if (hasSelect || hasDropdownPattern) {
        questionType = 'dropdown';
        
        // Extract options from traditional select element
        if (hasSelect) {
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
        
        // Extract options from modern dropdown patterns
        if (options.length === 0 && hasDropdownPattern) {
          const dropdownOptionSelectors = [
            '[role="option"]',
            '[data-value]',
            '.freebirdFormviewerComponentsQuestionDropdownOption',
            '.quantumWizMenuPaperitemsOption',
            '[aria-selected]'
          ];
          
          for (const selector of dropdownOptionSelectors) {
            $question.find(selector).each((i, elem) => {
              const $elem = $(elem);
              const text = $elem.text().trim();
              const dataValue = $elem.attr('data-value') || $elem.attr('value');
              
              if (text && text.length > 0 && text.length < 100 && 
                  !text.includes('Required question') &&
                  !text.includes('Choose') &&
                  text !== questionText) {
                options.push({
                  value: dataValue || text,
                  text: text
                });
              }
            });
            
            if (options.length > 0) {
              console.log(`Found ${options.length} dropdown options using selector: ${selector}`);
              break;
            }
          }
        }
      }
      // Check for checkboxes (multiple selection) - Higher priority than radio to distinguish
      else if (hasCheckboxElements || hasCheckboxPattern) {
        questionType = 'checkboxes';
        console.log(`Detected checkbox question: "${questionText}" - hasCheckboxElements: ${hasCheckboxElements}, hasCheckboxPattern: ${hasCheckboxPattern}`);
        options = extractPotentialOptions();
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
          const containerSelectors = [
            '[role="checkbox"]',
            '.freebirdFormviewerComponentsQuestionCheckboxChoice',
            '[data-value]',
            'div[role="group"] > div',
            'div[role="group"] div[role="checkbox"]',
            '.quantumWizTogglePapercheckboxEl'
          ];
          
          for (const selector of containerSelectors) {
            const seenTexts = new Set();
            $question.find(selector).each((i, elem) => {
              const $elem = $(elem);
              
              // Get direct text content only, not including child elements
              const directText = $elem.clone().children().remove().end().text().trim();
              const childText = $elem.children().first().text().trim();
              const text = directText || childText;
              const dataValue = $elem.attr('data-value');
              
              if (text && 
                  text.length > 0 && 
                  text.length < 200 && 
                  !text.includes('Required question') &&
                  !seenTexts.has(text.toLowerCase())) {
                seenTexts.add(text.toLowerCase());
                options.push({
                  value: dataValue || text,
                  text: text
                });
              }
            });
            
            if (options.length > 0) {
              console.log(`Found ${options.length} checkbox options using selector: ${selector}`);
              break;
            }
          }
        }
      }
      // Check for linear scale BEFORE radio buttons - Linear scales use radiogroup but with numeric scale
      else if ($question.find('[role="radiogroup"]').length > 0) {
        // Check if this is a linear scale by looking for numeric patterns
        const radioElements = $question.find('[role="radio"], [data-value]');
        const numericValues: string[] = [];
        const textLabels: string[] = [];
        
        radioElements.each((i, elem) => {
          const $elem = $(elem);
          const dataValue = $elem.attr('data-value');
          const text = $elem.text().trim();
          const value = dataValue || text;
          
          if (/^\d+$/.test(value)) {
            numericValues.push(value);
          } else if (value && value.length > 0 && value.length < 50) {
            textLabels.push(value);
          }
        });
        
        // Enhanced label extraction for linear scales
        // Look for text elements that are not numbers and could be scale labels
        $question.find('span, div').each((i, elem) => {
          const $elem = $(elem);
          const text = $elem.text().trim();
          
          // Skip if it's a number, empty, or contains the question text
          if (!text || /^\d+$/.test(text) || text === questionText) return;
          
          // Look for scale label patterns (words like "light", "gray", "black", etc.)
          if (text.length > 1 && text.length < 30 && 
              !text.toLowerCase().includes('question') &&
              !text.toLowerCase().includes('required') &&
              !text.toLowerCase().includes('optional')) {
            
            // Only add if not already in textLabels
            if (!textLabels.some(label => label.toLowerCase() === text.toLowerCase())) {
              textLabels.push(text);
            }
          }
        });
        
        // If we still don't have labels, try extracting from all question text
        if (textLabels.length === 0) {
          const allText = $question.text();
          // Split on common delimiters and filter
          const words = allText.split(/[\s\n\r\t]+/).filter(word => {
            return word && 
                   word.length > 1 && 
                   word.length < 20 && 
                   !/^\d+$/.test(word) &&
                   !word.toLowerCase().includes('question') &&
                   !word.toLowerCase().includes('required') &&
                   word !== questionText;
          });
          
          // Take first few non-numeric words as potential labels
          words.slice(0, 5).forEach(word => {
            if (!textLabels.includes(word)) {
              textLabels.push(word);
            }
          });
        }
        
        // If we have 3+ numeric values, it's likely a linear scale
        if (numericValues.length >= 3) {
          questionType = 'linear_scale';
          console.log(`Detected linear scale with ${numericValues.length} numeric values: [${numericValues.join(', ')}] and ${textLabels.length} text labels: [${textLabels.join(', ')}]`);
          
          // Sort numeric values and create scale options
          const sortedNumbers = numericValues.map(Number).sort((a, b) => a - b);
          const minVal = sortedNumbers[0];
          const maxVal = sortedNumbers[sortedNumbers.length - 1];
          
          // Create options for each number in the range
          for (let i = minVal; i <= maxVal; i++) {
            options.push({
              value: i.toString(),
              text: i.toString()
            });
          }
          
          // Store scale labels if available (first and last text labels)
          if (textLabels.length >= 2) {
            // Sort text labels to get start and end labels
            const startLabel = textLabels[0];
            const endLabel = textLabels[textLabels.length - 1];
            options.push({
              value: 'scale_labels',
              text: `${startLabel} ... ${endLabel}`
            });
            console.log(`Added scale labels: "${startLabel}" to "${endLabel}"`);
          } else if (textLabels.length === 1) {
            // If only one label, still try to use it
            options.push({
              value: 'scale_labels', 
              text: `${textLabels[0]} ... ${textLabels[0]}`
            });
          }
        }
        // Otherwise, treat as regular multiple choice radio buttons
        else {
          questionType = 'multiple_choice';
          options = extractPotentialOptions();
        
        if (options.length === 0) {
          // Direct extraction from role="radio" elements with better text handling
          $question.find('[role="radio"]').each((i, radio) => {
            const $radio = $(radio);
            const dataValue = $radio.attr('data-value');
            
            // Get direct text content only, not including child elements
            const directText = $radio.clone().children().remove().end().text().trim();
            const childText = $radio.children().first().text().trim();
            const text = directText || childText;
            
            console.log(`Radio option ${i}: dataValue="${dataValue}", directText="${directText}", childText="${childText}", text="${text}"`);
            
            if ((dataValue || text) && text.length < 100) {
              options.push({
                value: dataValue || text,
                text: text || dataValue
              });
            }
          });
        }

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
        
        // Fallback: look for any text content in radio choice containers with better text extraction
        if (options.length === 0) {
          const seenTexts = new Set(); // Prevent duplicates
          const containerSelectors = [
            '[role="radio"]',
            '.freebirdFormviewerComponentsQuestionRadioChoice',
            '[data-value]',
            'div[role="radiogroup"] > div',
            'div[role="radiogroup"] div[role="radio"]',
            '.quantumWizTogglePaperradioEl'
          ];
          
          for (const selector of containerSelectors) {
            $question.find(selector).each((i, elem) => {
              const $elem = $(elem);
              
              // Get direct text content only, not including child elements
              const directText = $elem.clone().children().remove().end().text().trim();
              const childText = $elem.children().first().text().trim();
              const text = directText || childText;
              const dataValue = $elem.attr('data-value');
              
              if (text && 
                  text.length > 0 && 
                  text.length < 200 && 
                  !text.includes('Required question') &&
                  !seenTexts.has(text.toLowerCase())) {
                seenTexts.add(text.toLowerCase());
                options.push({
                  value: dataValue || text,
                  text: text
                });
              }
            });
            
            if (options.length > 0) {
              console.log(`Found ${options.length} radio options using selector: ${selector}`);
              break;
            }
          }
        }
        }
      }

      // Check for date/time inputs - AFTER structural elements to avoid false positives from text patterns
      // Enhanced time detection: look for HTML elements AND text patterns that indicate time questions
      else if (hasTimeInput || 
               $question.find('[type="time"], [aria-label*="Time"], .quantumWizTextinputTimePaperinputInput').length > 0 ||
               // Check for common time-related text patterns in question text
               /\b(time\s+of\s+day|what\s+time|enter\s+time|select\s+time|time\s*:?\s*$)/i.test(questionText) ||
               // Check for time format hints in the question or description
               /\b(hh:mm|h:mm|24.?hour|12.?hour|am\/pm|a\.m\.|p\.m\.)/i.test($question.text()) ||
               // Check for time-related input placeholders or labels
               $question.find('input[placeholder*="time" i], input[placeholder*="hh:mm" i], input[placeholder*="h:mm" i]').length > 0 ||
               // Check for Google Forms specific time input classes
               $question.find('.quantumWizTextinputPapertextareaInput[aria-label*="time" i]').length > 0) {
        questionType = 'time';
        console.log(`Detected time question: "${questionText}" - found time input element or text pattern`);
      }
      else if (hasDateInput || $question.find('[type="date"], [aria-label*="Date"], .quantumWizTextinputDatePaperinputInput').length > 0) {
        questionType = 'date';
        console.log(`Detected date question: "${questionText}" - found date input element`);
      }
      // Check for file upload
      else if (hasFileInput || $question.find('[type="file"]').length > 0) {
        questionType = 'file_upload';
      }

      // Check for rating scale (star rating)
      else if ($question.find('[role="radiogroup"]').length > 0 && 
               ($question.text().toLowerCase().includes('rate') || 
                $question.find('[aria-label*="star"], .quantumWizRatingPaper').length > 0)) {
        questionType = 'rating';
        // Extract rating options (usually 1-5 or 1-10)
        const ratingElements = $question.find('[role="radio"], [data-value]');
        ratingElements.each((i, element) => {
          const value = $(element).attr('data-value') || $(element).text().trim();
          if (/^\d+$/.test(value)) {
            options.push({
              value: value,
              text: value
            });
          }
        });
      }
      // Check for multiple choice grid
      else if ($question.find('.freebirdFormviewerComponentsQuestionGridRowHeader').length > 0 && hasRadioElements) {
        questionType = 'multiple_choice_grid';
        // Extract row headers and column options for grid layout
        const rows = $question.find('.freebirdFormviewerComponentsQuestionGridRowHeader').map((i, el) => $(el).text().trim()).get();
        const cols = $question.find('.freebirdFormviewerComponentsQuestionGridColumnHeader').map((i, el) => $(el).text().trim()).get();
        // Create options array with grid metadata (temporary solution)
        options = [
          { value: 'grid_data', text: `Grid: ${rows.length} rows x ${cols.length} columns` }
        ];
      }
      // Check for checkbox grid
      else if ($question.find('.freebirdFormviewerComponentsQuestionGridRowHeader').length > 0 && hasCheckboxElements) {
        questionType = 'checkbox_grid';
        // Extract row headers and column options for grid layout
        const rows = $question.find('.freebirdFormviewerComponentsQuestionGridRowHeader').map((i, el) => $(el).text().trim()).get();
        const cols = $question.find('.freebirdFormviewerComponentsQuestionGridColumnHeader').map((i, el) => $(el).text().trim()).get();
        // Create options array with grid metadata (temporary solution)
        options = [
          { value: 'grid_data', text: `Grid: ${rows.length} rows x ${cols.length} columns` }
        ];
      }
      // Fallback: if no specific type detected but we have potential options, make educated guess
      else {
        const potentialOptions = extractPotentialOptions();
        if (potentialOptions.length > 0) {
          // Check if this looks like a dropdown by examining the container structure
          const hasDropdownIndicators = $question.find('.freebirdFormviewerComponentsQuestionDropdown, [aria-expanded], .quantumWizMenuPaperitemsPaper').length > 0;
          const containsChooseText = potentialOptions.some(opt => opt.text.toLowerCase().includes('choose'));
          
          if (hasDropdownIndicators || containsChooseText) {
            questionType = 'dropdown';
            options = potentialOptions.filter(opt => !opt.text.toLowerCase().includes('choose'));
            console.log(`Fallback: Detected dropdown with ${options.length} options`);
          }
          // If we found options but no clear type indicators, default to multiple choice
          else if (potentialOptions.length >= 2 && potentialOptions.length <= 10) {
            questionType = 'multiple_choice';
            options = potentialOptions;
            console.log(`Fallback: Detected multiple choice with ${options.length} options`);
          }
        }
      }
      
      // If no valid field name found, question is unsupported - do not generate synthetic IDs
      if (!fieldName) {
        console.warn(`🚫 Question "${questionText}" has no valid entry ID and will be marked as unsupported.`);
        console.warn(`   This question cannot accept responses but will be displayed for informational purposes.`);
        // Keep fieldName as null - do not generate synthetic entry IDs
      } else {
        // Mark this entry ID as used to prevent other questions from using it
        usedEntryIds.add(fieldName);
        console.log(`✓ Assigned unique entry ID: ${fieldName} to question: "${questionText.substring(0, 50)}..."`);
      }
      
      // Fallback: If checkbox/radio/dropdown has no options, convert to short_answer so form still works
      if ((questionType === 'checkboxes' || questionType === 'multiple_choice' || questionType === 'dropdown') && options.length === 0 && fieldName) {
        console.warn(`⚠️ ${questionType} question "${questionText}" has no options. Converting to short_answer as fallback.`);
        questionType = 'short_answer';
      }
      
      const questionId = `question_${questionOrder}`;
      
      // Use the section ID determined by DOM position analysis
      const sectionId = currentSectionId || 'section_0';
      
      console.log(`Question "${questionText}" assigned to section: ${sectionId}`);
      
      const question = {
        id: questionId,
        text: questionText,
        description: questionDescription || undefined,
        type: questionType,
        required: isRequired,
        options: options.length > 0 ? options : undefined,
        fieldName,
        order: questionOrder++,
        sectionId // Ensure sectionId is included in the question object
      };
      
      questions.push(question);
      
      // Add question ID to the appropriate section (ensure we always have at least one section)
      if (sections.length === 0) {
        sections.push({
          id: 'section_0',
          title: undefined,
          description: undefined,
          order: 0,
          questionIds: []
        });
      }
      
      const section = sections.find(s => s.id === sectionId);
      if (section) {
        section.questionIds.push(questionId);
        console.log(`Added question "${questionText}" to section "${section.title || section.id}"`);
      } else {
        console.warn(`Could not find section ${sectionId} for question ${questionText}`);
        // Fallback: add to first section
        sections[0].questionIds.push(questionId);
      }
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
      optionsCount: q.options?.length || 0,
      options: q.options?.slice(0, 3).map((opt: any) => opt.text) // Show first 3 options for debugging
    })));

    const parsedData = {
      title,
      description: description || undefined,
      actionUrl: actionUrl!,
      totalQuestions: questions.length,
      sections: sections.length > 1 ? sections : undefined, // Only include sections if there are multiple
      requiresLogin: false, // We already checked and threw error if login required
      questions
    };

    // Cache the parsed data
    try {
      setCachedForm(url, {
        title,
        description: description || "",
        questions,
        sections: sections.length > 1 ? sections : [],
        actionUrl: actionUrl!,
        formId: normalizedUrl, // Use normalized URL as temporary formId for caching
        totalQuestions: questions.length,
        hiddenParams
      });
    } catch (cacheError) {
      console.warn('Failed to cache form data:', cacheError);
      // Don't throw - caching failure shouldn't break form parsing
    }

    return parsedData;
  } catch (error) {
    console.error('Error parsing Google Form:', error);
    throw new Error('Failed to parse Google Form. Please check the URL and try again.');
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Use Supabase auth instead of Replit
  const { setupAuth, supabaseAuthMiddleware } = await import('./supabaseAuth');
  
  await setupAuth(app);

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
      const { url } = parseFormRequestSchema.parse(req.body);
      
      // Validate that it's a Google Forms URL (allow both docs.google.com/forms and forms.gle)
      if (!url.includes('docs.google.com/forms') && !url.includes('forms.gle')) {
        return res.status(400).json({ 
          message: 'Invalid URL. Please provide a valid Google Forms URL (docs.google.com/forms or forms.gle).' 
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
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: 'Invalid request data' });
      }
      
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
        finalForm.introPage = introPage;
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
      
      // Store response in our system
      await storage.createResponse({
        formId,
        answers
      });
      
      // Get questions to properly map field names
      const questions = await storage.getQuestionsByFormId(formId);
      
      // Submit to Google Forms
      const formData = buildSubmissionFormData(answers, questions);
      
      console.log('=== GOOGLE FORMS SUBMISSION DEBUG ===');
      console.log('Form action URL:', form.actionUrl);
      console.log('Answers received:', JSON.stringify(answers, null, 2));
      console.log('Questions mapping:');
      questions.forEach(q => {
        console.log(`  - "${q.text}": ${q.fieldName} (${q.type})`);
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
      
      console.log('Submitting to Google Forms:', form.actionUrl);
      console.log('Form data being submitted:', Object.fromEntries(formData.entries()));
      
      // Security: Validate actionUrl before submission
      let submitUrl;
      try {
        submitUrl = new URL(form.actionUrl);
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
      const response = await fetch(form.actionUrl, {
        method: 'POST',
        body: formData,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
          'Accept-Encoding': 'gzip, deflate, br',
          'Origin': 'https://docs.google.com',
          'Referer': form.actionUrl.replace('/formResponse', '/viewform'),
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

      await storage.createResponse({ formId: validatedFormId, answers: validatedAnswers });

      const questions = await storage.getQuestionsByFormId(validatedFormId);

      const formData = buildSubmissionFormData(validatedAnswers, questions);
      console.log('=== GOOGLE FORMS SUBMISSION DEBUG (compat route) ===');
      console.log('Form action URL:', form.actionUrl);
      console.log('Answers received:', JSON.stringify(validatedAnswers, null, 2));
      console.log('Questions mapping:');
      questions.forEach(q => {
        console.log(`  - "${q.text}": ${q.fieldName} (${q.type})`);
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

      console.log('Submitting to Google Forms:', form.actionUrl);
      console.log('Form data being submitted:', Object.fromEntries(formData.entries()));

      let submitUrl;
      try {
        submitUrl = new URL(form.actionUrl);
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

      const response = await fetch(form.actionUrl, {
        method: 'POST',
        body: formData,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
          'Accept-Encoding': 'gzip, deflate, br',
          'Origin': 'https://docs.google.com',
          'Referer': form.actionUrl.replace('/formResponse', '/viewform'),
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
