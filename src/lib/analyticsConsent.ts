const KEY = 'mrcap-analytics-consent';
export const CONSENT_EVENT = 'mrcap-analytics-consent-changed';
/** Analytics is on unless the visitor turned it off (the opt-out box on /legends, see /privacy). */
export function analyticsConsent(): boolean {
  try { return localStorage.getItem(KEY) !== 'denied'; } catch { return true; }
}
export function setAnalyticsConsent(allowed: boolean): void {
  try { localStorage.setItem(KEY, allowed ? 'granted' : 'denied'); } catch { /* no persistent storage */ }
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT));
}
