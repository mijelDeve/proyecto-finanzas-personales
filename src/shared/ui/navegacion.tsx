"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarRange, Home, Plane, ReceiptText, ChartColumn } from "lucide-react";
import { SelectorSistemas } from "./selector-sistemas";

const ENLACES = [
  { href: "/", etiqueta: "Inicio", Icono: Home },
  { href: "/movimientos", etiqueta: "Movimientos", Icono: ReceiptText },
  { href: "/meses", etiqueta: "Mes", Icono: CalendarRange },
  { href: "/resumen", etiqueta: "Resumen", Icono: ChartColumn },
  { href: "/mudanza", etiqueta: "Mudanza", Icono: Plane },
] as const;

function activo(ruta: string, href: string) {
  return href === "/" ? ruta === "/" : ruta.startsWith(href);
}

export function Navegacion() {
  const ruta = usePathname();
  return (
    <>
      {/* Escritorio: barra superior */}
      <header className="sticky top-0 z-30 hidden border-b border-linea bg-papel/85 backdrop-blur-md md:block">
        <nav className="mx-auto flex h-16 max-w-5xl items-center gap-1 px-6" aria-label="Principal">
          <Link href="/" className="mr-6 flex items-center gap-2 text-[15px] font-semibold tracking-tight">
            <span className="grid size-7 place-items-center rounded-lg bg-tinta text-[13px] font-bold text-papel">S/</span>
            Mis finanzas
          </Link>
          {ENLACES.map(({ href, etiqueta }) => (
            <Link
              key={href}
              href={href}
              aria-current={activo(ruta, href) ? "page" : undefined}
              className="rounded-full px-3.5 py-2 text-[14px] font-medium text-tinta-2 transition-colors duration-150 hover:text-tinta aria-[current=page]:bg-hundido aria-[current=page]:text-tinta"
            >
              {etiqueta}
            </Link>
          ))}
          <SelectorSistemas className="ml-auto" />
        </nav>
      </header>

      {/* Móvil: barra inferior */}
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-linea bg-superficie/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <ul className="mx-auto grid max-w-md grid-cols-5">
          {ENLACES.map(({ href, etiqueta, Icono }) => {
            const esActivo = activo(ruta, href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={esActivo ? "page" : undefined}
                  className="flex h-[60px] flex-col items-center justify-center gap-1 text-[11px] font-medium text-tinta-3 transition-colors duration-150 aria-[current=page]:text-tinta"
                >
                  <Icono size={22} strokeWidth={esActivo ? 2.2 : 1.8} aria-hidden />
                  {etiqueta}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
