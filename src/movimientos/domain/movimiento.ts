import { redondear } from "@/shared/domain/dinero";
import { esFechaISO, type FechaISO } from "@/shared/domain/fecha";
import { CATEGORIAS, type Categoria } from "./categoria";

export const TIPOS_MOVIMIENTO = [
  "Consumo",
  "Plin/Yape",
  "Plin con tarjeta",
  "Devolución",
  "Ajuste",
  "Pago de tarjeta",
] as const;
export type TipoMovimiento = (typeof TIPOS_MOVIMIENTO)[number];

/** Tipos que se cargan a la tarjeta de crédito (suman al estado de cuenta). */
export const TIPOS_DE_TARJETA: readonly TipoMovimiento[] = ["Consumo", "Plin con tarjeta", "Devolución"];

export type OrigenMovimiento = "manual" | "interbank" | "api" | "csv" | "hoja";

export interface Movimiento {
  id: string;
  fecha: FechaISO;
  /** "HH:MM" en hora de Lima. */
  hora: string;
  tipo: TipoMovimiento;
  comercio: string;
  categoria: Categoria;
  /** Soles. Negativo para devoluciones. */
  monto: number;
  /** Columna G: solo lo marcado "Sí" se descuenta del gasto mensual. */
  cuentaParaPresupuesto: boolean;
  nota: string;
  origen: OrigenMovimiento;
}

export type DatosMovimiento = Omit<Movimiento, "id">;

export class MovimientoInvalido extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "MovimientoInvalido";
  }
}

/** Acepta "14:36", "'14:36", "9:05", "2:36 p. m.", "14:36:10". Devuelve "HH:MM". */
export function normalizarHora(valor: string): string {
  const texto = valor.trim().replace(/^'/, "").toLowerCase();
  const m = texto.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(a\.?\s?m\.?|p\.?\s?m\.?)?$/);
  if (!m) throw new MovimientoInvalido(`La hora "${valor}" no es válida (usa HH:MM).`);
  let horas = Number(m[1]);
  const minutos = Number(m[2]);
  const sufijo = m[3]?.replace(/[\s.]/g, "");
  if (sufijo === "pm" && horas < 12) horas += 12;
  if (sufijo === "am" && horas === 12) horas = 0;
  if (horas > 23 || minutos > 59) throw new MovimientoInvalido(`La hora "${valor}" no es válida.`);
  return `${String(horas).padStart(2, "0")}:${String(minutos).padStart(2, "0")}`;
}

/** Valida y normaliza. El monto de una devolución siempre queda negativo. */
export function validarMovimiento(datos: DatosMovimiento): DatosMovimiento {
  if (!esFechaISO(datos.fecha)) throw new MovimientoInvalido("La fecha no es válida.");
  if (!TIPOS_MOVIMIENTO.includes(datos.tipo)) throw new MovimientoInvalido(`Tipo desconocido: ${datos.tipo}.`);
  const comercio = datos.comercio.trim().replace(/\s+/g, " ");
  if (!comercio) throw new MovimientoInvalido("Falta el comercio o destinatario.");
  if (!Number.isFinite(datos.monto) || datos.monto === 0) throw new MovimientoInvalido("El monto debe ser distinto de cero.");

  let monto = redondear(datos.monto);
  if (datos.tipo === "Devolución") monto = -Math.abs(monto);
  else if (datos.tipo !== "Ajuste") monto = Math.abs(monto);

  return {
    ...datos,
    hora: normalizarHora(datos.hora),
    comercio,
    categoria: CATEGORIAS.includes(datos.categoria) ? datos.categoria : "Otros",
    monto,
    nota: datos.nota.trim(),
  };
}

/** Regla de la hoja: un movimiento ya existe si coinciden fecha, hora y monto. */
export function claveDeDuplicado(m: Pick<Movimiento, "fecha" | "hora" | "monto">): string {
  return `${m.fecha}|${m.hora}|${redondear(m.monto).toFixed(2)}`;
}

export function esDuplicado(a: Pick<Movimiento, "fecha" | "hora" | "monto">, b: Pick<Movimiento, "fecha" | "hora" | "monto">): boolean {
  return claveDeDuplicado(a) === claveDeDuplicado(b);
}

export function ordenarCronologicamente<T extends Pick<Movimiento, "fecha" | "hora">>(lista: T[]): T[] {
  return [...lista].sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
}
