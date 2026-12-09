import { useEffect, useState } from "react";
import { analyticsConsent, CONSENT_EVENT, setAnalyticsConsent } from "@/lib/analyticsConsent";

/** The visitor's switch for Google Analytics, which is on until they turn it off. */
const AnalyticsOptOut = () => {
  const [allowed, setAllowed] = useState(analyticsConsent);
  useEffect(() => {
    const update = () => setAllowed(analyticsConsent());
    window.addEventListener(CONSENT_EVENT, update);
    return () => window.removeEventListener(CONSENT_EVENT, update);
  }, []);
  return (
    <label className="mt-3 flex items-center gap-3 text-sm text-muted-foreground">
      <input type="checkbox" checked={allowed} onChange={(e) => setAnalyticsConsent(e.target.checked)} />
      Allow Google Analytics on this browser
    </label>
  );
};

export default AnalyticsOptOut;
