// src/components/Toast.tsx
"use client";

import { useEffect, useState } from "react";

type Variant = "success" | "error" | "info";
type Toast = {
  id: number;
  title: string;
  lines?: string[];
  variant?: Variant;
};

let _id = 1;

/** Llama esto desde cualquier parte del cliente para mostrar un toast */
export function showToast(
  title: string,
  lines?: string[],
  variant: Variant = "success"
) {
  if (typeof window === "undefined") return;
  const detail: Toast = { id: _id++, title, lines, variant };
  window.dispatchEvent(new CustomEvent("app:toast", { detail }));
}

/** Contenedor que escucha y pinta los toasts; ponlo una sola vez en tu layout */
export function ToastHost() {
  const [items, setItems] = useState<Toast[]>([]);

  useEffect(() => {
    function onToast(e: Event) {
      const detail = (e as CustomEvent<Toast>).detail;
      setItems((prev) => [...prev, detail]);

      // auto-cerrar a los 4s
      setTimeout(() => {
        setItems((prev) => prev.filter((t) => t.id !== detail.id));
      }, 4000);
    }
    window.addEventListener("app:toast", onToast as EventListener);
    return () => window.removeEventListener("app:toast", onToast as EventListener);
  }, []);

  return (
    <div className="fixed right-4 top-4 z-50 flex w-96 max-w-[calc(100vw-2rem)] flex-col gap-3">
      {items.map((t) => {
        const color =
          t.variant === "error"
            ? "border-red-200 bg-red-50 text-red-800"
            : t.variant === "info"
            ? "border-blue-200 bg-blue-50 text-blue-800"
            : "border-green-200 bg-green-50 text-green-800";
        return (
          <div
            key={t.id}
            className={`rounded-xl border p-4 shadow-sm ${color}`}
            role="status"
          >
            <div className="font-semibold">{t.title}</div>
            {t.lines && t.lines.length > 0 && (
              <ul className="mt-1 list-disc pl-5 text-sm">
                {t.lines.map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}
