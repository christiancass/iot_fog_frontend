// src/components/Topbar.tsx
"use client";

import { useEffect, useState } from "react";
import { apiGet } from "@/lib/apiClient";
import { clearToken } from "@/lib/auth";
import { useRouter } from "next/navigation";
import Link from "next/link";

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

export default function Topbar() {
  const [me, setMe] = useState<Me | null>(null);
  const [open, setOpen] = useState(false);
  const router = useRouter();

  useEffect(() => {
    (async () => {
      try {
        const data = await apiGet<Me>("/users");
        setMe(data);
      } catch {
        // si falla, probablemente token inválido: forzamos login
        clearToken();
        router.replace("/login");
      }
    })();
  }, [router]);

  function logout() {
    clearToken();
    router.replace("/login");
  }

  return (
    <header className="sticky top-0 z-50 bg-white/80 backdrop-blur border-b">
      <div className="container-page py-3 flex items-center justify-between">
        <Link href="/diagnostics" className="font-semibold">
          IoT Fog
        </Link>

        <div className="relative">
          <button
            onClick={() => setOpen((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl px-3 py-2 hover:bg-gray-100"
          >
            <div className="text-right hidden sm:block">
              <div className="text-sm font-medium leading-none">
                {me?.name ?? "Usuario"}
              </div>
              <div className="text-xs text-gray-500 leading-none">
                {me?.email ?? ""}
              </div>
            </div>
            <div className="w-8 h-8 rounded-full bg-gray-200 grid place-content-center text-xs">
              {me?.name?.[0]?.toUpperCase() ?? "U"}
            </div>
          </button>

          {open && (
            <div className="absolute right-0 mt-2 w-56 rounded-xl border bg-white shadow-lg">
              <div className="px-3 py-2 border-b">
                <div className="text-sm font-medium">{me?.name}</div>
                <div className="text-xs text-gray-500">{me?.email}</div>
              </div>
              <nav className="p-1">
                <Link
                  href="/profile"
                  className="block rounded-lg px-3 py-2 text-sm hover:bg-gray-100"
                  onClick={() => setOpen(false)}
                >
                  Ver perfil
                </Link>
                <button
                  className="w-full text-left rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                  onClick={logout}
                >
                  Salir
                </button>
              </nav>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
