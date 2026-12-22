import { contenedor } from "@/shared/infrastructure/contenedor";
import { verificarToken } from "@/shared/infrastructure/autorizacion-api";

export const dynamic = "force-dynamic";

/** Parte C: los datos del mensaje diario (te queda, por día, tarjeta, alertas). */
export async function GET(peticion: Request) {
  const rechazo = verificarToken(peticion);
  if (rechazo) return rechazo;
  const t = await contenedor().obtenerTablero.ejecutar();
  return Response.json({
    hoy: t.hoy,
    mes: t.mes && { nombre: t.mes.plan.nombre, ...t.mes.resultado },
    gastadoAyer: t.gastadoAyer,
    alertas: t.alertas,
    metaMudanza: { meta: t.ahorro.meta, totalAlFinal: t.ahorro.totalAlFinal, llegas: t.ahorro.llegas, diferencia: t.ahorro.diferencia },
  });
}
