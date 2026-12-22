"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { contenedor } from "@/shared/infrastructure/contenedor";
import { interpretarMonto } from "@/shared/domain/dinero";
import { CATEGORIAS } from "../domain/categoria";
import { MovimientoInvalido, TIPOS_MOVIMIENTO } from "../domain/movimiento";

export interface EstadoFormulario {
  estado: "inicial" | "ok" | "error";
  mensaje?: string;
  marca: number;
}

const esquema = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  fecha: z.string().min(1, "Falta la fecha"),
  hora: z.string().min(1, "Falta la hora"),
  tipo: z.enum(TIPOS_MOVIMIENTO),
  comercio: z.string().min(1, "Falta el comercio"),
  categoria: z.enum(CATEGORIAS),
  monto: z.string().min(1, "Falta el monto"),
  cuenta: z.enum(["si", "no"]),
  nota: z.string().default(""),
});

function refrescar() {
  for (const ruta of ["/", "/movimientos", "/meses", "/resumen", "/mudanza"]) revalidatePath(ruta, "layout");
}

export async function guardarMovimientoAccion(_: EstadoFormulario, formData: FormData): Promise<EstadoFormulario> {
  const leido = esquema.safeParse(Object.fromEntries(formData));
  if (!leido.success) return { estado: "error", mensaje: leido.error.issues[0]?.message ?? "Revisa los datos", marca: Date.now() };
  const d = leido.data;
  const datos = {
    fecha: d.fecha,
    hora: d.hora,
    tipo: d.tipo,
    comercio: d.comercio,
    categoria: d.categoria,
    monto: interpretarMonto(d.monto),
    cuentaParaPresupuesto: d.cuenta === "si",
    nota: d.nota,
    origen: "manual" as const,
  };
  try {
    const c = contenedor();
    if (d.id) await c.editarMovimiento.ejecutar(d.id, datos);
    else await c.registrarMovimiento.ejecutar(datos);
  } catch (error) {
    if (error instanceof MovimientoInvalido) return { estado: "error", mensaje: error.message, marca: Date.now() };
    throw error;
  }
  refrescar();
  return { estado: "ok", mensaje: d.id ? "Movimiento actualizado" : "Movimiento agregado", marca: Date.now() };
}

export async function eliminarMovimientoAccion(id: string): Promise<void> {
  await contenedor().eliminarMovimiento.ejecutar(z.string().uuid().parse(id));
  refrescar();
}
