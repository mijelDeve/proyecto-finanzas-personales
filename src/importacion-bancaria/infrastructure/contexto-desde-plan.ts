import type { ContextoPresupuesto } from "@/movimientos/domain/regla-presupuesto";
import type { PlanMensualRepository } from "@/presupuesto-mensual/domain/plan-mensual-repository";
import type { FechaISO } from "@/shared/domain/fecha";
import type { ProveedorDeContexto } from "../domain/puertos";

/** Adaptador: los pagos fijos y pasajes salen del plan del mes de cada movimiento. */
export class ContextoDesdePlan implements ProveedorDeContexto {
  private readonly cache = new Map<string, Promise<ContextoPresupuesto>>();

  constructor(private readonly planes: PlanMensualRepository) {}

  contextoPara(fecha: FechaISO): Promise<ContextoPresupuesto> {
    let contexto = this.cache.get(fecha);
    if (!contexto) {
      contexto = this.planes.buscarPorFecha(fecha).then((plan) => ({
        pagosFijos: plan?.pagosFijos ?? [],
        pasajesEstimados: plan ? plan.pasajesCostoDia * plan.pasajesDias > 0 : false,
      }));
      this.cache.set(fecha, contexto);
    }
    return contexto;
  }
}
