import { useRef, useEffect, useCallback } from 'react';

/**
 * Privacy-safe form analytics hook.
 * Fires events unconditionally (no cookie consent needed) because
 * we only track anonymous session-based funnel data — no PII.
 *
 * Events: page_view, view_question, submit, drop_off
 */

function generateSessionId(): string {
    return `s_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function useFormAnalytics(formId: string | undefined) {
    const sessionIdRef = useRef<string>(generateSessionId());
    const submittedRef = useRef(false);
    const lastTrackedStepRef = useRef<number>(-1);

    const sendEvent = useCallback((
        eventType: string,
        stepIndex?: number,
        questionId?: string,
        metadata?: Record<string, any>
    ) => {
        if (!formId) return;

        const payload = {
            formId,
            sessionId: sessionIdRef.current,
            event: eventType,
            data: {
                formId,
                sessionId: sessionIdRef.current,
                stepIndex,
                questionId,
                deviceType: /Mobi|Android/i.test(navigator.userAgent) ? 'mobile' : 'desktop',
                ...metadata,
            }
        };

        // Use sendBeacon for reliability (works on page unload)
        if (eventType === 'drop_off' && navigator.sendBeacon) {
            navigator.sendBeacon(
                '/api/analytics',
                new Blob([JSON.stringify(payload)], { type: 'application/json' })
            );
            return;
        }

        // Normal fetch for other events
        fetch('/api/analytics', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        }).catch(() => {
            // Fail silently — analytics should never break the form
        });
    }, [formId]);

    // Track page view on mount
    useEffect(() => {
        if (formId) {
            sendEvent('page_view');
        }
    }, [formId, sendEvent]);

    // Track drop-off on page unload (only if not submitted)
    useEffect(() => {
        const handleUnload = () => {
            if (!submittedRef.current && formId) {
                sendEvent('drop_off', lastTrackedStepRef.current);
            }
        };

        window.addEventListener('pagehide', handleUnload);
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') handleUnload();
        });

        return () => {
            window.removeEventListener('pagehide', handleUnload);
        };
    }, [formId, sendEvent]);

    const trackQuestionView = useCallback((stepIndex: number, questionId?: string) => {
        if (stepIndex !== lastTrackedStepRef.current) {
            lastTrackedStepRef.current = stepIndex;
            sendEvent('view_question', stepIndex, questionId);
        }
    }, [sendEvent]);

    const trackSubmit = useCallback(() => {
        submittedRef.current = true;
        sendEvent('submit', lastTrackedStepRef.current);
    }, [sendEvent]);

    return { trackQuestionView, trackSubmit };
}
