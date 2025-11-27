// Shared helpers for Google Forms entry field names

/**
 * Validate field name format
 */
export function isValidEntryFieldName(fieldName: string): boolean {
  if (!fieldName || typeof fieldName !== 'string') {
    return false;
  }

  // Remove common suffixes for time fields
  const cleanFieldName = fieldName.replace(/_(hour|minute|ampm|sentinel)$/i, '');
  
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
    .replace(/_(hour|minute|ampm|sentinel)$/i, '')
    .trim();
  
  // IMPORTANT: Do not strip generic numeric or structured suffixes.
  // Grid and complex inputs often use tokens like _row_0, _col_2, _option_3.
  // We only normalize known time/sentinel variants above and keep the rest intact.
  
  return normalized;
}