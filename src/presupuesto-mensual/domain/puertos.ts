import type { FechaISO } from "@/shared/domain/fecha";

/** Lo que el plan necesita leer de "Movimientos" (las fórmulas SUMIFS). */
export interface FuenteDeGastos {
  gastadoEnPeriodo(desde: FechaISO, hasta: FechaISO): Promise<number>;
  cargosDeTarjeta(desde: FechaISO, hasta: FechaISO): Promise<number>;
}
