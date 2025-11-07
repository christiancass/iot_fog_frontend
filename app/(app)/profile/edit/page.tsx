// app/(app)/profile/edit/page.tsx
"use client";

import { useEffect, useState } from "react";
import { apiGet, apiPatch } from "@/lib/apiClient";
import { useRouter } from "next/navigation";

type Me = {
  username: string;
  email: string;
  name: string;
};

export default function EditProfilePage() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const data = await apiGet<Me>("/users");
        setMe(data);
      } catch (e: any) {
        setErr("No se pudo cargar el usuario.");
      }
    })();
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);

    if (!me) return;

    if (password.length < 6) {
      setErr("La contraseña debe tener al menos 6 caracteres.");
      return;
    }
    if (password !== password2) {
      setErr("Las contraseñas no coinciden.");
      return;
    }

    try {
      setSaving(true);
      await apiPatch(`/users/${encodeURIComponent(me.username)}`, {
        password,
      });
      setMsg("Contraseña actualizada correctamente.");
      // Volvemos al perfil tras un breve instante (UX simple)
      setTimeout(() => router.replace("/profile"), 800);
    } catch (e: any) {
      setErr(`Error al actualizar: ${e?.message ?? "desconocido"}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Editar perfil</h1>

      <div className="card">
        <div className="card-body">
          {!me ? (
            <div>Cargando…</div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-4 max-w-md">
              <div>
                <div className="label">Usuario</div>
                <div className="mt-1 text-sm">{me.username}</div>
              </div>

              <div>
                <label className="label" htmlFor="password">
                  Nueva contraseña
                </label>
                <input
                  id="password"
                  type="password"
                  className="input mt-1"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  required
                />
              </div>

              <div>
                <label className="label" htmlFor="password2">
                  Confirmar contraseña
                </label>
                <input
                  id="password2"
                  type="password"
                  className="input mt-1"
                  value={password2}
                  onChange={(e) => setPassword2(e.target.value)}
                  required
                />
              </div>

              {err && <div className="text-sm text-red-600">{err}</div>}
              {msg && <div className="text-sm text-green-600">{msg}</div>}

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={saving}
                >
                  {saving ? "Guardando…" : "Guardar cambios"}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => router.back()}
                >
                  Cancelar
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      <p className="text-xs text-gray-500">
        Nota: Por ahora solo es posible cambiar la contraseña (el backend
        soporta <code>PATCH /users/&#123;username&#125;</code> con
        <code>password</code>).
      </p>
    </div>
  );
}
