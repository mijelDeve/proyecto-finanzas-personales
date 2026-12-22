"use server";

import { revalidatePath } from "next/cache";
import { contenedor } from "@/shared/infrastructure/contenedor";
import type { ResultadoAnalisis } from "../domain/aviso-interbank";
import type { RevisionCsv } from "../application/importar-archivo-csv";

export interface EstadoImportacion {
  estado: "inicial" | "listo" | "error";
  mensaje?: string;
  agregados?: Array<{ fecha: string; hora: string; comercio: string; monto: number; nota: string; cuenta: boolean }>;
  duplicados?: number;
  alertas?: string[];
  noUsados?: Array<Exclude<ResultadoAnalisis, { estado: "reconocido" }>>;
}

export async function importarAvisosAccion(_: EstadoImportacion, formData: FormData): Promise<EstadoImportacion> {
  const texto = String(formData.get("texto") ?? "").trim();
  if (!texto) return { estado: "error", mensaje: "Pega al menos un aviso." };
  if (texto.length > 100_000) return { estado: "error", mensaje: "El texto es demasiado largo." };

  const r = await contenedor().importarAvisos().ejecutar(texto);
  for (const ruta of ["/", "/movimientos", "/meses", "/resumen", "/mudanza"]) revalidatePath(ruta, "layout");
  return {
    estado: "listo",
    agregados: r.agregados.map((m) => ({
      fecha: m.fecha, hora: m.hora, comercio: m.comercio, monto: m.monto, nota: m.nota, cuenta: m.cuentaParaPresupuesto,
    })),
    duplicados: r.duplicados.length,
    alertas: r.alertas,
    noUsados: r.analisis.filter((a): a is Exclude<ResultadoAnalisis, { estado: "reconocido" }> => a.estado !== "reconocido"),
  };
}

const LIMITE_CSV = 2_000_000;

export async function revisarCsvAccion(texto: string): Promise<RevisionCsv> {
  if (texto.length > LIMITE_CSV) return { ...REVISION_VACIA, errores: ["El archivo pesa más de 2 MB."] };
  return contenedor().importarCsv().revisar(texto);
}

export async function confirmarCsvAccion(texto: string): Promise<RevisionCsv> {
  if (texto.length > LIMITE_CSV) return { ...REVISION_VACIA, errores: ["El archivo pesa más de 2 MB."] };
  const revision = await contenedor().importarCsv().confirmar(texto);
  if (revision.agregadas) {
    for (const ruta of ["/", "/movimientos", "/meses", "/resumen", "/mudanza"]) revalidatePath(ruta, "layout");
  }
  return revision;
}

const REVISION_VACIA: RevisionCsv = { errores: [], filas: [], nuevas: 0, repetidas: 0, conError: 0, agregadas: 0 };
