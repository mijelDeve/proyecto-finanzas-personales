import type { MovimientoRepository } from "@/movimientos/domain/movimiento-repository";
import type { FechaISO } from "@/shared/domain/fecha";
import type { FuenteDeGastos } from "../domain/puertos";

/** Adaptador: las fórmulas SUMIFS del plan se resuelven contra el repositorio de movimientos. */
export class GastosDesdeMovimientos implements FuenteDeGastos {
  constructor(private readonly movimientos: MovimientoRepository) {}

  gastadoEnPeriodo(desde: FechaISO, hasta: FechaISO): Promise<number> {
    return this.movimientos.sumarParaPresupuesto(desde, hasta);
  }

  cargosDeTarjeta(desde: FechaISO, hasta: FechaISO): Promise<number> {
    return this.movimientos.sumarCargosDeTarjeta(desde, hasta);
  }
}
