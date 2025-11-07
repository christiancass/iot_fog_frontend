"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { API_BASE } from "@/lib/apiClient";

type RegisterForm = {
  username: string;
  password: string;
  email: string;
  name: string;
  country: string;
  city: string;
  company?: string;
  rol?: string; // "admin" | "usuario" | etc.
};

export default function RegisterPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  const [form, setForm] = useState<RegisterForm>({
    username: "",
    password: "",
    email: "",
    name: "",
    country: "",
    city: "",
    company: "",
    rol: "usuario",
  });

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setOk(null);
    setLoading(true);
    try {
      // /users (POST JSON) → según tu FastAPI
      const res = await fetch(`${API_BASE}/users`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const txt = await res.text();
        throw new Error(`${res.status} ${txt}`);
      }
      setOk("Usuario creado con éxito. Ahora puedes iniciar sesión.");
      // Redirige a login tras un pequeño delay visual
      setTimeout(() => router.push("/login"), 800);
    } catch (error: any) {
      setErr(`No se pudo crear el usuario (${error?.message ?? "desconocido"})`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="container-page flex items-center justify-center min-h-[80vh]">
      <div className="card w-full max-w-2xl">
        <div className="card-body">
          <h1 className="text-2xl font-semibold mb-1">Crear usuario</h1>
          <p className="text-sm text-gray-600 mb-6">
            API_BASE: <span className="font-mono">{API_BASE}</span>
          </p>

          <form onSubmit={onSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="label">Usuario*</label>
              <input
                className="input"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                required
              />
            </div>

            <div>
              <label className="label">Contraseña*</label>
              <input
                type="password"
                className="input"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
              />
            </div>

            <div>
              <label className="label">Correo*</label>
              <input
                type="email"
                className="input"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>

            <div>
              <label className="label">Nombre*</label>
              <input
                className="input"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>

            <div>
              <label className="label">País*</label>
              <input
                className="input"
                value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
                required
              />
            </div>

            <div>
              <label className="label">Ciudad*</label>
              <input
                className="input"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                required
              />
            </div>

            <div>
              <label className="label">Empresa (opcional)</label>
              <input
                className="input"
                value={form.company ?? ""}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                placeholder="Demo SA"
              />
            </div>

            <div>
              <label className="label">Rol</label>
              <select
                className="input"
                value={form.rol ?? "usuario"}
                onChange={(e) => setForm({ ...form, rol: e.target.value })}
              >
                <option value="usuario">Usuario</option>
                <option value="admin">Admin</option>
              </select>
            </div>

            {err && (
              <div className="md:col-span-2 text-red-600 text-sm">{err}</div>
            )}
            {ok && (
              <div className="md:col-span-2 text-green-700 text-sm">{ok}</div>
            )}

            <div className="md:col-span-2 flex items-center justify-between pt-2">
              <a href="/login" className="text-sm text-blue-600 hover:underline">
                Ya tengo cuenta
              </a>
              <button type="submit" className="btn-primary" disabled={loading}>
                {loading ? "Creando..." : "Crear usuario"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </main>
  );
}
