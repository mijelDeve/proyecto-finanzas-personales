import "server-only";
import type { Pool, PoolClient } from "pg";
import { enTransaccion } from "@/shared/infrastructure/postgres";
import type { FechaISO } from "@/shared/domain/fecha";
import type { Pendiente, TipoPendiente } from "../domain/pendiente";
import type { PagoFijo, PlanMensual } from "../domain/plan-mensual";
import type { PendienteRepository, PlanMensualRepository } from "../domain/plan-mensual-repository";

interface FilaMes {
  id: string; slug: string; nombre: string; anio: number; mes: number;
  inicio_periodo: string; fin_periodo: string; sueldo: number; otros_ingresos: number;
  pasajes_costo_dia: number; pasajes_dias: number; deuda_anterior: number | null; gasto_estimado: number;
  gastos_extra: number; tarjeta_consumido: number; tarjeta_gastos_desde: string | null;
  tarjeta_fecha_corte: string | null; ahorro_real: number | null; notas: string;
}
interface FilaPago { id: string; mes_id: string; concepto: string; monto: number; en_tarjeta: boolean; palabras_clave: string[] }

function aDominio(f: FilaMes, pagos: FilaPago[]): PlanMensual {
  return {
    id: f.id, slug: f.slug, nombre: f.nombre, anio: f.anio, mes: f.mes,
    inicioPeriodo: f.inicio_periodo, finPeriodo: f.fin_periodo,
    sueldo: f.sueldo, otrosIngresos: f.otros_ingresos,
    pagosFijos: pagos.map<PagoFijo>((p) => ({
      id: p.id, concepto: p.concepto, monto: p.monto, enTarjeta: p.en_tarjeta, palabrasClave: p.palabras_clave ?? [],
    })),
    pasajesCostoDia: f.pasajes_costo_dia, pasajesDias: f.pasajes_dias,
    deudaAnterior: f.deuda_anterior, gastoEstimado: f.gasto_estimado, gastosExtra: f.gastos_extra,
    tarjeta: { consumidoSegunBanco: f.tarjeta_consumido, gastosDesde: f.tarjeta_gastos_desde, fechaCorte: f.tarjeta_fecha_corte },
    ahorroReal: f.ahorro_real, notas: f.notas,
  };
}

async function guardarPagos(cliente: PoolClient, plan: PlanMensual) {
  await cliente.query("DELETE FROM pagos_fijos WHERE mes_id = $1", [plan.id]);
  for (const [orden, p] of plan.pagosFijos.entries()) {
    await cliente.query(
      "INSERT INTO pagos_fijos (id, mes_id, concepto, monto, en_tarjeta, palabras_clave, orden) VALUES ($1,$2,$3,$4,$5,$6,$7)",
      [p.id, plan.id, p.concepto, p.monto, p.enTarjeta, p.palabrasClave, orden],
    );
  }
}

function valoresMes(p: PlanMensual) {
  return [
    p.id, p.slug, p.nombre, p.anio, p.mes, p.inicioPeriodo, p.finPeriodo, p.sueldo, p.otrosIngresos,
    p.pasajesCostoDia, p.pasajesDias, p.deudaAnterior, p.gastoEstimado, p.gastosExtra,
    p.tarjeta.consumidoSegunBanco, p.tarjeta.gastosDesde, p.tarjeta.fechaCorte, p.ahorroReal, p.notas,
  ];
}

export class PostgresPlanMensualRepository implements PlanMensualRepository {
  constructor(private readonly pool: Pool) {}

  private async cargar(filas: FilaMes[]): Promise<PlanMensual[]> {
    if (filas.length === 0) return [];
    const { rows: pagos } = await this.pool.query<FilaPago>(
      "SELECT id, mes_id, concepto, monto, en_tarjeta, palabras_clave FROM pagos_fijos WHERE mes_id = ANY($1) ORDER BY orden",
      [filas.map((f) => f.id)],
    );
    return filas.map((f) => aDominio(f, pagos.filter((p) => p.mes_id === f.id)));
  }

  async listar(): Promise<PlanMensual[]> {
    const { rows } = await this.pool.query<FilaMes>("SELECT * FROM meses ORDER BY anio, mes");
    return this.cargar(rows);
  }

  async buscarPorSlug(slug: string): Promise<PlanMensual | null> {
    const { rows } = await this.pool.query<FilaMes>("SELECT * FROM meses WHERE slug = $1", [slug]);
    return (await this.cargar(rows))[0] ?? null;
  }

  async buscarPorFecha(fecha: FechaISO): Promise<PlanMensual | null> {
    const { rows } = await this.pool.query<FilaMes>(
      "SELECT * FROM meses WHERE $1::date BETWEEN inicio_periodo AND fin_periodo ORDER BY inicio_periodo DESC LIMIT 1",
      [fecha],
    );
    return (await this.cargar(rows))[0] ?? null;
  }

  crear(plan: PlanMensual): Promise<void> {
    return enTransaccion(async (cliente) => {
      await cliente.query(
        `INSERT INTO meses (id, slug, nombre, anio, mes, inicio_periodo, fin_periodo, sueldo, otros_ingresos,
           pasajes_costo_dia, pasajes_dias, deuda_anterior, gasto_estimado, gastos_extra,
           tarjeta_consumido, tarjeta_gastos_desde, tarjeta_fecha_corte, ahorro_real, notas)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`,
        valoresMes(plan),
      );
      await guardarPagos(cliente, plan);
    });
  }

  actualizar(plan: PlanMensual): Promise<void> {
    return enTransaccion(async (cliente) => {
      await cliente.query(
        `UPDATE meses SET slug=$2, nombre=$3, anio=$4, mes=$5, inicio_periodo=$6, fin_periodo=$7, sueldo=$8,
           otros_ingresos=$9, pasajes_costo_dia=$10, pasajes_dias=$11, deuda_anterior=$12, gasto_estimado=$13,
           gastos_extra=$14, tarjeta_consumido=$15, tarjeta_gastos_desde=$16, tarjeta_fecha_corte=$17,
           ahorro_real=$18, notas=$19, actualizado_en=now()
         WHERE id=$1`,
        valoresMes(plan),
      );
      await guardarPagos(cliente, plan);
    });
  }
}

interface FilaPendiente { id: string; mes_id: string; descripcion: string; monto: number; tipo: TipoPendiente; hecho: boolean }

export class PostgresPendienteRepository implements PendienteRepository {
  constructor(private readonly pool: Pool) {}

  async listarPorMes(mesId: string): Promise<Pendiente[]> {
    const { rows } = await this.pool.query<FilaPendiente>(
      "SELECT id, mes_id, descripcion, monto, tipo, hecho FROM pendientes WHERE mes_id = $1 ORDER BY hecho, creado_en",
      [mesId],
    );
    return rows.map((r) => ({ id: r.id, mesId: r.mes_id, descripcion: r.descripcion, monto: r.monto, tipo: r.tipo, hecho: r.hecho }));
  }

  async crear(p: Pendiente): Promise<void> {
    await this.pool.query(
      "INSERT INTO pendientes (id, mes_id, descripcion, monto, tipo, hecho) VALUES ($1,$2,$3,$4,$5,$6)",
      [p.id, p.mesId, p.descripcion, p.monto, p.tipo, p.hecho],
    );
  }

  async marcar(id: string, hecho: boolean): Promise<void> {
    await this.pool.query("UPDATE pendientes SET hecho = $2 WHERE id = $1", [id, hecho]);
  }

  async eliminar(id: string): Promise<void> {
    await this.pool.query("DELETE FROM pendientes WHERE id = $1", [id]);
  }
}
