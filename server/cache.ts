import type { ParsedForm } from './form-parser';

export interface CacheEntry {
  data: ParsedForm;
  timestamp: number;
  expiresAt: number;
}

/**
 * Simple in-memory cache for parsed form data
 */
export class FormCache {
  private cache = new Map<string, CacheEntry>();
  private readonly DEFAULT_TTL = 60 * 60 * 1000; // 1 hour in milliseconds

  /**
   * Get cached form data
   */
  get(key: string): ParsedForm | null {
    const entry = this.cache.get(key);

    if (!entry) {
      return null;
    }

    // Check if expired
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }

    return entry.data;
  }

  /**
   * Set cached form data
   */
  set(key: string, data: ParsedForm, ttl: number = this.DEFAULT_TTL): void {
    const entry: CacheEntry = {
      data,
      timestamp: Date.now(),
      expiresAt: Date.now() + ttl
    };

    this.cache.set(key, entry);
  }

  /**
   * Delete cached entry
   */
  delete(key: string): boolean {
    return this.cache.delete(key);
  }

  /**
   * Clear all cached entries
   */
  clear(): void {
    this.cache.clear();
  }

  /**
   * Clean up expired entries
   */
  cleanup(): void {
    const now = Date.now();
    this.cache.forEach((entry, key) => {
      if (now > entry.expiresAt) {
        this.cache.delete(key);
      }
    });
  }

  /**
   * Get cache statistics
   */
  getStats(): { size: number; entries: Array<{ key: string; timestamp: number; expiresAt: number }> } {
    const entries: Array<{ key: string; timestamp: number; expiresAt: number }> = [];

    this.cache.forEach((entry, key) => {
      entries.push({
        key,
        timestamp: entry.timestamp,
        expiresAt: entry.expiresAt,
      });
    });

    return {
      size: this.cache.size,
      entries
    };
  }
}

// Global cache instance
export const formCache = new FormCache();
// Cleanup interval removed for Cloudflare Workers compatibility. 
// Cache relies on lazy expiration in get() and worker recycling.