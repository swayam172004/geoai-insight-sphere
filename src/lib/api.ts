
import { getSessionToken } from "@/lib/session";

export const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string)?.trim().replace(/\/$/, "") ||
  "https://geoai-insight-sphere.onrender.com";

async function request<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getSessionToken();

  const headers = new Headers(options.headers);

  headers.set("Accept", "application/json");

  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const detail =
      typeof payload?.detail === "string"
        ? payload.detail
        : `API request failed (${response.status})`;

    throw new Error(detail);
  }

  return payload as T;
}

export { request };
