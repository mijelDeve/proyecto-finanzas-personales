import type { FechaISO } from "@/shared/domain/fecha";
import type { ContextoPresupuesto } from "@/movimientos/domain/regla-presupuesto";

/** Da los pagos fijos y pasajes del mes al que pertenece una fecha. */
export interface ProveedorDeContexto {
  contextoPara(fecha: FechaISO): Promise<ContextoPresupuesto>;
}
