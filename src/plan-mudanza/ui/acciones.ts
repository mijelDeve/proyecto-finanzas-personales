"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { contenedor } from "@/shared/infrastructure/contenedor";

const monto = z.number().finite().min(0);
const esquema = z.object({
  sueldoBruto: monto, afpPorcentaje: z.number().min(0).max(100), bonoMensual: monto,
  alquilerTotal: monto, servicios: monto,
  comida: monto, pasajes: monto, aseo: monto, telefono: monto, salud: monto, gata: monto,
  cuotaYape: monto, junta: monto, gym: monto, apple: monto, salidas: monto,
  mesesGarantia: z.number().min(0).max(12), mesesAdelanto: z.number().min(0).max(12),
  costoMudanza: monto, mesesColchon: z.number().min(0).max(24),
  companerosElegidos: z.union([z.literal(1), z.literal(2)]),
  ahorroInicial: z.number().finite(),
  fechaMudanza: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  condiciones: z.string().max(3000),
});

export interface EstadoMudanza {
  estado: "inicial" | "ok" | "error";
  mensaje?: string;
  marca: number;
}

export async function guardarSupuestosAccion(_: EstadoMudanza, formData: FormData): Promise<EstadoMudanza> {
  let datos: unknown;
  try {
    datos = JSON.parse(String(formData.get("supuestos") ?? ""));
  } catch {
    return { estado: "error", mensaje: "No se pudo leer el formulario.", marca: Date.now() };
  }
  const leido = esquema.safeParse(datos);
  if (!leido.success) return { estado: "error", mensaje: "Revisa los montos: no pueden ser negativos.", marca: Date.now() };
  await contenedor().guardarSupuestosMudanza.ejecutar(leido.data);
  revalidatePath("/", "layout");
  return { estado: "ok", mensaje: "Guardado", marca: Date.now() };
}
