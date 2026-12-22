import "server-only";
import { randomUUID } from "node:crypto";
import type { Pool, PoolClient } from "pg";
import { enTransaccion } from "@/shared/infrastructure/postgres";
import type { FechaISO } from "@/shared/domain/fecha";
import type { Categoria } from "../domain/categoria";
import { claveDeDuplicado, TIPOS_DE_TARJETA, type DatosMovimiento, type Movimiento } from "../domain/movimiento";
import type { FiltroMovimientos, MovimientoRepository, TotalPorCategoria } from "../domain/movimiento-repository";

interface FilaMovimiento {
  id: string;
  fecha: string;
  hora: string;
  tipo: Movimiento["tipo"];
  comercio: string;
  categoria: Categoria;
  monto: number;
  cuenta_presupuesto: boolean;
  nota: string;
  origen: Movimiento["origen"];
}

const COLUMNAS = "id, fecha, hora, tipo, comercio, categoria, monto, cuenta_presupuesto, nota, origen";

function aDominio(f: FilaMovimiento): Movimiento {
  return {
    id: f.id, fecha: f.fecha, hora: f.hora, tipo: f.tipo, comercio: f.comercio, categoria: f.categoria,
    monto: f.monto, cuentaParaPresupuesto: f.cuenta_presupuesto, nota: f.nota, origen: f.origen,
  };
}

async function insertar(cliente: Pool | PoolClient, d: DatosMovimiento): Promise<Movimiento> {
  const { rows } = await cliente.query<FilaMovimiento>(
    `INSERT INTO movimientos (${COLUMNAS}) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING ${COLUMNAS}`,
    [randomUUID(), d.fecha, d.hora, d.tipo, d.comercio, d.categoria, d.monto, d.cuentaParaPresupuesto, d.nota, d.origen],
  );
  return aDominio(rows[0]);
}

export class PostgresMovimientoRepository implements MovimientoRepository {
  constructor(private readonly pool: Pool) {}

  async listar(filtro: FiltroMovimientos = {}): Promise<Movimiento[]> {
    const condiciones: string[] = [];
    const valores: unknown[] = [];
    const agregar = (sql: string, valor: unknown) => {
      valores.push(valor);
      condiciones.push(sql.replace("?", `$${valores.length}`));
    };
    if (filtro.desde) agregar("fecha >= ?", filtro.desde);
    if (filtro.hasta) agregar("fecha <= ?", filtro.hasta);
    if (filtro.categoria) agregar("categoria = ?", filtro.categoria);
    if (filtro.texto) {
      valores.push(`%${filtro.texto}%`);
      condiciones.push(`(comercio ILIKE $${valores.length} OR nota ILIKE $${valores.length})`);
    }
    const donde = condiciones.length ? `WHERE ${condiciones.join(" AND ")}` : "";
    const limite = filtro.limite ? `LIMIT ${Math.max(1, Math.floor(filtro.limite))}` : "";
    const { rows } = await this.pool.query<FilaMovimiento>(
      `SELECT ${COLUMNAS} FROM movimientos ${donde} ORDER BY fecha DESC, hora DESC, creado_en DESC ${limite}`,
      valores,
    );
    return rows.map(aDominio);
  }

  async buscarPorId(id: string): Promise<Movimiento | null> {
    const { rows } = await this.pool.query<FilaMovimiento>(`SELECT ${COLUMNAS} FROM movimientos WHERE id = $1`, [id]);
    return rows[0] ? aDominio(rows[0]) : null;
  }

  async clavesExistentes(desde: FechaISO, hasta: FechaISO): Promise<Set<string>> {
    const { rows } = await this.pool.query<Pick<FilaMovimiento, "fecha" | "hora" | "monto">>(
      "SELECT fecha, hora, monto FROM movimientos WHERE fecha BETWEEN $1 AND $2",
      [desde, hasta],
    );
    return new Set(rows.map(claveDeDuplicado));
  }

  crear(datos: DatosMovimiento): Promise<Movimiento> {
    return insertar(this.pool, datos);
  }

  crearVarios(datos: DatosMovimiento[]): Promise<Movimiento[]> {
    return enTransaccion(async (cliente) => {
      const creados: Movimiento[] = [];
      for (const d of datos) creados.push(await insertar(cliente, d));
      return creados;
    });
  }

  async actualizar(m: Movimiento): Promise<void> {
    await this.pool.query(
      `UPDATE movimientos SET fecha=$2, hora=$3, tipo=$4, comercio=$5, categoria=$6, monto=$7,
         cuenta_presupuesto=$8, nota=$9, actualizado_en=now() WHERE id=$1`,
      [m.id, m.fecha, m.hora, m.tipo, m.comercio, m.categoria, m.monto, m.cuentaParaPresupuesto, m.nota],
    );
  }

  async eliminar(id: string): Promise<void> {
    await this.pool.query("DELETE FROM movimientos WHERE id = $1", [id]);
  }

  async sumarParaPresupuesto(desde: FechaISO, hasta: FechaISO): Promise<number> {
    const { rows } = await this.pool.query<{ total: number }>(
      "SELECT COALESCE(SUM(monto), 0) AS total FROM movimientos WHERE fecha BETWEEN $1 AND $2 AND cuenta_presupuesto",
      [desde, hasta],
    );
    return Number(rows[0].total);
  }

  async sumarCargosDeTarjeta(desde: FechaISO, hasta: FechaISO): Promise<number> {
    const { rows } = await this.pool.query<{ total: number }>(
      "SELECT COALESCE(SUM(monto), 0) AS total FROM movimientos WHERE fecha BETWEEN $1 AND $2 AND tipo = ANY($3)",
      [desde, hasta, TIPOS_DE_TARJETA],
    );
    return Number(rows[0].total);
  }

  async totalesPorCategoria(desde?: FechaISO, hasta?: FechaISO): Promise<TotalPorCategoria[]> {
    const { rows } = await this.pool.query<{ categoria: Categoria; total: number; cantidad: string }>(
      `SELECT categoria, COALESCE(SUM(monto),0) AS total, COUNT(*) AS cantidad FROM movimientos
        WHERE ($1::date IS NULL OR fecha >= $1) AND ($2::date IS NULL OR fecha <= $2)
        GROUP BY categoria ORDER BY total DESC`,
      [desde ?? null, hasta ?? null],
    );
    return rows.map((r) => ({ categoria: r.categoria, total: Number(r.total), cantidad: Number(r.cantidad) }));
  }
}
