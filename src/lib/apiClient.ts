// src/lib/apiClient.ts
import { getToken } from "@/lib/auth";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";

// GET genérico con Bearer si existe token
export async function apiGet<T = any>(path: string, init?: RequestInit): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      ...(init?.headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}

// POST x-www-form-urlencoded (login)
export async function apiPostForm<T = any>(path: string, form: Record<string, string>): Promise<T> {
  const body = new URLSearchParams(form).toString();
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}

// POST JSON con Bearer (ÚNICA definición)
export async function apiPostJson<T = any>(path: string, body: any): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}

// PATCH JSON con Bearer
export async function apiPatch<T = any>(path: string, body: any): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_BASE}${path}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}

// DELETE con Bearer
export async function apiDelete<T = any>(path: string): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_BASE}${path}`, {
    method: "DELETE",
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!res.ok) throw new Error(`${res.status}`);
  try { return await res.json(); } catch { return {} as T; }
}

// Ping sencillo para diagnóstico (opcional)
export async function pingOpenAPI(): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/openapi.json`, { cache: "no-store" });
    return res.ok;
  } catch {
    return false;
  }
}
