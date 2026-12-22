/** Redondea a céntimos evitando errores de coma flotante (0.1 + 0.2). */
export function redondear(valor: number): number {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

export function sumar(valores: readonly number[]): number {
  return redondear(valores.reduce((total, v) => total + v, 0));
}

/** Convierte lo que escribe una persona ("1,234.50", "12,5", "S/ 30") en número. */
export function interpretarMonto(texto: string | number | null | undefined): number {
  if (typeof texto === "number") return Number.isFinite(texto) ? texto : NaN;
  if (texto == null) return NaN;
  let limpio = String(texto).replace(/[^\d.,-]/g, "");
  if (limpio === "" || limpio === "-") return NaN;
  const tienePunto = limpio.includes(".");
  const tieneComa = limpio.includes(",");
  if (tienePunto && tieneComa) {
    // El último separador es el decimal.
    const decimalEsComa = limpio.lastIndexOf(",") > limpio.lastIndexOf(".");
    limpio = decimalEsComa
      ? limpio.replace(/\./g, "").replace(",", ".")
      : limpio.replace(/,/g, "");
  } else if (tieneComa) {
    const partes = limpio.split(",");
    const ultima = partes[partes.length - 1];
    limpio = partes.length === 2 && ultima.length !== 3 ? limpio.replace(",", ".") : limpio.replace(/,/g, "");
  }
  const n = Number(limpio);
  return Number.isFinite(n) ? n : NaN;
}
