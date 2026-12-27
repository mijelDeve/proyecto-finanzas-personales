import { redondear, sumar } from "@/shared/domain/dinero";
import {
  NOMBRES_MES, crearFecha, diasEntre, esUltimoDiaDelMes, maxFecha, sumarMeses, type FechaISO,
} from "@/shared/domain/fecha";

export interface PagoFijo {
  id: string;
  concepto: string;
  monto: number;
  /** Se cobra con la tarjeta: ya va dentro del estado de cuenta. */
  enTarjeta: boolean;
  /** Palabras del comercio que confirman este pago (p. ej. "claro"). */
  palabrasClave: string[];
}

export interface EstadoTarjeta {
  /** "Consumido según Interbank" (dato que copias de la app). */
  consumidoSegunBanco: number;
  /** Desde qué fecha se suman los gastos nuevos (el día siguiente al que miraste la app). */
  gastosDesde: FechaISO | null;
  /** Vacío = el día de corte configurado. */
  fechaCorte: FechaISO | null;
}

export interface PlanMensual {
  id: string;
  slug: string;
  nombre: string;
  anio: number;
  mes: number;
  inicioPeriodo: FechaISO;
  finPeriodo: FechaISO;
  sueldo: number;
  otrosIngresos: number;
  pagosFijos: PagoFijo[];
  pasajesCostoDia: number;
  pasajesDias: number;
  /** Vacío = lo que el mes anterior dejó en negativo. Un número (incluso 0) manda sobre el cálculo. */
  deudaAnterior: number | null;
  gastoEstimado: number;
  gastosExtra: number;
  tarjeta: EstadoTarjeta;
  /** "Plata real que juntas": lo que quedó del sueldo después de pagar todo. Vacío = se usa el estimado. */
  ahorroReal: number | null;
  notas: string;
}

export type EstadoMes = "Cerrado" | "En curso" | "Estimado";

export interface ResultadoPlan {
  totalIngresos: number;
  pagosFijosSinPasajes: number;
  pasajesDelMes: number;
  totalPagosFijos: number;
  gastoMensualAplicado: number;
  teSobraria: number;
  gastado: number;
  teQueda: number;
  diasQueFaltan: number;
  puedesGastarPorDia: number;
  porcentajeGastado: number;
  estado: EstadoMes;
  /** La deuda que se resta en este mes: la escrita a mano o la que dejó el mes anterior. */
  deudaAnterior: number;
  deudaEsManual: boolean;
  /** Deuda de la tarjeta al corte. Se muestra, pero no baja "Te sobraría": esas compras ya cuentan como gasto. */
  tarjeta: { consumido: number; gastosNuevos: number; total: number; esAutomatica: boolean };
  efectivoTrasPagos: number;
  ahorroDelMes: number;
  ahorroEsReal: boolean;
}

export interface GastosDelMes {
  /** SUMIFS de Movimientos en el periodo con "Sí". */
  gastado: number;
  /** Cargos a la tarjeta desde `gastosDesde` hasta el corte. */
  gastosNuevosTarjeta: number;
  /** Todos los cargos a la tarjeta entre el corte anterior y el de este mes. */
  gastosDelCiclo: number;
}

export interface DatosCalculados extends GastosDelMes {
  /** Lo que el mes anterior dejó en negativo (0 si cerró bien). */
  deudaArrastrada: number;
}

export class PlanInvalido extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "PlanInvalido";
  }
}

export function estadoDelMes(plan: Pick<PlanMensual, "inicioPeriodo" | "finPeriodo">, hoy: FechaISO): EstadoMes {
  if (hoy > plan.finPeriodo) return "Cerrado";
  if (hoy >= plan.inicioPeriodo) return "En curso";
  return "Estimado";
}

/** Las fórmulas de la plantilla (sección 2.2), filas 7 a 40. */
export function calcularPlan(plan: PlanMensual, datos: DatosCalculados, hoy: FechaISO): ResultadoPlan {
  const totalIngresos = redondear(plan.sueldo + plan.otrosIngresos); // B7
  const pagosFijosSinPasajes = sumar(plan.pagosFijos.map((p) => p.monto)); // SUM(B10:B16)
  const pasajesDelMes = redondear(plan.pasajesCostoDia * plan.pasajesDias); // B19
  const totalPagosFijos = redondear(pagosFijosSinPasajes + pasajesDelMes); // B20
  const gastado = redondear(datos.gastado); // B37
  const gastoMensualAplicado = Math.max(plan.gastoEstimado, gastado); // B31
  const deudaEsManual = plan.deudaAnterior !== null;
  const deudaAnterior = redondear(plan.deudaAnterior ?? datos.deudaArrastrada); // B23
  const teSobraria = redondear(
    totalIngresos - totalPagosFijos - deudaAnterior - gastoMensualAplicado - plan.gastosExtra,
  ); // B32
  const teQueda = redondear(plan.gastoEstimado - gastado); // B38
  const diasQueFaltan = Math.max(0, diasEntre(maxFecha(hoy, plan.inicioPeriodo), plan.finPeriodo) + 1); // B39
  const puedesGastarPorDia = diasQueFaltan === 0 ? 0 : redondear(teQueda / diasQueFaltan); // B40

  const consumido = redondear(plan.tarjeta.consumidoSegunBanco);
  // Sin nada copiado del banco, la deuda sale de los movimientos del ciclo.
  const esAutomatica = consumido === 0 && !plan.tarjeta.gastosDesde;
  const gastosNuevos = esAutomatica
    ? redondear(datos.gastosDelCiclo)
    : plan.tarjeta.gastosDesde ? redondear(datos.gastosNuevosTarjeta) : 0;
  const totalTarjeta = redondear(consumido + gastosNuevos);

  // Pagos con el sueldo: ingresos − tarjeta − pagos fijos que no van en la tarjeta − pasajes.
  const fijosFueraDeTarjeta = sumar(plan.pagosFijos.filter((p) => !p.enTarjeta).map((p) => p.monto));
  const efectivoTrasPagos = redondear(totalIngresos - totalTarjeta - fijosFueraDeTarjeta - pasajesDelMes - deudaAnterior);

  return {
    totalIngresos,
    pagosFijosSinPasajes,
    pasajesDelMes,
    totalPagosFijos,
    gastoMensualAplicado,
    teSobraria,
    gastado,
    teQueda,
    diasQueFaltan,
    puedesGastarPorDia,
    porcentajeGastado: plan.gastoEstimado > 0 ? gastado / plan.gastoEstimado : gastado > 0 ? 1 : 0,
    estado: estadoDelMes(plan, hoy),
    deudaAnterior,
    deudaEsManual,
    tarjeta: { consumido, gastosNuevos, total: totalTarjeta, esAutomatica },
    efectivoTrasPagos,
    ahorroDelMes: plan.ahorroReal ?? teSobraria,
    ahorroEsReal: plan.ahorroReal !== null,
  };
}

