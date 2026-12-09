import { afterEach, describe, expect, it, vi } from "vitest";
import { analyticsConsent } from "./analyticsConsent";
import { campaignQuery } from "@/components/GoogleAnalytics";

const store = (value: string | null) => vi.stubGlobal("localStorage", { getItem: () => value, setItem: () => undefined });

describe("analytics", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is on unless the visitor opted out", () => {
    store(null);
    expect(analyticsConsent()).toBe(true);
    store("granted");
    expect(analyticsConsent()).toBe(true);
    store("denied");
    expect(analyticsConsent()).toBe(false);
  });

  it("keeps only the utm campaign tags of a query string", () => {
    expect(campaignQuery("?utm_source=tiktok&utm_medium=social&email=a%40b.com&utm_campaign=day-1")).toBe("?utm_source=tiktok&utm_medium=social&utm_campaign=day-1");
    expect(campaignQuery("?email=a%40b.com&token=x")).toBe("");
    expect(campaignQuery("")).toBe("");
  });
});
