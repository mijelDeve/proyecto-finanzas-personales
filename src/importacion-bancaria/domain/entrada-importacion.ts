import type { Categoria } from "@/movimientos/domain/categoria";
import type { TipoMovimiento } from "@/movimientos/domain/movimiento";
import type { FechaISO } from "@/shared/domain/fecha";

/** Un movimiento tal como llega de afuera (aviso, API o CSV), antes de validarlo. */
export interface EntradaImportacion {
  fecha: FechaISO;
  hora: string;
  tipo: TipoMovimiento;
  comercio: string;
  monto: number;
  moneda?: "PEN" | "USD";
  categoria?: Categoria;
  /** Si viene, manda sobre la regla automática de "Sí/No". */
  cuentaParaPresupuesto?: boolean;
  nota?: string;
}
