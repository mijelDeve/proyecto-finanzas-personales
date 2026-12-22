import type { AhorroDeMes, SupuestosMudanza } from "./plan-mudanza";

export interface SupuestosMudanzaRepository {
  obtener(): Promise<SupuestosMudanza>;
  guardar(supuestos: SupuestosMudanza): Promise<void>;
}

/** De dónde sale el ahorro mes a mes (en la hoja: Resumen I5:I8). */
export interface FuenteDeAhorros {
  ahorrosPorMes(): Promise<AhorroDeMes[]>;
}
