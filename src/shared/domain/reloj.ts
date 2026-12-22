import type { FechaISO } from "./fecha";

/** Puerto para saber "hoy" (en Lima). Se inyecta para poder probar con fechas fijas. */
export interface Reloj {
  hoy(): FechaISO;
}
