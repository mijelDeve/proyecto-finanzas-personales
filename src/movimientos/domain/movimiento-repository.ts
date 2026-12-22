import type { FechaISO } from "@/shared/domain/fecha";
import type { Categoria } from "./categoria";
import type { DatosMovimiento, Movimiento } from "./movimiento";

export interface FiltroMovimientos {
  desde?: FechaISO;
  hasta?: FechaISO;
  categoria?: Categoria;
  texto?: string;
  limite?: number;
}

export interface TotalPorCategoria {
  categoria: Categoria;
  total: number;
  cantidad: number;
}

/** Puerto de salida: dónde se guardan los movimientos. */
export interface MovimientoRepository {
  listar(filtro?: FiltroMovimientos): Promise<Movimiento[]>;
  buscarPorId(id: string): Promise<Movimiento | null>;
  /** Claves fecha|hora|monto existentes en el rango, para no duplicar. */
  clavesExistentes(desde: FechaISO, hasta: FechaISO): Promise<Set<string>>;
  crear(datos: DatosMovimiento): Promise<Movimiento>;
  /** Escribe varios en una sola transacción (todo o nada). */
  crearVarios(datos: DatosMovimiento[]): Promise<Movimiento[]>;
  actualizar(movimiento: Movimiento): Promise<void>;
  eliminar(id: string): Promise<void>;
  /** SUMIFS por fecha y "Sí". */
  sumarParaPresupuesto(desde: FechaISO, hasta: FechaISO): Promise<number>;
  /** Cargos a la tarjeta (consumos, Plin con tarjeta y devoluciones) en el rango. */
  sumarCargosDeTarjeta(desde: FechaISO, hasta: FechaISO): Promise<number>;
  totalesPorCategoria(desde?: FechaISO, hasta?: FechaISO): Promise<TotalPorCategoria[]>;
}
