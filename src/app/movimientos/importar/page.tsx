import Link from "next/link";
import type { Metadata } from "next";
import { ChevronLeft } from "lucide-react";
import { Encabezado } from "@/shared/ui/encabezado";
import { FormularioImportar } from "@/importacion-bancaria/ui/formulario-importar";
import { FormularioCsv } from "@/importacion-bancaria/ui/formulario-csv";

export const metadata: Metadata = { title: "Importar" };

interface Props {
  searchParams: Promise<{ modo?: string }>;
}

const MODOS = [
  { modo: "avisos", etiqueta: "Pegar avisos" },
  { modo: "csv", etiqueta: "Archivo CSV" },
] as const;

export default async function PaginaImportar({ searchParams }: Props) {
  const esCsv = (await searchParams).modo === "csv";
  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/movimientos" className="mt-4 inline-flex items-center gap-1 text-[14px] font-medium text-tinta-2">
        <ChevronLeft size={16} aria-hidden /> Movimientos
      </Link>
      <Encabezado
        titulo="Importar"
        subtitulo={esCsv ? "Sube tus movimientos en CSV; solo entran los nuevos." : "Pega los correos del banco y se agregan solo los nuevos."}
      />
      <nav aria-label="Qué importar" className="mb-4 grid grid-cols-3 gap-1 rounded-[14px] bg-hundido p-1">
        {MODOS.map(({ modo, etiqueta }) => {
          const activo = (modo === "csv") === esCsv;
          return (
            <Link
              key={modo}
              href={`/movimientos/importar?modo=${modo}`}
              replace
              aria-current={activo ? "page" : undefined}
              className="grid h-10 place-items-center rounded-[10px] text-[14px] font-medium text-tinta-2 transition-[background-color,color] duration-150 aria-[current=page]:bg-superficie aria-[current=page]:text-tinta aria-[current=page]:shadow-[0_1px_2px_rgb(0_0_0/0.08)]"
            >
              {etiqueta}
            </Link>
          );
        })}
        <Link
          href="/movimientos/hoja"
          className="grid h-10 place-items-center rounded-[10px] text-[14px] font-medium text-tinta-2 transition-colors duration-150 hover:text-tinta"
        >
          Hoja de Google
        </Link>
      </nav>
      {esCsv ? <FormularioCsv /> : <FormularioImportar />}

      <details className="panel mt-4 p-4 text-[14px]">
        <summary className="cursor-pointer font-semibold">Para la tarea programada (API)</summary>
        <div className="mt-3 space-y-2 leading-relaxed text-tinta-2">
          <p>La tarea diaria puede enviar los movimientos directo, con el token de <code>API_TOKEN</code>:</p>
          <pre className="overflow-x-auto rounded-xl bg-hundido p-3 font-mono text-[12.5px] text-tinta">{`POST /api/movimientos/importar
Authorization: Bearer <API_TOKEN>
Content-Type: application/json

{ "movimientos": [{ "fecha": "2026-12-20", "hora": "12:15",
    "tipo": "Consumo", "comercio": "Uber", "monto": 6.5 }] }

o bien: { "avisos": ["texto del correo", "..."] }
o bien: { "csv": "fecha,hora,tipo,...", "simular": true }`}</pre>
          <p>Responde con lo agregado, los duplicados, los rechazados y las alertas, y el estado del mes.</p>
        </div>
      </details>
    </div>
  );
}
