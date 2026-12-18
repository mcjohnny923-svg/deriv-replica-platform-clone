import { API_BASE_URL } from "./api-config";

export interface AdminAccount {
  id: number;
  type: "demo" | "real";
  currency: string;
  balance: string;
}

export interface AdminUser {
  id: number;
  email: string;
  fullName: string | null;
  phoneNumber: string | null;
  createdAt: string;
  isSuspended: boolean;
  autoWithdraw: boolean;
  referredByUserId: number | null;
  accounts: AdminAccount[];
}

export interface AdminPartnerReferredUser {
  id: number;
  email: string;
  fullName: string | null;
  createdAt: string;
  totalDeposited: string;
}

export interface AdminPartner {
  id: number;
  email: string;
  fullName: string | null;
  referralCode: string | null;
  masterPartnerId: number | null;
  referredByUserId: number | null;
  signupsCount: number;
  totalCommission: string;
  referredUsers: AdminPartnerReferredUser[];
}

function authHeaders(adminKey: string): HeadersInit {
  return { "Content-Type": "application/json", "X-Admin-Key": adminKey };
}

export async function fetchAdminUsers(adminKey: string): Promise<AdminUser[]> {
  const res = await fetch(`${API_BASE_URL}/api/admin/users`, {
    headers: authHeaders(adminKey),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error ?? "Failed to load users");
  }
  return data.users;
}

export async function fetchAdminPartners(adminKey: string): Promise<AdminPartner[]> {
  const res = await fetch(`${API_BASE_URL}/api/admin/partners`, {
    headers: authHeaders(adminKey),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error ?? "Failed to load partners");
  }
  return data.partners;
}

export async function adjustUserBalance(
  adminKey: string,
  userId: number,
  input: { accountId: number; amount: number; note?: string },
): Promise<{ newBalance: string }> {
  const res = await fetch(`${API_BASE_URL}/api/admin/users/${userId}/balance`, {
    method: "POST",
    headers: authHeaders(adminKey),
    body: JSON.stringify(input),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.formErrors?.[0] ?? data.error ?? "Failed to adjust balance");
  }
  return data;
}

export async function setUserSuspended(
  adminKey: string,
  userId: number,
  suspended: boolean,
): Promise<{ suspended: boolean }> {
  const res = await fetch(`${API_BASE_URL}/api/admin/users/${userId}/suspend`, {
    method: "POST",
    headers: authHeaders(adminKey),
    body: JSON.stringify({ suspended }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error ?? "Failed to update suspension");
  }
  return data;
}

export async function setUserAutoWithdraw(
  adminKey: string,
  userId: number,
  autoWithdraw: boolean,
): Promise<{ autoWithdraw: boolean }> {
  const res = await fetch(`${API_BASE_URL}/api/admin/users/${userId}/auto-withdraw`, {
    method: "POST",
    headers: authHeaders(adminKey),
    body: JSON.stringify({ autoWithdraw }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error ?? "Failed to update auto-withdraw setting");
  }
  return data;
}

export async function setMasterPartner(
  adminKey: string,
  userId: number,
  masterPartnerId: number | null,
): Promise<{ ok: boolean; masterPartnerId: number | null }> {
  const res = await fetch(`${API_BASE_URL}/api/admin/users/${userId}/master-partner`, {
    method: "POST",
    headers: authHeaders(adminKey),
    body: JSON.stringify({ masterPartnerId }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error ?? "Failed to set master partner");
  }
  return data;
}

export async function setUserReferrer(
  adminKey: string,
  userId: number,
  referrerUserId: number | null,
): Promise<{ ok: boolean; referrerUserId: number | null }> {
  const res = await fetch(`${API_BASE_URL}/api/admin/users/${userId}/referrer`, {
    method: "POST",
    headers: authHeaders(adminKey),
    body: JSON.stringify({ referrerUserId }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error ?? "Failed to update referrer");
  }
  return data;
}

export interface AdminPartnerWithdrawal {
  id: number;
  amount: string;
  status: "pending" | "paid" | "rejected";
  createdAt: string;
  resolvedAt: string | null;
  email: string;
  fullName: string | null;
  phoneNumber: string | null;
}

export async function fetchPartnerWithdrawals(adminKey: string): Promise<AdminPartnerWithdrawal[]> {
  const res = await fetch(`${API_BASE_URL}/api/admin/partner-withdrawals`, {
    headers: authHeaders(adminKey),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error ?? "Failed to load withdrawal requests");
  }
  return data.withdrawals;
}

export async function resolvePartnerWithdrawal(
  adminKey: string,
  id: number,
  action: "paid" | "return",
): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/api/admin/partner-withdrawals/${id}/resolve`, {
    method: "POST",
    headers: authHeaders(adminKey),
    body: JSON.stringify({ action }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error ?? "Failed to update request");
  }
}

export interface AdminVerificationDoc {
  id: number;
  docType: "identity" | "address";
  fileName: string;
  mimeType: string;
  status: "pending" | "approved" | "rejected";
  rejectReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
  email: string;
  fullName: string | null;
  phoneNumber: string | null;
}

export async function fetchVerificationDocs(adminKey: string): Promise<AdminVerificationDoc[]> {
  const res = await fetch(`${API_BASE_URL}/api/admin/verification`, { headers: authHeaders(adminKey) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Failed to load documents");
  return data.documents;
}

export async function fetchVerificationFile(
  adminKey: string,
  id: number,
): Promise<{ data: string; mimeType: string }> {
  const res = await fetch(`${API_BASE_URL}/api/admin/verification/${id}/file`, {
    headers: authHeaders(adminKey),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Failed to load file");
  return data;
}

export async function reviewVerificationDoc(
  adminKey: string,
  id: number,
  action: "approve" | "reject",
  reason?: string,
): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/api/admin/verification/${id}/review`, {
    method: "POST",
    headers: authHeaders(adminKey),
    body: JSON.stringify({ action, reason }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Failed to review document");
}

export async function createUserTradingToken(
  adminKey: string,
  userId: number,
): Promise<{ token: string }> {
  const res = await fetch(`${API_BASE_URL}/api/admin/users/${userId}/trading-token`, {
    method: "POST",
    headers: authHeaders(adminKey),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Failed to create trading token");
  return data;
}

export async function revokeUserTradingToken(
  adminKey: string,
  userId: number,
): Promise<{ hadToken: boolean }> {
  const res = await fetch(`${API_BASE_URL}/api/admin/users/${userId}/trading-token`, {
    method: "DELETE",
    headers: authHeaders(adminKey),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Failed to revoke trading token");
  return data;
}
