import { API_BASE_URL } from "./api-config";

export interface AuthUser {
  id: number;
  email: string;
  fullName: string | null;
  createdAt: string;
  referralCode: string;
  phoneNumber: string | null;
  country: string | null;
}

export interface AuthAccount {
  id: number;
  userId: number;
  type: "demo" | "real";
  currency: string;
  balance: string;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
  accounts: AuthAccount[];
}

export interface PendingRegistrationResponse {
  message: string;
  email: string;
}

const TOKEN_KEY = "auth_token";
const USER_KEY = "auth_user";
const ACCOUNTS_KEY = "auth_accounts";
const ACTIVE_TYPE_KEY = "auth_active_account_type";
const TOKEN_SESSION_KEY = "auth_token_session";

export function saveAuth(data: AuthResponse) {
  localStorage.removeItem(TOKEN_SESSION_KEY);
  localStorage.setItem(TOKEN_KEY, data.token);
  localStorage.setItem(USER_KEY, JSON.stringify(data.user));
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(data.accounts));
  if (!localStorage.getItem(ACTIVE_TYPE_KEY)) {
    localStorage.setItem(ACTIVE_TYPE_KEY, "demo");
  }
  window.dispatchEvent(new Event("auth-changed"));
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): AuthUser | null {
  const raw = localStorage.getItem(USER_KEY);
  return raw ? JSON.parse(raw) : null;
}

export function getStoredAccounts(): AuthAccount[] {
  const raw = localStorage.getItem(ACCOUNTS_KEY);
  return raw ? JSON.parse(raw) : [];
}

export function getActiveAccountType(): "demo" | "real" {
  return (localStorage.getItem(ACTIVE_TYPE_KEY) as "demo" | "real") ?? "demo";
}

export function setActiveAccountType(type: "demo" | "real") {
  localStorage.setItem(ACTIVE_TYPE_KEY, type);
  window.dispatchEvent(new Event("auth-changed"));
}

export function getStoredAccount(): AuthAccount | null {
  const accounts = getStoredAccounts();
  const activeType = getActiveAccountType();
  return accounts.find((a) => a.type === activeType) ?? accounts[0] ?? null;
}

export function updateStoredAccountBalance(balance: string) {
  const accounts = getStoredAccounts();
  const activeType = getActiveAccountType();
  const updated = accounts.map((a) => (a.type === activeType ? { ...a, balance } : a));
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(updated));
  window.dispatchEvent(new Event("auth-changed"));
}

export function updateStoredUserPhone(phoneNumber: string) {
  const user = getStoredUser();
  if (user) {
    localStorage.setItem(USER_KEY, JSON.stringify({ ...user, phoneNumber }));
  }
}

export function updateStoredUserFields(fields: Partial<Pick<AuthUser, 'fullName' | 'country' | 'phoneNumber'>>) {
  const user = getStoredUser();
  if (user) {
    localStorage.setItem(USER_KEY, JSON.stringify({ ...user, ...fields }));
  }
}

export function clearAuth() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem(ACCOUNTS_KEY);
  localStorage.removeItem(ACTIVE_TYPE_KEY);
  localStorage.removeItem(TOKEN_SESSION_KEY);
  window.dispatchEvent(new Event("auth-changed"));
}

function authHeaders(): HeadersInit {
  const token = getToken();
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function registerUser(input: {
  email: string;
  password: string;
  fullName?: string;
  referralCode?: string;
  phoneNumber?: string;
  country?: string;
}): Promise<AuthResponse | PendingRegistrationResponse> {
  const res = await fetch(`${API_BASE_URL}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.formErrors?.[0] ?? data.error ?? "Registration failed");
  }
  return data;
}

export async function confirmRegistration(input: {
  email: string;
  code: string;
}): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE_URL}/api/auth/register/confirm`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data.error === "string" ? data.error : "Please enter the 6-digit code from your email"
    );
  }
  return data;
}

