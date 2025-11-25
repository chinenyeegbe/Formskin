import { z } from "zod";
import type { Question } from "@shared/schema";

// Validate Google Forms entry field names like "entry.123456"
export function isValidEntryFieldName(name: string): boolean {
  return /^entry\.\d+(?:_(?:year|month|day|hour|minute|ampm))?$/.test(name);
}

// Normalize free-form field names into proper Google entry names (safe fallback)
export function normalizeEntryFieldName(name: string): string {
  if (!name) return "";
  let normalized = name;
  if (normalized.includes("_sentinel")) {
    normalized = normalized.replace("_sentinel", "");
  }
  // Drop trailing numeric variant like entry.12345_1
  normalized = normalized.replace(/^entry\.(\d+)_\d+$/, "entry.$1");
  if (isValidEntryFieldName(normalized)) return normalized;
  const digits = normalized.match(/\d+/)?.[0];
  return digits ? `entry.${digits}` : normalized;
}

// Normalize and validate Google Form URLs
// Supports: docs.google.com/forms/.../viewform and forms.gle short links (pass-through)
// Normalize a Google Forms URL to the canonical viewform URL (for parsing)
export function normalizeToViewformUrl(rawUrl: string): string {
  const url = rawUrl.trim();
  try {
    const parsed = new URL(url);
    if (parsed.hostname === 'forms.gle') {
      return url; // allow redirect; parser uses fetch follow
    }
    if (parsed.hostname === 'docs.google.com') {
      let normalized = url.replace(/\/(edit|preview).*$/, '/viewform');
      if (!normalized.includes('/viewform') && !normalized.includes('/formResponse')) {
        normalized = normalized.replace(/\/$/, '') + '/viewform';
      }
      return normalized;
    }
  } catch {
    // ignore
  }
  return url;
}

// Normalize a Google Forms URL to the canonical formResponse URL (for submitting)
export function normalizeToFormResponseUrl(rawUrl: string): string {
  const url = rawUrl.trim();
  // Accept already valid submit URLs
  if (url.includes('/formResponse')) return url;
  const viewMatch = url.match(
    /^https:\/\/docs\.google\.com\/forms\/d\/e\/([A-Za-z0-9_-]+)\/viewform(\?.*)?$/
  );
  if (viewMatch) {
    const query = viewMatch[2] || '';
    return `https://docs.google.com/forms/d/e/${viewMatch[1]}/formResponse${query}`;
  }
  return url;
}

// Build FormData for Google Form submission from answers + question metadata
export function buildSubmissionFormData(
  answers: Record<string, string | string[]>,
  questions: Question[]
): URLSearchParams {
  const formData = new URLSearchParams();

  const byField: Record<string, Question> = {};
  for (const q of questions) {
    const fieldName = q.field_name || q.fieldName;
    if (fieldName) {
      byField[fieldName] = q;
    }
  }

  for (const [key, value] of Object.entries(answers)) {
    const fieldName = normalizeEntryFieldName(key);
    const question = byField[fieldName];

    if (!isValidEntryFieldName(fieldName)) {
      continue;
    }

    if (Array.isArray(value)) {
      for (const v of value) {
        const trimmed = (v ?? "").toString().trim();
        if (trimmed) formData.append(fieldName, trimmed);
      }
    } else {
      const trimmed = (value ?? "").toString().trim();
      if (trimmed) formData.append(fieldName, trimmed);
    }
  }

  return formData;
}

// Basic schema for parse endpoint input (utility export for reuse)
export const parseFormRequestSchema = z.object({ url: z.string().url() });