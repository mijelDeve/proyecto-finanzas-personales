import "server-only";
import type { Pool } from "pg";
import type { CorreoProcesado, Sincronizacion } from "../domain/correo";
import type { RegistroDeCorreos } from "../domain/puertos";

/** Número fijo para el candado de Postgres que evita dos sincronizaciones a la vez. */
const CANDADO = 74_210_001;

export class PostgresRegistroDeCorreos implements RegistroDeCorreos {
  constructor(private readonly pool: Pool) {}

  async yaProcesados(ids: string[]): Promise<Set<string>> {
    if (ids.length === 0) return new Set();
    const { rows } = await this.pool.query<{ id: string }>("SELECT id FROM correos_procesados WHERE id = ANY($1)", [ids]);
    return new Set(rows.map((r) => r.id));
  }

  async guardar(correos: CorreoProcesado[]): Promise<void> {
    for (const c of correos) {
      await this.pool.query(
        `INSERT INTO correos_procesados (id, recibido_en, asunto, resultado, detalle, movimiento_id)
         VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO NOTHING`,
        [c.id, c.recibidoEn, c.asunto.slice(0, 300), c.resultado, c.detalle, c.movimientoId],
      );
    }
  }

  async ultimaSincronizacionExitosa(): Promise<Sincronizacion | null> {
    const { rows } = await this.pool.query<Sincronizacion>(
      "SELECT inicio, fin, revisados, agregados, error FROM sincronizaciones_correo WHERE fin IS NOT NULL AND error IS NULL ORDER BY inicio DESC LIMIT 1",
    );
    return rows[0] ?? null;
  }

  async iniciarSincronizacion(inicio: Date): Promise<number> {
    const { rows } = await this.pool.query<{ id: number }>("INSERT INTO sincronizaciones_correo (inicio) VALUES ($1) RETURNING id", [inicio]);
    return rows[0].id;
  }

  async terminarSincronizacion(id: number, d: Pick<Sincronizacion, "revisados" | "agregados" | "error">): Promise<void> {
    await this.pool.query(
      "UPDATE sincronizaciones_correo SET fin = now(), revisados = $2, agregados = $3, error = $4 WHERE id = $1",
      [id, d.revisados, d.agregados, d.error],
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

  async ultimaFechaDeMovimiento(): Promise<string | null> {
    const { rows } = await this.pool.query<{ fecha: string | null }>("SELECT max(fecha) AS fecha FROM movimientos");
    return rows[0]?.fecha ?? null;
  }

  /** Para la pantalla: últimos correos leídos y últimas vueltas. */
  async historial(limite = 30): Promise<{ correos: CorreoProcesado[]; vueltas: Sincronizacion[] }> {
    const [correos, vueltas] = await Promise.all([
      this.pool.query<{ id: string; recibido_en: Date; asunto: string; resultado: CorreoProcesado["resultado"]; detalle: string; movimiento_id: string | null }>(
        "SELECT id, recibido_en, asunto, resultado, detalle, movimiento_id FROM correos_procesados ORDER BY recibido_en DESC LIMIT $1",
        [limite],
      ),
      this.pool.query<Sincronizacion>("SELECT inicio, fin, revisados, agregados, error FROM sincronizaciones_correo ORDER BY inicio DESC LIMIT 5"),
    ]);
    return {
      correos: correos.rows.map((r) => ({
        id: r.id, recibidoEn: r.recibido_en, asunto: r.asunto, resultado: r.resultado, detalle: r.detalle, movimientoId: r.movimiento_id,
      })),
      vueltas: vueltas.rows,
    };
  }
}

export interface ConexionGuardada {
  email: string;
  refreshTokenCifrado: string;
  conectadoEn: Date;
  ultimoError: string | null;
}

/** Dónde se guarda el acceso a Gmail (el token va cifrado). */
export class PostgresConexionCorreo {
  constructor(private readonly pool: Pool) {}

  async obtener(): Promise<ConexionGuardada | null> {
    const { rows } = await this.pool.query<{ email: string; refresh_token_cifrado: string; conectado_en: Date; ultimo_error: string | null }>(
      "SELECT email, refresh_token_cifrado, conectado_en, ultimo_error FROM conexion_correo WHERE id = 1",
    );
    const r = rows[0];
    return r ? { email: r.email, refreshTokenCifrado: r.refresh_token_cifrado, conectadoEn: r.conectado_en, ultimoError: r.ultimo_error } : null;
  }

  async guardar(email: string, refreshTokenCifrado: string): Promise<void> {
    await this.pool.query(
      `INSERT INTO conexion_correo (id, email, refresh_token_cifrado) VALUES (1, $1, $2)
       ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, refresh_token_cifrado = EXCLUDED.refresh_token_cifrado,
         conectado_en = now(), ultimo_error = NULL`,
      [email, refreshTokenCifrado],
    );
  }

  async registrarError(mensaje: string | null): Promise<void> {
    await this.pool.query("UPDATE conexion_correo SET ultimo_error = $1 WHERE id = 1", [mensaje]);
  }

  async borrar(): Promise<void> {
    await this.pool.query("DELETE FROM conexion_correo WHERE id = 1");
  }
}
