// Simple, privacy-focused analytics system
interface AnalyticsEvent {
  event: string;
  timestamp: number;
  page?: string;
  properties?: Record<string, any>;
}

class AnalyticsService {
  private isEnabled: boolean = false;
  private queue: AnalyticsEvent[] = [];
  private sessionId: string;

  constructor() {
    this.sessionId = this.generateSessionId();
    this.initializeFromConsent();
  }

  private generateSessionId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private initializeFromConsent(): void {
    try {
      const consent = localStorage.getItem('formflow-cookie-consent');
      if (consent) {
        const preferences = JSON.parse(consent);
        this.isEnabled = preferences.analytics === true;
      }
    } catch (error) {
      console.warn('Failed to read analytics consent:', error);
      this.isEnabled = false;
    }
  }

  public setEnabled(enabled: boolean): void {
    this.isEnabled = enabled;
    if (!enabled) {
      // Clear queued events if analytics is disabled
      this.queue = [];
    }
  }

  public track(event: string, properties?: Record<string, any>): void {
    if (!this.isEnabled) {
      return;
    }

    const analyticsEvent: AnalyticsEvent = {
      event,
      timestamp: Date.now(),
      page: window.location.pathname,
      properties: this.sanitizeProperties(properties)
    };

    // Support for granular funnel tracking keys
    // If the event is 'view_question', we extract step info
    const enrichedProperties = { ...analyticsEvent.properties };
    let formId = enrichedProperties.formId;
    let stepIndex = enrichedProperties.stepIndex;
    let questionId = enrichedProperties.questionId;

    // Send immediately via fetch for reliability in this demo context
    // (Batched beacon is great but can be tricky to debug)
    fetch('/api/analytics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event,
        data: enrichedProperties,
        formId,
        sessionId: this.sessionId,
        stepIndex,
        questionId
      })
    }).catch(console.error);

    this.queue.push(analyticsEvent);

    // Send events in batches to avoid overwhelming the server
    if (this.queue.length >= 5) {
      this.flush();
    }
  }

  private sanitizeProperties(properties?: Record<string, any>): Record<string, any> | undefined {
    if (!properties) return undefined;

    // Remove any potentially sensitive data
    const sanitized: Record<string, any> = {};

    Object.entries(properties).forEach(([key, value]) => {
      // Only allow basic data types and specific keys
      if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
        // Exclude potentially sensitive keys
        const sensitiveKeys = ['email', 'password', 'token', 'auth', 'key', 'secret'];
        if (!sensitiveKeys.some(sensitive => key.toLowerCase().includes(sensitive))) {
          sanitized[key] = value;
        }
      }
    });

    return Object.keys(sanitized).length > 0 ? sanitized : undefined;
  }

  public flush(): void {
    if (!this.isEnabled || this.queue.length === 0) {
      return;
    }

    const eventsToSend = [...this.queue];

    // Try sendBeacon for reliability on page unload/visibility changes
    try {
      const payload = JSON.stringify({ sessionId: this.sessionId, events: eventsToSend });
      const beaconSent = typeof navigator !== 'undefined' && 'sendBeacon' in navigator
        ? navigator.sendBeacon('/api/analytics', new Blob([payload], { type: 'application/json' }))
        : false;

      if (!beaconSent) {
        // Fallback to fetch
        this.sendEvents(eventsToSend)
          .catch(error => {
            console.warn('Analytics tracking failed:', error);
          });
      }
    } catch (error) {
      // Fallback path
      this.sendEvents(eventsToSend)
        .catch(err => {
          console.warn('Analytics tracking failed:', err);
        });
    }

    this.queue = [];
  }

  private async sendEvents(events: AnalyticsEvent[]): Promise<void> {
    try {
      const response = await fetch('/api/analytics', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          sessionId: this.sessionId,
          events
        })
      });

      if (!response.ok) {
        throw new Error(`Analytics request failed: ${response.status}`);
      }
    } catch (error) {
      // Fail silently for analytics - don't impact user experience
      console.warn('Failed to send analytics events:', error);
    }
  }

  // Page tracking
  public trackPageView(page?: string): void {
    const path = page || window.location.pathname;
    if (/^\/(form|f|guest)\//.test(path)) {
      return;
    }
    this.track('page_view', {
      page: path,
      referrer: document.referrer || undefined
    });
  }

  // Form tracking
  public trackFormParsed(success: boolean, error?: string): void {
    this.track('form_parsed', {
      success,
      error_type: error ? 'parse_error' : undefined
    });
  }

  public trackFormCustomized(formId: string, theme: string): void {
    this.track('form_customized', {
      formId,
      theme
    });
  }

  public trackFormShared(formId: string): void {
    this.track('form_shared', { formId });
  }

  public trackFormSubmitted(formId: string): void {
    this.track('submit', { formId });
  }

  public trackFormView(formId: string, page?: string): void {
    const path = page || window.location.pathname;
    this.track('page_view', {
      formId,
      page: path,
      referrer: document.referrer || undefined
    });
  }

  // User interaction tracking
  public trackFeatureUsage(feature: string): void {
    this.track('feature_used', {
      feature
    });
  }
}

// Create singleton instance
export const analytics = new AnalyticsService();

// Hook for React components to track page views
export function usePageTracking() {
  const trackPage = (page?: string) => {
    analytics.trackPageView(page);
  };

  return { trackPage };
}

// Initialize page tracking on route changes
if (typeof window !== 'undefined') {
  // Track initial page load
  analytics.trackPageView();

  // Flush any pending events on visibility change and before unload
  const visibilityHandler = () => {
    if (document.visibilityState === 'hidden') {
      analytics.flush();
    }
  };
  document.addEventListener('visibilitychange', visibilityHandler);
  window.addEventListener('pagehide', () => analytics.flush());
  window.addEventListener('beforeunload', () => analytics.flush());

  // Listen for consent changes
  window.addEventListener('storage', (e) => {
    if (e.key === 'formflow-cookie-consent' && e.newValue) {
      try {
        const preferences = JSON.parse(e.newValue);
        analytics.setEnabled(preferences.analytics === true);
      } catch (error) {
        console.warn('Failed to parse analytics consent:', error);
      }
    }
  });
}
