// src/components/Sidebar.tsx
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { clearToken } from "@/lib/auth";
import { useAuthStatus } from "@/lib/auth";

type Item = { label: string; href: string };

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { authed, ready } = useAuthStatus();

  // Mientras se hidrata, evita parpadeos
  if (!ready) {
    return (
      <aside className="w-60 border-r bg-white/70 backdrop-blur sticky top-0 h-screen hidden md:block">
        <div className="p-4 font-semibold">IoT Fog</div>
        <nav className="px-2 space-y-2">
          <div className="h-6 bg-gray-100 rounded animate-pulse" />
          <div className="h-6 bg-gray-100 rounded animate-pulse" />
          <div className="h-6 bg-gray-100 rounded animate-pulse" />
        </nav>
      </aside>
    );
  }

  const publicItems: Item[] = [
    { label: "Iniciar sesión", href: "/login" },
    { label: "Crear usuario", href: "/register" },
  ];

  const privateItems: Item[] = [
    { label: "Diagnósticos", href: "/diagnostics" },
    { label: "Dispositivos", href: "/devices" },
    { label: "Variables", href: "/variables" },
    { label: "Alarmas", href: "/alarms" },
    { label: "Dashboards", href: "/dashboards" },
    // { label: "Perfil", href: "/profile" },
  ];

  const items = authed ? privateItems : publicItems;

  function isActive(href: string) {
    return pathname === href || pathname.startsWith(href + "/");
  }

  function onLogout() {
    clearToken();
    router.replace("/login");
  }

  return (
    <aside className="w-60 border-r bg-white/70 backdrop-blur sticky top-0 h-screen hidden md:block">
      <div className="p-4 font-semibold">IoT Fog</div>
      <nav className="px-2 space-y-1">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={[
              "block rounded-lg px-3 py-2 text-sm",
              isActive(item.href)
                ? "bg-blue-50 text-blue-700"
                : "hover:bg-gray-100 text-gray-700",
            ].join(" ")}
          >
            {item.label}
          </Link>
        ))}

        {authed && (
          <button
            onClick={onLogout}
            className="mt-3 w-full text-left rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50"
          >
            Salir
          </button>
        )}
      </nav>
    </aside>
  );
}
