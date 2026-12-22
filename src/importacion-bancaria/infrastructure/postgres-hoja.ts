import "server-only";
import type { Pool } from "pg";
import type { SincronizacionHoja } from "../domain/hoja";
import type { RegistroDeHoja } from "../domain/puertos";

const CANDADO = 74_210_002;

interface Fila {
  inicio: Date; fin: Date | null; filas: number; agregadas: number; repetidas: number;
  con_error: SincronizacionHoja["conError"]; nuevas: SincronizacionHoja["nuevas"]; error: string | null;
}

export class PostgresRegistroDeHoja implements RegistroDeHoja {
  constructor(private readonly pool: Pool) {}

  async ultimas(limite: number): Promise<SincronizacionHoja[]> {
    const { rows } = await this.pool.query<Fila>(
      "SELECT inicio, fin, filas, agregadas, repetidas, con_error, nuevas, error FROM sincronizaciones_hoja ORDER BY inicio DESC LIMIT $1",
      [limite],
    );
    return rows.map((r) => ({
      inicio: r.inicio, fin: r.fin, filas: r.filas, agregadas: r.agregadas, repetidas: r.repetidas,
      conError: r.con_error, nuevas: r.nuevas, error: r.error,
    }));
  }

  /** Para la pantalla: últimas vueltas que agregaron algo. */
  async conNovedades(limite: number): Promise<SincronizacionHoja[]> {
    const { rows } = await this.pool.query<Fila>(
      "SELECT inicio, fin, filas, agregadas, repetidas, con_error, nuevas, error FROM sincronizaciones_hoja WHERE agregadas > 0 ORDER BY inicio DESC LIMIT $1",
      [limite],
    );
    return rows.map((r) => ({
      inicio: r.inicio, fin: r.fin, filas: r.filas, agregadas: r.agregadas, repetidas: r.repetidas,
      conError: r.con_error, nuevas: r.nuevas, error: r.error,
    }));
  }

  async iniciar(inicio: Date): Promise<number> {
    const { rows } = await this.pool.query<{ id: number }>("INSERT INTO sincronizaciones_hoja (inicio) VALUES ($1) RETURNING id", [inicio]);
    // Solo se guardan las últimas 500 vueltas.
    await this.pool.query("DELETE FROM sincronizaciones_hoja WHERE id < $1 - 500", [rows[0].id]);
    return rows[0].id;
  }

  async terminar(id: number, d: Omit<SincronizacionHoja, "inicio" | "fin">): Promise<void> {
    await this.pool.query(
      `UPDATE sincronizaciones_hoja SET fin = now(), filas = $2, agregadas = $3, repetidas = $4,
         con_error = $5, nuevas = $6, error = $7 WHERE id = $1`,
      [id, d.filas, d.agregadas, d.repetidas, JSON.stringify(d.conError), JSON.stringify(d.nuevas), d.error],
    );
  }

  async conBloqueo<T>(trabajo: () => Promise<T>): Promise<T | null> {
    const cliente = await this.pool.connect();
    try {
      const { rows } = await cliente.query<{ ok: boolean }>("SELECT pg_try_advisory_lock($1) AS ok", [CANDADO]);
      if (!rows[0].ok) return null;
      try {
        return await trabajo();
      } finally {
        await cliente.query("SELECT pg_advisory_unlock($1)", [CANDADO]);
      }
    } finally {
      cliente.release();
    }
  }
}
