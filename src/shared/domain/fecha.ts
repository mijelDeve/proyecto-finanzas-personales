/** Fecha de calendario sin hora, siempre en formato AAAA-MM-DD. */
export type FechaISO = string;

export const ZONA_HORARIA = "America/Lima";

export const NOMBRES_MES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
] as const;

const PATRON_ISO = /^\d{4}-\d{2}-\d{2}$/;

export function esFechaISO(valor: unknown): boolean {
  if (typeof valor !== "string" || !PATRON_ISO.test(valor)) return false;
  const [a, m, d] = partes(valor);
  const fecha = new Date(Date.UTC(a, m - 1, d));
  return fecha.getUTCFullYear() === a && fecha.getUTCMonth() === m - 1 && fecha.getUTCDate() === d;
}

function partes(fecha: FechaISO): [number, number, number] {
  return [Number(fecha.slice(0, 4)), Number(fecha.slice(5, 7)), Number(fecha.slice(8, 10))];
}

function aUTC(fecha: FechaISO): number {
  const [a, m, d] = partes(fecha);
  return Date.UTC(a, m - 1, d);
}

function desdeUTC(ms: number): FechaISO {
  return new Date(ms).toISOString().slice(0, 10);
}

export function crearFecha(anio: number, mes: number, dia: number): FechaISO {
  const ultimo = diasDelMes(anio, mes);
  return desdeUTC(Date.UTC(anio, mes - 1, Math.min(dia, ultimo)));
}

export function diasDelMes(anio: number, mes: number): number {
  return new Date(Date.UTC(anio, mes, 0)).getUTCDate();
}

export function hoyEnLima(ahora: Date = new Date()): FechaISO {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA_HORARIA, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(ahora);
}

export function horaEnLima(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: ZONA_HORARIA, hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(ahora);
}

/** Días de `desde` a `hasta` (positivo si `hasta` es posterior). */
export function diasEntre(desde: FechaISO, hasta: FechaISO): number {
  return Math.round((aUTC(hasta) - aUTC(desde)) / 86_400_000);
}

export function sumarDias(fecha: FechaISO, dias: number): FechaISO {
  return desdeUTC(aUTC(fecha) + dias * 86_400_000);
}

/** Suma meses manteniendo el día; si no existe (31 → febrero) usa el último del mes. */
export function sumarMeses(fecha: FechaISO, meses: number): FechaISO {
  const [a, m, d] = partes(fecha);
  const total = a * 12 + (m - 1) + meses;
  return crearFecha(Math.floor(total / 12), (total % 12) + 1, d);
}

export function esUltimoDiaDelMes(fecha: FechaISO): boolean {
  const [a, m, d] = partes(fecha);
  return d === diasDelMes(a, m);
}

export function maxFecha(a: FechaISO, b: FechaISO): FechaISO {
  return a > b ? a : b;
}

export function estaEntre(fecha: FechaISO, desde: FechaISO, hasta: FechaISO): boolean {
  return fecha >= desde && fecha <= hasta;
}

export function anioMes(fecha: FechaISO): { anio: number; mes: number } {
  const [anio, mes] = partes(fecha);
  return { anio, mes };
}
