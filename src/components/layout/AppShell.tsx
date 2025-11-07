// src/components/layout/AppShell.tsx
"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { clearToken, getToken } from "@/lib/auth";
import { useEffect, useState } from "react";

type NavItem = { href: string; label: string };

const NAV: NavItem[] = [
  { href: "/diagnostics", label: "Diagnóstico" },
  { href: "/register", label: "Crear usuario" },
  // más adelante: /devices, /variables, /alarms, /dashboards
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [authed, setAuthed] = useState(false);

  useEffect(() => {
    setAuthed(!!getToken());
  }, [pathname]);

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-[240px_1fr]">
      {/* Sidebar */}
      <aside className="hidden lg:block border-r border-gray-200 bg-white">
        <div className="p-4 text-xl font-semibold">IoT Fog</div>
        <nav className="px-2 pb-4 space-y-1">
          {NAV.map((i) => {
            const active = pathname === i.href;
            return (
              <Link
                key={i.href}
                href={i.href}
                className={`block rounded-xl px-3 py-2 text-sm ${
                  active
                    ? "bg-brand-100 text-brand-600 font-semibold"
                    : "hover:bg-gray-100"
                }`}
              >
                {i.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Main column */}
      <div className="flex flex-col min-h-screen">
        {/* Header */}
        <header className="sticky top-0 z-10 border-b border-gray-200 bg-white/80 backdrop-blur">
          <div className="mx-auto max-w-7xl px-4 h-14 flex items-center justify-between">
            <div className="flex items-center gap-2 lg:hidden">
              <span className="font-semibold">IoT Fog</span>
            </div>
            <div className="flex items-center gap-3">
              {authed ? (
                <>
                  <a
                    className="text-sm text-gray-600 hover:text-gray-900"
                    href="/diagnostics"
                  >
                    Estado
                  </a>
                  <button
                    onClick={() => {
                      clearToken();
                      window.location.href = "/login";
                    }}
                    className="btn bg-gray-900 text-white hover:bg-gray-800 rounded-xl px-3 py-1.5 text-sm"
                  >
                    Cerrar sesión
                  </button>
                </>
              ) : (
                <>
                  <a className="text-sm text-gray-600 hover:text-gray-900" href="/login">
                    Ingresar
                  </a>
                  <a className="text-sm text-gray-600 hover:text-gray-900" href="/register">
                    Crear cuenta
                  </a>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 mx-auto max-w-7xl w-full p-4">{children}</main>
        <footer className="border-t border-gray-200 text-xs text-gray-500 p-3 text-center">
          © {new Date().getFullYear()} IoT Fog
        </footer>
      </div>
    </div>
  );
}
