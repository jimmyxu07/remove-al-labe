"use client";

import { useEffect } from "react";
import { isPreviewDeployment, siteConfig } from "../lib/site-config";

type AnalyticsWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  clarity?: ((...args: unknown[]) => void) & { q?: unknown[][] };
};

/**
 * Loads the owner's analytics tags once, on the production build only.
 * Renders nothing. Every URL here is a vendor address the task names, or
 * analyticsTags.plausible.src read from site-config.
 */
export function AnalyticsTags(): null {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    if (isPreviewDeployment()) return;

    const tags = siteConfig.analyticsTags;
    if (!tags) return;

    const w = window as AnalyticsWindow;
    const head = document.head;

    const ga4 = typeof tags.ga4 === "string" ? tags.ga4.trim() : "";
    if (ga4 && !document.querySelector(`script[src*="gtag/js?id=${CSS.escape(ga4)}"]`)) {
      w.dataLayer = w.dataLayer || [];
      w.gtag = function gtag() {
        w.dataLayer?.push(arguments);
      };
      w.gtag("js", new Date());
      w.gtag("config", ga4);
      const script = document.createElement("script");
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4)}`;
      head.appendChild(script);
    }

    const clarity = typeof tags.clarity === "string" ? tags.clarity.trim() : "";
    if (clarity && !document.querySelector(`script[src*="clarity.ms/tag/${CSS.escape(clarity)}"]`)) {
      w.clarity =
        w.clarity ||
        function clarityFn() {
          (w.clarity!.q = w.clarity!.q || []).push(arguments as unknown as unknown[]);
        };
      const script = document.createElement("script");
      script.async = true;
      script.src = `https://www.clarity.ms/tag/${encodeURIComponent(clarity)}`;
      head.appendChild(script);
    }

    const gtm = typeof tags.gtm === "string" ? tags.gtm.trim() : "";
    if (gtm && !document.querySelector(`script[src*="gtm.js?id=${CSS.escape(gtm)}"]`)) {
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      const script = document.createElement("script");
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtm)}`;
      head.appendChild(script);
    }

    const cloudflare = typeof tags.cloudflare === "string" ? tags.cloudflare.trim() : "";
    if (cloudflare && !document.querySelector('script[src*="static.cloudflareinsights.com/beacon.min.js"]')) {
      const script = document.createElement("script");
      script.defer = true;
      script.src = "https://static.cloudflareinsights.com/beacon.min.js";
      script.setAttribute("data-cf-beacon", JSON.stringify({ token: cloudflare }));
      head.appendChild(script);
    }

    const plausible = tags.plausible;
    const plausibleSrc = typeof plausible?.src === "string" ? plausible.src.trim() : "";
    const domain = typeof plausible?.domain === "string" ? plausible.domain.trim() : "";
    if (plausibleSrc && domain) {
      let ok = false;
      try {
        ok = new URL(plausibleSrc).protocol === "https:";
      } catch {
        ok = false;
      }
      if (ok && !document.querySelector(`script[data-domain="${CSS.escape(domain)}"]`)) {
        const script = document.createElement("script");
        script.defer = true;
        script.src = plausibleSrc;
        script.setAttribute("data-domain", domain);
        head.appendChild(script);
      }
    }
  }, []);

  return null;
}
