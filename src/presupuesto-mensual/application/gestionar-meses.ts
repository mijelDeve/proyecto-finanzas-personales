import { estaEntre, type FechaISO } from "@/shared/domain/fecha";
import type { Reloj } from "@/shared/domain/reloj";
import { crearPlanSiguiente, PlanInvalido, validarPlan, type PlanMensual } from "../domain/plan-mensual";
import type { ConfiguracionTarjetaRepository, PlanMensualRepository } from "../domain/plan-mensual-repository";
import type { CalcularMeses, MesCalculado } from "./calcular-mes";

export class ListarMeses {
  constructor(private readonly planes: PlanMensualRepository, private readonly calcular: CalcularMeses) {}

  async ejecutar(): Promise<MesCalculado[]> {
    return this.calcular.ejecutar(await this.planes.listar());
  }
}

/** El mes cuyo periodo contiene hoy; si no hay, el último que ya empezó; si no, el primero. */
export function elegirMesActual(meses: readonly MesCalculado[], hoy: FechaISO): MesCalculado | null {
  const recientes = [...meses].sort((a, b) => b.plan.inicioPeriodo.localeCompare(a.plan.inicioPeriodo));
  return recientes.find((m) => estaEntre(hoy, m.plan.inicioPeriodo, m.plan.finPeriodo))
    ?? recientes.find((m) => m.plan.inicioPeriodo <= hoy)
    ?? meses[0]
    ?? null;
}

export class ObtenerMesActual {
  constructor(private readonly listarMeses: ListarMeses, private readonly reloj: Reloj) {}

  async ejecutar(): Promise<MesCalculado | null> {
    return elegirMesActual(await this.listarMeses.ejecutar(), this.reloj.hoy());
  }
}

export class GuardarPlan {
  constructor(private readonly planes: PlanMensualRepository) {}

  async ejecutar(plan: PlanMensual): Promise<PlanMensual> {
    const actual = await this.planes.buscarPorSlug(plan.slug);
    if (!actual || actual.id !== plan.id) throw new PlanInvalido("Ese mes no existe.");
    const valido = validarPlan({ ...plan, anio: actual.anio, mes: actual.mes, nombre: actual.nombre });
    await this.planes.actualizar(valido);
    return valido;
  }
}

/** "Fin de mes: copiar la pestaña del mes como plantilla para el mes siguiente". */
export class CrearMesSiguiente {
  constructor(
    private readonly planes: PlanMensualRepository,
    private readonly configuracion: ConfiguracionTarjetaRepository,
    private readonly generarId: () => string,
  ) {}

  async ejecutar(): Promise<PlanMensual> {
    const [todos, diaCorte] = await Promise.all([this.planes.listar(), this.configuracion.obtenerDiaDeCorte()]);
    const ultimo = todos[todos.length - 1];
    if (!ultimo) throw new PlanInvalido("No hay un mes del cual copiar.");
    const nuevo = crearPlanSiguiente(ultimo, diaCorte, this.generarId);
    if (todos.some((p) => p.slug === nuevo.slug)) throw new PlanInvalido(`${nuevo.nombre} ya existe.`);
    await this.planes.crear(nuevo);
    return nuevo;
  }
}
