import type { FechaISO } from "@/shared/domain/fecha";
import type { Pendiente } from "./pendiente";
import type { PlanMensual } from "./plan-mensual";

export interface PlanMensualRepository {
  /** Ordenados del más antiguo al más reciente. */
  listar(): Promise<PlanMensual[]>;
  buscarPorSlug(slug: string): Promise<PlanMensual | null>;
  /** El mes cuyo periodo contiene la fecha. */
  buscarPorFecha(fecha: FechaISO): Promise<PlanMensual | null>;
  crear(plan: PlanMensual): Promise<void>;
  /** Guarda datos y reemplaza la lista de pagos fijos. */
  actualizar(plan: PlanMensual): Promise<void>;
}

export interface PendienteRepository {
  listarPorMes(mesId: string): Promise<Pendiente[]>;
  crear(pendiente: Pendiente): Promise<void>;
  marcar(id: string, hecho: boolean): Promise<void>;
  eliminar(id: string): Promise<void>;
}
