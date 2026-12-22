import { separarCeldas } from "./archivo-csv";

/** Una celda tal como la devuelve Google Sheets (sin formato). */
export type CeldaHoja = string | number | boolean | null | undefined;

export interface SincronizacionHoja {
  inicio: Date;
  fin: Date | null;
  filas: number;
  agregadas: number;
  repetidas: number;
  conError: Array<{ linea: number; comercio: string; motivo: string }>;
  nuevas: Array<{ fecha: string; hora: string; comercio: string; monto: number }>;
  error: string | null;
}

/** Sheets guarda las fechas como días desde el 30/12/1899. */
export function serialAFecha(serial: number): string {
  const ms = Date.UTC(1899, 11, 30) + Math.floor(serial) * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

/** Sheets guarda las horas como fracción del día (0.5 = 12:00). */
function fraccionAHora(valor: number): string {
  const minutos = Math.round((valor % 1) * 24 * 60);
  return `${String(Math.floor(minutos / 60) % 24).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;
}

function aTexto(celda: CeldaHoja, columna: number, encabezado: string): string {
  if (celda === null || celda === undefined) return "";
  if (typeof celda === "number") {
    const titulo = encabezado.toLowerCase();
    if (columna === 0 || titulo.startsWith("fecha")) return serialAFecha(celda);
    if (titulo.startsWith("hora")) return fraccionAHora(celda);
    return String(celda);
  }
  return String(celda);
}

function citar(valor: string): string {
  return /[",\n\r]/.test(valor) ? `"${valor.replace(/"/g, '""')}"` : valor;
}

/**
 * Convierte las filas de la pestaña "Movimientos" en el CSV que entiende el importador
 * (mismos encabezados de la hoja). La línea N del CSV es la fila N de la hoja.
 */
export function filasHojaACsv(filas: CeldaHoja[][]): string {
  const [encabezado = [], ...resto] = filas;
  const titulos = encabezado.map((c) => String(c ?? ""));
  const lineas = [titulos.map(citar).join(",")];
  for (const fila of resto) {
    const celdas = titulos.map((t, i) => aTexto(fila[i], i, t));
    // Las vacías se dejan (el lector las salta) para que la línea coincida con la fila de la hoja.
    lineas.push(celdas.map(citar).join(","));
  }
  return lineas.join("\n");
}

// Reexportado para pruebas: el CSV generado debe poder leerse de vuelta.
export { separarCeldas };
