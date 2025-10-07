import { LRUCache } from 'lru-cache';

// Cache for parsed Google Forms data
interface FormCacheEntry {
  title: string;
  description: string;
  questions: any[];
  sections: any[];
  actionUrl: string;
  formId: string;
  totalQuestions: number;
  cachedAt: number;
  // Hidden params extracted from viewform (e.g., fbzx, fvv, pageHistory, draftResponse)
  hiddenParams?: Record<string, string>;
}

// Cache configuration
const CACHE_TTL = 1000 * 60 * 30; // 30 minutes
const CACHE_MAX_SIZE = 1000; // Maximum 1000 cached forms

// Create LRU cache instance
export const formCache = new LRUCache<string, FormCacheEntry>({
  max: CACHE_MAX_SIZE,
  ttl: CACHE_TTL,
  allowStale: false,
  updateAgeOnGet: true, // Refresh TTL when accessed
});

/**
 * Get cached form data by URL
 */
export function getCachedForm(url: string): FormCacheEntry | null {
  const normalizedUrl = normalizeFormUrl(url);
  const cached = formCache.get(normalizedUrl);
  
  if (cached) {
    console.log(`Cache HIT for form: ${normalizedUrl}`);
    return cached;
  }
  
  console.log(`Cache MISS for form: ${normalizedUrl}`);
  return null;
}

/**
 * Cache parsed form data
 */
export function setCachedForm(url: string, data: Omit<FormCacheEntry, 'cachedAt'>): void {
  const normalizedUrl = normalizeFormUrl(url);
  const entry: FormCacheEntry = {
    ...data,
    cachedAt: Date.now()
  };
  
  formCache.set(normalizedUrl, entry);
  console.log(`Cached form data for: ${normalizedUrl}`);
}

// Simple cache for submission tokens per created formId
const submissionTokenCache = new Map<string, Record<string, string>>();

export function setSubmissionTokens(formId: string, params: Record<string, string> | undefined): void {
  if (!formId) return;
  if (params && Object.keys(params).length > 0) {
    submissionTokenCache.set(formId, params);
    console.log(`Stored submission tokens for formId: ${formId}`);
  } else {
    console.log(`No submission tokens provided for formId: ${formId}`);
  }
}

export function getSubmissionTokens(formId: string): Record<string, string> | undefined {
  return submissionTokenCache.get(formId);
}

/**
 * Clear cache for a specific form URL
 */
export function clearCachedForm(url: string): void {
  const normalizedUrl = normalizeFormUrl(url);
  formCache.delete(normalizedUrl);
  console.log(`Cleared cache for: ${normalizedUrl}`);
}

/**
 * Clear all cached forms
 */
export function clearAllCache(): void {
  formCache.clear();
  console.log('Cleared all form cache');
}

/**
 * Get cache statistics
 */
export function getCacheStats() {
  return {
    size: formCache.size,
    maxSize: CACHE_MAX_SIZE,
    ttl: CACHE_TTL,
    hitRate: formCache.calculatedSize / (formCache.calculatedSize + formCache.size)
  };
}

/**
 * Normalize Google Forms URL for consistent caching
 */
function normalizeFormUrl(url: string): string {
  try {
    const parsedUrl = new URL(url);
    
    // For forms.gle URLs, keep as-is since they redirect
    if (parsedUrl.hostname === 'forms.gle') {
      return url.split('?')[0]; // Remove query params
    }
    
    // For docs.google.com URLs, normalize to viewform
    if (parsedUrl.hostname === 'docs.google.com') {
      let normalized = url.replace(/\/(edit|preview).*$/, '/viewform');
      if (!normalized.includes('/viewform') && !normalized.includes('/formResponse')) {
        normalized = normalized.replace(/\/$/, '') + '/viewform';
      }
      return normalized.split('?')[0]; // Remove query params
    }
    
    return url.split('?')[0]; // Default: remove query params
  } catch {
    return url;
  }
}