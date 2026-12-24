"use client";

import { useEffect } from "react";

/** Registers /sw.js (production only) and asks the browser to keep localStorage from being evicted. */
export default function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof navigator === "undefined") return;

    // Ask for persistent storage so the browser does not clear attendance data under storage pressure.
    navigator.storage?.persist?.().catch(() => undefined);

    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;

    const sendAssets = (worker: ServiceWorker | null) => {
      if (!worker) return;
      const urls = new Set<string>([window.location.pathname]);
      for (const entry of performance.getEntriesByType("resource")) {
        try {
          const u = new URL(entry.name);
          if (u.origin === window.location.origin) urls.add(u.pathname + u.search);
        } catch {
          /* ignore */
        }
      }
      worker.postMessage({ type: "CACHE_URLS", urls: [...urls] });
    };

    const onLoad = () => {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .then(() => navigator.serviceWorker.ready)
        .then((reg) => sendAssets(reg.active))
        .catch((err) => console.warn("Service worker registration failed:", err));
    };

    if (document.readyState === "complete") onLoad();
    else window.addEventListener("load", onLoad, { once: true });
    return () => window.removeEventListener("load", onLoad);
  }, []);

  return null;
}
