// app/(app)/profile/page.tsx
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiGet } from "@/lib/apiClient";

type Me = {
  id: string;
  username: string;
  email: string;
  name: string;
  country: string;
  city: string;
  company?: string | null;
  rol?: string | null;
};

export default function ProfilePage() {
  const [me, setMe] = useState<Me | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      setErr(null);
      try {
        const data = await apiGet<Me>("/users");
        setMe(data);
      } catch (e: any) {
        setErr((e?.message as string) || "Error al cargar el perfil.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <div className="container-page">Cargando…</div>;

  if (err) {
    return (
      <div className="container-page">
        <div className="card">
          <div className="card-body text-red-600">{err}</div>
        </div>
      </div>
    );
  }

  if (!me) {
    return (
      <div className="container-page">
        <div className="card">
          <div className="card-body">No se encontró información del usuario.</div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Mi perfil</h1>
        <Link href="/profile/edit" className="btn-primary">
          Editar perfil
        </Link>
      </div>

      <div className="card">
        <div className="card-body grid sm:grid-cols-2 gap-4">
          <Field label="Nombre" value={me.name} />
          <Field label="Usuario" value={me.username} />
          <Field label="Correo" value={me.email} />
          <Field label="Rol" value={me.rol ?? "-"} />
          <Field label="País" value={me.country} />
          <Field label="Ciudad" value={me.city} />
          <Field label="Empresa" value={me.company ?? "-"} />
          <Field label="ID" value={me.id} />
        </div>
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="label">{label}</div>
      <div className="mt-1 text-sm">{value}</div>
    </div>
  );
}
