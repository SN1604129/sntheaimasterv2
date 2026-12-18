"use client";

import { Analytics, type BeforeSend } from "@vercel/analytics/next";

const pageViewsOnly: BeforeSend = (event) => {
  if (event.type !== "pageview") return null;
  const url = new URL(event.url, window.location.origin);
  return { type: "pageview", url: url.origin + url.pathname };
};

export function PageViewAnalytics() {
  return <Analytics beforeSend={pageViewsOnly} />;
}
