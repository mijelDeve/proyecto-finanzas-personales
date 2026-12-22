import {
  calcularEscenario, calcularPlanDeAhorro, type Escenario, type PlanDeAhorro, type SupuestosMudanza,
} from "../domain/plan-mudanza";
import type { FuenteDeAhorros, SupuestosMudanzaRepository } from "../domain/puertos";

export interface VistaMudanza {
  supuestos: SupuestosMudanza;
  escenarios: [Escenario, Escenario];
  plan: PlanDeAhorro;
}

export class ObtenerPlanMudanza {
  constructor(private readonly supuestos: SupuestosMudanzaRepository, private readonly ahorros: FuenteDeAhorros) {}

  async ejecutar(): Promise<VistaMudanza> {
    const [supuestos, meses] = await Promise.all([this.supuestos.obtener(), this.ahorros.ahorrosPorMes()]);
    return {
      supuestos,
      escenarios: [calcularEscenario(supuestos, 1), calcularEscenario(supuestos, 2)],
      plan: calcularPlanDeAhorro(supuestos, meses),
    };
  }
}

export class GuardarSupuestosMudanza {
  constructor(private readonly supuestos: SupuestosMudanzaRepository) {}

  async ejecutar(datos: SupuestosMudanza): Promise<void> {
    await this.supuestos.guardar({ ...datos, condiciones: datos.condiciones.trim() });
  }
}
