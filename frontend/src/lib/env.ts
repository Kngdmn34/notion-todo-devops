const rawApiUrl =
  process.env.NEXT_PUBLIC_API_URL?.trim() || "http://127.0.0.1:4000/api/v1";

const normalizedApiUrl = rawApiUrl.replace(/\/+$/, "");
const apiOrigin = normalizedApiUrl.replace(/\/api\/v1$/, "");

export const ENV = {
  appName: process.env.NEXT_PUBLIC_APP_NAME?.trim() || "Notion Todo",
  apiUrl: normalizedApiUrl,
  apiHealthUrl: `${apiOrigin}/health`,
  flociUiUrl:
    process.env.NEXT_PUBLIC_FLOCI_UI_URL?.trim() || "http://127.0.0.1:4500",
  flociEndpoint:
    process.env.NEXT_PUBLIC_FLOCI_ENDPOINT?.trim() || "http://127.0.0.1:4566",
} as const;