export function deudaQueDeja(resultado: Pick<ResultadoPlan, "teSobraria">): number {
  return resultado.teSobraria < 0 ? redondear(-resultado.teSobraria) : 0;
}

/**
 * Calcula los meses en orden: lo que uno deja en negativo es deuda del siguiente.
 * El negativo que ya pasó al mes siguiente se descuenta del ahorro de este,
 * para que el ahorro acumulado no lo reste dos veces.
 */
export function calcularMeses(meses: readonly { plan: PlanMensual; gastos: GastosDelMes }[], hoy: FechaISO): ResultadoPlan[] {
  const resultados: ResultadoPlan[] = [];
  for (const { plan, gastos } of meses) {
    const anterior = resultados[resultados.length - 1];
    const deudaArrastrada = anterior ? deudaQueDeja(anterior) : 0;
    const resultado = calcularPlan(plan, { ...gastos, deudaArrastrada }, hoy);
    if (anterior && !anterior.ahorroEsReal) {
      anterior.ahorroDelMes = redondear(anterior.ahorroDelMes + Math.min(deudaArrastrada, resultado.deudaAnterior));
    }
    resultados.push(resultado);
  }
  return resultados;
}

export function slugDeMes(anio: number, mes: number): string {
  return `${NOMBRES_MES[mes - 1].toLowerCase()}-${anio}`;
}

export function nombreDeMes(anio: number, mes: number): string {
  return `${NOMBRES_MES[mes - 1]} ${anio}`;
}

export function validarPlan(plan: PlanMensual): PlanMensual {
  if (plan.finPeriodo < plan.inicioPeriodo) throw new PlanInvalido("El fin del periodo no puede ser antes del inicio.");
  const montos = [
    plan.sueldo, plan.otrosIngresos, plan.pasajesCostoDia, plan.deudaAnterior ?? 0,
    plan.gastoEstimado, plan.gastosExtra, plan.tarjeta.consumidoSegunBanco,
    ...plan.pagosFijos.map((p) => p.monto),
  ];
  if (montos.some((m) => !Number.isFinite(m))) throw new PlanInvalido("Hay un monto que no es un número.");
  if (montos.some((m) => m < 0)) throw new PlanInvalido("Los montos del plan no pueden ser negativos.");
  if (!Number.isInteger(plan.pasajesDias) || plan.pasajesDias < 0 || plan.pasajesDias > 31) {
    throw new PlanInvalido("Los días de pasajes deben estar entre 0 y 31.");
  }
  if (plan.pagosFijos.some((p) => !p.concepto.trim())) throw new PlanInvalido("Cada pago fijo necesita un nombre.");
  return {
    ...plan,
    notas: plan.notas.trim(),
    pagosFijos: plan.pagosFijos.map((p) => ({
      ...p,
      concepto: p.concepto.trim(),
      monto: redondear(p.monto),
      palabrasClave: p.palabrasClave.map((c) => c.trim()).filter(Boolean),
    })),
  };
}

/**
 * "Crear un mes nuevo" (sección 5): duplica el último mes con formato Diciembre,
 * corre el periodo un mes y deja la deuda en automático (la calcula `calcularMeses`).
 */
export function crearPlanSiguiente(
  anterior: PlanMensual,
  diaCorte: number,
  generarId: () => string,
): PlanMensual {
  const total = anterior.anio * 12 + anterior.mes; // mes siguiente (base 0 + 1)
  const anio = Math.floor(total / 12);
  const mes = (total % 12) + 1;
  const inicioPeriodo = sumarMeses(anterior.inicioPeriodo, 1);
  const finPeriodo = esUltimoDiaDelMes(anterior.finPeriodo)
    ? crearFecha(anio, mes, 31)
    : sumarMeses(anterior.finPeriodo, 1);

  return {
    ...anterior,
    id: generarId(),
    slug: slugDeMes(anio, mes),
    nombre: nombreDeMes(anio, mes),
    anio,
    mes,
    inicioPeriodo,
    finPeriodo,
    otrosIngresos: 0,
    deudaAnterior: null,
    gastosExtra: 0,
    pagosFijos: anterior.pagosFijos.map((p) => ({ ...p, id: generarId() })),
    tarjeta: { consumidoSegunBanco: 0, gastosDesde: null, fechaCorte: crearFecha(anio, mes, diaCorte) },
    ahorroReal: null,
    notas: "",
  };
}
