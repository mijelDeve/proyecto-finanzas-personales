import type { Reloj } from "@/shared/domain/reloj";
import { calcularPlan, type PlanMensual, type ResultadoPlan } from "../domain/plan-mensual";
import type { FuenteDeGastos } from "../domain/puertos";

export interface MesCalculado {
  plan: PlanMensual;
  resultado: ResultadoPlan;
}

/** Junta el plan con lo que dicen los movimientos y aplica las fórmulas. */
export class CalcularMes {
  constructor(private readonly gastos: FuenteDeGastos, private readonly reloj: Reloj) {}

  async ejecutar(plan: PlanMensual): Promise<MesCalculado> {
    const { gastosDesde, fechaCorte } = plan.tarjeta;
    const [gastado, gastosNuevosTarjeta] = await Promise.all([
      this.gastos.gastadoEnPeriodo(plan.inicioPeriodo, plan.finPeriodo),
      gastosDesde ? this.gastos.cargosDeTarjeta(gastosDesde, fechaCorte ?? plan.finPeriodo) : Promise.resolve(0),
    ]);
    return { plan, resultado: calcularPlan(plan, { gastado, gastosNuevosTarjeta }, this.reloj.hoy()) };
  }
}
