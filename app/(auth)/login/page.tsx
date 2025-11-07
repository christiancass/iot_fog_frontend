"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { API_BASE, apiPostForm } from "@/lib/apiClient";
// Si tienes setToken en "@/lib/auth", impórtalo. Si no existe, añádelo como abajo.
import { setToken } from "@/lib/auth";

export default function LoginPage() {
  const router = useRouter();
  const [form, setForm] = useState({ username: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setLoading(true);
    try {
      // /login (OAuth2 password flow) → form-urlencoded
      const data = await apiPostForm<{ access_token: string; token_type: string }>(
        "/login",
        { username: form.username, password: form.password }
      );
      setToken(data.access_token);
      router.push("/diagnostics");
    } catch (error: any) {
      setErr(`Error de autenticación (${error?.message ?? "desconocido"})`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="container-page flex items-center justify-center min-h-[80vh]">
      <div className="card w-full max-w-md">
        <div className="card-body">
          <h1 className="text-2xl font-semibold mb-1">Iniciar sesión</h1>
          <p className="text-sm text-gray-600 mb-6">
            API_BASE: <span className="font-mono">{API_BASE}</span>
          </p>

          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label className="label">Usuario</label>
              <input
                className="input"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                placeholder="usuario"
                autoComplete="username"
                required
              />
            </div>

            <div>
              <label className="label">Contraseña</label>
              <input
                type="password"
                className="input"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="••••••••"
                autoComplete="current-password"
                required
              />
            </div>

            {err && (
              <div className="text-red-600 text-sm">{err}</div>
            )}

            <button
              type="submit"
              className="btn-primary w-full"
              disabled={loading}
            >
              {loading ? "Ingresando..." : "Entrar"}
            </button>
          </form>

          <div className="mt-6 text-center text-sm">
            ¿No tienes cuenta?{" "}
            <a href="/register" className="text-blue-600 hover:underline">
              Crear usuario
            </a>
          </div>
        </div>
      </div>
    </main>
  );
}
