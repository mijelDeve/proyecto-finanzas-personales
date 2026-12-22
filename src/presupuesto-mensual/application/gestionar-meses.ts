import type { Reloj } from "@/shared/domain/reloj";
import { crearPlanSiguiente, PlanInvalido, validarPlan, type PlanMensual } from "../domain/plan-mensual";
import type { PlanMensualRepository } from "../domain/plan-mensual-repository";
import type { CalcularMes, MesCalculado } from "./calcular-mes";

export class ListarMeses {
  constructor(private readonly planes: PlanMensualRepository, private readonly calcular: CalcularMes) {}

  async ejecutar(): Promise<MesCalculado[]> {
    const planes = await this.planes.listar();
    return Promise.all(planes.map((p) => this.calcular.ejecutar(p)));
  }
}

export class ObtenerMes {
  constructor(private readonly planes: PlanMensualRepository, private readonly calcular: CalcularMes) {}

  async ejecutar(slug: string): Promise<MesCalculado | null> {
    const plan = await this.planes.buscarPorSlug(slug);
    return plan ? this.calcular.ejecutar(plan) : null;
  }
}

/** El mes cuyo periodo contiene hoy; si no hay, el último que ya empezó; si no, el primero. */
export class ObtenerMesActual {
  constructor(
    private readonly planes: PlanMensualRepository,
    private readonly calcular: CalcularMes,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(): Promise<MesCalculado | null> {
    const hoy = this.reloj.hoy();
    const exacto = await this.planes.buscarPorFecha(hoy);
    if (exacto) return this.calcular.ejecutar(exacto);
    const todos = await this.planes.listar();
    const elegido = [...todos].reverse().find((p) => p.inicioPeriodo <= hoy) ?? todos[0];
    return elegido ? this.calcular.ejecutar(elegido) : null;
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
    private readonly calcular: CalcularMes,
    private readonly generarId: () => string,
  ) {}

  async ejecutar(): Promise<PlanMensual> {
    const todos = await this.planes.listar();
    const ultimo = todos[todos.length - 1];
    if (!ultimo) throw new PlanInvalido("No hay un mes del cual copiar.");
    const { resultado } = await this.calcular.ejecutar(ultimo);
    const nuevo = crearPlanSiguiente(ultimo, resultado, this.generarId);
    if (todos.some((p) => p.slug === nuevo.slug)) throw new PlanInvalido(`${nuevo.nombre} ya existe.`);
    await this.planes.crear(nuevo);
    return nuevo;
  }
}
