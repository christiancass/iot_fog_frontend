// src/lib/auth.ts
import { useEffect, useState } from "react";

export function setToken(token: string) {
  if (typeof window !== "undefined") localStorage.setItem("access_token", token);
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("access_token");
}

export function clearToken() {
  if (typeof window !== "undefined") localStorage.removeItem("access_token");
}

export function isAuthenticated(): boolean {
  if (typeof window === "undefined") return false;
  return !!localStorage.getItem("access_token");
}

// Hook para componentes cliente (evita hydration mismatch)
export function useAuthStatus() {
  const [authed, setAuthed] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setAuthed(!!localStorage.getItem("access_token"));
    setReady(true);
  }, []);
  return { authed, ready };
}
