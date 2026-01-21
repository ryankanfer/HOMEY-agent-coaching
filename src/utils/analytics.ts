// Analytics utility - track events for product insights
// Replace with actual analytics service (Mixpanel, Amplitude, etc.)

export type AnalyticsEvent =
  | { event: 'page_view'; page: string }
  | { event: 'onboarding_started' }
  | { event: 'onboarding_completed' }
  | { event: 'onboarding_skipped'; step: number }
  | { event: 'scenario_selected'; scenario: string }
  | { event: 'calibration_started'; mode: 'sitting' | 'standing' }
  | { event: 'calibration_completed'; mode: 'sitting' | 'standing' }
  | { event: 'session_started'; scenario: string; duration: number }
  | { event: 'session_ended'; scenario: string; duration: number; avgScore: number }
  | { event: 'lead_captured'; score: number }
  | { event: 'share_opened' }
  | { event: 'sound_toggled'; enabled: boolean }
  | { event: 'error'; message: string };

// In-memory event queue for batching
const eventQueue: (AnalyticsEvent & { timestamp: number })[] = [];

export function trackEvent(eventData: AnalyticsEvent): void {
  const event = {
    ...eventData,
    timestamp: Date.now(),
  };

  // Log to console in development
  if (import.meta.env.DEV) {
    console.log('📊 Analytics:', event);
  }

  // Add to queue
  eventQueue.push(event);

  // In production, send to analytics service
  // Example with fetch:
  // if (import.meta.env.PROD) {
  //   fetch('/api/analytics', {
  //     method: 'POST',
  //     headers: { 'Content-Type': 'application/json' },
  //     body: JSON.stringify(event),
  //   }).catch(console.error);
  // }
}

// Get session stats for debugging
export function getSessionStats() {
  return {
    totalEvents: eventQueue.length,
    events: eventQueue,
    sessionDuration: eventQueue.length > 0
      ? Date.now() - eventQueue[0].timestamp
      : 0,
  };
}

// Flush events (call before page unload if using batching)
export function flushEvents(): void {
  if (eventQueue.length === 0) return;

  // In production, send all queued events
  // if (import.meta.env.PROD) {
  //   navigator.sendBeacon('/api/analytics/batch', JSON.stringify(eventQueue));
  // }

  // Clear queue
  eventQueue.length = 0;
}

// Auto-flush on page unload
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', flushEvents);
}
