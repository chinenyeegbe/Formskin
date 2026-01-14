/**
 * Standardized logging function.
 */
export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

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