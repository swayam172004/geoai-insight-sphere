
import { API_BASE_URL } from "@/lib/api";
import {
  setSessionToken,
  getSessionToken,
  clearSessionToken,
} from "@/lib/session";
export type AuthUser = {
  id: string;
  email: string;
  created_at: string;
};

export type AuthResponse = {
  access_token: string;
  token_type: "bearer";
  user: AuthUser;
};

// Keep the access token in memory only.
// It will be cleared when the browser page is refreshed.
let currentUser: AuthUser | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}

export function getCurrentUser(): AuthUser | null {
  return currentUser;
}

export function clearAuth(): void {
  accessToken = null;
  currentUser = null;
}

function saveAuth(data: AuthResponse): AuthResponse {
  accessToken = data.access_token;
  currentUser = data.user;
  return data;
}

async function authRequest(
  endpoint: string,
  email: string,
  password: string,
): Promise<AuthResponse> {
  const response = await fetch(`${API_BASE_URL}/api/auth/${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      email: email.trim().toLowerCase(),
      password,
    }),
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const detail =
      typeof payload?.detail === "string"
        ? payload.detail
        : "Authentication failed. Please try again.";

    throw new Error(detail);
  }

  return saveAuth(payload as AuthResponse);
}

export function register(
  email: string,
  password: string,
): Promise<AuthResponse> {
  return authRequest("register", email, password);
}

export function login(
  email: string,
  password: string,
): Promise<AuthResponse> {
  return authRequest("login", email, password);
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  if (!accessToken) {
    throw new Error("Please log in first.");
  }

  const response = await fetch(`${API_BASE_URL}/api/auth/me`, {
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    clearAuth();
    throw new Error("Your session is invalid. Please log in again.");
  }

  currentUser = payload as AuthUser;
  return currentUser;
}
