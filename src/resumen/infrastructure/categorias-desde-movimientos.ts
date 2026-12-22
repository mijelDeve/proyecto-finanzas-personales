import type { MovimientoRepository, TotalPorCategoria } from "@/movimientos/domain/movimiento-repository";
import type { FuenteDeCategorias } from "../application/construir-resumen";

export class CategoriasDesdeMovimientos implements FuenteDeCategorias {
  constructor(private readonly movimientos: MovimientoRepository) {}

  totalesPorCategoria(): Promise<TotalPorCategoria[]> {
    return this.movimientos.totalesPorCategoria();
  }
}
