import type { ListarMeses } from "@/presupuesto-mensual/application/gestionar-meses";
import type { AhorroDeMes } from "../domain/plan-mudanza";
import type { FuenteDeAhorros } from "../domain/puertos";

/** Adaptador: el ahorro de cada mes sale del módulo de presupuesto mensual. */
export class AhorrosDesdeMeses implements FuenteDeAhorros {
  constructor(private readonly listarMeses: ListarMeses) {}

  async ahorrosPorMes(): Promise<AhorroDeMes[]> {
    const meses = await this.listarMeses.ejecutar();
    return meses.map(({ plan, resultado }) => ({
      nombre: plan.nombre,
      finPeriodo: plan.finPeriodo,
      ahorro: resultado.ahorroDelMes,
      esReal: resultado.ahorroEsReal,
      cerrado: resultado.estado === "Cerrado",
    }));
  }
}
