import "server-only";
import type { Pool } from "pg";
import type { FechaISO } from "@/shared/domain/fecha";
import { enTransaccion } from "@/shared/infrastructure/postgres";
import { DIA_DE_CORTE_POR_DEFECTO } from "../domain/corte-tarjeta";
import type { ConfiguracionTarjetaRepository } from "../domain/plan-mensual-repository";

export class PostgresConfiguracionTarjetaRepository implements ConfiguracionTarjetaRepository {
  constructor(private readonly pool: Pool) {}

  async obtenerDiaDeCorte(): Promise<number> {
    const { rows } = await this.pool.query<{ dia_corte: number }>("SELECT dia_corte FROM configuracion WHERE id = 1");
    return rows[0]?.dia_corte ?? DIA_DE_CORTE_POR_DEFECTO;
  }

  guardarDiaDeCorte(dia: number, cortes: { mesId: string; fechaCorte: FechaISO }[]): Promise<void> {
    return enTransaccion(async (cliente) => {
      await cliente.query(
        `INSERT INTO configuracion (id, dia_corte) VALUES (1, $1)
         ON CONFLICT (id) DO UPDATE SET dia_corte = EXCLUDED.dia_corte, actualizado_en = now()`,
        [dia],
      );
      for (const c of cortes) {
        await cliente.query("UPDATE meses SET tarjeta_fecha_corte = $2, actualizado_en = now() WHERE id = $1", [c.mesId, c.fechaCorte]);
      }
    });
  }
}
