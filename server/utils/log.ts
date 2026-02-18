import { log } from '../vite.js';

/**
 * Debug logging gated by DEBUG_FORM_SUBMIT env var.
 * Uses the standardized log() for consistent formatting.
 */
export function debugLog(message: string, source: string = 'debug') {
  try {
    const enabled = process.env.DEBUG_FORM_SUBMIT === 'true' || process.env.DEBUG_FORM_SUBMIT === '1';
    if (enabled) {
      log(message, source);
    }
  } catch {
    // swallow logging errors
  }
}