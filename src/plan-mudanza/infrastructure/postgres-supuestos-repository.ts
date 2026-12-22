import "server-only";
import type { Pool } from "pg";
import { SUPUESTOS_POR_DEFECTO, type SupuestosMudanza } from "../domain/plan-mudanza";
import type { SupuestosMudanzaRepository } from "../domain/puertos";

export class PostgresSupuestosMudanzaRepository implements SupuestosMudanzaRepository {
  constructor(private readonly pool: Pool) {}

  async obtener(): Promise<SupuestosMudanza> {
    const { rows } = await this.pool.query<{ supuestos: Partial<SupuestosMudanza> }>(
      "SELECT supuestos FROM plan_mudanza WHERE id = 1",
    );
    return { ...SUPUESTOS_POR_DEFECTO, ...(rows[0]?.supuestos ?? {}) };
  }

  async guardar(supuestos: SupuestosMudanza): Promise<void> {
    await this.pool.query(
      `INSERT INTO plan_mudanza (id, supuestos) VALUES (1, $1)
       ON CONFLICT (id) DO UPDATE SET supuestos = EXCLUDED.supuestos, actualizado_en = now()`,
      [JSON.stringify(supuestos)],
    );
  }
}
