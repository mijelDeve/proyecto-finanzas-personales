import { revalidatePath } from "next/cache";
import { z } from "zod";
import { contenedor } from "@/shared/infrastructure/contenedor";
import { verificarToken } from "@/shared/infrastructure/autorizacion-api";
import { CATEGORIAS } from "@/movimientos/domain/categoria";
import { TIPOS_MOVIMIENTO } from "@/movimientos/domain/movimiento";

const movimiento = z.object({
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  hora: z.string().min(3),
  tipo: z.enum(TIPOS_MOVIMIENTO),
  comercio: z.string().min(1),
  monto: z.number().finite(),
  moneda: z.enum(["PEN", "USD"]).optional(),
  categoria: z.enum(CATEGORIAS).optional(),
  cuentaParaPresupuesto: z.boolean().optional(),
  nota: z.string().optional(),
});

const cuerpo = z.union([
  z.object({ movimientos: z.array(movimiento).max(500) }),
  z.object({ avisos: z.array(z.string().max(20_000)).max(200) }),
  z.object({ csv: z.string().max(2_000_000), simular: z.boolean().optional() }),
]);

/** Parte A de la tarea programada: agrega solo los movimientos nuevos. */
export async function POST(peticion: Request) {
  const rechazo = verificarToken(peticion);
  if (rechazo) return rechazo;

  const leido = cuerpo.safeParse(await peticion.json().catch(() => null));
  if (!leido.success) {
    return Response.json({ error: "Cuerpo inválido", detalle: leido.error.issues.slice(0, 5) }, { status: 400 });
  }

  const c = contenedor();
  if ("csv" in leido.data) {
    const csv = c.importarCsv();
    const revision = leido.data.simular ? await csv.revisar(leido.data.csv) : await csv.confirmar(leido.data.csv);
    if (revision.agregadas) for (const ruta of ["/", "/movimientos", "/meses", "/resumen", "/mudanza"]) revalidatePath(ruta, "layout");
    return Response.json(revision, { status: revision.errores.length ? 400 : 200 });
  }
  const resultado =
    "movimientos" in leido.data
      ? await c.importarMovimientos("api").ejecutar(leido.data.movimientos)
      : await c.importarAvisos().ejecutar(leido.data.avisos.join("\n---\n"));

  for (const ruta of ["/", "/movimientos", "/meses", "/resumen", "/mudanza"]) revalidatePath(ruta, "layout");
  const mes = await c.obtenerMesActual.ejecutar();

  return Response.json({
    agregados: resultado.agregados,
    duplicados: resultado.duplicados.length,
    rechazados: resultado.rechazados,
    alertas: resultado.alertas,
    mes: mes && { nombre: mes.plan.nombre, ...mes.resultado },
  });
}
