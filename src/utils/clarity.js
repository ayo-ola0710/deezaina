import Clarity from "@microsoft/clarity";

/**
 * Safely fires a Microsoft Clarity custom event in production browser sessions.
 */
export const trackEvent = (eventName) => {
  if (import.meta.env.PROD && typeof window !== "undefined") {
    try {
      Clarity.event(eventName);
    } catch {
      // Ignore tracking errors if Clarity is blocked by an ad-blocker
    }
  }
};
