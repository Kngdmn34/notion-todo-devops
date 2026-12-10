const rawApiUrl =
  process.env.NEXT_PUBLIC_API_URL?.trim() || "/api/v1";

const normalizedApiUrl = rawApiUrl.replace(/\/+$/, "");

export const ENV = {
  appName: process.env.NEXT_PUBLIC_APP_NAME?.trim() || "Nofira",
  /** Same-origin API path. Next proxies it in dev; Nginx routes it in prod. */
  apiUrl: normalizedApiUrl,
  /** Same-origin status probe that never fails the browser request. */
  apiStatusUrl: "/status",
} as const;
