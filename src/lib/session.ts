
let accessToken: string | null = null;

export function setSessionToken(token: string): void {
  accessToken = token;
}

export function getSessionToken(): string | null {
  return accessToken;
}

export function clearSessionToken(): void {
  accessToken = null;
}
