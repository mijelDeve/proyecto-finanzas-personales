import { redondear, sumar } from "@/shared/domain/dinero";
import type { FechaISO } from "@/shared/domain/fecha";

export type Companeros = 1 | 2;

/** Supuestos de las pestañas "Mudanza con 1/2 amigos" y "Plan mudanza marzo". Todo dato tuyo. */
export interface SupuestosMudanza {
  sueldoBruto: number;
  afpPorcentaje: number;
  bonoMensual: number;
  alquilerTotal: number;
  servicios: number;
  comida: number;
  pasajes: number;
  aseo: number;
  telefono: number;
  salud: number;
  gata: number;
  cuotaYape: number;
  junta: number;
  gym: number;
  apple: number;
  salidas: number;
  mesesGarantia: number;
  mesesAdelanto: number;
  costoMudanza: number;
  mesesColchon: number;
  companerosElegidos: Companeros;
  /** Ahorro que ya tienes fuera de los meses del plan. */
  ahorroInicial: number;
  fechaMudanza: FechaISO;
  /** "Para que se cumpla": supuestos de los que depende, uno por línea. */
  condiciones: string;
}

export const SUPUESTOS_POR_DEFECTO: SupuestosMudanza = {
  sueldoBruto: 0, afpPorcentaje: 11.37, bonoMensual: 0,
  alquilerTotal: 0, servicios: 0,
  comida: 0, pasajes: 0, aseo: 0, telefono: 0, salud: 0, gata: 0,
  cuotaYape: 0, junta: 0, gym: 0, apple: 0, salidas: 0,
  mesesGarantia: 1, mesesAdelanto: 1, costoMudanza: 0, mesesColchon: 1,
  companerosElegidos: 1, ahorroInicial: 0, fechaMudanza: "2027-02-28",
  condiciones: "Cobrar la grati y el bono\nRenovación del contrato\nNo pasarse del tope de gasto",
};

export interface Escenario {
  companeros: Companeros;
  parte: number;
  ingresoNeto: number;
  vivienda: number;
  porcentajeVivienda: number;
  viviendaSana: boolean;
  necesidades: number;
  deudas: number;
  personal: number;
  totalMes: number;
  sobraAlMes: number;
  entrada: { garantia: number; adelanto: number; mudanza: number; total: number };
}

export function calcularEscenario(s: SupuestosMudanza, companeros: Companeros): Escenario {
  const parte = 1 / (companeros + 1);
  const ingresoNeto = redondear(s.sueldoBruto * (1 - s.afpPorcentaje / 100) + s.bonoMensual);
  const alquilerTuyo = s.alquilerTotal * parte;
  const vivienda = redondear(alquilerTuyo + s.servicios * parte);
  const necesidades = sumar([s.comida, s.pasajes, s.aseo, s.telefono, s.salud, s.gata]);
  const deudas = sumar([s.cuotaYape, s.junta]);
  const personal = sumar([s.gym, s.apple, s.salidas]);
  const totalMes = sumar([vivienda, necesidades, deudas, personal]);
  const porcentajeVivienda = ingresoNeto > 0 ? vivienda / ingresoNeto : 0;
  const garantia = redondear(alquilerTuyo * s.mesesGarantia);
  const adelanto = redondear(alquilerTuyo * s.mesesAdelanto);
  return {
    companeros,
    parte,
    ingresoNeto,
    vivienda,
    porcentajeVivienda,
    viviendaSana: porcentajeVivienda <= 0.35,
    necesidades,
    deudas,
    personal,
    totalMes,
    sobraAlMes: redondear(ingresoNeto - totalMes),
    entrada: { garantia, adelanto, mudanza: redondear(s.costoMudanza), total: sumar([garantia, adelanto, s.costoMudanza]) },
  };
}

export interface AhorroDeMes {
  nombre: string;
  finPeriodo: FechaISO;
  ahorro: number;
  esReal: boolean;
  cerrado: boolean;
}

export interface FilaAhorro extends AhorroDeMes {
  acumulado: number;
  metaAcumulada: number;
  vasBien: boolean;
}

export interface PlanDeAhorro {
  escenario: Escenario;
  colchon: number;
  meta: number;
  yaTienes: number;
  mesesRestantes: number;
  ahorroMinimoMensual: number;
  filas: FilaAhorro[];
  totalAlFinal: number;
  diferencia: number;
  llegas: boolean;
  progreso: number;
}

/**
 * Meta = entrada al depa + colchón (gastos de un mes × meses de colchón).
 * Ahorro mínimo por mes = MAX(0, (meta − lo que ya tienes) / meses que faltan).
 */
export function calcularPlanDeAhorro(s: SupuestosMudanza, meses: readonly AhorroDeMes[]): PlanDeAhorro {
  const escenario = calcularEscenario(s, s.companerosElegidos);
  const colchon = redondear(escenario.totalMes * s.mesesColchon);
  const meta = redondear(escenario.entrada.total + colchon);

  const delPlan = [...meses]
    .filter((m) => m.finPeriodo <= s.fechaMudanza)
    .sort((a, b) => a.finPeriodo.localeCompare(b.finPeriodo));
  const cerrados = delPlan.filter((m) => m.cerrado);
  const yaTienes = redondear(s.ahorroInicial + sumar(cerrados.map((m) => m.ahorro)));
  const mesesRestantes = delPlan.length - cerrados.length;
  const ahorroMinimoMensual = mesesRestantes > 0 ? redondear(Math.max(0, (meta - yaTienes) / mesesRestantes)) : 0;

  let acumulado = s.ahorroInicial;
  let pendientes = 0;
  const filas = delPlan.map((m) => {
    acumulado = redondear(acumulado + m.ahorro);
    const metaAcumulada = m.cerrado ? acumulado : redondear(yaTienes + ahorroMinimoMensual * ++pendientes);
    return { ...m, acumulado, metaAcumulada, vasBien: acumulado + 0.005 >= metaAcumulada };
  });

  const totalAlFinal = filas.length ? filas[filas.length - 1].acumulado : redondear(s.ahorroInicial);
  const diferencia = redondear(totalAlFinal - meta);
  return {
    escenario,
    colchon,
    meta,
    yaTienes,
    mesesRestantes,
    ahorroMinimoMensual,
    filas,
    totalAlFinal,
    diferencia,
    llegas: diferencia >= 0,
    progreso: meta > 0 ? Math.max(0, Math.min(1, totalAlFinal / meta)) : 0,
  };
}
