"use server";

import { revalidatePath } from "next/cache";
import { contenedor } from "@/shared/infrastructure/contenedor";

export interface EstadoLecturaHoja {
  estado: "ok" | "error";
  mensaje: string;
}

export async function leerHojaAhoraAccion(): Promise<EstadoLecturaHoja> {
  const caso = contenedor().sincronizarHoja();
  if (!caso) return { estado: "error", mensaje: "Falta configurar la hoja en el servidor." };
  try {
    const r = await caso.ejecutar();
    for (const ruta of ["/", "/movimientos", "/meses", "/resumen", "/mudanza"]) revalidatePath(ruta, "layout");
    if (r.estado === "ocupado") return { estado: "ok", mensaje: "Ya hay una lectura en curso; espera un momento." };
    const partes = [
      `${r.agregadas} ${r.agregadas === 1 ? "movimiento nuevo" : "movimientos nuevos"}`,
      `${r.repetidas} ya estaban`,
      r.conError.length ? `${r.conError.length} con problema` : "",
    ].filter(Boolean);
    return { estado: "ok", mensaje: partes.join(" · ") };
  } catch (error) {
    revalidatePath("/movimientos/hoja");
    return { estado: "error", mensaje: error instanceof Error ? error.message : "No se pudo leer la hoja." };
  }
}
