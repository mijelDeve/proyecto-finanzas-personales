"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { contenedor } from "@/shared/infrastructure/contenedor";
import { interpretarMonto } from "@/shared/domain/dinero";
import { PlanInvalido } from "../domain/plan-mensual";

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida");
const fechaOpcional = fecha.nullable().or(z.literal("").transform(() => null));

const esquemaPlan = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  nombre: z.string(),
  anio: z.number().int(),
  mes: z.number().int(),
  inicioPeriodo: fecha,
  finPeriodo: fecha,
  sueldo: z.number(),
  otrosIngresos: z.number(),
  pagosFijos: z.array(z.object({
    id: z.string().min(1),
    concepto: z.string(),
    monto: z.number(),
    enTarjeta: z.boolean(),
    palabrasClave: z.array(z.string()),
  })).max(40),
  pasajesCostoDia: z.number(),
  pasajesDias: z.number().int(),
  deudaAnterior: z.number().nullable(),
  gastoEstimado: z.number(),
  gastosExtra: z.number(),
  tarjeta: z.object({ consumidoSegunBanco: z.number(), gastosDesde: fechaOpcional, fechaCorte: fechaOpcional }),
  ahorroReal: z.number().nullable(),
  notas: z.string().max(5000),
});

export interface EstadoGuardado {
  estado: "inicial" | "ok" | "error";
  mensaje?: string;
  marca: number;
}

function refrescar() {
  for (const ruta of ["/", "/movimientos", "/meses", "/resumen", "/mudanza"]) revalidatePath(ruta, "layout");
}

export async function guardarPlanAccion(_: EstadoGuardado, formData: FormData): Promise<EstadoGuardado> {
  let datos: unknown;
  try {
    datos = JSON.parse(String(formData.get("plan") ?? ""));
  } catch {
    return { estado: "error", mensaje: "No se pudo leer el formulario.", marca: Date.now() };
  }
  const leido = esquemaPlan.safeParse(datos);
  if (!leido.success) return { estado: "error", mensaje: leido.error.issues[0]?.message ?? "Revisa los datos.", marca: Date.now() };
  // Los ids nuevos de pagos fijos se generan en el servidor.
  const plan = {
    ...leido.data,
    pagosFijos: leido.data.pagosFijos.map((p) => ({ ...p, id: p.id.startsWith("nuevo-") ? randomUUID() : p.id })),
  };
  if (plan.pagosFijos.some((p) => !z.string().uuid().safeParse(p.id).success)) {
    return { estado: "error", mensaje: "Pago fijo inválido.", marca: Date.now() };
  }
  try {
    await contenedor().guardarPlan.ejecutar(plan);
  } catch (error) {
    if (error instanceof PlanInvalido) return { estado: "error", mensaje: error.message, marca: Date.now() };
    throw error;
  }
  refrescar();
  return { estado: "ok", mensaje: "Guardado", marca: Date.now() };
}

export async function guardarDiaDeCorteAccion(_: EstadoGuardado, formData: FormData): Promise<EstadoGuardado> {
  const texto = String(formData.get("diaCorte") ?? "").trim();
  try {
    const movidos = await contenedor().guardarDiaDeCorte.ejecutar(texto === "" ? NaN : Number(texto));
    refrescar();
    const detalle = movidos === 0 ? "" : movidos === 1 ? " Se movió el corte de 1 mes." : ` Se movió el corte de ${movidos} meses.`;
    return { estado: "ok", mensaje: `Guardado.${detalle}`, marca: Date.now() };
  } catch (error) {
    if (error instanceof PlanInvalido) return { estado: "error", mensaje: error.message, marca: Date.now() };
    throw error;
  }
}

export async function crearMesSiguienteAccion(): Promise<void> {
  const nuevo = await contenedor().crearMesSiguiente.ejecutar();
  refrescar();
  redirect(`/meses/${nuevo.slug}`);
}

export async function agregarPendienteAccion(formData: FormData): Promise<void> {
  const leido = z.object({
    mesId: z.string().uuid(),
    descripcion: z.string().min(1),
    monto: z.string(),
    tipo: z.enum(["por_pagar", "por_cobrar"]),
  }).safeParse(Object.fromEntries(formData));
  if (!leido.success) return;
  const monto = interpretarMonto(leido.data.monto || "0");
  await contenedor().pendientes.agregar({ ...leido.data, monto: Number.isFinite(monto) ? monto : 0 });
  refrescar();
}

export async function marcarPendienteAccion(id: string, hecho: boolean): Promise<void> {
  await contenedor().pendientes.marcar(z.string().uuid().parse(id), hecho);
  refrescar();
}

export async function eliminarPendienteAccion(id: string): Promise<void> {
  await contenedor().pendientes.eliminar(z.string().uuid().parse(id));
  refrescar();
}
