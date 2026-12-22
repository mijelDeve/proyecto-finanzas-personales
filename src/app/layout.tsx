import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { Navegacion } from "@/shared/ui/navegacion";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Mis finanzas", template: "%s · Mis finanzas" },
  description: "Plan de gastos mensual, movimientos de la tarjeta y ahorro para la mudanza.",
  appleWebApp: { capable: true, title: "Finanzas", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f4ef" },
    { media: "(prefers-color-scheme: dark)", color: "#121210" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-PE" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="min-h-dvh font-sans antialiased">
        <Navegacion />
        <main className="mx-auto max-w-5xl px-4 pb-[calc(96px+env(safe-area-inset-bottom))] md:px-6 md:pb-16">
          {children}
        </main>
      </body>
    </html>
  );
}
