import type { Reloj } from "@/shared/domain/reloj";
import { cicloDeTarjeta, type CicloTarjeta } from "../domain/corte-tarjeta";
import { calcularMeses, type GastosDelMes, type PlanMensual, type ResultadoPlan } from "../domain/plan-mensual";
import type { ConfiguracionTarjetaRepository } from "../domain/plan-mensual-repository";
import type { FuenteDeGastos } from "../domain/puertos";

export interface MesCalculado {
  plan: PlanMensual;
  resultado: ResultadoPlan;
  /** Compras que entran en el corte de este mes. */
  ciclo: CicloTarjeta;
  gastos: GastosDelMes;
}

/**
 * Junta los planes con lo que dicen los movimientos y aplica las fórmulas.
 * Recibe todos los meses en orden porque la deuda de uno pasa al siguiente.
 */
export class CalcularMeses {
  constructor(
    private readonly gastos: FuenteDeGastos,
    private readonly configuracion: ConfiguracionTarjetaRepository,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(planes: PlanMensual[]): Promise<MesCalculado[]> {
    const diaCorte = await this.configuracion.obtenerDiaDeCorte();
    const leidos = await Promise.all(planes.map(async (plan, i) => {
      const ciclo = cicloDeTarjeta(plan, planes[i - 1] ?? null, diaCorte);
      const { gastosDesde } = plan.tarjeta;
      const [gastado, gastosNuevosTarjeta, gastosDelCiclo] = await Promise.all([
        this.gastos.gastadoEnPeriodo(plan.inicioPeriodo, plan.finPeriodo),
        gastosDesde ? this.gastos.cargosDeTarjeta(gastosDesde, ciclo.hasta) : Promise.resolve(0),
        this.gastos.cargosDeTarjeta(ciclo.desde, ciclo.hasta),
      ]);
      return { plan, ciclo, gastos: { gastado, gastosNuevosTarjeta, gastosDelCiclo } };
    }));
    const resultados = calcularMeses(leidos, this.reloj.hoy());
    return leidos.map((l, i) => ({ ...l, resultado: resultados[i] }));
  }
}
