import { crearFecha, sumarDias, type FechaISO } from "@/shared/domain/fecha";
import { PlanInvalido, type PlanMensual } from "./plan-mensual";

export const DIA_DE_CORTE_POR_DEFECTO = 26;

export interface CicloTarjeta {
  desde: FechaISO;
  hasta: FechaISO;
}

type PlanConCorte = Pick<PlanMensual, "anio" | "mes" | "tarjeta">;

export function validarDiaDeCorte(dia: number): number {
  if (!Number.isInteger(dia) || dia < 1 || dia > 31) throw new PlanInvalido("El día de corte debe estar entre 1 y 31.");
  return dia;
}

/** El corte escrito en el mes o, si está vacío, el del día configurado (31 en febrero → 28). */
export function corteDelMes(plan: PlanConCorte, diaCorte: number): FechaISO {
  return plan.tarjeta.fechaCorte ?? crearFecha(plan.anio, plan.mes, diaCorte);
}

/** Del día siguiente al corte anterior hasta el corte de este mes. */
export function cicloDeTarjeta(plan: PlanConCorte, anterior: PlanConCorte | null, diaCorte: number): CicloTarjeta {
  const corteAnterior = anterior
    ? corteDelMes(anterior, diaCorte)
    : plan.mes === 1 ? crearFecha(plan.anio - 1, 12, diaCorte) : crearFecha(plan.anio, plan.mes - 1, diaCorte);
  return { desde: sumarDias(corteAnterior, 1), hasta: corteDelMes(plan, diaCorte) };
}

/**
 * Al cambiar el día configurado, mueve el corte de los meses que aún no cierran.
 * Los que tienen una fecha puesta a mano (distinta a la del día anterior) no se tocan.
 */
export function cortesPorMover(
  planes: readonly PlanMensual[], diaAnterior: number, diaNuevo: number, hoy: FechaISO,
): { mesId: string; fechaCorte: FechaISO }[] {
  return planes
    .filter((p) => p.finPeriodo >= hoy && p.tarjeta.fechaCorte === crearFecha(p.anio, p.mes, diaAnterior))
    .map((p) => ({ mesId: p.id, fechaCorte: crearFecha(p.anio, p.mes, diaNuevo) }));
}
