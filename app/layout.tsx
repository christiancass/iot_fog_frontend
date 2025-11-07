// app/layout.tsx
import "@/styles/globals.css";
import { ToastHost } from "@/components/Toast";

export const metadata = { title: "IoT Fog" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-gray-50 text-gray-900 antialiased">
        {children}
        <ToastHost />
      </body>
    </html>
  );
}
