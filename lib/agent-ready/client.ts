"use client";

// Browser helpers shared by the landing page, the home card and the report.

/** Opens Stripe for a new scan of a site whose free scan is used. */
export async function startPaidScan(url: string, fallbackError: string): Promise<never> {
  const res = await fetch("/api/tools/agent-ready/scan-checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });
  const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !data.url) throw new Error(data.error || fallbackError);
  window.location.href = data.url;
  return new Promise<never>(() => {});
}

export interface PaidScanOffer {
  host: string;
  price: string;
  message: string;
  url: string;
}