export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error ?? "Login failed");
  }
  return data;
}

export async function setPhoneNumber(phoneNumber: string): Promise<{ phoneNumber: string }> {
  const res = await fetch(`${API_BASE_URL}/api/auth/phone`, {
    method: "PATCH",
    headers: authHeaders(),
    body: JSON.stringify({ phoneNumber }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.formErrors?.[0] ?? data.error ?? "Failed to save phone number");
  }
  return data;
}

export async function updateProfile(input: {
  fullName?: string;
  country?: string;
  phoneNumber?: string;
  code?: string;
}): Promise<{ fullName: string | null; country: string | null; phoneNumber: string | null }> {
  const res = await fetch(`${API_BASE_URL}/api/auth/profile`, {
    method: "PATCH",
    headers: authHeaders(),
    body: JSON.stringify(input),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.formErrors?.[0] ?? data.error ?? "Failed to save profile");
  }
  return data;
}

export async function fetchAccounts(): Promise<AuthAccount[]> {
  const res = await fetch(`${API_BASE_URL}/api/auth/accounts`, {
    headers: authHeaders(),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error ?? "Failed to fetch accounts");
  }
  return data.accounts;
}

export async function refreshAccounts(): Promise<AuthAccount[]> {
  const accounts = await fetchAccounts();
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  return accounts;
}

export async function resetDemoBalance(accountId: number): Promise<{ newBalance: string }> {
  const res = await fetch(`${API_BASE_URL}/api/auth/accounts/${accountId}/reset-demo`, {
    method: "POST",
    headers: authHeaders(),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error ?? "Failed to reset demo balance");
  }
  return data;
}

export function getRealAccount(): AuthAccount | null {
  const accounts = getStoredAccounts();
  return accounts.find((a) => a.type === 'real') ?? null;
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/api/account/change-password`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error ?? "Failed to change password");
  }
}

export async function requestPasswordReset(email: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/api/password-reset/request`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Failed to send code");
}

export async function confirmPasswordReset(input: {
  email: string;
  code: string;
  newPassword: string;
}): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/api/password-reset/confirm`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Failed to reset password");
}

export interface TradingTokenStatus {
  active: boolean;
  createdAt?: string;
  createdBy?: string;
  lastUsedAt?: string | null;
}

export async function getTradingTokenStatus(): Promise<TradingTokenStatus> {
  const res = await fetch(`${API_BASE_URL}/api/auth/trading-token`, { headers: authHeaders() });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Failed to load trading token status");
  return data;
}

export async function generateTradingToken(): Promise<string> {
  const res = await fetch(`${API_BASE_URL}/api/auth/trading-token`, {
    method: "POST",
    headers: authHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Failed to create trading token");
  return data.token;
}

export async function revokeTradingToken(): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/api/auth/trading-token`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Failed to revoke trading token");
}

export function isTokenSession(): boolean {
  return localStorage.getItem(TOKEN_SESSION_KEY) === "1";
}

// Signs in with a trading token. A token can only call a few routes, so we
// check it with /auth/accounts and keep no user details for this session.
export async function loginWithToken(token: string): Promise<void> {
  if (!token) throw new Error("Paste your trading token");
  const res = await fetch(`${API_BASE_URL}/api/auth/accounts`, {
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Token sign-in failed");
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.removeItem(USER_KEY);
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(data.accounts ?? []));
  localStorage.setItem(ACTIVE_TYPE_KEY, "demo");
  localStorage.setItem(TOKEN_SESSION_KEY, "1");
  window.dispatchEvent(new Event("auth-changed"));
}

export async function requestPhoneChangeCode(phoneNumber: string): Promise<{ codeRequired: boolean }> {
  const res = await fetch(`${API_BASE_URL}/api/auth/phone-change/request`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ phoneNumber }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.formErrors?.[0] ?? data.error ?? "Failed to send code");
  }
  return data;
}
